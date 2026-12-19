import {
  matchesSandboxAi,
  type CalendarAiObligationState,
  type EngineRoomSnapshot,
  type PublicationWorkshopState,
  type SandboxAiProvider
} from '@openg7/funding-core';

import type { PublicationMonitorRow } from '../../models/admin-sponsorship-publication-monitor.js';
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
      (job.sourceVersion != null &&
        job.sourceVersion !== workshop.sourceVersion) ||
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
  now: number
): MotorState {
  const { available, partial, workerEnabled } = snapshot.publications;
  if (!available || partial || workerEnabled === null) return 'unknown';
  if (!workerEnabled) return 'off';
  const social = rows.filter(
    ({ obligation }) => obligation.channel !== 'website'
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
      ({ status, publication, workflow }) =>
        status === 'collective_review' ||
        publication?.status === 'pending_review' ||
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
  if (social.some(({ status }) => status === 'publishing')) return 'running';
  return social.some(
    ({ status }) => status === 'delivered' || status === 'simulated'
  )
    ? 'verified'
    : 'unknown';
}
