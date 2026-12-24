import { randomUUID } from 'node:crypto';

import type { Pool } from 'pg';

import { withPostgresTransaction } from '../postgres-transaction.js';

import {
  type CalendarJob,
  CalendarError,
  calendarContext,
  requireCalendar
} from './calendar-job.js';
import {
  currentRelaySource,
  calendarFeedDigest,
  calendarFeedSettings
} from './calendar-source.js';
import { prepareCalendarRequest } from './calendar-options.js';
import { readCalendarResult, validateSelectedSlots } from './calendar-plan.js';
import { reuseCalendarPlan } from './calendar-reuse.js';
import { PreflightClientError } from './client.js';
import type { EnabledPreflightConfig } from './config.js';
import type { PreflightTransport } from './worker.js';

/** A terminal failure releases the previous proposal under its original digest.
 * The same fence covers a failed worker and a crashed worker's expired lease. */
async function failCalendarAttempt(
  pool: Pool,
  tenantId: string,
  failure?: { id: string; token: string; code: string }
) {
  const code = failure?.code ?? 'CALENDAR_ATTEMPTS_EXHAUSTED';
  const fence = failure
    ? "id=$3 AND claim_token=$4 AND state='processing'"
    : "attempts>=5 AND state IN ('queued','waiting','processing') AND (state<>'processing' OR lease_until<NOW())";
  await pool.query(
    `WITH failed AS (
       SELECT id,replan_request_id,remote_mission_id,replan_obligation_id,
              (replan_payload IS NOT NULL AND plan IS NOT NULL AND payload IS NOT NULL) AS retained
       FROM calendar_ai_jobs WHERE tenant_id=$1 AND ${fence} FOR UPDATE
     ), released AS (
       UPDATE calendar_ai_jobs j SET
         state=CASE WHEN f.retained THEN 'review_ready' WHEN $2 IN ('CALENDAR_SOURCE_OBSOLETE','CALENDAR_ALREADY_CONFIRMED') THEN 'obsolete' ELSE 'blocked' END,
         remote_mission_id=CASE WHEN f.retained THEN NULLIF((j.payload->>'missionId')::uuid,j.id) ELSE j.remote_mission_id END,
         replan_payload=NULL,replan_request_id=NULL,replan_obligation_id=NULL,replan_excluded_starts_at=NULL,
         error_code=$2,claim_token=NULL,lease_until=NULL,updated_at=NOW()
       FROM failed f WHERE j.id=f.id RETURNING f.*
     )
     INSERT INTO admin_audit_log(actor,action,entity_type,entity_id,summary,metadata)
     SELECT 'calendar-ai-relay','calendar_ai.replan_failed','calendar_ai_job',id::text,'Private calendar replan failed',
       jsonb_build_object('requestId',replan_request_id,'remoteMissionId',remote_mission_id,
         'obligationId',replan_obligation_id,'result',$2::text,'retained',retained)
     FROM released WHERE replan_request_id IS NOT NULL`,
    failure ? [tenantId, code, failure.id, failure.token] : [tenantId, code]
  );
}

