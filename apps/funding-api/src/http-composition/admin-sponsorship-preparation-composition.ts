import type { IncomingMessage } from 'node:http';

import { createConnectorControl } from '../preflight/activation.js';
import { createConnectorControlHttpHandler } from '../preflight/activation-http.js';
import {
  createPreflightRepairHttpHandler,
  repairPreparationConfiguration
} from '../preflight/repair-http.js';
import { PreflightClient } from '../preflight/client.js';
import { createAdminPreparationAssistanceHttpHandler } from '../admin-preparation-assistance.http.js';
import { PreparationAssistanceService } from '../preparation-assistance/service.js';
import { createPreflightHttpHandler } from '../preflight/routes.js';
import { listPreparations, connectorStatus } from '../preflight/repository.js';
import { createPreflightInboxHttpHandler } from '../preflight/inbox-routes.js';
import { createAdminPreflightWorkSessionsHttpHandler } from '../admin-preflight-work-sessions.http.js';
import { AdminPreflightWorkSessionsService } from '../admin-preflight-work-sessions.service.js';
import { createPreflightDeskHttpHandler } from '../preflight/desk-routes.js';
import { PreflightDeskService } from '../preflight/desk.js';
import { createPreflightRehearsalHttpHandler } from '../preflight/rehearsal-routes.js';
import { createPublicationWorkshopHttpHandler } from '../preflight/workshop-routes.js';
import { confirmCalendarReservation } from '../preflight/calendar-confirmation.js';
import { requestCalendarAiReplan } from '../preflight/calendar-ai.js';
import { createAdminSponsorshipConsentHttpHandler } from '../admin-sponsorship-consent.http.js';
import { AdminSponsorshipConsentService } from '../admin-sponsorship-consent.service.js';
import { createSponsorshipCommitmentsHttpHandler } from '../sponsorship-commitments/admin-http.js';
import { createSponsorshipTimingHttpHandler } from '../sponsorship-timing/admin-http.js';
import { insertAdminAuditLog } from '../fund-admin.repository.js';
import { createAdminSponsorshipRecordsHttpHandler } from '../admin-sponsorship-records.http.js';
import {
  allowedSponsorFeedStatuses,
  allowedSponsorshipReviewStatuses,
  listAdminPublicationCandidates,
  listAdminSponsorships
} from '../fund-contributions.repository.js';
import { requestSponsorshipInformation } from '../sponsorship-information.service.js';
import { readSponsorshipInformationRequestReceipt } from '../sponsorship-information-receipts.repository.js';
import {
  getSponsorshipInterventions,
  recordSponsorshipIntervention
} from '../sponsorship-interventions.service.js';
import { updateAdminSponsorshipDetails } from '../admin-sponsorship-details.service.js';
import { getSponsorshipProgress } from '../sponsorship-progress.service.js';
import { isValidUuid } from '../business-helpers/request-validation.js';

import type {
  AdminHttpCompositionContext,
  AdminHttpHandlers,
  HttpHandler
} from './contracts.js';

export interface AdminSponsorshipPreparationBindings {
  readonly connectorControl: ReturnType<typeof createConnectorControl>;
  readonly handleConnectorControl: HttpHandler;
  readonly handlePreflightRepair: HttpHandler;
  readonly handleAdminSponsorshipRecordsRequest: AdminHttpHandlers['handleAdminSponsorshipRecordsRequest'];
}

/** The server launch guard is the authority for the disposable stack. */
export function canUseSandboxPreparation(
  context: AdminHttpCompositionContext,
  request: IncomingMessage
): boolean {
  return (
    context.sandboxFlowEnabled === true &&
    !context.isProduction &&
    (context.adminIdentity
      ? context.adminIdentity.identity(request)?.role === 'owner'
      : context.resolveAdminAuthorization(request)?.source === 'session')
  );
}

