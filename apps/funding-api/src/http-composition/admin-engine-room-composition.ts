import type { IncomingMessage } from 'node:http';

import { createAdminEngineRoomHttpHandler } from '../admin-engine-room.http.js';
import { readEngineRoom } from '../admin-engine-room.service.js';
import { readFlowMeasurement } from '../admin-flow-measurement.repository.js';
import { getAdminWorkQueue } from '../admin-work-queue.service.js';
import { readSponsorshipGoldenPath } from '../sponsorship-golden-path.service.js';
import { sandboxFlowSource } from '../sandbox-flow-capability.js';
import { readCalendarAi } from '../preflight/calendar-ai.js';
import { connectorStatus } from '../preflight/repository.js';

import type { AdminHttpCompositionContext, HttpHandler } from './contracts.js';

type EngineRoomContext = Pick<
  AdminHttpCompositionContext,
  | 'sandboxFlowEnabled'
  | 'dbPool'
  | 'preflightConfig'
  | 'publicationWorkshop'
  | 'publicBaseOrigin'
  | 'ensureAdminAccess'
  | 'writeJson'
  | 'adminIdentity'
  | 'resolveAdminAuthorization'
  | 'publicationAutomation'
>;

interface ConnectorControlPort {
  enabled(): Promise<boolean>;
}

/** Bind the engine-room projection and its bounded sandbox-only preview. */
export function createAdminEngineRoomRequest(
  context: EngineRoomContext,
  connectorControl: ConnectorControlPort
): HttpHandler {
  const {
    sandboxFlowEnabled = false,
    dbPool,
    preflightConfig,
    publicationWorkshop,
    publicBaseOrigin,
    ensureAdminAccess,
    writeJson,
    adminIdentity,
    resolveAdminAuthorization,
    publicationAutomation
  } = context;

  return createAdminEngineRoomHttpHandler({
    ...(sandboxFlowEnabled
      ? {
          sandboxFlow: async (
            request: IncomingMessage,
            contributionId?: string
          ) => {
            const state = await publicationAutomation?.state();
            const enabled =
              !!state &&
              state.feeds.length > 0 &&
              state.feeds.every((feed) => feed.mode === 'mock') &&
              publicationWorkshop?.config.enabled === true;
            const owner = adminIdentity
              ? adminIdentity.identity(request)?.role === 'owner'
              : resolveAdminAuthorization(request)?.source === 'session';
            const source =
              contributionId && enabled && owner
                ? await sandboxFlowSource(dbPool, contributionId)
                : null;
            return {
              enabled,
              canRun: enabled && owner && (!contributionId || !!source),
              scenario: 'sponsorship_text_v1' as const,
              amountMinor: source?.amountMinor ?? null,
              currency: 'CAD' as const,
              feeds: ['openg7:facebook', 'openg7:linkedin'] as const,
              ...(contributionId
                ? {
                    reviewCurrent: source?.reviewCurrent === true,
                    approvedTextVersions: source?.approvedTextVersions ?? {}
                  }
                : {})
            };
          }
        }
      : {}),
    publicBaseOrigin,
    ensureAdminAccess,
    writeJson,
    read: async (scope) =>
      readEngineRoom(
        {
          calendarAi: (calendarScope) =>
            preflightConfig?.enabled && !calendarScope.deliveryId
              ? readCalendarAi(
                  dbPool,
                  preflightConfig.tenantId,
                  calendarScope.sponsorshipId
                )
              : Promise.resolve({ available: false, jobs: [], partial: false }),
          publications: publicationAutomation
            ? (filter) => publicationAutomation.state(undefined, filter)
            : null,
          workerActivity: publicationAutomation?.workerActivity?.bind(
            publicationAutomation
          ),
          connectorEnabled: () => connectorControl.enabled(),
          localPreparationEnabled: publicationWorkshop?.config.enabled === true,
          preparationTransport: !publicationWorkshop?.config.enabled
            ? 'disabled'
            : publicationWorkshop.config.editorialConnector
              ? 'connector'
              : 'standalone',
          goldenPath: (id) => readSponsorshipGoldenPath(dbPool, id),
          flowMeasurement: (measurementScope) =>
            readFlowMeasurement(dbPool, measurementScope),
          workQueue: (queueScope) =>
            getAdminWorkQueue(dbPool, {
              ...queueScope,
              overview: true,
              pageSize: 10
            }),
          connector: async () => {
            if (!dbPool || !preflightConfig?.enabled)
              throw new Error('PREFLIGHT_UNAVAILABLE');
            return connectorStatus(
              dbPool,
              preflightConfig.tenantId,
              preflightConfig.editorialConnector
            );
          }
        },
        scope
      )
  });
}
