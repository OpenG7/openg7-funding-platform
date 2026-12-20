import { randomUUID } from 'node:crypto';

import type { Pool } from 'pg';
import type { CalendarAiReplanRequest } from '@openg7/funding-core';

import { withPostgresTransaction } from '../postgres-transaction.js';

import {
  calendarContext,
  calendarPlanDigest,
  calendarProposalOption,
  CalendarError,
  type CalendarJob
} from './calendar-job.js';
import {
  calendarDeadline,
  calendarFeedDigest,
  calendarFeedSettings,
  calendarReceipts,
  currentCalendarSource
} from './calendar-source.js';
import { prepareCalendarRequest } from './calendar-options.js';
import {
  calendarSourceBasis,
  calendarObligationMatches
} from './calendar-basis.js';
import {
  PublicationWorkshopError,
  requireWorkshop,
  workshopDigest
} from './workshop-source.js';
import { readConnectorSetting } from './activation-settings.js';
import type { PreflightMission } from './contracts.js';
import type { EnabledPreflightConfig } from './config.js';

/** Starts one explicit, idempotent replan and persists its exact Preflight input before relay. */
export async function requestCalendarAiReplan(
  pool: Pool,
  config: EnabledPreflightConfig,
  input: CalendarAiReplanRequest,
  actor: string
): Promise<void> {
  const request = {
    ...input,
    contributionId: input.contributionId.toLowerCase(),
    jobId: input.jobId.toLowerCase(),
    obligationId: input.obligationId.toLowerCase(),
    requestId: input.requestId.toLowerCase()
  };
  requireWorkshop(
    actor.trim().length > 0 && actor.length <= 200,
    'PUBLICATION_WORKSHOP_INVALID_REQUEST',
    400
  );
  const requestHash = workshopDigest(request),
    remoteMissionId = randomUUID();
  await withPostgresTransaction(pool, async (db) => {
    await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
      'calendar-replan:' + request.requestId
    ]);
    const previous = (
      await db.query<{
        tenant_id: string;
        contribution_id: string;
        action: string;
        actor: string;
        request_hash: string;
      }>(
        'SELECT tenant_id,contribution_id,action,actor,request_hash FROM preflight_workshop_requests WHERE request_id=$1::uuid',
        [request.requestId]
      )
    ).rows[0];
    if (previous) {
      requireWorkshop(
        previous.tenant_id === config.tenantId &&
          previous.contribution_id === request.contributionId &&
          previous.action === 'calendar_replan' &&
          previous.actor === actor &&
          previous.request_hash === requestHash,
        'PUBLICATION_WORKSHOP_REQUEST_CONFLICT'
      );
      return;
    }
    await db.query(
      'SELECT id FROM fund_contributions WHERE id=$1::uuid FOR UPDATE',
      [request.contributionId]
    );
    const job = (
      await db.query<CalendarJob>(
        'SELECT * FROM calendar_ai_jobs WHERE id=$1::uuid AND tenant_id=$2 AND contribution_id=$3::uuid FOR UPDATE',
        [request.jobId, config.tenantId, request.contributionId]
      )
    ).rows[0];
    requireWorkshop(
      job &&
        job.state === 'review_ready' &&
        job.plan &&
        job.payload &&
        job.requires_confirmation === true,
      'CALENDAR_PROPOSAL_NOT_READY'
    );
    const receipts = await calendarReceipts(db, config.tenantId, [
      request.contributionId
    ]);
    const expired = receipts.filter((r) => r.job_id === job.id && r.renewable);
    // A successful replan of another channel can omit a then-reserved item
    // from the plan. Accept its exact expired receipt only for a new proposal.
    const omitted =
      !job.plan.selections.some((s) => s.itemId === request.obligationId) &&
      expired.find(
        (r) =>
          r.obligation_id === request.obligationId &&
          r.option_id === request.optionId
      );
    requireWorkshop(
      calendarPlanDigest(job) === request.planDigest,
      'CALENDAR_PLAN_CHANGED'
    );
    const option = omitted
      ? { id: omitted.option_id, startsAt: omitted.starts_at.toISOString() }
      : calendarProposalOption(job, request);
    requireWorkshop(
      !option.id.startsWith('fixed-'),
      'CALENDAR_FIXED_SLOT_CANNOT_REPLAN'
    );
    requireWorkshop(
      !!omitted ||
        Date.parse(option.startsAt) > Date.now() ||
        option.id.startsWith('flow-') ||
        calendarContext(job.payload).items.some(
          (item) => item.id === request.obligationId && !!item.cadence
        ),
      'CALENDAR_DATE_EXPIRED'
    );
    let source;
    try {
      source = await currentCalendarSource(db, job, request.obligationId);
    } catch (error) {
      if (!(error instanceof CalendarError)) throw error;
      requireWorkshop(false, 'CALENDAR_SOURCE_OBSOLETE');
    }
    requireWorkshop(
      calendarFeedDigest(await calendarFeedSettings(db)) ===
        job.payload.input.calendarFeedDigest,
      'CALENDAR_SETTINGS_CHANGED'
    );
    requireWorkshop(
      (await readConnectorSetting(db, config, true)).enabled,
      'PREFLIGHT_DISABLED'
    );
    const basis = calendarSourceBasis(source);
    const reserved = new Set(
      receipts
        .filter(
          (r) =>
            r.active &&
            calendarObligationMatches(r.source_basis, basis, r.obligation_id)
        )
        .map((r) => r.obligation_id)
    );
    requireWorkshop(
      !reserved.has(request.obligationId) &&
        !receipts.some(
          (r) =>
            r.job_id === job.id &&
            r.obligation_id === request.obligationId &&
            !r.renewable
        ),
      'CALENDAR_ALREADY_CONFIRMED'
    );
    const deadline = await calendarDeadline(db, request.obligationId);
    requireWorkshop(
      !deadline || Date.parse(option.startsAt) <= deadline.getTime(),
      'CALENDAR_DEADLINE_CHANGED'
    );
    let payload: PreflightMission;
    try {
      payload = await prepareCalendarRequest(
        db,
        {
          ...job,
          remote_mission_id: remoteMissionId,
          replan_request_id: request.requestId,
          replan_obligation_id: request.obligationId,
          replan_excluded_starts_at: option.startsAt
        },
        config,
        {
          ...source,
          destinations: source.destinations.filter(
            (d) => !reserved.has(d.obligationId)
          )
        },
        new Set(expired.map((r) => r.obligation_id))
      );
    } catch (error) {
      if (error instanceof CalendarError)
        throw new PublicationWorkshopError(error.code, 409);
      throw error;
    }
    const newContext = calendarContext(payload);
    const replanned = newContext.items.find(
      (item) => item.id === request.obligationId
    );
    requireWorkshop(
      replanned?.options.length &&
        replanned.options.every(
          (candidate) => candidate.startsAt !== option.startsAt
        ),
      'CALENDAR_NO_AVAILABLE_SLOT'
    );
    await db.query(
      `UPDATE calendar_ai_jobs SET remote_mission_id=$2::uuid,replan_request_id=$3::uuid,replan_obligation_id=$4::uuid,replan_excluded_starts_at=$5::timestamptz,replan_payload=$6::jsonb,state='queued',attempts=0,claim_token=NULL,lease_until=NULL,next_attempt_at=NOW(),error_code=NULL,updated_at=NOW() WHERE id=$1::uuid`,
      [
        job.id,
        remoteMissionId,
        request.requestId,
        request.obligationId,
        option.startsAt,
        JSON.stringify(payload)
      ]
    );
    await db.query(
      `INSERT INTO preflight_workshop_requests(request_id,tenant_id,contribution_id,action,actor,request_hash,result_id) VALUES($1::uuid,$2,$3::uuid,'calendar_replan',$4,$5,$6::uuid)`,
      [
        request.requestId,
        config.tenantId,
        request.contributionId,
        actor,
        requestHash,
        remoteMissionId
      ]
    );
    await db.query(
      `INSERT INTO admin_audit_log(actor,action,entity_type,entity_id,summary,metadata) VALUES($1,'calendar_ai.replan_requested','calendar_ai_job',$2,'Private calendar slot replan requested',$3::jsonb)`,
      [
        actor,
        job.id,
        JSON.stringify({
          requestId: request.requestId,
          remoteMissionId,
          obligationId: request.obligationId,
          excludedStartsAt: option.startsAt
        })
      ]
    );
  });
}
