import type {
  EngineRoomSnapshot,
  PublicationFeedId
} from '@openg7/funding-core';

import type {
  DestinationConfigurationSection,
  PreflightConfigurationSection
} from '../engine-configuration-ring/engine-configuration-ring.component.js';
import type { AdminStatusLightTone } from '../admin-ui/admin-status-light.component.js';

import { heartbeatState } from './engine-room-view.js';

export type EngineObservationTone = AdminStatusLightTone;
export type EngineDiagnosticAction =
  | { kind: 'connector-control' }
  | { kind: 'configure'; section: DestinationConfigurationSection }
  | { kind: 'preflight'; section: PreflightConfigurationSection }
  | { kind: 'select'; feedId: PublicationFeedId }
  | {
      kind: 'workspace';
      workspace: 'publications' | 'preflight';
      deliveryId?: string;
      view?: 'desk' | 'proposals' | 'evidence';
    }
  | { kind: 'refresh' };
export interface EngineObservation {
  id:
    | 'configuration'
    | 'verification'
    | 'activation'
    | 'execution'
    | 'connector'
    | 'preparation'
    | 'relay';
  state:
    | 'recorded'
    | 'missing'
    | 'unchecked'
    | 'ready'
    | 'expired'
    | 'error'
    | 'simulated'
    | 'disabled'
    | 'paused'
    | 'enabled'
    | 'unmeasured'
    | 'available'
    | 'notAvailable'
    | 'unavailable'
    | 'recent'
    | 'stale'
    | 'unknown';
  tone: EngineObservationTone;
  at: string | null;
}
export type EngineIssueId =
  | 'workerSignalMissing'
  | 'workerSignalStale'
  | 'workerActivityUnavailable'
  | 'workerCycleError'
  | 'stale'
  | 'unavailable'
  | 'uncertain'
  | 'blocked'
  | 'disabled'
  | 'missing'
  | 'expired'
  | 'connectionError'
  | 'unchecked'
  | 'paused'
  | 'workerOff'
  | 'destination'
  | 'simulation'
  | 'partial'
  | 'review'
  | 'connectorOff'
  | 'relayUnknown'
  | 'relayStale'
  | 'quarantine'
  | 'preflightReview';
export interface EngineDiagnosticIssue {
  id: EngineIssueId;
  tone: EngineObservationTone;
  action: EngineDiagnosticAction;
}
export interface EngineSupervision {
  observations: EngineObservation[];
  issues: EngineDiagnosticIssue[];
  workerActivity?: EngineWorkerActivity | null;
}
export interface EngineWorkerActivity {
  presence: 'recent' | 'stale' | 'unknown' | 'unavailable';
  lastSeenAt: string | null;
  lastCycleStartedAt: string | null;
  lastCycleCompletedAt: string | null;
  lastPausedAt: string | null;
  lastErrorAt: string | null;
  lastErrorCode: 'WORKER_CYCLE_FAILED' | null;
  recovered: boolean;
}

/** Reject malformed/future timestamps as evidence, while retaining the original snapshot elsewhere. */
export function observedTimestamp(
  value: string | null,
  now: number
): string | null {
  const time = value ? Date.parse(value) : NaN;
  return Number.isFinite(time) && time <= now ? value : null;
}

export function publicationWorkerStop(
  snapshot: EngineRoomSnapshot,
  now: number
): 'off' | 'error' | 'unknown' | null {
  if (snapshot.publications.workerEnabled === false) return 'off';
  if (snapshot.publications.workerEnabled !== true) return 'unknown';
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

  return null;
}

