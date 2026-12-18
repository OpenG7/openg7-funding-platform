import type {
  AdminFlowCounters,
  EngineRoomSnapshot,
  PreflightRuntimeStatus,
  PublicationFeed
} from '@openg7/funding-core';

import { engineFeedHealth } from '../../components/engine-supervision/engine-room-view.js';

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
  readonly attention: number;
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
    attention,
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
