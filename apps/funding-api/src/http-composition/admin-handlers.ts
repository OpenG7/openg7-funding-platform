import { createConnectorControl } from '../preflight/activation.js';
import { sandboxSourceReview } from '../sandbox-flow-capability.js';
import { SandboxFixtureService } from '../sandbox-fixture.service.js';
import { createSandboxFixtureHttpHandler } from '../sandbox-fixture.http.js';
import { createConnectorControlHttpHandler } from '../preflight/activation-http.js';
import {
  createPreflightRepairHttpHandler,
  repairPreparationConfiguration
} from '../preflight/repair-http.js';
import { PreflightClient } from '../preflight/client.js';
import { readFlowMeasurement } from '../admin-flow-measurement.repository.js';
import { reconcileEmailDelivery } from '../email-delivery-reconciliation.repository.js';
import { createAdminAccountingHttpHandler } from '../admin-accounting.http.js';
import { createAdminModerationHttpHandler } from '../moderation/admin-http.js';
import { createSponsorMediaUsageHttpHandler } from '../sponsor-media-usage.http.js';
import { getSponsorMediaPreference } from '../sponsor-media-usage.repository.js';
import { createAdminAuditHttpHandler } from '../admin-audit.http.js';
import { createAdminBackupsHttpHandler } from '../admin-backups.http.js';
import { createAdminContributionActivityHttpHandler } from '../admin-contribution-activity.http.js';
import { createAdminSessionHttpHandler } from '../admin-session.http.js';
import { createAdminSetupHttpHandler } from '../admin-setup.http.js';
import { createAdminSponsorshipAccessHttpHandler } from '../admin-sponsorship-access.http.js';
import { createAdminSponsorshipRefundHttpHandler } from '../admin-sponsorship-refund.http.js';
import { createAdminStripeBackfillHttpHandler } from '../admin-stripe-backfill.http.js';
import { createAdminAssistantHttpHandler } from '../admin-assistant.http.js';
import { buildAdminAssistantSummary } from '../admin-assistant/attention.service.js';
import { getAdminAssistantContext } from '../admin-assistant/context.service.js';
import { runAdminAssistantQuery } from '../admin-assistant/orchestrator.js';
import { prepareAdminAssistantDraft } from '../admin-assistant/preparation.service.js';
import { getCockpitActivity } from '../admin-cockpit/activity.js';
import { getCockpitMetrics } from '../admin-cockpit/metrics.js';
import { getCockpitJourneys } from '../admin-cockpit/journeys.js';
import {
  ContributionExportError,
  exportAdminContributions
} from '../admin-contributions-export.service.js';
import { createAdminContributionsHttpHandler } from '../admin-contributions.http.js';
import {
  DocumentResendConflict,
  queueAdminDocumentResend
} from '../admin-document-resend.service.js';
import { createAdminDocumentsHttpHandler } from '../admin-documents.http.js';
import { readAdminDocumentResendReceipt } from '../admin-document-resend-receipts.repository.js';
import { readAdminExpenseCreateReceipt } from '../expense-creation-receipts.repository.js';
import { createAdminEmailHttpHandler } from '../admin-email.http.js';
import { createAdminInsightsHttpHandler } from '../admin-insights.http.js';
import { createAdminPilotageHttpHandler } from '../admin-pilotage.http.js';
import { createAdminEngineRoomHttpHandler } from '../admin-engine-room.http.js';
import { createPreflightRuntimeHttpHandler } from '../preflight-runtime.http.js';
import { readCalendarAi } from '../preflight/calendar-ai.js';
import { readEngineRoom } from '../admin-engine-room.service.js';
import { readSponsorshipGoldenPath } from '../sponsorship-golden-path.service.js';
import { createAdminAutomaticRunsHttpHandler } from '../admin-automatic-runs.http.js';
import { AdminAutomaticRunsService } from '../admin-automatic-runs.service.js';
import { AdminPreparationService } from '../admin-preparation.service.js';
import { createPreflightHttpHandler } from '../preflight/routes.js';
import { listPreparations, connectorStatus } from '../preflight/repository.js';
import { createAdminCampaignsHttpHandler } from '../admin-campaigns.http.js';
import { AdminCampaignsService } from '../admin-campaigns.service.js';
import { createAdminPreparationAssistanceHttpHandler } from '../admin-preparation-assistance.http.js';
import { PreparationAssistanceService } from '../preparation-assistance/service.js';
import { PilotError } from '../admin-pilotage.service.js';
import { createAdminPublicationAutomationHttpHandler } from '../admin-publication-automation.http.js';
import { createAdminPublicationBatchesHttpHandler } from '../admin-publication-batches.http.js';
import { createAdminPublicationDraftsHttpHandler } from '../admin-publication-drafts.http.js';
import { reservePublicationSeries } from '../publication-series.repository.js';
import { createAdminPublicationSlotsHttpHandler } from '../admin-publication-slots.http.js';
import { parseAdminSearch, searchAdmin } from '../admin-search.service.js';
import { createAdminSponsorshipDecisionsHttpHandler } from '../admin-sponsorship-decisions.http.js';
import { updateAdminSponsorshipDetails } from '../admin-sponsorship-details.service.js';
import { createAdminSponsorshipMediaHttpHandler } from '../admin-sponsorship-media.http.js';
import { createSponsorMediaWorkspaceHttpHandler } from '../sponsor-media-workspace/http.js';
import { SponsorMediaWorkspaceService } from '../sponsor-media-workspace/service.js';
import { createSponsorMediaAnalysisHttpHandler } from '../sponsor-media-analysis.http.js';
import { SponsorMediaAnalysisService } from '../sponsor-media-analysis/service.js';
import { createSponsorMediaUploadHttpHandler } from '../sponsor-media-upload.http.js';
import { SponsorMediaUploadService } from '../sponsor-media-upload.service.js';
import {
  createSponsorMediaExportHttpHandler,
  SponsorMediaExportService
} from '../sponsor-media-workspace/export.js';
import { createAdminSponsorshipRecordsHttpHandler } from '../admin-sponsorship-records.http.js';
import { createPreflightInboxHttpHandler } from '../preflight/inbox-routes.js';
import { createPreflightDeskHttpHandler } from '../preflight/desk-routes.js';
import { PreflightDeskService } from '../preflight/desk.js';
import { AdminPreflightWorkSessionsService } from '../admin-preflight-work-sessions.service.js';
import { AdminSponsorshipConsentService } from '../admin-sponsorship-consent.service.js';
import { createAdminSponsorshipConsentHttpHandler } from '../admin-sponsorship-consent.http.js';
import { createAdminPreflightWorkSessionsHttpHandler } from '../admin-preflight-work-sessions.http.js';
import { createPreflightRehearsalHttpHandler } from '../preflight/rehearsal-routes.js';
import { createPublicationWorkshopHttpHandler } from '../preflight/workshop-routes.js';
import { confirmCalendarReservation } from '../preflight/calendar-confirmation.js';
import { createSponsorshipCommitmentsHttpHandler } from '../sponsorship-commitments/admin-http.js';
import { createSponsorshipTimingHttpHandler } from '../sponsorship-timing/admin-http.js';
import { AdminStripeBackfillError } from '../admin-stripe-backfill.service.js';
import {
  getAdminStripeEvent,
  validStripeEventId
} from '../admin-stripe-event.service.js';
import {
  getAdminWorkQueue,
  parseWorkQueueQuery
} from '../admin-work-queue.service.js';
import {
  BackupError,
  backupStatus,
  isBackupId,
  requestBackup
} from '../database-backup/service.js';
import {
  EmailConfigurationTestError,
  getAdminEmailQueueMessageById,
  getEmailConfigurationTest,
  isEmailTestRequestId,
  listAdminEmailQueue,
  queueEmailConfigurationTest,
  queuePublicationBatchFullNotification,
  queueSponsorshipCreditNoteEmail,
  queueSponsorshipRefundEmail,
  queueSponsorshipRejectionEmail
} from '../email-notification.service.js';
import { retryAdminEmailWithAudit } from '../admin-email-retry.service.js';
import {
  AdminExpenseValidationError,
  allowedAdminExpenseStatuses,
  allowedPublicationDraftStatuses,
  assignBatchToPublicationSlot,
  assignDraftToPublicationBatch,
  assignDraftToPublicationSlot,
  cancelAdminPublicationBatch,
  cancelAdminPublicationSlot,
  createAdminExpense,
  createAdminPublicationBatch,
  createAdminPublicationDraft,
  createAdminPublicationSlot,
  getPublicationBatchById,
  insertAdminAuditLog,
  listAdminAuditLog,
  listAdminExpenses,
  listAdminPublicationBatches,
  listAdminPublicationDrafts,
  listAdminPublicationSlots,
  listAdminSocialPublicationJobs,
  publishAdminPublicationBatch,
  publishAdminPublicationSlot,
  scheduleAdminPublicationBatch,
  unassignDraftFromPublicationBatch,
  updateAdminExpense,
  updateAdminPublicationDraft,
  updateAdminPublicationSlot
} from '../fund-admin.repository.js';
import {
  allowedSponsorFeedChannels,
  allowedSponsorFeedStatuses,
  allowedSponsorshipReviewStatuses,
  clearSponsorshipLogoUrl,
  getAdminDashboard,
  getAdminSponsorshipById,
  getAdminSponsorshipLogoUrl,
  getSponsorshipRefundTarget,
  listAdminContributions,
  listAdminSponsorships,
  updateContributionStatusByPaymentIntent,
  updateSponsorshipLogoUrl,
  updateSponsorshipPublication,
  updateSponsorshipRefundWorkflowStatus,
  updateSponsorshipReview
} from '../fund-contributions.repository.js';
import { getPublicTransparencySummary } from '../fund-transparency.repository.js';
import { PublicationAutomationError } from '../publication-automation/policy.js';
import { getTransactionalEmailConfigStatus } from '../services/email/index.js';
import {
  deleteSponsorMediaAsset,
  getSponsorMediaStorageRecord,
  listSponsorMediaAssets,
  updateSponsorMediaMetadata,
  reviewSponsorMediaAsset
} from '../sponsor-media.repository.js';
import {
  getSponsorshipAccessRecipient,
  issueSponsorshipAccess,
  normalizeRecoveryEmail,
  SponsorshipAccessError
} from '../sponsorship-access.service.js';
import {
  renderSponsorshipCreditNotePdf,
  renderSponsorshipInvoicePdf,
  sponsorshipCreditNotePdfFilename,
  sponsorshipInvoicePdfFilename
} from '../sponsorship-document-pdf.service.js';
import { requestSponsorshipInformation } from '../sponsorship-information.service.js';
import { readSponsorshipInformationRequestReceipt } from '../sponsorship-information-receipts.repository.js';
import {
  getSponsorshipInterventions,
  recordSponsorshipIntervention
} from '../sponsorship-interventions.service.js';
import {
  backfillMissingSponsorshipInvoices,
  createSponsorshipCreditNoteForRefund,
  getAdminSponsorshipCreditNoteById,
  getAdminSponsorshipInvoiceById,
  getSponsorshipCreditNoteById,
  getSponsorshipInvoiceById,
  listAdminSponsorshipInvoices
} from '../sponsorship-invoices.repository.js';
import { getSponsorshipProgress } from '../sponsorship-progress.service.js';
import { getPaymentJourney } from '../admin-payment-journey.service.js';
import {
  beginSponsorshipRefundOperation,
  failSponsorshipRefundOperation,
  settleSponsorshipRefundOperation
} from '../sponsorship-refund-operations.js';
import {
  isSponsorshipWebsiteVisibilityRequest,
  setSponsorshipWebsiteVisibility
} from '../sponsorship-website.service.js';
import { createDevelopmentRefundResult } from '../business-helpers/development-results.js';
import { sponsorshipRefundConfirmationText } from '../business-helpers/http-errors.js';
import { sponsorLogoPublicUrlForFilename } from '../business-helpers/media-exposure.js';
import {
  ADMIN_REVIEW_NOTE_MAX_LENGTH,
  SPONSOR_MEDIA_ALT_TEXT_MAX_LENGTH,
  SPONSOR_MESSAGE_MAX_LENGTH,
  amountToCents,
  isAllowedSponsorFeedChannel,
  isAllowedSponsorFeedTarget,
  isAllowedSponsorshipStripeRefundReason,
  isNonEmptySponsorText,
  isValidAdminExpectedVersion,
  isValidOptionalBoundedText,
  isValidOptionalHttpsUrl,
  isValidOptionalIsoDate,
  isValidOptionalNonEmptyBoundedText,
  isValidSponsorEmail,
  isValidUuid
} from '../business-helpers/request-validation.js';

