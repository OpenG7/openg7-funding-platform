import type { CalendarAiContext, CalendarAiOption } from '@openg7/funding-core';

import { recurrenceTimes } from '../publication-automation/policy.js';

import {
  type CalendarDb,
  type CalendarJob,
  CalendarError,
  calendarContext,
  requireCalendar
} from './calendar-job.js';
import {
  calendarDeadline,
  calendarFeedDigest,
  calendarFeedSettings,
  currentCalendarSource
} from './calendar-source.js';
import {
  continuousCalendar,
  continuousOptions
} from './calendar-continuous.js';
import { workshopDigest } from './workshop-source.js';
import {
  emptyCalendarRecurrenceSql,
  sharedCalendarSlotSql
} from './calendar-reservation-policy.js';
import type { PreflightMission } from './contracts.js';
import type { EnabledPreflightConfig } from './config.js';

const MAX_OPTIONS_PER_OBLIGATION = 4;

/** One dossier cannot promise two incompatible passages at the same feed/date. Keep at least one authoritative option per item. */
export function allocateCalendarOptions(
  items: CalendarAiContext['items']
): CalendarAiContext['items'] {
  const owners = new Map<string, string>();
  const key = (option: CalendarAiOption) =>
    option.feedId + '@' + option.startsAt;
  const visit = (id: string, seen: Set<string>): boolean => {
    const item = items.find((i) => i.id === id)!;
    for (const option of item.options) {
      const at = key(option);
      if (seen.has(at)) continue;
      seen.add(at);
      const previous = owners.get(at);
      if (!previous || visit(previous, seen)) {
        owners.set(at, id);
        return true;
      }
    }
    return false;
  };
  for (const item of [...items].sort(
    (a, b) => a.options.length - b.options.length
  ))
    requireCalendar(visit(item.id, new Set()), 'CALENDAR_NO_AVAILABLE_SLOT');
  for (const item of items)
    for (const option of item.options)
      if (!owners.has(key(option))) owners.set(key(option), item.id);
  return items.map((item) => ({
    ...item,
    options: item.options.filter(
      (option) => owners.get(key(option)) === item.id
    )
  }));
}