/** One persistent, fenced job per import or approval batch. No reservation or delivery port. */
export function createCalendarAiRelay(
  pool: Pool,
  config: EnabledPreflightConfig,
  client: PreflightTransport
) {
  return {
    async tick(): Promise<void> {
      const token = randomUUID();
      await failCalendarAttempt(pool, config.tenantId);
      const job = (
        await pool.query<CalendarJob>(
          `UPDATE calendar_ai_jobs SET state='processing',claim_token=$2::uuid,lease_until=NOW()+INTERVAL '120 seconds',attempts=attempts+1,updated_at=NOW()
           WHERE id=(SELECT j.id FROM calendar_ai_jobs j WHERE j.tenant_id=$1 AND j.attempts<5 AND j.next_attempt_at<=NOW()
             AND (j.state IN ('queued','waiting') OR (j.state='processing' AND j.lease_until<NOW()))
             AND (j.payload IS NOT NULL OR NOT EXISTS (
               SELECT 1 FROM calendar_ai_jobs older WHERE older.tenant_id=j.tenant_id
                 AND older.contribution_id=j.contribution_id AND (
                   older.basis_digest=j.basis_digest OR
                   (j.source_basis ? 'editorialMissionId' AND older.source_basis ? 'editorialMissionId')
                 )
                 AND older.state IN ('queued','processing','waiting')
                 AND (older.created_at,older.id)<(j.created_at,j.id)
             ))
             ORDER BY j.created_at,j.id LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING *`,
          [config.tenantId, token]
        )
      ).rows[0];
      if (!job) return;
      try {
        const payload = await withPostgresTransaction(pool, async (db) => {
          const fresh =
            job.requires_confirmation &&
            job.basis_digest &&
            !job.payload &&
            !job.replan_payload &&
            !job.replan_request_id;
          if (fresh)
            await db.query(
              'SELECT id FROM fund_contributions WHERE id=$1::uuid FOR UPDATE',
              [job.contribution_id]
            );
          const current = await currentRelaySource(db, job);
          if (
            fresh &&
            !job.source_basis?.editorialMissionId &&
            (await reuseCalendarPlan(db, job, config, current))
          )
            return null;
          const request =
            job.replan_payload ??
            job.payload ??
            (await prepareCalendarRequest(db, job, config, current));
          if (job.replan_obligation_id)
            requireCalendar(
              calendarFeedDigest(await calendarFeedSettings(db)) ===
                request.input.calendarFeedDigest,
              'CALENDAR_SETTINGS_CHANGED'
            );
          const update = await db.query(
            `UPDATE calendar_ai_jobs SET payload=COALESCE(payload,$3::jsonb) WHERE id=$1 AND claim_token=$2 AND state='processing'`,
            [job.id, token, JSON.stringify(request)]
          );
          requireCalendar(update.rowCount, 'CALENDAR_STALE_CLAIM');
          return request;
        });
        if (!payload) return;
        // Re-submit with exactly the same mission/event IDs after an uncertain response.
        await client.submit(payload);
        const remoteMissionId = job.remote_mission_id ?? job.id;
        const result = await readCalendarResult(client, job, payload);
        await withPostgresTransaction(pool, async (db) => {
          await db.query(
            'SELECT id FROM fund_contributions WHERE id=$1::uuid FOR UPDATE',
            [job.contribution_id]
          );
          const current = await currentRelaySource(db, job);
          const feeds = await calendarFeedSettings(db);
          requireCalendar(
            calendarFeedDigest(feeds) === payload.input.calendarFeedDigest,
            'CALENDAR_SETTINGS_CHANGED'
          );
          if (!result) {
            await db.query(
              `UPDATE calendar_ai_jobs SET state='waiting',claim_token=NULL,lease_until=NULL,attempts=0,
                next_attempt_at=NOW()+INTERVAL '2 seconds',error_code=NULL,updated_at=NOW()
                WHERE id=$1 AND claim_token=$2 AND state='processing'`,
              [job.id, token]
            );
            return;
          }
          const { plan, provenance } = result;
          await validateSelectedSlots(
            db,
            job,
            current,
            calendarContext(payload),
            plan,
            feeds
          );
          const changed = await db.query(
            `UPDATE calendar_ai_jobs SET state='review_ready',payload=COALESCE(replan_payload,payload),
              plan=$3::jsonb,simulated=$4,provider=$5,model=$6,estimated_cost_usd=$7,
              replan_payload=NULL,replan_request_id=NULL,replan_obligation_id=NULL,replan_excluded_starts_at=NULL,
              claim_token=NULL,lease_until=NULL,attempts=0,error_code=NULL,updated_at=NOW()
              WHERE id=$1 AND claim_token=$2 AND state='processing' RETURNING id`,
            [
              job.id,
              token,
              JSON.stringify(plan),
              provenance.simulated,
              typeof provenance.provider === 'string'
                ? provenance.provider
                : null,
              typeof provenance.model === 'string' ? provenance.model : null,
              typeof provenance.estimatedCostUsd === 'number'
                ? provenance.estimatedCostUsd
                : null
            ]
          );
          if (changed.rowCount)
            await db.query(
              `INSERT INTO admin_audit_log(actor,action,entity_type,entity_id,summary,metadata) VALUES('calendar-ai-relay','calendar_ai.prepared','calendar_ai_job',$1,'Private calendar proposal prepared',$2::jsonb)`,
              [
                job.id,
                JSON.stringify({
                  requestId: job.replan_request_id ?? job.id,
                  remoteMissionId,
                  parentMissionId:
                    job.source_basis?.editorialMissionId ??
                    job.parent_mission_id,
                  ...(job.source_basis?.editorialMissionId && {
                    approvalDecisionId: job.parent_mission_id
                  }),
                  result: 'review_ready',
                  count: plan.selections.length,
                  simulated: provenance.simulated,
                  provider: provenance.provider,
                  model: provenance.model,
                  estimatedCostUsd:
                    typeof provenance.estimatedCostUsd === 'number'
                      ? provenance.estimatedCostUsd
                      : null
                })
              ]
            );
        });
      } catch (error) {
        const code =
          error instanceof CalendarError
            ? error.code
            : error instanceof PreflightClientError
              ? error.code
              : 'CALENDAR_PREPARATION_FAILED';
        const retry = error instanceof PreflightClientError && error.retryable;
        if (!retry || job.attempts >= 5) {
          await failCalendarAttempt(pool, config.tenantId, {
            id: job.id,
            token,
            code: retry ? 'CALENDAR_ATTEMPTS_EXHAUSTED' : code
          });
          return;
        }
        await pool.query(
          `UPDATE calendar_ai_jobs SET state='waiting',error_code=$3,claim_token=NULL,lease_until=NULL,next_attempt_at=NOW()+INTERVAL '10 seconds',updated_at=NOW() WHERE id=$1 AND claim_token=$2 AND state='processing'`,
          [job.id, token, code]
        );
      }
    }
  };
}
