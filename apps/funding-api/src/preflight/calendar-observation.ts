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
import { calendarReceipts, currentCalendarSource } from './calendar-source.js';
import {
  calendarSourceBasis,
  calendarObligationMatches,
  type CalendarSourceBasis
} from './calendar-basis.js';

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
  for (const job of rows) {
    try {
      sources.set(
        job.id,
        calendarSourceBasis(await currentCalendarSource(pool, job))
      );
    } catch (error) {
      if (error instanceof CalendarError) job.state = 'obsolete';
      else throw error;
    }
  }
  return {
    available: true,
    partial: rows.length > 20,
    jobs: rows.slice(0, 20).map((job) => {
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
      const ids = new Set(
        context?.items.map((i) => i.id) ??
          job.source_basis?.destinations
            .filter((d) => d.destination !== 'website')
            .map((d) => d.obligationId) ??
          []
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
          r.job_id === job.id &&
          !selections.some((s) => s.itemId === r.obligation_id)
      );
      for (const r of retained) ids.add(r.obligation_id);
      const receiptView = (r: (typeof receipts)[number]) => ({
        provenance: r.provenance ?? { simulated: null },
        slotId: r.slot_id,
        batchId: r.batch_id,
        confirmedAt: r.created_at.toISOString(),
        startsAt: r.starts_at.toISOString()
      });
      return {
        id: job.id,
        contributionId: job.contribution_id,
        parentMissionId: job.parent_mission_id,
        sourceVersion: job.source_version,
        observedAt: job.updated_at?.toISOString(),
        planDigest:
          job.state === 'review_ready' && job.plan
            ? calendarPlanDigest(job)
            : null,
        requiresConfirmation: job.requires_confirmation === true,
        obligationIds: [...ids],
        ...(job.replan_payload && job.replan_obligation_id
          ? { replanObligationId: job.replan_obligation_id }
          : {}),
        state: job.state as CalendarAiJobView['state'],
        errorCode: job.error_code,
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