export async function prepareCalendarRequest(
  db: CalendarDb,
  job: CalendarJob,
  config: EnabledPreflightConfig,
  eligibleSource?: Awaited<ReturnType<typeof currentCalendarSource>>,
  expiredReceipts: ReadonlySet<string> = new Set(),
  reuse?: CalendarJob
): Promise<PreflightMission> {
  const source = eligibleSource ?? (await currentCalendarSource(db, job));
  const feeds = await calendarFeedSettings(db);
  const occupied = (
    await db.query<{ feed_target: string; channel: string; starts_at: Date }>(
      `SELECT feed_target,channel,starts_at FROM publication_slots s WHERE status<>'cancelled' AND starts_at>NOW() AND starts_at<NOW()+INTERVAL '29 days' AND NOT ${emptyCalendarRecurrenceSql()}`
    )
  ).rows;
  const used = (
    await db.query<{ feed_id: string; scheduled_at: Date }>(
      `SELECT feed_id,scheduled_at FROM publication_deliveries WHERE status NOT IN ('cancelled','failed') AND scheduled_at>NOW() AND scheduled_at<NOW()+INTERVAL '29 days'`
    )
  ).rows;
  const items: CalendarAiContext['items'][number][] = [];
  const now = new Date();
  // Independently approved formats on the same feed must leave room for
  // each other's proposals even before the operator reserves either slot.
  const siblingOptions = job.source_basis?.editorialMissionId
    ? (
        await db.query<Pick<CalendarJob, 'payload' | 'plan'>>(
          `SELECT payload,plan FROM calendar_ai_jobs WHERE tenant_id=$1 AND contribution_id=$2
         AND id<>$3 AND state='review_ready' AND provider='cohere' AND simulated=FALSE`,
          [job.tenant_id, job.contribution_id, job.id]
        )
      ).rows.flatMap(({ payload, plan }) => {
        if (!payload || !plan) return [];
        const context = calendarContext(payload);
        return plan.selections.flatMap(
          (s) =>
            context.items
              .find((i) => i.id === s.itemId)
              ?.options.filter(
                (o) =>
                  o.id === s.optionId && Date.parse(o.startsAt) > now.getTime()
              ) ?? []
        );
      })
    : [];
  const calendars = new Map<
    string,
    Awaited<ReturnType<typeof continuousCalendar>>
  >();
  const prior = reuse ?? job;
  const priorContext = prior.payload
    ? calendarContext(prior.payload)
    : undefined;
  const priorSelections = new Map(
    (prior.plan?.selections ?? []).map((selection) => [
      selection.itemId,
      selection.optionId
    ])
  );
  for (const destination of source.destinations.filter(
    (d) => d.destination !== 'website'
  )) {
    const feedId = (destination.target +
      ':' +
      destination.destination) as CalendarAiOption['feedId'];
    const feed = feeds.find((f) => f.id === feedId);
    requireCalendar(feed, 'CALENDAR_FEED_MISSING');
    const fixed = (
      await db.query<{ id: string; starts_at: Date; timezone: string }>(
        `SELECT s.id,s.starts_at,s.timezone FROM sponsor_publication_drafts d LEFT JOIN sponsor_publication_batches b ON b.id=d.batch_id JOIN publication_slots s ON s.id=COALESCE(d.slot_id,b.slot_id) WHERE d.obligation_id=$1 AND s.feed_target=$2 AND s.channel=$3 AND s.status<>'cancelled'`,
        [destination.obligationId, destination.target, destination.destination]
      )
    ).rows;
    requireCalendar(fixed.length <= 1, 'CALENDAR_FIXED_SLOT_AMBIGUOUS');
    const deadline = await calendarDeadline(db, destination.obligationId);
    const replanning = destination.obligationId === job.replan_obligation_id;
    let excluded: string | null = null;
    if (replanning) {
      requireCalendar(!fixed.length, 'CALENDAR_FIXED_SLOT_CANNOT_REPLAN');
      const previousDate = job.replan_excluded_starts_at;
      if (!previousDate)
        throw new CalendarError('CALENDAR_REPLAN_CONTEXT_INVALID');
      excluded = new Date(previousDate).toISOString();
    }
    // A rejected shared lot must not consume one of the available choices.
    const shared = (
      await db.query<{ id: string; starts_at: Date; timezone: string }>(
        `SELECT s.id,s.starts_at,s.timezone FROM publication_slots s WHERE s.feed_target=$1 AND s.channel=$2 AND s.starts_at>NOW() AND s.starts_at<NOW()+INTERVAL '29 days'
       AND ($5::timestamptz IS NULL OR s.starts_at <= $5)
       AND s.starts_at IS DISTINCT FROM $6::timestamptz
       AND ${sharedCalendarSlotSql('$3', '$4', '$8')} ORDER BY s.starts_at,s.id LIMIT $7`,
        [
          destination.target,
          destination.destination,
          destination.publicationFormat ??
            (destination.format === 'individual'
              ? 'individual_text'
              : 'collective_text'),
          job.contribution_id,
          deadline ?? null,
          excluded,
          MAX_OPTIONS_PER_OBLIGATION,
          job.tenant_id
        ]
      )
    ).rows;
    const previousItem = priorContext?.items.find(
      (item) => item.id === destination.obligationId
    );
    const previousOption = previousItem?.options.find(
      (o) => o.id === priorSelections.get(destination.obligationId)
    );
    // Never strand a multi-channel dossier when several short-lived proposals expire together.
    const refreshExpired = previousOption
      ? (previousItem?.cadence || previousOption.id.startsWith('flow-')) &&
        Date.parse(previousOption.startsAt) <= now.getTime()
      : expiredReceipts.has(destination.obligationId);
    // A new editorial revision can retain a still-valid selection. As with
    // replan siblings, keep its original cadence, not a new review clock.
    const keepPrevious =
      !!reuse || (job.replan_obligation_id && !replanning && !refreshExpired);
    const continuous =
      job.requires_confirmation &&
      (feed!.continuousIntervalMinutes ?? 6) > 0 &&
      !fixed.length &&
      !keepPrevious;
    let cadence: CalendarAiContext['items'][number]['cadence'];
    let options: CalendarAiOption[] = fixed.length
      ? fixed.map((s) => ({
          id: 'fixed-' + s.id,
          startsAt: s.starts_at.toISOString(),
          feedId,
          timezone: s.timezone
        }))
      : [
          ...shared.map((s) => ({
            id: 'shared-' + s.id,
            startsAt: s.starts_at.toISOString(),
            feedId,
            timezone: s.timezone
          })),
          ...(continuous ? [] : recurrenceTimes(feed!, now))
            .filter(
              (at) =>
                !occupied.some(
                  (s) =>
                    s.feed_target === destination.target &&
                    s.channel === destination.destination &&
                    s.starts_at.toISOString() === at
                ) &&
                !used.some(
                  (d) =>
                    d.feed_id === feedId && d.scheduled_at.toISOString() === at
                )
            )
            .map((at) => ({
              id: workshopDigest({ feedId, at }).slice(0, 32),
              startsAt: at,
              feedId,
              timezone: feed!.timezone
            }))
        ];
    if (keepPrevious) {
      if (!previousOption || previousOption.feedId !== feedId)
        throw new CalendarError('CALENDAR_REPLAN_CONTEXT_INVALID');
      requireCalendar(
        !fixed.length ||
          (previousOption.id.startsWith('fixed-') &&
            fixed.some(
              (slot) =>
                'fixed-' + slot.id === previousOption.id &&
                slot.starts_at.toISOString() === previousOption.startsAt
            )),
        'CALENDAR_REPLAN_CONTEXT_INVALID'
      );
      options = [previousOption];
      cadence = previousItem?.cadence;
    }
    if (continuous) {
      const calendar =
        calendars.get(feedId) ?? (await continuousCalendar(db, feed!, now));
      calendars.set(feedId, calendar);
      cadence = calendar.cadence;
      const held =
        priorContext?.items.flatMap((item) =>
          item.id === destination.obligationId
            ? []
            : item.options
                .filter(
                  (o) =>
                    o.feedId === feedId &&
                    o.id === priorSelections.get(item.id) &&
                    Date.parse(o.startsAt) > now.getTime()
                )
                .map((o) => Date.parse(o.startsAt))
        ) ?? [];
      for (const slot of siblingOptions)
        if (slot.feedId === feedId) held.push(Date.parse(slot.startsAt));
      if (excluded && Date.parse(excluded) > now.getTime())
        held.push(Date.parse(excluded));
      const near = continuousOptions(
        feed!,
        calendar,
        held,
        MAX_OPTIONS_PER_OBLIGATION
      );
      const sharedOptions = options.filter(
        (o) =>
          o.id.startsWith('shared-') &&
          Date.parse(o.startsAt) <= calendar.end &&
          Date.parse(o.startsAt) >=
            Math.max(
              Date.parse(calendar.cadence.notBefore),
              calendar.cadence.lastPublishedAt
                ? Date.parse(calendar.cadence.lastPublishedAt) +
                    calendar.cadence.intervalMinutes * 60000
                : 0
            ) &&
          !held.some(
            (at) =>
              Math.abs(at - Date.parse(o.startsAt)) <
              calendar.cadence.intervalMinutes * 60000
          )
      );
      // A continuous plan selects its first option. Fill compatible open lots
      // before offering another empty passage on the same destination.
      options = [...sharedOptions, ...near];
    }
    options = options
      .filter(
        (option) =>
          option.startsAt !== excluded &&
          (!deadline || Date.parse(option.startsAt) <= deadline.getTime())
      )
      .slice(0, MAX_OPTIONS_PER_OBLIGATION);
    requireCalendar(
      options.length &&
        options.every((o) => Date.parse(o.startsAt) > Date.now()),
      'CALENDAR_NO_AVAILABLE_SLOT'
    );
    items.push({
      id: destination.obligationId,
      options,
      ...(cadence ? { cadence } : {})
    });
  }
  requireCalendar(
    items.length > 0 && items.length <= 20,
    'CALENDAR_NO_SOCIAL_DESTINATIONS'
  );
  const context: CalendarAiContext = {
    items: allocateCalendarOptions(items)
  };
  return {
    schemaVersion: '1.0',
    missionId: job.remote_mission_id ?? job.id,
    eventId: job.remote_mission_id ?? job.id,
    tenantId: job.tenant_id,
    source: {
      application: 'funding-platform',
      subjectType: 'publication-calendar',
      // Preflight also deduplicates by source, version and workflow.
      subjectId: job.remote_mission_id ?? job.parent_mission_id,
      version: job.source_version
    },
    workflow: { type: 'publication-calendar-preparation-v1', version: '1.0' },
    constraints: {
      humanApprovalRequired: true,
      maxCostUsd: config.maxCostUsd,
      maxAttempts: 3,
      timeoutMs: 30000
    },
    input: {
      calendarContext: context,
      calendarFeedDigest: calendarFeedDigest(feeds),
      sourceSnapshotDigest: workshopDigest(context)
    }
  };
}