/** Presentation of native observations. Never tests a provider or calculates operational health. */
export function engineSupervision(
  snapshot: EngineRoomSnapshot,
  engine: 'publications' | 'preflight',
  feedId: PublicationFeedId | null,
  now: number,
  activeDestinationsOnly = false
): EngineSupervision {
  const issues: EngineDiagnosticIssue[] = [];
  const observations: EngineObservation[] = [];
  const observedAt = observedTimestamp(snapshot.observedAt, now);
  const stale = !observedAt || now - Date.parse(observedAt) > 180_000;
  if (stale)
    issues.push({
      id: 'stale',
      tone: 'attention',
      action: { kind: 'refresh' }
    });
  const add = (observation: EngineObservation): void => {
    observations.push(
      stale ? { ...observation, state: 'stale', tone: 'unknown' } : observation
    );
  };
  if (engine === 'preflight') {
    const preflight = snapshot.preflight;
    const relayAt = observedTimestamp(preflight.lastWorkerSeenAt, now);
    const relay = heartbeatState(relayAt, now);
    add({
      id: 'connector',
      state: !preflight.available
        ? 'unavailable'
        : preflight.connectorEnabled
          ? 'enabled'
          : 'disabled',
      tone: !preflight.available
        ? 'unknown'
        : preflight.connectorEnabled
          ? 'enabled'
          : 'off',
      at: observedAt
    });
    // This field currently reports the presence of Funding's workshop service, not its producer flag.
    add({
      id: 'preparation',
      state: preflight.localPreparationEnabled ? 'available' : 'notAvailable',
      tone: preflight.localPreparationEnabled ? 'attention' : 'unknown',
      at: observedAt
    });
    add({
      id: 'relay',
      state: !preflight.available
        ? 'unavailable'
        : preflight.connectorEnabled
          ? relay
          : 'disabled',
      tone: !preflight.available
        ? 'unknown'
        : !preflight.connectorEnabled
          ? 'off'
          : relay === 'recent'
            ? 'ready'
            : 'attention',
      at: relayAt
    });
    add({ id: 'verification', state: 'unchecked', tone: 'unknown', at: null });
    add({ id: 'execution', state: 'unmeasured', tone: 'unknown', at: null });
    if (!preflight.available)
      issues.push({
        id: 'unavailable',
        tone: 'attention',
        action: { kind: 'refresh' }
      });
    else if (!preflight.connectorEnabled)
      issues.push({
        id: 'connectorOff',
        tone: 'off',
        action: { kind: 'preflight', section: 'connector' }
      });
    else {
      if (relay !== 'recent')
        issues.push({
          id: relay === 'stale' ? 'relayStale' : 'relayUnknown',
          tone: 'attention',
          action: { kind: 'preflight', section: 'relay' }
        });
      if ((preflight.quarantined ?? 0) > 0)
        issues.push({
          id: 'quarantine',
          tone: 'attention',
          action: {
            kind: 'workspace',
            workspace: 'preflight',
            view: 'proposals'
          }
        });
    }
    if (!issues.length)
      issues.push({
        id: 'preflightReview',
        tone: 'configured',
        action: { kind: 'workspace', workspace: 'preflight', view: 'desk' }
      });
    return { observations, issues };
  }

  const publications = snapshot.publications;
  const rawActivity = publications.workerActivity;
  const validTime = (value: string | null) => observedTimestamp(value, now);
  const completedAt = validTime(rawActivity?.lastCycleCompletedAt ?? null);
  const errorAt = validTime(rawActivity?.lastErrorAt ?? null);
  const seenAt = validTime(rawActivity?.lastSeenAt ?? null);
  const workerActivity: EngineWorkerActivity | null = rawActivity
    ? {
        presence: !rawActivity.available
          ? 'unavailable'
          : stale
            ? 'stale'
            : heartbeatState(seenAt, now),
        lastSeenAt: rawActivity.available ? seenAt : null,
        lastCycleStartedAt: rawActivity.available
          ? validTime(rawActivity.lastCycleStartedAt)
          : null,
        lastCycleCompletedAt: rawActivity.available ? completedAt : null,
        lastPausedAt: rawActivity.available
          ? validTime(rawActivity.lastPausedAt)
          : null,
        lastErrorAt: rawActivity.available ? errorAt : null,
        lastErrorCode:
          rawActivity.available &&
          errorAt &&
          rawActivity.lastErrorCode === 'WORKER_CYCLE_FAILED'
            ? 'WORKER_CYCLE_FAILED'
            : null,
        recovered: !!(
          rawActivity.available &&
          completedAt &&
          errorAt &&
          Date.parse(completedAt) > Date.parse(errorAt)
        )
      }
    : null;
  const execution: EngineObservation = {
    id: 'execution',
    state: workerActivity?.presence ?? 'unmeasured',
    tone:
      workerActivity?.presence === 'recent'
        ? 'enabled'
        : workerActivity?.presence === 'stale'
          ? 'attention'
          : 'unknown',
    at: workerActivity?.lastSeenAt ?? null
  };
  if (!publications.available) {
    issues.push({
      id: 'unavailable',
      tone: 'attention',
      action: { kind: 'refresh' }
    });
    return {
      observations: [execution],
      issues,
      workerActivity
    };
  }
  const feed = publications.feeds.find((item) => item.id === feedId);
  const deliveries = publications.deliveries.filter(
    (delivery) => !feedId || delivery.feedId === feedId
  );
  const uncertain = deliveries.find(
    (delivery) => delivery.status === 'uncertain'
  );
  const blocked = deliveries.find((delivery) => delivery.status === 'blocked');
  if (uncertain)
    issues.push({
      id: 'uncertain',
      tone: 'error',
      action: {
        kind: 'workspace',
        workspace: 'publications',
        deliveryId: uncertain.id
      }
    });
  if (blocked)
    issues.push({
      id: 'blocked',
      tone: 'attention',
      action: {
        kind: 'workspace',
        workspace: 'publications',
        deliveryId: blocked.id
      }
    });
  if (feed) {
    const checkedAt = observedTimestamp(feed.checkedAt, now);
    add({
      id: 'configuration',
      state: feed.configured ? 'recorded' : 'missing',
      tone: feed.configured ? 'configured' : 'error',
      at: observedAt
    });
    add({
      id: 'verification',
      state:
        feed.mode === 'disabled'
          ? 'disabled'
          : feed.mode === 'mock'
            ? 'simulated'
            : feed.connection === 'ready' && !checkedAt
              ? 'unchecked'
              : feed.connection,
      tone:
        feed.mode === 'disabled'
          ? 'off'
          : feed.mode === 'mock'
            ? 'configured'
            : feed.configured && feed.connection === 'ready' && checkedAt
              ? 'ready'
              : feed.connection === 'error' || feed.connection === 'expired'
                ? 'error'
                : 'attention',
      at: checkedAt
    });
    add({
      id: 'activation',
      state:
        feed.mode === 'disabled'
          ? 'disabled'
          : feed.paused
            ? 'paused'
            : 'enabled',
      tone: feed.mode === 'disabled' || feed.paused ? 'off' : 'configured',
      at: observedAt
    });
    add(execution);
    if (feed.mode === 'disabled')
      issues.push({
        id: 'disabled',
        tone: 'off',
        action: { kind: 'configure', section: 'access' }
      });
    else if (!feed.configured)
      issues.push({
        id: 'missing',
        tone: 'error',
        action: { kind: 'configure', section: 'access' }
      });
    else if (
      feed.connection !== 'ready' ||
      (!checkedAt && feed.mode === 'live')
    )
      issues.push({
        id:
          feed.connection === 'expired'
            ? 'expired'
            : feed.connection === 'error'
              ? 'connectionError'
              : 'unchecked',
        tone: 'attention',
        action: { kind: 'configure', section: 'access' }
      });
    if (feed.paused && feed.mode !== 'disabled')
      issues.push({
        id: 'paused',
        tone: 'off',
        action: { kind: 'configure', section: 'activation' }
      });
    if (feed.mode === 'mock')
      issues.push({
        id: 'simulation',
        tone: 'configured',
        action: { kind: 'configure', section: 'access' }
      });
  } else {
    add({
      id: 'activation',
      state:
        publications.workerEnabled === null
          ? 'unknown'
          : publications.workerEnabled
            ? 'enabled'
            : 'disabled',
      tone:
        publications.workerEnabled === null
          ? 'unknown'
          : publications.workerEnabled
            ? 'configured'
            : 'off',
      at: observedAt
    });
    add(execution);
    const dependency = publications.feeds.find(
      (item) =>
        (!activeDestinationsOnly || item.mode !== 'disabled') &&
        (item.mode === 'disabled' ||
          !item.configured ||
          item.connection !== 'ready' ||
          item.paused)
    );
    if (dependency)
      issues.push({
        id: 'destination',
        tone: 'attention',
        action: { kind: 'select', feedId: dependency.id }
      });
  }
  if (publications.workerEnabled === false)
    issues.push({
      id: 'workerOff',
      tone: 'off',
      action: { kind: 'workspace', workspace: 'publications' }
    });
  if (publications.partial)
    issues.push({
      id: 'partial',
      tone: 'attention',
      action: { kind: 'workspace', workspace: 'publications' }
    });
  if (publications.workerEnabled === true && workerActivity) {
    const id =
      workerActivity.presence === 'unavailable'
        ? 'workerActivityUnavailable'
        : workerActivity.presence === 'stale'
          ? 'workerSignalStale'
          : workerActivity.presence === 'unknown'
            ? 'workerSignalMissing'
            : workerActivity.lastErrorAt && !workerActivity.recovered
              ? 'workerCycleError'
              : null;
    if (id)
      issues.push({
        id,
        tone: id === 'workerCycleError' ? 'error' : 'attention',
        action: { kind: 'refresh' }
      });
  }
  if (!issues.length)
    issues.push({
      id: 'review',
      tone: 'configured',
      action: { kind: 'workspace', workspace: 'publications' }
    });
  return { observations, issues, workerActivity };
}