import type {
  AdminHttpCompositionContext,
  AdminHttpHandlers
} from './contracts.js';

/** Bind existing admin ports without constructing services or starting work at import. */
export const createAdminHttpHandlers = ({
  sandboxFlowEnabled = false,
  dbPool,
  preflightConfig,
  preflightInboxConfig,
  preflightRehearsalConfig,
  publicationWorkshop,
  publicBaseOrigin,
  allowedOrigins,
  isProduction,
  stripe,
  sponsorMediaMaxBytes,
  sponsorMediaMaxSupportingImages,
  sponsorLogoMaxBytes,
  sponsorshipFollowupTokenTtlDays,
  ensureAdminAccess,
  getAdminAuditActor,
  ensureAdminAuthorization,
  resolveAdminAuthorization,
  readBody,
  readBodyBuffer,
  writeJson,
  writeCsv,
  writePdf,
  writeBinary,
  readCockpitSystems,
  adminNotificationRecipient,
  sponsorMediaStorage,
  sponsorMediaPublicUrl,
  deleteSponsorMediaObjects,
  writeSponsorMediaMutationFailure,
  sponsorLogoStorage,
  getSponsorLogoFilenameFromUrl,
  deleteControlledSponsorLogoFile,
  writeSponsorshipMutationFailure,
  routeAssetId,
  recordAdminAssistantAudit,
  adminAssistantConfig,
  socialPublicationRuntime,
  adminPilotage,
  adminIdentity,
  publicationAutomation,
  writeSponsorshipRefundIneligible,
  adminStripeBackfill,
  contributionActivity,
  adminTokenConfigured,
  adminTokenMatches,
  createAdminSession,
  buildAdminSetupStatus
}: AdminHttpCompositionContext): AdminHttpHandlers => {
  const handleAdminModerationRequest = createAdminModerationHttpHandler({
    publicBaseOrigin,
    pool: dbPool,
    readBody,
    writeJson,
    ensureAdminAccess,
    canReview: (request) =>
      adminIdentity
        ? ['operator', 'owner'].includes(
            adminIdentity.identity(request)?.role ?? ''
          )
        : Boolean(resolveAdminAuthorization(request)),
    canOwn: (request) =>
      adminIdentity
        ? adminIdentity.identity(request)?.role === 'owner'
        : Boolean(resolveAdminAuthorization(request)),
    getAdminAuditActor
  });
  const handleAdminContributionsRequest = createAdminContributionsHttpHandler({
    publicBaseOrigin,
    ensureAdminAccess,
    getAdminAuditActor,
    readBody,
    writeJson,
    writeCsv,
    listAdminContributions: (contributionId) =>
      listAdminContributions(dbPool, contributionId),
    getPaymentJourney: (contributionId) =>
      getPaymentJourney(dbPool, contributionId),
    exportAdminContributions: (input, actor) =>
      exportAdminContributions(dbPool!, input, actor),
    ContributionExportError,
    reportFailure: (message, error) => {
      if (error === undefined) console.error(message);
      else console.error(message, error);
    }
  });

  const handleAdminDocumentsRequest = createAdminDocumentsHttpHandler({
    publicBaseOrigin,
    databaseAvailable: () => Boolean(dbPool),
    ensureAdminAccess,
    getAdminAuditActor,
    readBody,
    writeJson,
    writePdf,
    getTransactionalEmailConfigStatus,
    isValidUuid,
    isValidSponsorEmail,
    listAdminSponsorshipInvoices: (contributionId) =>
      listAdminSponsorshipInvoices(dbPool, contributionId),
    backfillMissingSponsorshipInvoices: (input) =>
      backfillMissingSponsorshipInvoices(dbPool!, input),
    insertAdminAuditLog: (input) => insertAdminAuditLog(dbPool, input),
    getSponsorshipInvoiceById: (invoiceId) =>
      getSponsorshipInvoiceById(dbPool!, invoiceId),
    getAdminSponsorshipInvoiceById: (invoiceId) =>
      getAdminSponsorshipInvoiceById(dbPool, invoiceId),
    getSponsorshipCreditNoteById: (creditNoteId) =>
      getSponsorshipCreditNoteById(dbPool!, creditNoteId),
    getAdminSponsorshipCreditNoteById: (creditNoteId) =>
      getAdminSponsorshipCreditNoteById(dbPool, creditNoteId),
    renderSponsorshipInvoicePdf,
    renderSponsorshipCreditNotePdf,
    sponsorshipInvoicePdfFilename,
    sponsorshipCreditNotePdfFilename,
    queueAdminDocumentResend: (input, actor) =>
      queueAdminDocumentResend(dbPool!, input, actor),
    readAdminDocumentResendReceipt: (input, actor) =>
      readAdminDocumentResendReceipt(dbPool!, input, actor),
    DocumentResendConflict,
    reportFailure: (message, error) => {
      if (error === undefined) console.error(message);
      else console.error(message, error);
    }
  });

  const handleAdminAccountingRequest = createAdminAccountingHttpHandler({
    databaseAvailable: () => dbPool !== null,
    readAdminExpenseCreateReceipt: (requestId, actor) =>
      readAdminExpenseCreateReceipt(dbPool!, requestId, actor),
    publicBaseOrigin,
    ensureAdminAccess,
    getAdminAuditActor,
    readBody,
    writeJson,
    allowedAdminExpenseStatuses,
    isNonEmptySponsorText,
    isValidOptionalBoundedText,
    isValidOptionalNonEmptyBoundedText,
    isValidOptionalIsoDate,
    isValidAdminExpectedVersion,
    listAdminExpenses: (expenseId) => listAdminExpenses(dbPool, expenseId),
    createAdminExpense: (input, audit) =>
      createAdminExpense(dbPool, input, audit),
    updateAdminExpense: (input, audit) =>
      updateAdminExpense(dbPool, input, audit),
    getPublicTransparencySummary: () => getPublicTransparencySummary(dbPool),
    AdminExpenseValidationError,
    reportFailure: (message, error) => console.error(message, error)
  });

  const handleAdminEmailRequest = createAdminEmailHttpHandler({
    publicBaseOrigin,
    databaseAvailable: () => Boolean(dbPool),
    ensureAdminAuthorization,
    ensureAdminAccess,
    getAdminAuditActor,
    readBody,
    writeJson,
    getTransactionalEmailConfigStatus,
    adminNotificationRecipient,
    isValidSponsorEmail,
    isEmailTestRequestId,
    isValidUuid,
    EmailConfigurationTestError,
    getEmailConfigurationTest: (requestId, actor) =>
      getEmailConfigurationTest(dbPool!, requestId, actor),
    queueEmailConfigurationTest: (input) =>
      queueEmailConfigurationTest(dbPool!, input),
    listAdminEmailQueue: (scope) => listAdminEmailQueue(dbPool, scope),
    getAdminEmailQueueMessageById: (messageId) =>
      getAdminEmailQueueMessageById(dbPool, messageId),
    retryAdminEmailQueueMessage: (messageId, actor, requestId) =>
      retryAdminEmailWithAudit(dbPool!, { messageId, requestId }, actor),
    reconcileEmailDelivery: (input, actor) =>
      reconcileEmailDelivery(dbPool, input, actor),
    reportFailure: (message, error) => console.error(message, error)
  });

  const handleAdminInsightsRequest = createAdminInsightsHttpHandler({
    publicBaseOrigin,
    ensureAdminAuthorization,
    ensureAdminAccess,
    readBody,
    writeJson,
    validStripeEventId,
    getAdminStripeEvent: (id) => getAdminStripeEvent(dbPool, id),
    parseAdminSearch,
    searchAdmin: (query) => searchAdmin(dbPool, query),
    parseWorkQueueQuery,
    getAdminWorkQueue: (query) => getAdminWorkQueue(dbPool, query),
    getCockpitMetrics: () => getCockpitMetrics(dbPool),
    getCockpitActivity: () => getCockpitActivity(dbPool),
    getCockpitJourneys: () => getCockpitJourneys(dbPool, new Date(), true),
    readCockpitSystems,
    getAdminDashboard: () => getAdminDashboard(dbPool),
    reportFailure: (message, error) => console.error(message, error)
  });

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
  const handleAdminSponsorshipRecordsRequest: typeof handleExistingAdminSponsorshipRecordsRequest =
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

  const handleAdminSponsorshipDecisionsRequest =
    createAdminSponsorshipDecisionsHttpHandler({
      publicBaseOrigin,
      databaseAvailable: () => Boolean(dbPool),
      ensureAdminAccess,
      getAdminAuditActor,
      readBody,
      writeJson,
      writeSponsorshipMutationFailure,
      adminReviewNoteMaxLength: ADMIN_REVIEW_NOTE_MAX_LENGTH,
      sponsorMessageMaxLength: SPONSOR_MESSAGE_MAX_LENGTH,
      isValidOptionalBoundedText,
      isValidSponsorEmail,
      isValidAdminExpectedVersion,
      isValidOptionalHttpsUrl,
      isAllowedSponsorFeedTarget,
      allowedSponsorshipReviewStatuses,
      allowedSponsorFeedStatuses,
      allowedSponsorFeedChannels,
      isSponsorshipWebsiteVisibilityRequest,
      updateSponsorshipReview: (input) =>
        updateSponsorshipReview(dbPool, input),
      updateSponsorshipRefundWorkflowStatus: (input) =>
        updateSponsorshipRefundWorkflowStatus(dbPool, input),
      getAdminSponsorshipById: (id) => getAdminSponsorshipById(dbPool, id),
      queueSponsorshipRejectionEmail: (input) =>
        queueSponsorshipRejectionEmail(dbPool, input),
      setSponsorshipWebsiteVisibility: (input, actor) =>
        setSponsorshipWebsiteVisibility(
          dbPool!,
          input,
          actor,
          sponsorMediaStorage
        ),
      updateSponsorshipPublication: (input) =>
        updateSponsorshipPublication(dbPool, input),
      insertAdminAuditLog: (input) => insertAdminAuditLog(dbPool, input),
      reportFailure: (message, error) => console.error(message, error)
    });

  const handleAdminMediaUsage = createSponsorMediaUsageHttpHandler({
    mode: 'admin',
    pool: dbPool,
    publicBaseOrigin,
    readBody,
    writeJson,
    ensureAdminAccess,
    getAdminAuditActor,
    reportFailure: (message, error) => console.error(message, error)
  });
  const handleAdminMedia = createAdminSponsorshipMediaHttpHandler({
    publicBaseOrigin,
    sponsorMediaMaxBytes,
    sponsorMediaMaxSupportingImages,
    sponsorLogoMaxBytes,
    SPONSOR_MEDIA_ALT_TEXT_MAX_LENGTH,
    ensureAdminAccess,
    getAdminAuditActor,
    getSponsorMediaPreference: (id) => getSponsorMediaPreference(dbPool, id),
    readBody,
    readBodyBuffer,
    writeJson,
    writeBinary,
    isValidUuid,
    isValidAdminExpectedVersion,
    routeAssetId,
    listSponsorMediaAssets: (id) => listSponsorMediaAssets(dbPool, id),
    getSponsorMediaStorageRecord: (id) =>
      getSponsorMediaStorageRecord(dbPool, id),
    reviewSponsorMediaAsset: (input) => reviewSponsorMediaAsset(dbPool, input),
    updateSponsorMediaMetadata: (input) =>
      updateSponsorMediaMetadata(dbPool, input),
    deleteSponsorMediaAsset: (input) => deleteSponsorMediaAsset(dbPool, input),
    sponsorMediaStorage,
    sponsorMediaPublicUrl,
    deleteSponsorMediaObjects,
    writeSponsorMediaMutationFailure,
    getAdminSponsorshipLogoUrl: (id) => getAdminSponsorshipLogoUrl(dbPool, id),
    clearSponsorshipLogoUrl: (input) => clearSponsorshipLogoUrl(dbPool, input),
    updateSponsorshipLogoUrl: (input) =>
      updateSponsorshipLogoUrl(dbPool, input),
    sponsorLogoStorage,
    getSponsorLogoFilenameFromUrl,
    sponsorLogoPublicUrlForFilename,
    deleteControlledSponsorLogoFile,
    writeSponsorshipMutationFailure,
    insertAdminAuditLog: (input) => insertAdminAuditLog(dbPool, input),
    reportFailure: (message, error) => console.error(message, error)
  });

  const canReviewMedia = (request: Parameters<typeof ensureAdminAccess>[0]) =>
    adminIdentity
      ? ['operator', 'owner'].includes(
          adminIdentity.identity(request)?.role ?? ''
        )
      : Boolean(resolveAdminAuthorization(request));
  const handleMediaWorkspace = createSponsorMediaWorkspaceHttpHandler({
    publicBaseOrigin,
    pool: dbPool,
    service: dbPool
      ? new SponsorMediaWorkspaceService(dbPool, sponsorMediaStorage)
      : null,
    ensureAdminAccess,
    canReview: canReviewMedia,
    getAdminAuditActor,
    readBody,
    writeJson
  });
  const handleMediaAnalysis = createSponsorMediaAnalysisHttpHandler({
    publicBaseOrigin,
    ensureAdminAccess,
    canReview: canReviewMedia,
    getAdminAuditActor,
    readBody,
    writeJson,
    mediaAnalysis: dbPool
      ? new SponsorMediaAnalysisService(dbPool, sponsorMediaStorage)
      : null
  });
  const nativeMediaUpload = dbPool
    ? new SponsorMediaUploadService(dbPool, sponsorMediaStorage, {
        maxUploadBytes: sponsorMediaMaxBytes,
        maxSupportingImages: sponsorMediaMaxSupportingImages,
        sandboxFixturesEnabled:
          sandboxFlowEnabled && sponsorMediaStorage.driver === 'local'
      })
    : null;
  const handleMediaUpload = createSponsorMediaUploadHttpHandler({
    publicBaseOrigin,
    ensureAdminAccess,
    canReview: canReviewMedia,
    getAdminAuditActor,
    readBodyBuffer,
    writeJson,
    sponsorMediaMaxBytes,
    mediaUpload: nativeMediaUpload
  });
  const handleSandboxFixture =
    sandboxFlowEnabled &&
    dbPool &&
    nativeMediaUpload &&
    sponsorMediaStorage.driver === 'local'
      ? createSandboxFixtureHttpHandler({
          publicBaseOrigin,
          ensureAdminAccess,
          isOwner: (request) =>
            adminIdentity
              ? adminIdentity.identity(request)?.role === 'owner'
              : resolveAdminAuthorization(request)?.source === 'session',
          actor: getAdminAuditActor,
          readBody,
          writeJson,
          service: new SandboxFixtureService(dbPool, nativeMediaUpload)
        })
      : async () => false;
  const handleMediaExport = createSponsorMediaExportHttpHandler({
    publicBaseOrigin,
    service: dbPool
      ? new SponsorMediaExportService(dbPool, sponsorMediaStorage)
      : null,
    ensureAdminAccess,
    canReview: canReviewMedia,
    getAdminAuditActor,
    readBody,
    writeJson,
    writeBinary
  });
  const handleAdminSponsorshipMediaRequest = async (
    request: Parameters<typeof handleAdminMediaUsage>[0],
    response: Parameters<typeof handleAdminMediaUsage>[1]
  ) =>
    (await handleMediaExport(request, response)) ||
    (await handleMediaWorkspace(request, response)) ||
    (await handleMediaAnalysis(request, response)) ||
    (await handleMediaUpload(request, response)) ||
    (await handleAdminMediaUsage(request, response)) ||
    (await handleAdminMedia(request, response));

  const handleAdminAssistantRequest = createAdminAssistantHttpHandler({
    publicBaseOrigin,
    ensureAdminAuthorization,
    ensureAdminAccess,
    readBody,
    writeJson,
    isValidUuid,
    adminAssistantConfig,
    getAdminAssistantContext: (sponsorshipId) =>
      getAdminAssistantContext(
        dbPool,
        sponsorshipId,
        adminAssistantConfig.enabled && adminAssistantConfig.providerConfigured
          ? adminAssistantConfig.provider
          : 'disabled'
      ),
    buildAdminAssistantSummary: () => buildAdminAssistantSummary(dbPool),
    runAdminAssistantQuery: (input) =>
      runAdminAssistantQuery({
        ...input,
        pool: dbPool,
        config: adminAssistantConfig
      }),
    prepareAdminAssistantDraft: (input) =>
      prepareAdminAssistantDraft(dbPool, input),
    recordAdminAssistantAudit,
    reportFailure: (message, error) => console.error(message, error)
  });

  const handleAdminPublicationDraftsRequest =
    createAdminPublicationDraftsHttpHandler({
      publicBaseOrigin,
      ensureAdminAccess,
      getAdminAuditActor,
      readBody,
      writeJson,
      isValidUuid,
      isAllowedSponsorFeedChannel,
      isValidOptionalBoundedText,
      reportFailure: (message, error) => console.error(message, error),
      allowedPublicationDraftStatuses,
      isValidOptionalNonEmptyBoundedText,
      isValidOptionalHttpsUrl,
      isValidOptionalIsoDate,
      listAdminPublicationDrafts: (input) =>
        listAdminPublicationDrafts(dbPool, input),
      createAdminPublicationDraft: (input, actor) =>
        createAdminPublicationDraft(dbPool, input, actor),
      updateAdminPublicationDraft: (input, actor) =>
        updateAdminPublicationDraft(dbPool, input, actor),
      insertAdminAuditLog: (input) => insertAdminAuditLog(dbPool, input)
    });

  const handleAdminPublicationSlotsRequest =
    createAdminPublicationSlotsHttpHandler({
      reservePublicationSeries: (input, actor, preview) =>
        reservePublicationSeries(dbPool, input, actor, preview),
      publicBaseOrigin,
      ensureAdminAccess,
      getAdminAuditActor,
      readBody,
      writeJson,
      isValidUuid,
      isAllowedSponsorFeedChannel,
      isValidOptionalBoundedText,
      reportFailure: (message, error) => console.error(message, error),
      isAllowedSponsorFeedTarget,
      listAdminPublicationSlots: (input) =>
        listAdminPublicationSlots(dbPool, input),
      createAdminPublicationSlot: (input) =>
        createAdminPublicationSlot(dbPool, input),
      updateAdminPublicationSlot: (input, actor) =>
        updateAdminPublicationSlot(dbPool, input, actor),
      assignBatchToPublicationSlot: (input) =>
        assignBatchToPublicationSlot(dbPool, input),
      assignDraftToPublicationSlot: (input) =>
        assignDraftToPublicationSlot(dbPool, input),
      publishAdminPublicationSlot: (input) =>
        publishAdminPublicationSlot(dbPool, input),
      cancelAdminPublicationSlot: (input) =>
        cancelAdminPublicationSlot(dbPool, input),
      insertAdminAuditLog: (input) => insertAdminAuditLog(dbPool, input)
    });

  const handleAdminPublicationBatchesRequest =
    createAdminPublicationBatchesHttpHandler({
      publicBaseOrigin,
      ensureAdminAccess,
      getAdminAuditActor,
      readBody,
      writeJson,
      isValidUuid,
      isAllowedSponsorFeedChannel,
      isValidOptionalBoundedText,
      reportFailure: (message, error) => console.error(message, error),
      socialPublicationRuntime,
      reportWarning: (message, error) => console.warn(message, error),
      listAdminPublicationBatches: (input) =>
        listAdminPublicationBatches(dbPool, input),
      createAdminPublicationBatch: (input) =>
        createAdminPublicationBatch(dbPool, input),
      assignDraftToPublicationBatch: (input) =>
        assignDraftToPublicationBatch(dbPool, input),
      unassignDraftFromPublicationBatch: (input) =>
        unassignDraftFromPublicationBatch(dbPool, input),
      scheduleAdminPublicationBatch: (input) =>
        scheduleAdminPublicationBatch(dbPool, input),
      publishAdminPublicationBatch: (input) =>
        publishAdminPublicationBatch(dbPool, input),
      cancelAdminPublicationBatch: (input) =>
        cancelAdminPublicationBatch(dbPool, input),
      listAdminSocialPublicationJobs: (input) =>
        listAdminSocialPublicationJobs(dbPool, input),
      getPublicationBatchById: (input) =>
        getPublicationBatchById(dbPool, input),
      insertAdminAuditLog: (input) => insertAdminAuditLog(dbPool, input),
      queuePublicationBatchFullNotification: (input) =>
        queuePublicationBatchFullNotification(dbPool, input)
    });

  const handleAdminPilotageRequest = createAdminPilotageHttpHandler({
    publicBaseOrigin,
    ensureAdminAccess,
    getAdminAuditActor,
    readBody,
    writeJson,
    adminPilotage,
    adminIdentity,
    PilotError,
    PublicationAutomationError
  });

  const handleAdminCampaignsRequest = createAdminCampaignsHttpHandler({
    publicBaseOrigin,
    ensureAdminAccess,
    writeJson,
    campaigns: dbPool ? new AdminCampaignsService(dbPool) : null
  });

  const handleAdminAutomaticRunsRequest = createAdminAutomaticRunsHttpHandler({
    publicBaseOrigin,
    ensureAdminAccess,
    getAdminAuditActor,
    readBody,
    writeJson,
    automaticRuns: dbPool ? new AdminAutomaticRunsService(dbPool) : null,
    dossierPreparations: dbPool ? new AdminPreparationService(dbPool) : null,
    reportPreparationFailure: (diagnostic) =>
      console.error(JSON.stringify(diagnostic))
  });

  const handlePreflightRuntimeRequest = createPreflightRuntimeHttpHandler({
    publicBaseOrigin,
    isProduction,
    ensureAdminAccess,
    isOwner: (request) =>
      adminIdentity
        ? adminIdentity.identity(request)?.role === 'owner'
        : !isProduction &&
          resolveAdminAuthorization(request)?.source === 'session',
    actor: getAdminAuditActor,
    readBody,
    writeJson,
    audit: (actor, requestId) =>
      insertAdminAuditLog(dbPool, {
        actor,
        action: 'preflight.runtime.start.requested',
        entityType: 'preflight_runtime',
        entityId: null,
        summary: 'Preflight runtime start requested',
        metadata: {
          requestId,
          environment: isProduction ? 'production' : 'development',
          result: 'requested'
        }
      })
  });
  const readAdminEngineRoomRequest = createAdminEngineRoomHttpHandler({
    ...(sandboxFlowEnabled
      ? {
          sandboxFlow: async (
            request: import('node:http').IncomingMessage,
            contributionId?: string
          ) => {
            const state = await publicationAutomation?.state();
            const enabled =
              !!state &&
              state.feeds.length > 0 &&
              state.feeds.every((feed) => feed.mode === 'mock') &&
              publicationWorkshop?.config.enabled === true;
            return {
              enabled,
              canRun:
                enabled &&
                (adminIdentity
                  ? adminIdentity.identity(request)?.role === 'owner'
                  : resolveAdminAuthorization(request)?.source === 'session'),
              scenario: 'sponsorship_text_v1' as const,
              amountMinor: 1500 as const,
              currency: 'CAD' as const,
              feeds: ['openg7:facebook', 'openg7:linkedin'] as const,
              ...(contributionId
                ? {
                    reviewCurrent: await sandboxSourceReview(
                      dbPool,
                      contributionId
                    )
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
          calendarAi: (scope) =>
            preflightConfig?.enabled && !scope.deliveryId
              ? readCalendarAi(
                  dbPool,
                  preflightConfig.tenantId,
                  scope.sponsorshipId
                )
              : Promise.resolve({ available: false, jobs: [], partial: false }),
          publications: publicationAutomation
            ? (filter) => publicationAutomation.state(undefined, filter)
            : null,
          workerActivity: publicationAutomation?.workerActivity?.bind(
            publicationAutomation
          ),
          connectorEnabled: await connectorControl.enabled(),
          localPreparationEnabled: publicationWorkshop?.config.enabled === true,
          preparationTransport: !publicationWorkshop?.config.enabled
            ? 'disabled'
            : publicationWorkshop.config.editorialConnector
              ? 'connector'
              : 'standalone',
          goldenPath: (id) => readSponsorshipGoldenPath(dbPool, id),
          flowMeasurement: (scope) => readFlowMeasurement(dbPool, scope),
          workQueue: (scope) =>
            getAdminWorkQueue(dbPool, {
              ...scope,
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

  const handleAdminPublicationAutomationRequest =
    createAdminPublicationAutomationHttpHandler({
      publicBaseOrigin,
      ensureAdminAccess,
      getAdminAuditActor,
      readBody,
      writeJson,
      writeBinary,
      publicationAutomation,
      PublicationAutomationError
    });

  const handleAdminSponsorshipRefundRequest =
    createAdminSponsorshipRefundHttpHandler({
      publicBaseOrigin,
      isProduction,
      stripe,
      ensureAdminAccess,
      getAdminAuditActor,
      readBody,
      writeJson,
      isValidUuid,
      isValidAdminExpectedVersion,
      isAllowedSponsorshipStripeRefundReason,
      isValidOptionalBoundedText,
      isValidSponsorEmail,
      adminReviewNoteMaxLength: ADMIN_REVIEW_NOTE_MAX_LENGTH,
      sponsorMessageMaxLength: SPONSOR_MESSAGE_MAX_LENGTH,
      amountToCents,
      sponsorshipRefundConfirmationText,
      writeSponsorshipRefundIneligible,
      createDevelopmentRefundResult,
      getSponsorshipRefundTarget: (id) =>
        getSponsorshipRefundTarget(dbPool, id),
      beginSponsorshipRefundOperation: (input) =>
        beginSponsorshipRefundOperation(dbPool!, input),
      settleSponsorshipRefundOperation: (refund, id) =>
        settleSponsorshipRefundOperation(dbPool, refund, id),
      failSponsorshipRefundOperation: (id, definitive) =>
        failSponsorshipRefundOperation(dbPool!, id, definitive),
      updateContributionStatusByPaymentIntent: (input) =>
        updateContributionStatusByPaymentIntent(dbPool, input),
      createSponsorshipCreditNoteForRefund: (input) =>
        createSponsorshipCreditNoteForRefund(dbPool, input),
      getAdminSponsorshipCreditNoteById: (id) =>
        getAdminSponsorshipCreditNoteById(dbPool, id),
      queueSponsorshipCreditNoteEmail: (input) =>
        queueSponsorshipCreditNoteEmail(dbPool, input),
      queueSponsorshipRefundEmail: (input) =>
        queueSponsorshipRefundEmail(dbPool, input),
      insertAdminAuditLog: (input) => insertAdminAuditLog(dbPool, input),
      getAdminSponsorshipById: (id) => getAdminSponsorshipById(dbPool, id),
      reportFailure: (...args) => console.error(...args)
    });

  const handleAdminStripeBackfillRequest = createAdminStripeBackfillHttpHandler(
    {
      publicBaseOrigin,
      allowedOrigins,
      ensureAdminAccess,
      resolveAdminAuthorization,
      getAdminAuditActor,
      readBody,
      writeJson,
      adminStripeBackfill,
      AdminStripeBackfillError
    }
  );

  const handleAdminContributionActivityRequest =
    createAdminContributionActivityHttpHandler({
      publicBaseOrigin,
      ensureAdminAccess,
      getAdminAuditActor,
      readBody,
      writeJson,
      contributionActivity
    });

  const handleAdminSessionRequest = createAdminSessionHttpHandler({
    publicBaseOrigin,
    adminTokenConfigured,
    isProduction,
    adminTokenMatches,
    createAdminSession,
    readBody,
    writeJson
  });

  const handleAdminBackupsRequest = createAdminBackupsHttpHandler({
    publicBaseOrigin,
    allowedOrigins,
    databaseAvailable: () => Boolean(dbPool),
    ensureAdminAccess,
    resolveAdminAuthorization,
    getAdminAuditActor,
    readBody,
    writeJson,
    isBackupId,
    BackupError,
    backupStatus: (id) => backupStatus(dbPool!, id),
    requestBackup: (id, actor) => requestBackup(dbPool!, id, actor)
  });

  const handleAdminSetupRequest = createAdminSetupHttpHandler({
    publicBaseOrigin,
    ensureAdminAuthorization,
    writeJson,
    buildAdminSetupStatus,
    reportFailure: (message, error) => console.error(message, error)
  });

  const handleAdminAuditRequest = createAdminAuditHttpHandler({
    publicBaseOrigin,
    ensureAdminAccess,
    writeJson,
    isValidUuid,
    listAdminAuditLog: (id) => listAdminAuditLog(dbPool, id),
    reportFailure: (message, error) => console.error(message, error)
  });

  const handleAdminSponsorshipAccessRequest =
    createAdminSponsorshipAccessHttpHandler({
      publicBaseOrigin,
      ttlDays: sponsorshipFollowupTokenTtlDays,
      databaseAvailable: () => Boolean(dbPool),
      ensureAdminAccess,
      getAdminAuditActor,
      readBody,
      writeJson,
      isValidUuid,
      normalizeRecoveryEmail,
      SponsorshipAccessError,
      getSponsorshipAccessRecipient: (id) =>
        getSponsorshipAccessRecipient(dbPool!, id),
      issueSponsorshipAccess: (id, recipient, options, audit) =>
        issueSponsorshipAccess(dbPool!, id, recipient, options, audit)
    });

  return {
    handleAdminModerationRequest,
    handleAdminContributionsRequest,
    handleAdminDocumentsRequest,
    handleAdminAccountingRequest,
    handleAdminEmailRequest,
    handleAdminInsightsRequest,
    handleAdminSponsorshipRecordsRequest,
    handleAdminSponsorshipDecisionsRequest,
    handleAdminSponsorshipMediaRequest,
    handleAdminAssistantRequest,
    handleAdminPublicationDraftsRequest,
    handleAdminPublicationSlotsRequest,
    handleAdminPublicationBatchesRequest,
    handleAdminPilotageRequest,
    handleAdminAutomaticRunsRequest,
    handleAdminCampaignsRequest,
    handleAdminPublicationAutomationRequest,
    handleAdminEngineRoomRequest: async (request, response) =>
      (await handleSandboxFixture(request, response)) ||
      (await handlePreflightRepair(request, response)) ||
      (await handleConnectorControl(request, response)) ||
      (await handlePreflightRuntimeRequest(request, response)) ||
      (await readAdminEngineRoomRequest(request, response)),
    handleAdminSponsorshipRefundRequest,
    handleAdminStripeBackfillRequest,
    handleAdminContributionActivityRequest,
    handleAdminSessionRequest,
    handleAdminBackupsRequest,
    handleAdminSetupRequest,
    handleAdminAuditRequest,
    handleAdminSponsorshipAccessRequest
  };
};
