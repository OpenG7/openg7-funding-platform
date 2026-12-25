import { publicationLane, type PublicationLane } from '@openg7/funding-core';
import type {
  AdminFlowCounters,
  EngineRoomSnapshot,
  PreflightRuntimeStatus,
  PublicationFeed
} from '@openg7/funding-core';

import { engineFeedHealth } from '../../components/engine-supervision/engine-room-view.js';
import { publicationWorkerStop } from '../../components/engine-supervision/engine-supervision.js';

export function publicationLaneViews(
  snapshot: EngineRoomSnapshot | null,
  now: number,
  stale: boolean
) {
  const publications = snapshot?.publications;
  const available = !!publications?.available && !stale;
  const partial =
    publications?.deliveriesPartial ?? publications?.partial ?? false;
  const stop =
    snapshot && available ? publicationWorkerStop(snapshot, now) : 'unknown';
  const unconfigured =
    available &&
    publications.feeds.length > 0 &&
    publications.feeds.every(
      (feed) => feed.mode === 'disabled' || !feed.configured
    );
  const laneView = (lane: PublicationLane) => {
    const collective = lane === 'collective';
    const deliveries =
      available && !partial
        ? publications.deliveries.filter(
            (job) =>
              job.kind === 'sponsorship' &&
              job.status !== 'cancelled' &&
              publicationLane(job.publicationFormat) === lane
          )
        : [];
    const preparation = available ? publications.preparation : undefined;
    const waiting = collective ? preparation?.waitingForGroup : undefined;
    const sources = { preparing: preparation?.[lane], waiting };
    const counts = {
      approval: deliveries.filter((job) => job.status === 'draft').length,
      scheduled: deliveries.filter((job) => job.status === 'approved').length,
      sending: deliveries.filter((job) => job.status === 'publishing').length,
      incidents: deliveries.filter((job) =>
        ['blocked', 'uncertain', 'rejected'].includes(job.status)
      ).length,
      simulated: deliveries.filter(
        (job) => job.status === 'published' && job.mode === 'mock'
      ).length,
      published: deliveries.filter(
        (job) => job.status === 'published' && job.mode === 'live'
      ).length
    };
    function currentPhase() {
      if (!available) return 'unknown';
      if (counts.incidents) return 'incidents';
      if (unconfigured) return 'configuration';
      if (stop === 'off' && publications?.workerEnabled === true)
        return 'starting';
      if (stop === 'off' || stop === 'error') return stop;
      if (counts.sending) return stop ?? 'sending';
      if (counts.scheduled) return 'scheduled';
      if (counts.approval) return 'approval';
      if (waiting) return 'waiting';
      if (sources.preparing) return 'preparing';
      return stop ?? (preparation && !partial ? 'idle' : 'unknown');
    }
    const phase = currentPhase();
    const rotating =
      phase === 'scheduled' &&
      stop === null &&
      deliveries.some(
        (job) =>
          job.status === 'approved' &&
          publications?.feeds.some(
            (feed) =>
              feed.id === job.feedId &&
              feed.configured &&
              !feed.paused &&
              feed.mode === job.mode &&
              feed.connection === 'ready'
          )
      );
    const tone =
      phase === 'starting' ||
      phase === 'configuration' ||
      phase === 'incidents' ||
      phase === 'waiting' ||
      phase === 'approval'
        ? ('attention' as const)
        : phase === 'sending'
          ? ('running' as const)
          : phase === 'off' || phase === 'error'
            ? phase
            : ('unknown' as const);
    return {
      lane,
      id: collective ? ('groups' as const) : ('publications' as const),
      symbol: collective ? 'GR' : 'G7',
      phase,
      tone,
      motor: rotating ? ('verified' as const) : tone,
      available,
      partial,
      counts: Object.entries(
        partial ? sources : { ...sources, ...counts }
      ).filter(([, value]) => value !== undefined),
      waiting
    };
  };
  return [laneView('individual'), laneView('collective')];
}

