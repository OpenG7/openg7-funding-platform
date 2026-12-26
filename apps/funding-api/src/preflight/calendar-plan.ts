import { isDeepStrictEqual } from 'node:util';

import type {
  CalendarAiContext,
  CalendarAiPlan,
  PublicationFeedSettings
} from '@openg7/funding-core';

import {
  continuousCalendar,
  continuousTimeAvailable
} from './calendar-continuous.js';
import {
  type CalendarDb,
  type CalendarJob,
  calendarContext,
  requireCalendar
} from './calendar-job.js';
import {
  calendarDeadline,
  type currentCalendarSource
} from './calendar-source.js';
import {
  emptyCalendarRecurrenceSql,
  sharedCalendarSlotSql
} from './calendar-reservation-policy.js';
import { parseValidatedPreparation } from './result-import.js';
import type { PreflightMission } from './contracts.js';
import type { PreflightTransport } from './worker.js';

export function validateCalendarPlan(
  raw: unknown,
  context: CalendarAiContext
): CalendarAiPlan {
  requireCalendar(
    !!raw && typeof raw === 'object' && !Array.isArray(raw),
    'CALENDAR_OUTPUT_INVALID'
  );
  const selections = (raw as CalendarAiPlan).selections;
  requireCalendar(
    Object.keys(raw as object).length === 1 &&
      Array.isArray(selections) &&
      selections.length === context.items.length,
    'CALENDAR_OUTPUT_INVALID'
  );
  const seen = new Set<string>();
  for (const choice of selections) {
    requireCalendar(
      choice &&
        Object.keys(choice).length === 3 &&
        typeof choice.itemId === 'string' &&
        !seen.has(choice.itemId) &&
        typeof choice.reason === 'string' &&
        choice.reason.length > 0 &&
        choice.reason.length <= 500,
      'CALENDAR_OUTPUT_INVALID'
    );
    requireCalendar(
      context.items.some(
        (item) =>
          item.id === choice.itemId &&
          (!item.cadence || item.options[0]?.id === choice.optionId) &&
          item.options.some((option) => option.id === choice.optionId)
      ),
      'CALENDAR_OPTION_NOT_ALLOWED'
    );
    seen.add(choice.itemId);
  }
  return {
    selections: selections.map((s) => ({
      itemId: s.itemId,
      optionId: s.optionId,
      reason: s.reason
    }))
  };
}

export async function readCalendarResult(
  client: PreflightTransport,
  job: CalendarJob,
  payload: PreflightMission
) {
  const remoteMissionId = job.remote_mission_id ?? job.id;
  const detail = await client.getMission(remoteMissionId);
  requireCalendar(
    isDeepStrictEqual(detail.mission.input, payload.input) &&
      detail.mission.id === remoteMissionId &&
      payload.missionId === remoteMissionId &&
      detail.mission.workflow.type === 'publication-calendar-preparation-v1',
    'CALENDAR_RESPONSE_MISMATCH'
  );
  requireCalendar(
    detail.mission.status !== 'waiting_input',
    'CALENDAR_REMOTE_NEEDS_INPUT'
  );
  requireCalendar(
    !['failed', 'cancelled', 'superseded'].includes(detail.mission.status),
    detail.mission.status === 'failed' && detail.mission.errorCode
      ? `CALENDAR_${detail.mission.errorCode.toUpperCase()}`
      : 'CALENDAR_REMOTE_FAILED'
  );
  const preparation = parseValidatedPreparation(detail, {
    tenantId: job.tenant_id,
    subjectType: 'publication-calendar',
    allowCompleted: true,
    subjectId: payload.source.subjectId,
    sourceVersion: job.source_version,
    sourceHash: payload.input.sourceSnapshotDigest as string
  });
  if (!preparation) return null;
  const plan = validateCalendarPlan(
    JSON.parse(preparation.body),
    calendarContext(payload)
  );
  return { plan, provenance: preparation.provenance };
}

