import type {
  CalendarAiObservation,
  CalendarAiJobView
} from '@openg7/funding-core';

import {
  CalendarError,
  calendarContext,
  calendarPlanDigest,
  calendarProvenance,
  type CalendarDb,
  type CalendarJob
} from './calendar-job.js';
import {
  calendarFeedDigest,
  calendarFeedSettings,
  calendarReceipts,
  currentCalendarSource,
  unreservedCalendarSource
} from './calendar-source.js';
import { validateSelectedSlots } from './calendar-plan.js';
import {
  calendarSourceBasis,
  calendarObligationMatches,
  type CalendarSourceBasis
} from './calendar-basis.js';

/** Older relays could reject the entire result when an identical continuous
 * choice was confirmed during inference. Only defer to the actual earlier
 * plan when its receipt proves that race and the remaining choices still pass. */
async function supersededConflict(
  db: CalendarDb,
  job: CalendarJob,
  previous: CalendarJob | undefined,
  source: Awaited<ReturnType<typeof currentCalendarSource>>,
  receipts: Awaited<ReturnType<typeof calendarReceipts>>
) {
  if (
    !job.requires_confirmation ||
    !job.payload ||
    !job.basis_digest ||
    !previous?.requires_confirmation ||
    previous.basis_digest !== job.basis_digest ||
    !previous.payload ||
    !previous.plan ||
    (previous.state !== 'review_ready' && !previous.replan_payload) ||
    previous.payload.input.calendarFeedDigest !==
      job.payload.input.calendarFeedDigest
  )
    return false;
  const { items } = calendarContext(job.payload);
  // The immutable confirmation remains evidence even after a renewal.
  // Compare the original timestamps in PostgreSQL at full precision.
  const concurrent = await db.query<{
    obligation_id: string;
    option_id: string;
  }>(
    `SELECT r.obligation_id,r.option_id FROM calendar_ai_reservations r
     JOIN calendar_ai_jobs failed ON failed.id=$1 AND failed.tenant_id=r.tenant_id
       AND failed.contribution_id=r.contribution_id
     WHERE r.job_id=$2 AND r.created_at BETWEEN failed.created_at AND failed.updated_at`,
    [job.id, previous.id]
  );
  if (
    !concurrent.rows.some((r) =>
      items.some(
        (item) =>
          item.id === r.obligation_id &&
          item.cadence &&
          r.option_id.startsWith('flow-') &&
          item.options[0]?.id === r.option_id
      )
    )
  )
    return false;
  const plan = previous.plan;
  const pending = unreservedCalendarSource(source, receipts);
  if (
    !pending.destinations.every(
      (d) =>
        plan.selections.some((s) => s.itemId === d.obligationId) ||
        receipts.some(
          (r) =>
            r.job_id === previous.id &&
            r.renewable &&
            r.obligation_id === d.obligationId
        )
    )
  )
    return false;
  const feeds = await calendarFeedSettings(db);
  if (calendarFeedDigest(feeds) !== job.payload.input.calendarFeedDigest)
    return false;
  // A replan already in progress exposes no actionable dates until it finishes.
  if (previous.replan_payload) return true;
  try {
    await validateSelectedSlots(
      db,
      previous,
      pending,
      calendarContext(previous.payload),
      previous.plan,
      feeds
    );
    return true;
  } catch (error) {
    if (error instanceof CalendarError) return false;
    throw error;
  }
}

