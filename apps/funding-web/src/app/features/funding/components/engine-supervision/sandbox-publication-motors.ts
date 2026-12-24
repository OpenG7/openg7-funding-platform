import {
  matchesSandboxAi,
  type CalendarAiObligationState,
  type EngineRoomSnapshot,
  type PublicationDelivery,
  type PublicationWorkshopState,
  type SandboxAiProvider
} from '@openg7/funding-core';

import type { PublicationMonitorRow } from '../../models/admin-sponsorship-publication-monitor.js';
import {
  matchesSandboxCalendarVersion,
  matchesSandboxDelivery
} from '../../models/sandbox-order.js';
import type { PublicationChainMotors } from '../admin-sponsors/admin-publication-chain.component.js';

import { heartbeatState } from './engine-room-view.js';
import { engineSupervision } from './engine-supervision.js';

type MotorState = PublicationChainMotors['calendar'];

export function matchesCalendarProvider(
  provider: SandboxAiProvider,
  passage: CalendarAiObligationState
): boolean {
  const { job, slot, state } = passage;
  if (!job) return false;
  // A replan can change the job's provider while earlier reservations survive.
  if (state === 'reserved')
    return matchesSandboxAi(provider, slot?.reservation?.provenance ?? job);
  if (job.simulated === null && state !== 'ready')
    return !job.provider || job.provider === provider;
  return matchesSandboxAi(provider, job);
}

/** A service signal alone says nothing about the selected sponsorship. */
export function calendarMotorState(
  snapshot: EngineRoomSnapshot,
  workshop: PublicationWorkshopState,
  rows: readonly PublicationMonitorRow[],
  provider: SandboxAiProvider,
  now: number
): MotorState {
  const relay = snapshot.preflight;
  const calendar = workshop.calendarAi;
  if (!relay.available || relay.connection === 'unavailable') return 'unknown';
  if (!relay.connectorEnabled) return 'off';
  if (!calendar?.available || calendar.partial) return 'unknown';

  const passages = rows.flatMap(({ calendar: passage }) => {
    const job = passage?.job;
    if (
      !job ||
      job.contributionId !== workshop.contributionId ||
      !matchesSandboxCalendarVersion(passage, workshop) ||
      passage.state === 'obsolete' ||
      !matchesCalendarProvider(provider, passage)
    )
      return [];
    return [passage];
  });
  if (
    passages.some(
      ({ job }) =>
        job?.errorCode?.startsWith('CALENDAR_PROVIDER_') ||
        job?.errorCode === 'CALENDAR_REMOTE_FAILED'
    )
  )
    return 'error';
  if (passages.some(({ state, job }) => state === 'blocked' || job?.errorCode))
    return 'attention';
  if (heartbeatState(relay.lastWorkerSeenAt, now) !== 'recent')
    return 'unknown';
  if (passages.some(({ state }) => state === 'processing')) return 'running';
  return passages.some(
    ({ state, slot }) => (state === 'ready' || state === 'reserved') && slot
  )
    ? 'verified'
    : 'unknown';
}

export function publicationsMotorState(
  snapshot: EngineRoomSnapshot,
  rows: readonly PublicationMonitorRow[],
  now: number,
  deliveries: ReadonlyMap<string, PublicationDelivery> | null,
  waiting: ReadonlySet<string> = new Set()
): PublicationChainMotors['publications'] {
  const { available, partial, workerEnabled } = snapshot.publications;
  if (!available || partial || workerEnabled === null) return 'unknown';
  if (!workerEnabled) return 'off';
  const social = rows.filter(
    ({ obligation }) =>
      obligation.channel !== 'website' && obligation.state !== 'adjusted'
  );
  if (!social.length) return 'unknown';
  if (
    social.some(
      ({ publication, workflow }) =>
        publication?.deliveryStatus === 'failed' || workflow?.state === 'error'
    )
  )
    return 'error';
  if (
    social.some(
      ({ publication, workflow }) =>
        workflow?.state === 'uncertain' ||
        ['blocked', 'uncertain', 'rejected'].includes(
          publication?.deliveryStatus ?? ''
        )
    )
  )
    return 'attention';

  const { workerActivity: worker } = engineSupervision(
    snapshot,
    'publications',
    null,
    now
  );
  if (worker?.presence !== 'recent') return 'unknown';
  if (worker.lastErrorAt && !worker.recovered) return 'error';
  if (
    worker.lastPausedAt &&
    Date.parse(worker.lastPausedAt) >=
      Math.max(
        Date.parse(worker.lastCycleStartedAt ?? '') || 0,
        Date.parse(worker.lastCycleCompletedAt ?? '') || 0
      )
  )
    return 'off';
  // The guide can receive the delivery before the dossier refresh catches up.
  // Match the exact passage, including the batch for repeated destinations.
  const states = social.map(
    ({ obligation, publication, calendar, status, workflow, evidence }) => {
      if (evidence) return 'completed';
      const candidate = deliveries?.get(obligation.id);
      const job =
        candidate &&
        calendar &&
        publication?.deliveryMode !== 'live' &&
        (!publication?.deliveryId || publication.deliveryId === candidate.id) &&
        matchesSandboxDelivery(candidate, obligation, calendar)
          ? candidate
          : null;
      if (status === 'publishing' || job?.status === 'publishing')
        return 'running';
      if (job?.status === 'published' && job.externalPostId?.trim())
        return 'completed';
      if (status === 'simulated') return 'verified';
      if (
        workflow?.state === 'blocked' ||
        publication?.feedPaused ||
        publication?.workerEnabled === false
      )
        return 'attention';
      if (
        job?.status === 'approved' ||
        (publication?.deliveryId &&
          publication.deliveryMode === 'mock' &&
          publication.deliveryStatus === 'approved' &&
          publication.scheduledAt &&
          !['cancelled', 'rejected'].includes(publication.status))
      )
        return 'scheduled';
      if (job?.status === 'draft' || publication?.deliveryStatus === 'draft')
        return 'awaitingApproval';
      if (waiting.has(obligation.id)) return 'grouping';
      if (
        status === 'collective_review' ||
        publication?.status === 'pending_review'
      )
        return 'attention';
      return 'unknown';
    }
  );
  if (states.includes('running')) return 'running';
  if (states.every((state) => state === 'completed')) return 'completed';
  if (states.includes('scheduled')) return 'scheduled';
  if (states.includes('awaitingApproval')) return 'awaitingApproval';
  if (states.includes('attention')) return 'attention';
  if (states.includes('grouping')) return 'grouping';
  return states.includes('verified') || states.includes('completed')
    ? 'verified'
    : 'unknown';
}
