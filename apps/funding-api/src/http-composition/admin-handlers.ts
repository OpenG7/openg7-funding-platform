import { reconcileEmailDelivery } from '../email-delivery-reconciliation.repository.js';
import { createAdminAccountingHttpHandler } from '../admin-accounting.http.js';
import { createAdminModerationHttpHandler } from '../moderation/admin-http.js';
import { createAdminAuditHttpHandler } from '../admin-audit.http.js';
import { createAdminBackupsHttpHandler } from '../admin-backups.http.js';
import { createAdminContributionActivityHttpHandler } from '../admin-contribution-activity.http.js';
import { createAdminSessionHttpHandler } from '../admin-session.http.js';
import { createAdminSetupHttpHandler } from '../admin-setup.http.js';
import { createAdminSponsorshipAccessHttpHandler } from '../admin-sponsorship-access.http.js';
import { createAdminSponsorshipRefundHttpHandler } from '../admin-sponsorship-refund.http.js';
import { createAdminStripeBackfillHttpHandler } from '../admin-stripe-backfill.http.js';
import { createAdminAssistantHttpHandler } from '../admin-assistant.http.js';
import {
  buildAdminAssistantFinancialOverview,
  buildAdminAssistantSummary
} from '../admin-assistant/attention.service.js';
import { getAdminAssistantContext } from '../admin-assistant/context.service.js';
import { assistantConversationMode } from '../admin-assistant/config.js';
import { runAdminAssistantQuery } from '../admin-assistant/orchestrator.js';
import { prepareAdminAssistantDraft } from '../admin-assistant/preparation.service.js';
import { getCockpitActivity } from '../admin-cockpit/activity.js';
import { getCockpitMetrics } from '../admin-cockpit/metrics.js';
import { readCockpitObligations } from '../admin-flow-measurement.repository.js';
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
import { createPreflightRuntimeHttpHandler } from '../preflight-runtime.http.js';
import { createAdminAutomaticRunsHttpHandler } from '../admin-automatic-runs.http.js';
import { AdminAutomaticRunsService } from '../admin-automatic-runs.service.js';
import { AdminPreparationService } from '../admin-preparation.service.js';
import { createAdminCampaignsHttpHandler } from '../admin-campaigns.http.js';
import { AdminCampaignsService } from '../admin-campaigns.service.js';
import { PilotError } from '../admin-pilotage.service.js';
import { parseAdminSearch, searchAdmin } from '../admin-search.service.js';
import { createAdminSponsorshipDecisionsHttpHandler } from '../admin-sponsorship-decisions.http.js';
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
  queueSponsorshipCreditNoteEmail,
  queueSponsorshipRefundEmail,
  queueSponsorshipRejectionEmail
} from '../email-notification.service.js';
import { retryAdminEmailWithAudit } from '../admin-email-retry.service.js';
import {
  AdminExpenseValidationError,
  allowedAdminExpenseStatuses,
  createAdminExpense,
  insertAdminAuditLog,
  listAdminAuditLog,
  listAdminExpenses,
  updateAdminExpense
} from '../fund-admin.repository.js';
import {
  allowedSponsorFeedChannels,
  allowedSponsorFeedStatuses,
  allowedSponsorshipReviewStatuses,
  getAdminDashboard,
  getAdminDashboardOverview,
  getAdminSponsorshipById,
  getSponsorshipRefundTarget,
  listAdminContributions,
  updateContributionStatusByPaymentIntent,
  updateSponsorshipPublication,
  updateSponsorshipRefundWorkflowStatus,
  updateSponsorshipReview
} from '../fund-contributions.repository.js';
import { getPublicTransparencySummary } from '../fund-transparency.repository.js';
import { PublicationAutomationError } from '../publication-automation/policy.js';
import { getTransactionalEmailConfigStatus } from '../services/email/index.js';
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
import {
  backfillMissingSponsorshipInvoices,
  createSponsorshipCreditNoteForRefund,
  getAdminSponsorshipCreditNoteById,
  getAdminSponsorshipInvoiceById,
  getSponsorshipCreditNoteById,
  getSponsorshipInvoiceById,
  listAdminSponsorshipInvoices
} from '../sponsorship-invoices.repository.js';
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
import {
  ADMIN_REVIEW_NOTE_MAX_LENGTH,
  SPONSOR_MESSAGE_MAX_LENGTH,
  amountToCents,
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
import { createAdminEngineRoomRequest } from './admin-engine-room-composition.js';
import {
  canUseSandboxPreparation,
  createAdminSponsorshipPreparationComposition
} from './admin-sponsorship-preparation-composition.js';
import { createAdminSponsorshipMediaComposition } from './admin-sponsorship-media-composition.js';
import { createAdminPublicationComposition } from './admin-publication-composition.js';

/** Bind existing admin ports without constructing services or starting work at import. */
export const createAdminHttpHandlers = (
  context: AdminHttpCompositionContext
): AdminHttpHandlers => {
  const {
    sandboxFlowEnabled = false,
    dbPool,
    preflightConfig,
    publicationWorkshop,
    publicBaseOrigin,
    allowedOrigins,
    isProduction,
    stripe,
    sponsorshipFollowupTokenTtlDays,
    ensureAdminAccess,
    getAdminAuditActor,
    ensureAdminAuthorization,
    resolveAdminAuthorization,
    readBody,
    writeJson,
    writeCsv,
    writePdf,
    readCockpitSystems,
    adminNotificationRecipient,
    sponsorMediaStorage,
    writeSponsorshipMutationFailure,
    recordAdminAssistantAudit,
    adminAssistantConfig,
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
  } = context;
  const publicationHandlers = createAdminPublicationComposition(context);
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
    getAdminWorkQueue: (query) =>
      getAdminWorkQueue(
        dbPool,
        query,
        new Date(),
        async (snapshot) => adminPilotage?.decisionCount(snapshot) ?? null
      ),
    getCockpitMetrics: () => getCockpitMetrics(dbPool),
    getCockpitObligations: () => readCockpitObligations(dbPool),
    getCockpitActivity: () => getCockpitActivity(dbPool),
    getCockpitJourneys: () => getCockpitJourneys(dbPool, new Date(), true),
    readCockpitSystems,
    getAdminDashboard: () => getAdminDashboard(dbPool),
    getAdminDashboardOverview: () => getAdminDashboardOverview(dbPool),
    reportFailure: (message, error) => console.error(message, error)
  });

  const {
    connectorControl,
    handleConnectorControl,
    handlePreflightRepair,
    handleAdminSponsorshipRecordsRequest
  } = createAdminSponsorshipPreparationComposition(context);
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

  const { handleAdminSponsorshipMediaRequest, handleSandboxFixture } =
    createAdminSponsorshipMediaComposition(context);
  const conversationMode = assistantConversationMode(adminAssistantConfig);
  const handleAdminAssistantRequest = createAdminAssistantHttpHandler({
    publicBaseOrigin,
    ensureAdminAuthorization,
    ensureAdminAccess,
    readBody,
    writeJson,
    isValidUuid,
    adminAssistantConfig,
    conversationMode,
    getAdminAssistantContext: (sponsorshipId) =>
      getAdminAssistantContext(dbPool, sponsorshipId, conversationMode),
    getFinancialOverview: () => buildAdminAssistantFinancialOverview(dbPool),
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

  const sandboxPreparations =
    sandboxFlowEnabled && !isProduction && dbPool
      ? new AdminPreparationService(dbPool, 'sandbox', publicationWorkshop)
      : null;
  const handleAdminAutomaticRunsRequest = createAdminAutomaticRunsHttpHandler({
    publicBaseOrigin,
    ensureAdminAccess,
    getAdminAuditActor,
    readBody,
    writeJson,
    automaticRuns: dbPool ? new AdminAutomaticRunsService(dbPool) : null,
    dossierPreparations: dbPool ? new AdminPreparationService(dbPool) : null,
    sandboxPreparations: (request) =>
      canUseSandboxPreparation(context, request) ? sandboxPreparations : null,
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
  const readAdminEngineRoomRequest = createAdminEngineRoomRequest(
    {
      sandboxFlowEnabled,
      dbPool,
      preflightConfig,
      publicationWorkshop,
      publicBaseOrigin,
      ensureAdminAccess,
      writeJson,
      adminIdentity,
      resolveAdminAuthorization,
      publicationAutomation
    },
    connectorControl
  );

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
    backupStatus: (id, actor) => backupStatus(dbPool!, id, actor),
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
    ...publicationHandlers,
    handleAdminPilotageRequest,
    handleAdminAutomaticRunsRequest,
    handleAdminCampaignsRequest,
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