export type EngineRoomMotorState =
  'off' | 'unknown' | 'attention' | 'error' | 'verified';

export type EngineRoomStatusTone =
  'off' | 'unknown' | 'attention' | 'error' | 'ready' | 'running';

export interface EngineRoomPresentationMessage {
  readonly namespace: 'room' | 'cockpit' | 'publicationHealth';
  readonly key: string;
}

export interface EngineRoomPresentationInput {
  readonly data: EngineRoomSnapshot | null;
  readonly stale: boolean;
  readonly selected: 'publications' | 'preflight';
  readonly selectedFeed: PublicationFeed | null;
  readonly preflightRuntime: PreflightRuntimeStatus | null;
  readonly heartbeat: 'recent' | 'stale' | 'unknown';
}

export interface EngineRoomKpi {
  readonly key:
    'created' | 'qualified' | 'open' | 'overdue' | 'human' | 'platform';
  readonly icon:
    | 'publications'
    | 'check'
    | 'transparency'
    | 'clock'
    | 'sponsors'
    | 'settings';
  readonly value: number | null | undefined;
  readonly tone: 'cyan' | 'green' | 'gold' | 'alert' | 'amber' | 'human';
}

export interface EngineRoomPresentation {
  readonly attention: number;
  readonly publicationState: EngineRoomPresentationMessage;
  readonly preflightState: EngineRoomPresentationMessage;
  readonly inspectionState: EngineRoomPresentationMessage;
  readonly consequence: EngineRoomPresentationMessage;
  readonly feedName: (feed: PublicationFeed) => string;
  readonly motorState: (feed?: PublicationFeed) => EngineRoomMotorState;
  readonly motorTone: (feed?: PublicationFeed) => EngineRoomStatusTone;
  readonly preflightMotorState: 'off' | 'unknown' | 'running';
  readonly inspectionTone: EngineRoomStatusTone;
  readonly relayTone: EngineRoomStatusTone;
  readonly flowTotals: AdminFlowCounters | null;
  readonly kpis: readonly EngineRoomKpi[];
}

const roomMessage = (key: string): EngineRoomPresentationMessage => ({
  namespace: 'room',
  key
});

