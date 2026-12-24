import {
  calendarAiObligationState,
  matchesSandboxAi,
  publicationLane,
  type AdminSponsorshipProgress,
  type CalendarAiObligationState,
  type PublicationAutomationState,
  type PublicationDelivery,
  type PublicationWorkshopState,
  type SandboxAiProvider,
  type SponsorshipObligation
} from '@openg7/funding-core';

import { dossierServiceSummary } from './admin-sponsorship-services-summary.js';

/** Only the recorded agreement defines the scope. A feed can occur several times. */
export function sandboxOrder(dossier: AdminSponsorshipProgress | null) {
  if (!dossier || dossier.commitment?.contributionId !== dossier.contributionId)
    return null;
  const summary = dossierServiceSummary(dossier);
  const due = summary.rows.filter(
    ({ obligation }) => obligation.state !== 'adjusted'
  );
  if (
    summary.state !== 'ready' ||
    !due.length ||
    new Set(due.map(({ obligation }) => obligation.id)).size !== due.length ||
    due.some(
      ({ obligation }) =>
        obligation.contributionId !== dossier.contributionId ||
        obligation.commitmentId !== dossier.commitment?.id
    )
  )
    return null;
  const website = due.filter(
    ({ obligation }) => obligation.channel === 'website'
  );
  const social = due
    .filter(
      ({ obligation, evidence }) =>
        obligation.channel !== 'website' && !evidence
    )
    .map(({ obligation }) => obligation)
    .sort(
      (a, b) =>
        Number(publicationLane(a.format) === 'collective') -
        Number(publicationLane(b.format) === 'collective')
    );
  return {
    social,
    website,
    supported: due.every(
      ({ obligation: o }) =>
        o.target === 'openg7' &&
        (o.channel === 'website' ||
          (['facebook', 'linkedin'].includes(o.channel) &&
            (o.format === 'individual_text' || o.format === 'collective_text')))
    )
  };
}

// The API rechecks each active receipt against the current obligation. A later
// workshop revision can supersede the proposal without moving that reservation.
export function matchesSandboxCalendarVersion(
  item: CalendarAiObligationState,
  workshop: PublicationWorkshopState
): boolean {
  const version = item.job?.sourceVersion;
  if (version == null || version === workshop.sourceVersion) return true;
  return (
    workshop.sourceVersion != null &&
    version < workshop.sourceVersion &&
    item.job?.state !== 'obsolete' &&
    !item.slot?.obsolete &&
    (item.job?.approvalScoped === true ||
      (item.state === 'reserved' && !!item.slot?.reservation?.provenance))
  );
}

export function sandboxSlots(
  services: readonly SponsorshipObligation[],
  workshop: PublicationWorkshopState | null,
  provider: SandboxAiProvider
) {
  const result = new Map<string, CalendarAiObligationState>();
  if (!workshop?.calendarAi?.available || workshop.calendarAi.partial)
    return result;
  for (const service of services) {
    const item = calendarAiObligationState(workshop.calendarAi, service.id);
    const { job, slot } = item;
    if (
      (item.state === 'reserved' || item.state === 'ready') &&
      job &&
      slot &&
      workshop.contributionId === service.contributionId &&
      job.contributionId === service.contributionId &&
      matchesSandboxCalendarVersion(item, workshop) &&
      slot.feedId === service.target + ':' + service.channel &&
      slot.publicationFormat === service.format &&
      matchesSandboxAi(provider, slot.reservation?.provenance ?? job)
    )
      result.set(service.id, item);
  }
  return result;
}

export function matchesSandboxDelivery(
  job: PublicationDelivery,
  obligation: SponsorshipObligation,
  reservation: CalendarAiObligationState
): boolean {
  const slot = reservation.slot;
  if (!slot?.reservation || reservation.state !== 'reserved') return false;
  const participants = new Set(job.sponsors.map((s) => s.id));
  return (
    job.kind === 'sponsorship' &&
    job.mode === 'mock' &&
    job.feedId === slot.feedId &&
    job.batchId === slot.reservation.batchId &&
    Date.parse(job.scheduledAt) === Date.parse(slot.reservation.startsAt) &&
    job.publicationFormat === obligation.format &&
    participants.size === job.sponsors.length &&
    participants.has(obligation.contributionId) &&
    (obligation.format === 'individual_text'
      ? participants.size === 1
      : obligation.format === 'collective_text' &&
        participants.size >= (obligation.minimumParticipants ?? 1))
  );
}

/** A batch reservation binds a delivery to a passage even before the next dossier read. */
export function sandboxDeliveries(
  services: readonly SponsorshipObligation[],
  slots: ReadonlyMap<string, CalendarAiObligationState>,
  state: PublicationAutomationState,
  dossier: AdminSponsorshipProgress
) {
  const matched = new Map<string, PublicationDelivery>();
  const used = new Set<string>();
  const waiting = new Set<string>();
  for (const service of services) {
    const item = slots.get(service.id);
    const reservation = item?.slot?.reservation;
    if (!item || !reservation) continue;
    const jobs = state.deliveries.filter(
      (job) => job.batchId === reservation.batchId && job.status !== 'cancelled'
    );
    const linked = dossier.publications.filter(
      (draft) =>
        draft.obligationId === service.id &&
        draft.channel === service.channel &&
        draft.target === service.target &&
        !['cancelled', 'rejected'].includes(draft.status) &&
        !['cancelled', 'rejected'].includes(draft.deliveryStatus ?? '')
    );
    const job = jobs[0];
    if (!job) {
      const entry =
        state.queue?.entries.find(
          (row) =>
            row.sponsorshipId === service.contributionId &&
            row.feedId === item.slot?.feedId &&
            (row.batchId === reservation.batchId ||
              linked.some((draft) => draft.id === row.draftId))
        ) ??
        state.preparationCandidates?.find(
          (row) =>
            row.sponsorshipId === service.contributionId &&
            row.obligationId === service.id
        );
      if (
        !linked.some((draft) => draft.deliveryId) &&
        service.state === 'pending' &&
        service.format === 'collective_text' &&
        (service.minimumParticipants ?? 1) > 1 &&
        (!entry ||
          entry.nextOpportunity?.reason === 'GROUP_PARTICIPANTS_REQUIRED')
      )
        waiting.add(service.id);
      continue;
    }
    if (
      jobs.length !== 1 ||
      used.has(job.id) ||
      linked.some((draft) => draft.deliveryId && draft.deliveryId !== job.id) ||
      !matchesSandboxDelivery(job, service, item) ||
      ['uncertain', 'blocked', 'rejected'].includes(job.status)
    )
      throw new Error('FLOW_UNCERTAIN');
    used.add(job.id);
    matched.set(service.id, job);
  }
  return { matched, waiting };
}
