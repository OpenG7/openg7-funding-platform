import type { Pool, PoolClient } from 'pg';
import type { PublicationFeed } from '@openg7/funding-core';

import { pendingSoloSql } from '../publication-automation/sandbox-collective.js';
import { sandboxDispatchDigest } from '../publication-automation/sandbox-calendar-dispatch.js';

import { loadCalendarSource } from './calendar-basis.js';
import { confirmCalendarReservation } from './calendar-confirmation.js';
import {
  calendarContext,
  calendarPlanDigest,
  type CalendarJob
} from './calendar-job.js';
import { requestCalendarAiReplan } from './calendar-replan.js';
import type { EnabledPreflightConfig } from './config.js';

interface Expired {
  job: CalendarJob;
  request_id: string;
  obligation_id: string;
  option_id: string;
  actor: string;
  starts_at: Date;
  feed_id: string;
  sandbox_dispatch_digest: string;
  provenance: {
    soloUntil: string;
    soloReplanId: string;
    soloConfirmId: string;
    provider: string | null;
  };
  mission: string | null;
}

/** Replay only the one delegated replan. Never adopt an unrelated operator proposal. */
export async function recoverCollectives(
  pool: Pool,
  config: EnabledPreflightConfig,
  feeds: (db?: PoolClient) => Promise<PublicationFeed[]>
) {
  const { rows } = await pool.query<Expired>(
    `SELECT row_to_json(j) AS job,expired.*,
   (SELECT result_id FROM preflight_workshop_requests WHERE request_id=(expired.provenance->>'soloReplanId')::uuid
     AND action='calendar_replan' AND tenant_id=j.tenant_id AND contribution_id=j.contribution_id) AS mission
 FROM (SELECT r.*,s.starts_at,s.feed_target||':'||s.channel AS feed_id ${pendingSoloSql}
   AND r.tenant_id=$1 AND s.starts_at<=$2 AND (r.provenance->>'soloUntil')::timestamptz>$2
 ) expired JOIN calendar_ai_jobs j ON j.id=expired.job_id AND j.state='review_ready'
 ORDER BY expired.starts_at,expired.request_id`,
    [config.tenantId, new Date()]
  );
  if (!rows.length) return;
  const available = await feeds();
  for (const row of rows) {
    const { job, provenance: policy } = row;
    const feed = available.find((f) => f.id === row.feed_id);
    if (
      !feed ||
      feed.mode !== 'mock' ||
      feed.paused ||
      !feed.autoPrepare ||
      feed.connection !== 'ready' ||
      !job.plan ||
      !job.payload
    )
      continue;
    try {
      const originalDate = row.starts_at.toISOString();
      const source = await loadCalendarSource(pool, job.contribution_id);
      if (
        !source.active ||
        !source.reviewed ||
        !source.publicConsent ||
        ![false, true].some(
          (before) =>
            sandboxDispatchDigest(
              source,
              row.obligation_id,
              feed,
              originalDate,
              before
            ) === row.sandbox_dispatch_digest
        )
      )
        continue;
      const request = {
        contributionId: job.contribution_id,
        jobId: job.id,
        obligationId: row.obligation_id,
        planDigest: calendarPlanDigest(job),
        confirmed: true as const
      };
      const selection = job.plan.selections.find(
        (s) => s.itemId === row.obligation_id
      );
      if (!row.mission) {
        await requestCalendarAiReplan(
          pool,
          config,
          {
            ...request,
            optionId: selection?.optionId ?? row.option_id,
            requestId: policy.soloReplanId
          },
          row.actor
        );
        continue;
      }
      if (row.mission !== job.remote_mission_id || !selection) continue;
      const option = calendarContext(job.payload)
        .items.find((i) => i.id === row.obligation_id)
        ?.options.find((o) => o.id === selection.optionId);
      if (
        !option ||
        option.feedId !== row.feed_id ||
        Date.parse(option.startsAt) <= Date.now() ||
        Date.parse(option.startsAt) > Date.parse(policy.soloUntil)
      )
        continue;
      await confirmCalendarReservation(
        pool,
        config.tenantId,
        {
          ...request,
          optionId: option.id,
          requestId: policy.soloConfirmId,
          authorizeSandboxDispatch: true,
          sandboxCollective: 'solo'
        },
        row.actor,
        feeds,
        {
          previous: row.request_id,
          originalDate,
          digest: row.sandbox_dispatch_digest,
          until: policy.soloUntil,
          provider: policy.provider
        }
      );
    } catch {
      // Lost responses are reconciled by immutable IDs on the next observation.
      console.warn(
        'Collective calendar replacement deferred; check the sandbox queue.'
      );
    }
  }
}