/** Build the room's status labels and lamps from the same observed snapshot. */
export function engineRoomPresentation(
  input: EngineRoomPresentationInput
): EngineRoomPresentation {
  const publicationData = input.data?.publications;
  const preflightData = input.data?.preflight;
  const flowMeasurement = input.data?.flowMeasurement;
  const flowTotals =
    flowMeasurement?.status === 'available' ? flowMeasurement.totals : null;
  const queue = input.data?.workQueue;
  const attention =
    publicationData?.feeds.filter((feed) => engineFeedHealth(feed) !== 'ready')
      .length ?? 0;
  const publicationState = !publicationData?.available
    ? roomMessage('unknown')
    : publicationData.feeds.some(
          (feed) => feed.mode === 'disabled' || !feed.configured
        )
      ? roomMessage('configurationReview')
      : attention
        ? roomMessage('dependenciesReview')
        : roomMessage(publicationData.workerEnabled ? 'enabled' : 'disabled');
  const preflightState = input.preflightRuntime
    ? {
        namespace: 'cockpit' as const,
        key: 'runtime.' + input.preflightRuntime.state
      }
    : input.stale
      ? roomMessage('staleState')
      : !preflightData?.available
        ? roomMessage('unknown')
        : roomMessage(
            preflightData.connectorEnabled
              ? 'connectorConfigured'
              : preflightData.localPreparationEnabled
                ? 'localPreparation'
                : 'notConnected'
          );
  const inspectionState =
    input.selected === 'preflight'
      ? preflightState
      : input.stale
        ? roomMessage('staleState')
        : input.selectedFeed
          ? {
              namespace: 'publicationHealth' as const,
              key: engineFeedHealth(input.selectedFeed)
            }
          : input.selected === 'publications'
            ? publicationState
            : preflightState;
  const motorState = (feed?: PublicationFeed): EngineRoomMotorState => {
    if (input.stale) return 'unknown';
    if (feed) {
      if (feed.mode === 'disabled') return 'off';
      if (
        !feed.configured ||
        feed.connection === 'error' ||
        feed.connection === 'expired'
      )
        return 'error';
      if (feed.connection !== 'ready') return 'attention';
      // Account readiness is not a measurement of the publishing process.
      return feed.paused || input.data?.publications.workerEnabled === false
        ? 'off'
        : 'unknown';
    }
    return !publicationData?.available
      ? 'unknown'
      : publicationData.workerEnabled === false
        ? 'off'
        : attention
          ? 'attention'
          : 'unknown';
  };
  const motorTone = (feed?: PublicationFeed): EngineRoomStatusTone => {
    const state = motorState(feed);
    return state === 'verified' ? 'ready' : state;
  };
  const preflightMotorState = input.preflightRuntime
    ? input.preflightRuntime.state === 'running'
      ? 'running'
      : input.preflightRuntime.state === 'stopped'
        ? 'off'
        : 'unknown'
    : input.stale ||
        !preflightData?.available ||
        preflightData.connectorEnabled ||
        preflightData.localPreparationEnabled
      ? 'unknown'
      : 'off';
  const relayTone: EngineRoomStatusTone =
    !preflightData?.available || input.stale
      ? 'unknown'
      : !preflightData.connectorEnabled
        ? 'off'
        : input.heartbeat === 'recent'
          ? 'ready'
          : input.heartbeat === 'stale'
            ? 'attention'
            : 'unknown';
  const consequence = (() => {
    if (input.stale) return roomMessage('staleConsequence');
    if (input.selected === 'preflight')
      return roomMessage('preflightAuthority');
    if (!publicationData?.available)
      return roomMessage('publicationsUnavailable');
    if (input.selectedFeed) {
      if (input.selectedFeed.mode === 'disabled')
        return roomMessage('moduleDisabledConsequence');
      if (
        !input.selectedFeed.configured ||
        input.selectedFeed.connection !== 'ready'
      )
        return roomMessage('moduleConnectionConsequence');
      if (input.selectedFeed.paused)
        return roomMessage('modulePausedConsequence');
    }
    if (
      publicationData.feeds.length &&
      publicationData.feeds.every((feed) => feed.mode === 'disabled')
    )
      return roomMessage('allDisabledConsequence');
    if (!publicationData.workerEnabled)
      return roomMessage('workerDisabledConsequence');
    if (!input.selectedFeed && attention)
      return roomMessage('dependenciesConsequence');
    return roomMessage('approvalBoundary');
  })();

  return {
    attention,
    publicationState,
    preflightState,
    inspectionState,
    consequence,
    feedName: (feed) =>
      `${feed.id.endsWith(':facebook') ? 'Facebook' : 'LinkedIn'} · ${feed.id.split(':')[0].toUpperCase()}`,
    motorState,
    motorTone,
    preflightMotorState,
    inspectionTone: input.selectedFeed
      ? motorTone(input.selectedFeed)
      : input.selected === 'preflight'
        ? preflightMotorState
        : motorTone(),
    relayTone,
    flowTotals,
    kpis: [
      {
        key: 'created',
        icon: 'publications',
        value: flowTotals?.entries,
        tone: 'cyan'
      },
      {
        key: 'qualified',
        icon: 'check',
        value: flowTotals?.qualifiedExits,
        tone: 'green'
      },
      {
        key: 'open',
        icon: 'transparency',
        value: flowTotals?.open,
        tone: 'gold'
      },
      {
        key: 'overdue',
        icon: 'clock',
        value: flowTotals?.overdue,
        tone: flowTotals?.overdue ? 'alert' : 'amber'
      },
      {
        key: 'human',
        icon: 'sponsors',
        value: queue?.available ? queue.humanTotal : null,
        tone: 'human'
      },
      {
        key: 'platform',
        icon: 'settings',
        value: queue?.available ? queue.platformTotal : null,
        tone: 'cyan'
      }
    ]
  };
}