/** Recheck the selected options inside the final transaction, after the remote call. */
export async function validateSelectedSlots(
  db: CalendarDb,
  job: CalendarJob,
  current: Awaited<ReturnType<typeof currentCalendarSource>>,
  context: CalendarAiContext,
  plan: CalendarAiPlan,
  feeds: readonly PublicationFeedSettings[]
) {
  const calendars = new Map<
    string,
    Awaited<ReturnType<typeof continuousCalendar>>
  >();
  for (const selection of plan.selections) {
    if (!current.destinations.some((d) => d.obligationId === selection.itemId))
      continue;
    const item = context.items.find((i) => i.id === selection.itemId)!;
    const option = item.options.find((o) => o.id === selection.optionId)!;
    // Keep a late initial result available for explicit replanning. Never
    // overwrite a reviewed plan with an expired replacement or reserve it.
    if (
      !job.replan_request_id &&
      job.requires_confirmation &&
      item.cadence &&
      Date.parse(option.startsAt) <= Date.now()
    )
      continue;
    requireCalendar(
      Date.parse(option.startsAt) > Date.now(),
      'CALENDAR_DATE_EXPIRED'
    );
    const deadline = await calendarDeadline(db, selection.itemId);
    requireCalendar(
      !deadline || Date.parse(option.startsAt) <= deadline.getTime(),
      'CALENDAR_DEADLINE_CHANGED'
    );
    if (option.id.startsWith('flow-')) {
      const feed = feeds.find((f) => f.id === option.feedId);
      requireCalendar(feed, 'CALENDAR_FEED_MISSING');
      const calendar =
        calendars.get(option.feedId) ??
        (await continuousCalendar(db, feed!, new Date()));
      calendars.set(option.feedId, calendar);
      if (continuousTimeAvailable(calendar, option.startsAt)) continue;
      // A concurrent confirmation may have opened the same collective lot.
      const route = current.destinations.find(
        (d) => d.obligationId === selection.itemId
      )!;
      const compatible = await db.query(
        `SELECT s.id FROM publication_slots s WHERE s.starts_at=$1::timestamptz
         AND s.feed_target=$2 AND s.channel=$3 AND ${sharedCalendarSlotSql('$4', '$5', '$6')}`,
        [
          option.startsAt,
          route.target,
          route.destination,
          route.publicationFormat ?? 'collective_text',
          job.contribution_id,
          job.tenant_id
        ]
      );
      requireCalendar(compatible.rowCount, 'CALENDAR_SLOT_CONFLICT');
    } else if (option.id.startsWith('fixed-')) {
      const same = await db.query(
        `SELECT s.id FROM sponsor_publication_drafts d LEFT JOIN sponsor_publication_batches b ON b.id=d.batch_id JOIN publication_slots s ON s.id=COALESCE(d.slot_id,b.slot_id) WHERE s.id=$1::uuid AND s.starts_at=$2::timestamptz AND s.status<>'cancelled' AND d.obligation_id=$3::uuid`,
        [option.id.slice(6), option.startsAt, selection.itemId]
      );
      requireCalendar(same.rowCount, 'CALENDAR_FIXED_SLOT_CHANGED');
    } else if (option.id.startsWith('shared-')) {
      const destination = current.destinations.find(
        (d) => d.obligationId === selection.itemId
      )!;
      const shared = await db.query(
        `SELECT s.id FROM publication_slots s WHERE s.id=$1::uuid AND s.starts_at=$2::timestamptz AND s.feed_target=$3 AND s.channel=$4 AND ${sharedCalendarSlotSql('$5', '$6', '$7')}`,
        [
          option.id.slice(7),
          option.startsAt,
          destination.target,
          destination.destination,
          destination.publicationFormat ?? 'collective_text',
          job.contribution_id,
          job.tenant_id
        ]
      );
      requireCalendar(shared.rowCount, 'CALENDAR_SLOT_CONFLICT');
    } else {
      const occupied = await db.query(
        `SELECT id FROM publication_slots s WHERE feed_target=split_part($1,':',1) AND channel=split_part($1,':',2) AND starts_at=$2::timestamptz AND status<>'cancelled' AND NOT ${emptyCalendarRecurrenceSql()} UNION ALL SELECT id FROM publication_deliveries WHERE feed_id=$1 AND scheduled_at=$2::timestamptz AND status NOT IN ('cancelled','failed')`,
        [option.feedId, option.startsAt]
      );
      requireCalendar(!occupied.rowCount, 'CALENDAR_SLOT_CONFLICT');
    }
  }
}
