import type {
  EngineRoomScope,
  EngineRoomSnapshot,
  SponsorshipGoldenPathObservation,
  PublicationAutomationState
} from '@openg7/funding-core';

import { publicationLane } from '../../../packages/funding-core/src/index.js';

export interface EngineRoomReadPorts {
  readonly calendarAi?: (
    scope: EngineRoomScope
  ) => Promise<import('@openg7/funding-core').CalendarAiObservation>;
  readonly workerActivity?: () => Promise<
    import('@openg7/funding-core').PublicationWorkerActivity
  >;
  readonly flowMeasurement?: (
    scope: EngineRoomScope
  ) => Promise<import('@openg7/funding-core').AdminFlowMeasurement>;
  readonly workQueue?: (
    scope: EngineRoomScope
  ) => Promise<import('@openg7/funding-core').AdminWorkQueueResponse>;
  readonly goldenPath?: (
    id: string
  ) => Promise<SponsorshipGoldenPathObservation>;
  readonly publications:
    ((scope: EngineRoomScope) => Promise<PublicationAutomationState>) | null;
  readonly connectorEnabled: boolean | (() => Promise<boolean>);
  readonly localPreparationEnabled: boolean;
  readonly preparationTransport?: 'connector' | 'standalone' | 'disabled';
  readonly connector: () => Promise<{
    lastWorkerSeenAt: string | null;
    pending: number;
    quarantined: number;
    quarantinedImports: number;
  }>;
}

/** Aggregates existing owner reads; no external check, command or environment access. */
export async function readEngineRoom(
  ports: EngineRoomReadPorts,
  inputScope: EngineRoomScope,
  now: () => Date = () => new Date()
): Promise<EngineRoomSnapshot> {
  const scope: EngineRoomScope = {
    ...(inputScope.sponsorshipId
      ? { sponsorshipId: inputScope.sponsorshipId.toLowerCase() }
      : {}),
    ...(inputScope.deliveryId
      ? { deliveryId: inputScope.deliveryId.toLowerCase() }
      : {})
  };
  const observedAt = now().toISOString();
  const setting = Promise.resolve().then(() =>
    typeof ports.connectorEnabled === 'function'
      ? ports.connectorEnabled()
      : ports.connectorEnabled
  );
  const [
    publication,
    activation,
    connector,
    goldenPath,
    workQueue,
    flowMeasurement,
    activity,
    calendarAi
  ] = await Promise.allSettled([
    ports.publications
      ? ports.publications(scope)
      : Promise.reject(new Error('UNAVAILABLE')),
    setting,
    setting.then((enabled) => (enabled ? ports.connector() : null)),
    scope.sponsorshipId && !scope.deliveryId && ports.goldenPath
      ? ports.goldenPath(scope.sponsorshipId)
      : Promise.resolve(null),
    ports.workQueue ? ports.workQueue(scope) : Promise.resolve(null),
    ports.flowMeasurement
      ? ports.flowMeasurement(scope)
      : Promise.resolve(null),
    ports.workerActivity ? ports.workerActivity() : Promise.resolve(null),
    ports.calendarAi ? ports.calendarAi(scope) : Promise.resolve(null)
  ]);
  const data = publication.status === 'fulfilled' ? publication.value : null;
  const scoped = !!(scope.sponsorshipId || scope.deliveryId);
  // Retain only records matching the explicit scope, even if an upstream read widens.
  const deliveries =
    data?.deliveries.filter(
      (item) =>
        (!scope.deliveryId || item.id.toLowerCase() === scope.deliveryId) &&
        (!scope.sponsorshipId ||
          item.sponsors.some((s) => s.id.toLowerCase() === scope.sponsorshipId))
    ) ?? [];
  const feedIds = new Set(deliveries.map((item) => item.feedId));
  const lanes = data?.queue?.lanes;
  const preparation =
    lanes &&
    !scope.deliveryId &&
    (lanes.sponsorshipId?.toLowerCase() ?? null) ===
      (scope.sponsorshipId ?? null)
      ? {
          individual: lanes.individual,
          collective: lanes.collective,
          waitingForGroup: lanes.waitingForGroup
        }
      : null;
  for (const item of data?.queue?.entries ?? [])
    if (
      scope.sponsorshipId &&
      item.sponsorshipId.toLowerCase() === scope.sponsorshipId &&
      !scope.deliveryId
    )
      feedIds.add(item.feedId);
  for (const item of data?.preparationCandidates ?? [])
    if (
      scope.sponsorshipId &&
      item.sponsorshipId.toLowerCase() === scope.sponsorshipId &&
      !scope.deliveryId
    ) {
      feedIds.add(item.feedId);
      const lane = publicationLane(item.publicationFormat);
      if (preparation && lane) {
        preparation[lane]++;
        if (
          lane === 'collective' &&
          item.nextOpportunity.reason === 'GROUP_PARTICIPANTS_REQUIRED'
        )
          preparation.waitingForGroup++;
      }
    }
  const status = connector.status === 'fulfilled' ? connector.value : null;
  const connectorEnabled =
    activation.status === 'fulfilled' && activation.value;
  return {
    observedAt,
    scope,
    ...(ports.calendarAi
      ? {
          calendarAi:
            calendarAi.status === 'fulfilled' && calendarAi.value
              ? calendarAi.value
              : { available: false, jobs: [], partial: false }
        }
      : {}),
    flowMeasurement:
      flowMeasurement.status === 'fulfilled' ? flowMeasurement.value : null,
    workQueue: workQueue.status === 'fulfilled' ? workQueue.value : null,
    goldenPath:
      goldenPath.status === 'fulfilled'
        ? goldenPath.value
        : { status: 'unavailable', path: null },
    publications: {
      available: data !== null,
      workerEnabled: data?.workerEnabled ?? null,
      workerActivity:
        activity.status === 'fulfilled'
          ? activity.value
          : {
              available: false,
              lastSeenAt: null,
              lastCycleStartedAt: null,
              lastCycleCompletedAt: null,
              lastPausedAt: null,
              lastErrorAt: null,
              lastErrorCode: null
            },
      feeds:
        data?.feeds.filter((feed) => !scoped || feedIds.has(feed.id)) ?? [],
      deliveries,
      ...(preparation ? { preparation } : {}),
      deliveriesPartial: data !== null && data.deliveries.length >= 200,
      partial:
        data !== null &&
        (data.deliveries.length >= 200 || !!data.queue?.hasMore)
    },
    preflight: {
      connectorEnabled,
      localPreparationEnabled: ports.localPreparationEnabled,
      ...(ports.preparationTransport
        ? { preparationTransport: ports.preparationTransport }
        : {}),
      available:
        activation.status === 'fulfilled' &&
        (!connectorEnabled || status !== null),
      connection:
        activation.status === 'rejected'
          ? 'unavailable'
          : !connectorEnabled
            ? 'disabled'
            : status
              ? 'not_verified'
              : 'unavailable',
      lastWorkerSeenAt: status?.lastWorkerSeenAt ?? null,
      pending: status?.pending ?? null,
      quarantined: status
        ? status.quarantined + status.quarantinedImports
        : null
    }
  };
}