/** Bind preflight, preparation and sponsorship-record routes as one route family. */
export function createAdminSponsorshipPreparationComposition(
  context: AdminHttpCompositionContext
): AdminSponsorshipPreparationBindings {
  const {
    dbPool,
    preflightConfig,
    preflightInboxConfig,
    preflightRehearsalConfig,
    publicationWorkshop,
    publicBaseOrigin,
    sponsorshipFollowupTokenTtlDays,
    ensureAdminAccess,
    getAdminAuditActor,
    ensureAdminAuthorization,
    resolveAdminAuthorization,
    readBody,
    writeJson,
    sponsorMediaStorage,
    isProduction,
    adminIdentity,
    publicationAutomation
  } = context;

  const handlePreparationAssistanceRequest =
    createAdminPreparationAssistanceHttpHandler({
      publicBaseOrigin,
      readBody,
      writeJson,
      ensureAdminAccess,
      getAdminAuditActor,
      canOwn: (request) =>
        adminIdentity
          ? adminIdentity.identity(request)?.role === 'owner'
          : Boolean(resolveAdminAuthorization(request)),
      assistance: dbPool ? new PreparationAssistanceService(dbPool) : null
    });

  const handleSponsorshipCommitmentsRequest =
    createSponsorshipCommitmentsHttpHandler({
      publicBaseOrigin,
      pool: dbPool,
      readBody,
      writeJson,
      ensureAdminAccess,
      getAdminAuditActor,
      canOwn: (request) =>
        adminIdentity
          ? adminIdentity.identity(request)?.role === 'owner'
          : Boolean(resolveAdminAuthorization(request))
    });
  const handleSponsorshipTimingRequest = createSponsorshipTimingHttpHandler({
    publicBaseOrigin,
    pool: dbPool,
    readBody,
    writeJson,
    ensureAdminAccess,
    getAdminAuditActor,
    storage: sponsorMediaStorage,
    canOwn: (request) =>
      adminIdentity
        ? adminIdentity.identity(request)?.role === 'owner'
        : Boolean(resolveAdminAuthorization(request))
  });
  const handleExistingAdminSponsorshipRecordsRequest =
    createAdminSponsorshipRecordsHttpHandler({
      publicBaseOrigin,
      ensureAdminAuthorization,
      ensureAdminAccess,
      getAdminAuditActor,
      readBody,
      writeJson,
      isValidUuid,
      allowedSponsorshipReviewStatuses,
      allowedSponsorFeedStatuses,
      listAdminPublicationCandidates: (query) =>
        listAdminPublicationCandidates(dbPool, query),
      listAdminSponsorships: (query) => listAdminSponsorships(dbPool, query),
      getSponsorshipProgress: (id) => getSponsorshipProgress(dbPool, id),
      requestSponsorshipInformation: (input, actor) =>
        requestSponsorshipInformation(dbPool!, input, actor, {
          baseUrl: publicBaseOrigin,
          ttlDays: sponsorshipFollowupTokenTtlDays
        }),
      readSponsorshipInformationRequestReceipt: (input, actor) =>
        readSponsorshipInformationRequestReceipt(dbPool!, input, actor),
      updateAdminSponsorshipDetails: (input, actor) =>
        updateAdminSponsorshipDetails(dbPool!, input, actor),
      getSponsorshipInterventions: (id, before) =>
        getSponsorshipInterventions(dbPool!, id, before),
      recordSponsorshipIntervention: (input, actor) =>
        recordSponsorshipIntervention(dbPool!, input, actor),
      reportFailure: (message, error) => console.error(message, error)
    });

  const connectorControl = createConnectorControl(
    dbPool,
    preflightConfig ?? { enabled: false },
    async () => {
      if (!preflightConfig?.enabled)
        throw new Error('PREFLIGHT_NOT_CONFIGURED');
      await new PreflightClient(preflightConfig).listProposals(1, 1);
    }
  );
  const handleConnectorControl = createConnectorControlHttpHandler({
    publicBaseOrigin,
    ensureAdminAccess,
    readBody,
    writeJson,
    actor: getAdminAuditActor,
    isOwner: (request) =>
      adminIdentity
        ? adminIdentity.identity(request)?.role === 'owner'
        : !isProduction &&
          resolveAdminAuthorization(request)?.source === 'session',
    control: connectorControl
  });
  const handlePreflightRepair = createPreflightRepairHttpHandler(
    {
      publicBaseOrigin,
      ensureAdminAccess,
      readBody,
      writeJson,
      readStatus: () => connectorControl.read(),
      isOwner: (request) =>
        adminIdentity
          ? adminIdentity.identity(request)?.role === 'owner'
          : !isProduction &&
            resolveAdminAuthorization(request)?.source === 'session',
      audit: (request, requestId, result) =>
        insertAdminAuditLog(dbPool, {
          actor: getAdminAuditActor(request),
          action: 'preflight.repair.' + result,
          entityType: 'preflight_repair',
          entityId: null,
          summary: null,
          metadata: { requestId, result }
        })
    },
    repairPreparationConfiguration(
      process.env,
      preflightConfig?.enabled
        ? preflightConfig
        : (preflightInboxConfig?.connection ?? { enabled: false }),
      preflightInboxConfig?.consoleUrl ?? null
    )
  );
  const handlePreflightRequest = createPreflightHttpHandler({
    publicBaseOrigin,
    enabled: () => connectorControl.enabled(),
    ensureAdminAccess,
    writeJson,
    listPreparations: (id) => {
      if (!dbPool || !preflightConfig?.enabled)
        throw new Error('preflight_unavailable');
      return listPreparations(dbPool, id, preflightConfig.tenantId);
    },
    connectorStatus: () => {
      if (!dbPool || !preflightConfig?.enabled)
        throw new Error('preflight_unavailable');
      return connectorStatus(
        dbPool,
        preflightConfig.tenantId,
        preflightConfig.editorialConnector
      );
    }
  });
  const handlePreflightInboxRequest = createPreflightInboxHttpHandler({
    publicBaseOrigin,
    config: preflightInboxConfig ?? {
      connection: { enabled: false },
      consoleUrl: null
    },
    ensureAdminAuthorization,
    writeJson
  });
  const handlePreflightWorkSessionsRequest =
    createAdminPreflightWorkSessionsHttpHandler({
      publicBaseOrigin,
      sandboxWorkshop: (request) =>
        canUseSandboxPreparation(context, request) ? publicationWorkshop : null,
      ensureAdminAccess,
      getAdminAuditActor,
      readBody,
      writeJson,
      workSessions: dbPool
        ? new AdminPreflightWorkSessionsService(dbPool)
        : null
    });
  const handlePreflightDeskRequest = createPreflightDeskHttpHandler({
    publicBaseOrigin,
    ensureAdminAccess,
    writeJson,
    desk: dbPool ? new PreflightDeskService(dbPool) : null
  });
  const handlePreflightRehearsalRequest = createPreflightRehearsalHttpHandler({
    publicBaseOrigin,
    config: preflightRehearsalConfig ?? { enabled: false, consoleUrl: null },
    ensureAdminAuthorization,
    canLaunch: (request) =>
      adminIdentity
        ? ['operator', 'owner'].includes(
            adminIdentity.identity(request)?.role ?? ''
          )
        : Boolean(resolveAdminAuthorization(request)),
    getAdminAuditActor,
    readBody,
    writeJson
  });
  const handlePublicationWorkshopRequest = createPublicationWorkshopHttpHandler(
    {
      publicBaseOrigin,
      canUseSandbox: (request) => canUseSandboxPreparation(context, request),
      confirmCalendar:
        dbPool && preflightConfig?.enabled && publicationAutomation?.feeds
          ? (input, actor) =>
              confirmCalendarReservation(
                dbPool,
                preflightConfig.tenantId,
                input,
                actor,
                (db) => publicationAutomation.feeds!(db)
              )
          : undefined,
      replanCalendar:
        dbPool && preflightConfig?.enabled
          ? (input, actor) =>
              requestCalendarAiReplan(dbPool, preflightConfig, input, actor)
          : undefined,
      service: publicationWorkshop ?? null,
      ensureAdminAuthorization,
      canManage: (request) =>
        adminIdentity
          ? ['operator', 'owner'].includes(
              adminIdentity.identity(request)?.role ?? ''
            )
          : Boolean(resolveAdminAuthorization(request)),
      getAdminAuditActor,
      readBody,
      writeJson
    }
  );
  const handleSponsorshipConsent = createAdminSponsorshipConsentHttpHandler({
    publicBaseOrigin,
    service: dbPool ? new AdminSponsorshipConsentService(dbPool) : null,
    ensureAdminAccess,
    canRecord: (request) =>
      adminIdentity
        ? ['operator', 'owner'].includes(
            adminIdentity.identity(request)?.role ?? ''
          )
        : Boolean(resolveAdminAuthorization(request)),
    getAdminAuditActor,
    readBody,
    writeJson
  });
  const handleAdminSponsorshipRecordsRequest: AdminHttpHandlers['handleAdminSponsorshipRecordsRequest'] =
    async (request, response) =>
      (await handleSponsorshipConsent(request, response)) ||
      (await handlePublicationWorkshopRequest(request, response)) ||
      (await handlePreflightWorkSessionsRequest(request, response)) ||
      (await handlePreflightDeskRequest(request, response)) ||
      (await handlePreflightRehearsalRequest(request, response)) ||
      (await handlePreflightInboxRequest(request, response)) ||
      (await handlePreflightRequest(request, response)) ||
      (await handlePreparationAssistanceRequest(request, response)) ||
      (await handleSponsorshipTimingRequest(request, response)) ||
      (await handleSponsorshipCommitmentsRequest(request, response)) ||
      (await handleExistingAdminSponsorshipRecordsRequest(request, response));

  return {
    connectorControl,
    handleConnectorControl,
    handlePreflightRepair,
    handleAdminSponsorshipRecordsRequest
  };
}