export async function readCalendarAi(
  pool: CalendarDb | null,
  tenantId: string,
  contributionId?: string
): Promise<CalendarAiObservation> {
  if (!pool) return { available: false, jobs: [], partial: false };
  const rows = (
    await pool.query<CalendarJob>(
      `SELECT * FROM calendar_ai_jobs WHERE tenant_id=$1 AND ($2::uuid IS NULL OR contribution_id=$2::uuid) ORDER BY created_at DESC,id LIMIT 21`,
      [tenantId, contributionId ?? null]
    )
  ).rows;
  const receipts = await calendarReceipts(pool, tenantId, [
    ...new Set(rows.map((job) => job.contribution_id))
  ]);
  const sources = new Map<string, CalendarSourceBasis>();
  const superseded = new Set<string>();
  const visible = rows.slice(0, 20);
  // Read prior jobs first so an obsolete source can never serve as fallback.
  const prior = new Map<string, CalendarJob>();
  for (const job of [...visible].reverse()) {
    const previous = prior.get(job.contribution_id);
    prior.set(job.contribution_id, job);
    try {
      const source = await currentCalendarSource(pool, job);
      sources.set(job.id, calendarSourceBasis(source));
      if (
        job.state === 'blocked' &&
        job.error_code === 'CALENDAR_SLOT_CONFLICT' &&
        (await supersededConflict(pool, job, previous, source, receipts))
      )
        superseded.add(job.id);
    } catch (error) {
      if (error instanceof CalendarError) job.state = 'obsolete';
      else throw error;
    }
  }
  return {
    available: true,
    partial: rows.length > 20,
    jobs: visible.map((job) => {
      const basis = sources.get(job.id);
      const reservations = receipts.filter(
        (r) =>
          r.active &&
          calendarObligationMatches(r.source_basis, basis, r.obligation_id)
      );
      const selections =
        job.state === 'review_ready' ? (job.plan?.selections ?? []) : [];
      const payload = job.replan_payload ?? job.payload;
      const context = payload ? calendarContext(payload) : undefined;
      // An import with no remaining work may show existing receipts, but
      // cannot take ownership of their expiry or their replan commands.
      const covered =
        job.state === 'obsolete' &&
        job.error_code === 'CALENDAR_ALREADY_CONFIRMED';
      const ids = new Set(
        covered
          ? []
          : (context?.items.map((i) => i.id) ??
              job.source_basis?.destinations
                .filter((d) => d.destination !== 'website')
                .map((d) => d.obligationId) ??
              [])
      );
      // A replan omits confirmed obligations from the AI input. Their native receipts
      // remain visible even while the replacement is queued or blocked.
      const retained = [
        ...reservations,
        ...receipts.filter(
          (r) =>
            r.renewable &&
            job.state === 'review_ready' &&
            calendarObligationMatches(r.source_basis, basis, r.obligation_id) &&
            !reservations.some(
              (active) => active.obligation_id === r.obligation_id
            )
        )
      ].filter(
        (r) =>
          (r.job_id === job.id || (covered && r.active)) &&
          !selections.some((s) => s.itemId === r.obligation_id)
      );
      for (const r of retained) ids.add(r.obligation_id);
      const receiptView = (r: (typeof receipts)[number]) => ({
        ...(r.sandbox_dispatch_recorded && {
          sandboxDispatchRecorded: true as const
        }),
        provenance: r.provenance ?? { simulated: null },
        slotId: r.slot_id,
        batchId: r.batch_id,
        confirmedAt: r.created_at.toISOString(),
        startsAt: r.starts_at.toISOString()
      });
      return {
        id: job.id,
        contributionId: job.contribution_id,
        parentMissionId:
          job.source_basis?.editorialMissionId ?? job.parent_mission_id,
        ...(job.source_basis?.editorialMissionId && {
          approvalScoped: true as const
        }),
        sourceVersion: job.source_version,
        observedAt: job.updated_at?.toISOString(),
        planDigest:
          job.state === 'review_ready' && job.plan
            ? calendarPlanDigest(job)
            : null,
        requiresConfirmation: job.requires_confirmation === true,
        obligationIds: superseded.has(job.id) ? [] : [...ids],
        ...(job.replan_payload && job.replan_obligation_id
          ? { replanObligationId: job.replan_obligation_id }
          : {}),
        state: superseded.has(job.id)
          ? 'obsolete'
          : (job.state as CalendarAiJobView['state']),
        errorCode: covered || superseded.has(job.id) ? null : job.error_code,
        ...(job.replan_payload
          ? {
              simulated: null,
              provider: null,
              model: null,
              estimatedCostUsd: null
            }
          : calendarProvenance(job)),
        slots: [
          ...selections.map((s) => {
            const receipt = reservations.find(
              (r) => r.obligation_id === s.itemId
            );
            const item = context!.items.find((i) => i.id === s.itemId)!;
            const options = item.options;
            const selected = options.find((o) => o.id === s.optionId)!;
            return {
              ...selected,
              ...(item.cadence || selected.id.startsWith('flow-')
                ? {
                    expired:
                      !receipt && Date.parse(selected.startsAt) <= Date.now()
                  }
                : {}),
              selectionContext:
                options.length === 1
                  ? ('only' as const)
                  : options.every(
                        (o) =>
                          Date.parse(o.startsAt) >=
                          Date.parse(selected.startsAt)
                      )
                    ? ('earliest' as const)
                    : ('other' as const),
              reason: s.reason,
              obligationId: s.itemId,
              canReplan:
                job.requires_confirmation === true &&
                !receipt &&
                !s.optionId.startsWith('fixed-') &&
                !receipts.some(
                  (r) =>
                    r.job_id === job.id &&
                    r.obligation_id === s.itemId &&
                    !r.renewable
                ),
              publicationFormat:
                job.source_basis?.destinations.find(
                  (d) => d.obligationId === s.itemId
                )?.publicationFormat ??
                basis?.destinations.find((d) => d.obligationId === s.itemId)
                  ?.publicationFormat,
              obsolete:
                !!job.source_basis &&
                !calendarObligationMatches(job.source_basis, basis, s.itemId),
              reservation: receipt ? receiptView(receipt) : null
            };
          }),
          ...retained.map((r) => ({
            id: r.option_id,
            obligationId: r.obligation_id,
            feedId: r.feed_id,
            startsAt: r.starts_at.toISOString(),
            timezone: r.timezone,
            reason: '',
            canReplan: r.renewable,
            ...(r.renewable ? { expired: true } : {}),
            publicationFormat: basis?.destinations.find(
              (d) => d.obligationId === r.obligation_id
            )?.publicationFormat,
            reservation: r.renewable ? null : receiptView(r)
          }))
        ]
      };
    })
  };
}

/** Exact dossier observation for private progress. Ambiguous tenant ownership is never aggregated. */
export async function readDossierCalendarAi(
  db: CalendarDb,
  contributionId: string
): Promise<CalendarAiObservation> {
  const tenants = (
    await db.query<{ tenant_id: string }>(
      'SELECT DISTINCT tenant_id FROM calendar_ai_jobs WHERE contribution_id=$1::uuid AND requires_confirmation LIMIT 2',
      [contributionId]
    )
  ).rows;
  if (tenants.length > 1) return { available: false, jobs: [], partial: true };
  if (!tenants[0]) return { available: true, jobs: [], partial: false };
  return readCalendarAi(db, tenants[0].tenant_id, contributionId);
}
