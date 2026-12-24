import type { PoolClient } from 'pg';

import {
  CalendarError,
  calendarContext,
  requireCalendar,
  type CalendarJob
} from './calendar-job.js';
import { prepareCalendarRequest } from './calendar-options.js';
import {
  validateCalendarPlan,
  validateSelectedSlots
} from './calendar-plan.js';
import {
  calendarFeedDigest,
  calendarFeedSettings,
  type currentRelaySource
} from './calendar-source.js';
import type { EnabledPreflightConfig } from './config.js';

/** Caller holds the dossier lock. Only a new import can inherit choices.
 * An explicit replan or an already submitted request owns its own result. */
export async function reuseCalendarPlan(
  db: PoolClient,
  job: CalendarJob,
  config: EnabledPreflightConfig,
  current: Awaited<ReturnType<typeof currentRelaySource>>
): Promise<boolean> {
  // Never search past an intervening change of agreement or a failed plan.
  const previous = (
    await db.query<CalendarJob>(
      `SELECT older.* FROM calendar_ai_jobs older
     JOIN calendar_ai_jobs incoming ON incoming.id=$1 AND incoming.tenant_id=older.tenant_id
       AND incoming.contribution_id=older.contribution_id
     WHERE (older.created_at,older.id)<(incoming.created_at,incoming.id)
     ORDER BY older.created_at DESC,older.id DESC LIMIT 1 FOR SHARE OF older`,
      [job.id]
    )
  ).rows[0];
  if (
    !previous?.requires_confirmation ||
    previous.state !== 'review_ready' ||
    previous.origin !== job.origin ||
    previous.basis_digest !== job.basis_digest ||
    !previous.payload ||
    !previous.plan ||
    !previous.provider ||
    previous.simulated == null
  )
    return false;

  // A sandbox can be restarted with a different provider on the same database.
  const parent = (
    await db.query<{ provider: string; simulated: boolean }>(
      `SELECT provenance->>'provider' AS provider,(provenance->>'simulated')::boolean AS simulated
     FROM (
       SELECT proposal->'provenance' AS provenance FROM preflight_workshop_proposals
         WHERE $3='workshop' AND tenant_id=$1 AND mission_id=$2::uuid
       UNION ALL
       SELECT preparation->'provenance' FROM preflight_preparations
         WHERE $3='connector' AND tenant_id=$1 AND mission_id=$2::uuid
     ) parent LIMIT 1`,
      [job.tenant_id, job.parent_mission_id, job.origin]
    )
  ).rows[0];
  if (
    parent?.provider !== previous.provider ||
    parent.simulated !== previous.simulated
  )
    return false;

  const feeds = await calendarFeedSettings(db);
  const settings = calendarFeedDigest(feeds);
  if (previous.payload.input.calendarFeedDigest !== settings) return false;

  const remaining = new Set(current.destinations.map((d) => d.obligationId));
  let payload, plan;
  try {
    payload = await prepareCalendarRequest(
      db,
      job,
      config,
      current,
      undefined,
      previous
    );
    if (payload.input.calendarFeedDigest !== settings) return false;
    const context = calendarContext(payload);
    plan = validateCalendarPlan(
      {
        selections: previous.plan.selections.filter((s) =>
          remaining.has(s.itemId)
        )
      },
      context
    );
    await validateSelectedSlots(db, job, current, context, plan, feeds);
  } catch (error) {
    if (error instanceof CalendarError) return false;
    throw error;
  }

  // Keep the new source identity for confirmation and later replans. Record
  // the original decision separately, without charging its inference twice.
  const changed = await db.query(
    `UPDATE calendar_ai_jobs SET state='review_ready',payload=$3::jsonb,plan=$4::jsonb,
       simulated=$5,provider=$6,model=$7,estimated_cost_usd=0,
       claim_token=NULL,lease_until=NULL,attempts=0,error_code=NULL,updated_at=NOW()
     WHERE id=$1 AND claim_token=$2 AND state='processing' AND payload IS NULL`,
    [
      job.id,
      job.claim_token,
      JSON.stringify(payload),
      JSON.stringify(plan),
      previous.simulated,
      previous.provider,
      previous.model
    ]
  );
  requireCalendar(changed.rowCount, 'CALENDAR_STALE_CLAIM');
  await db.query(
    `INSERT INTO admin_audit_log(actor,action,entity_type,entity_id,summary,metadata)
     VALUES('calendar-ai-relay','calendar_ai.reused','calendar_ai_job',$1,'Validated calendar choices reused without inference',$2::jsonb)`,
    [
      job.id,
      JSON.stringify({
        sourceJobId: previous.id,
        parentMissionId: job.parent_mission_id,
        count: plan.selections.length,
        result: 'review_ready'
      })
    ]
  );
  return true;
}
