import type {
  PublicationSeriesRequest,
  PublicationSeriesResult,
  AdminExpenseCreateReceipt,
  AdminDocumentResendReceipt,
  AdminDocumentResendReceiptRequest,
  AdminWorkQueueQuery,
  AdminWorkQueueResponse,
  PublicationAutomationState,
  PublicationAutomationCommand,
  PilotState,
  PilotCommand,
  PilotReceipt
} from '@openg7/funding-core';
import type {
  ProgrammeState,
  ProgrammePlan,
  PublicationFeedId,
  EditorialIntent
} from '@openg7/funding-core';
import { Injectable, computed, signal } from '@angular/core';
import type {
  SponsorMediaRuleRequest,
  SponsorMediaBatchRequest,
  SponsorMediaBatchPlanRequest,
  SponsorMediaBatchExecuteRequest
} from '@openg7/funding-core';
import type {
  SponsorMediaApproveAllPlanRequest,
  SponsorMediaApproveAllExecuteRequest
} from '@openg7/funding-core';
import type {
  AdminSearchRequest,
  SponsorshipWebsiteVisibilityRequest,
  SponsorshipIntervention,
  SponsorshipInterventionRequest,
  SponsorshipInterventionsResponse,
  AdminSponsorshipDetailsRequest,
  AdminSponsorshipDetailsResult,
  AdminSearchResponse,
  AdminStripeEventResponse,
  AdminCockpitMetrics,
  AdminCockpitActivity,
  AdminCockpitSystems,
  AdminPlatformJourneys,
  AdminAssistantContextResponse,
  AdminSponsorshipProgressResponse,
  AdminInformationRequest,
  AdminInformationRequestResult,
  AdminInformationRequestReceiptRequest,
  AdminInformationRequestReceipt,
  AdminAssistantPrepareRequest,
  AdminAssistantPrepareResponse,
  AdminAssistantQueryRequest,
  AdminAssistantQueryResponse,
  AdminAssistantSummary,
  AdminAuditLogResponse,
  AdminContributionsResponse,
  AdminContributionsExportRequest,
  AdminDashboardOverview,
  AdminEmailQueueResponse,
  AdminEmailQueueRetryRequest,
  AdminEmailDeliveryReconcileRequest,
  AdminEmailQueueMessageRecord,
  AdminEmailQueueMessageStatus,
  AdminEmailQueueRetryResult,
  AdminEmailTestRequest,
  AdminEmailTestResult,
  AdminExpenseCreateRequest,
  AdminExpenseMutationResult,
  AdminExpenseUpdateRequest,
  AdminExpensesResponse,
  AdminSponsorshipCreditNoteResendRequest,
  AdminSponsorshipCreditNoteResendResult,
  AdminPublicationBatchAssignRequest,
  AdminPublicationBatchCreateRequest,
  AdminPublicationBatchLifecycleRequest,
  AdminPublicationBatchMutationResult,
  AdminPublicationBatchScheduleRequest,
  AdminPublicationBatchUnassignRequest,
  AdminPublicationBatchesResponse,
  AdminPublicationDraftCreateRequest,
  AdminPublicationDraftMutationResult,
  AdminPublicationDraftUpdateRequest,
  AdminPublicationDraftsResponse,
  AdminPublicationSlotAssignBatchRequest,
  AdminPublicationSlotAssignDraftRequest,
  AdminPublicationSlotCreateRequest,
  AdminPublicationSlotLifecycleRequest,
  AdminPublicationSlotMutationResult,
  AdminPublicationSlotsResponse,
  AdminPublicationSlotUpdateRequest,
  AdminSessionResponse,
  AdminSocialPublicationBatchPublishRequest,
  AdminSocialPublicationBatchPublishResult,
  AdminSocialPublicationJobsResponse,
  AdminSetupStatusResponse,
  AdminSponsorMediaDeleteRequest,
  AdminSponsorMediaReviewRequest,
  AdminSponsorMediaReviewResult,
  AdminSponsorLogoDeleteResult,
  AdminSponsorLogoUploadResult,
  AdminSponsorshipInvoiceBackfillRequest,
  AdminSponsorshipInvoiceBackfillResult,
  AdminSponsorshipInvoiceResendRequest,
  AdminSponsorshipInvoiceResendResult,
  AdminSponsorshipInvoicesResponse,
  AdminSponsorshipPublicationRequest,
  AdminSponsorshipPublicationResult,
  AdminSponsorshipRefundRequest,
  AdminSponsorshipRefundResult,
  AdminSponsorshipReviewRequest,
  AdminSponsorshipReviewResult,
  AdminSponsorshipListResponse,
  AdminPublicationCandidatesResponse,
  AdminTransparencyResponse,
  SponsorMediaDeleteResult,
  SponsorshipMediaResponse
} from '@openg7/funding-core';

import { FundingAdminMediaReviewClient } from './funding-admin-media-review.client.js';
import { fundingAdminIdentityKey } from './funding-admin-identity-key.js';
import { FundingAdminSession } from './funding-admin-session.js';
import { FundingAdminPreflightDeskClient } from './funding-admin-preflight-desk.client.js';
import { FundingAdminPreflightExaminationClient } from './funding-admin-preflight-examination.client.js';
import { FundingAdminSponsorshipConsentClient } from './funding-admin-sponsorship-consent.client.js';
import { FundingAdminPreflightWorkSessionsClient } from './funding-admin-preflight-work-sessions.client.js';
import { FundingAdminPreflightInboxClient } from './funding-admin-preflight-inbox.client.js';
import { FundingAdminPreflightRehearsalClient } from './funding-admin-preflight-rehearsal.client.js';
import type {
  AdminAccessAccount,
  AdminAccessResponse
} from './funding-admin-session.js';
import {
  FundingAdminSponsorshipsClient,
  type AdminSponsorshipListQuery
} from './funding-admin-sponsorships.client.js';
import { FundingAdminPublicationsClient } from './funding-admin-publications.client.js';
import { FundingAdminEngineRoomClient } from './funding-admin-engine-room.client.js';
import { FundingAdminOperationsClient } from './funding-admin-operations.client.js';
import { FundingAdminDiagnosticsClient } from './funding-admin-diagnostics.client.js';
import { FundingAdminDocumentsClient } from './funding-admin-documents.client.js';
import { FundingAdminAccountingClient } from './funding-admin-accounting.client.js';
import { FundingAdminActivityClient } from './funding-admin-activity.client.js';
import { FundingAdminWorkQueueClient } from './funding-admin-work-queue.client.js';
import { FundingAdminPilotageClient } from './funding-admin-pilotage.client.js';
import { FundingAdminAssistantClient } from './funding-admin-assistant.client.js';
import { FundingAdminModerationClient } from './funding-admin-moderation.client.js';
import { FundingAdminCommitmentsClient } from './funding-admin-commitments.client.js';
import { FundingAdminCampaignsClient } from './funding-admin-campaigns.client.js';
import { FundingAdminHistoricalAuditClient } from './funding-admin-historical-audit.client.js';
import { FundingAdminPreparationAssistanceClient } from './funding-admin-preparation-assistance.client.js';
import { FundingAdminMediaAnalysisClient } from './funding-admin-media-analysis.client.js';
import { FundingAdminPublicationWorkshopClient } from './funding-admin-publication-workshop.client.js';
import { FundingAdminPreflightClient } from './funding-admin-preflight.client.js';
export type { AdminSponsorshipListQuery } from './funding-admin-sponsorships.client.js';
export { AdminDashboardRequestError } from './funding-admin-session.js';
export type {
  AdminIdentityProfile,
  AdminAccessAccount,
  AdminAccessResponse
} from './funding-admin-session.js';

@Injectable({ providedIn: 'root' })
export class FundingAdminService {
  readonly mediaMutationBusy = signal(false);
  private mediaMutationCount = 0;
  private readonly workQueueClient = new FundingAdminWorkQueueClient(
    () => this.session
  );
  readonly workQueue = this.workQueueClient.state;
  private readonly session = new FundingAdminSession(
    () => this.workQueueClient.sessionCleared(),
    () => this.workQueueClient.sessionSaved()
  );
  private readonly sponsorshipsClient = new FundingAdminSponsorshipsClient(
    this.session
  );
  private readonly mediaReviewClient = new FundingAdminMediaReviewClient(
    this.session
  );
  private readonly publicationsClient = new FundingAdminPublicationsClient(
    this.session
  );
  private readonly engineRoomClient = new FundingAdminEngineRoomClient(
    this.session
  );
  private readonly operationsClient = new FundingAdminOperationsClient(
    this.session,
    () => this.clearAdminSession()
  );
  private readonly diagnosticsClient = new FundingAdminDiagnosticsClient(
    this.session
  );
  private readonly documentsClient = new FundingAdminDocumentsClient(
    this.session
  );
  private readonly accountingClient = new FundingAdminAccountingClient(
    this.session
  );
  private readonly activityClient = new FundingAdminActivityClient(
    this.session,
    () => this.clearAdminSession()
  );
  private readonly pilotageClient = new FundingAdminPilotageClient(
    this.session,
    () => this.clearAdminSession()
  );
  private readonly assistantClient = new FundingAdminAssistantClient(
    this.session
  );
  readonly sessionGeneration = this.session.sessionGeneration;
  readonly publicationWorkshop = new FundingAdminPublicationWorkshopClient(
    this.session
  );
  readonly preflightInbox = new FundingAdminPreflightInboxClient(
    this.session,
    () => this.clearAdminSession()
  );
  readonly preflightDesk = new FundingAdminPreflightDeskClient(
    this.session,
    () => this.clearAdminSession()
  );
  readonly preflightExamination = new FundingAdminPreflightExaminationClient(
    this.session,
    () => this.clearAdminSession()
  );
  readonly sponsorshipConsent = new FundingAdminSponsorshipConsentClient(
    this.session,
    () => this.clearAdminSession()
  );
  readonly preflightWorkSessions = new FundingAdminPreflightWorkSessionsClient(
    this.session,
    () => this.clearAdminSession()
  );
  readonly preflightRehearsal = new FundingAdminPreflightRehearsalClient(
    this.session,
    () => this.clearAdminSession()
  );
  readonly dataRevision = this.session.dataRevision.asReadonly();
  readonly identity = this.session.identity;
  readonly identityKey = computed(() => fundingAdminIdentityKey(this.session));
  // A reused route must destroy its local forms, media and pending actions on account or role change.
  readonly activeSessionKeys = computed(() => {
    const key = this.identityKey();
    return this.hasValidAdminSession() ? [key] : [];
  });
  readonly canUseOperatorActions = computed(() => {
    this.sessionGeneration();
    const identity = this.identity();
    return identity
      ? ['operator', 'owner'].includes(identity.role) &&
          this.hasValidAdminSession()
      : this.session.hasTokenSession();
  });
  readonly canUseOwnerActions = computed(() => {
    this.sessionGeneration();
    const identity = this.identity();
    return identity
      ? identity.role === 'owner' && this.hasValidAdminSession()
      : this.session.hasTokenSession();
  });
  private readonly commitmentsClient = new FundingAdminCommitmentsClient(
    this.session
  );
  private readonly campaignsClient = new FundingAdminCampaignsClient(
    this.session
  );

  getCampaigns(
    query: import('@openg7/funding-core').AdminCampaignsQuery,
    signal?: AbortSignal
  ): Promise<import('@openg7/funding-core').AdminCampaignsResponse> {
    return this.campaignsClient.list(query, signal);
  }
  private readonly historicalAuditClient =
    new FundingAdminHistoricalAuditClient(this.session);
  private readonly preparationAssistanceClient =
    new FundingAdminPreparationAssistanceClient(this.session);
  private readonly mediaAnalysisClient = new FundingAdminMediaAnalysisClient(
    this.session
  );
  private readonly preflightClient = new FundingAdminPreflightClient(
    this.session
  );
  getPreflightPreparations(contributionId: string) {
    return this.preflightClient.read(contributionId);
  }
  getSponsorMediaAnalyses(contributionId: string) {
    return this.mediaAnalysisClient.read(contributionId);
  }
  getSponsorMediaAnalysisReceipt(contributionId: string, requestId: string) {
    return this.mediaAnalysisClient.receipt(contributionId, requestId);
  }
  startSponsorMediaAnalysis(
    request: import('@openg7/funding-core').SponsorMediaAnalysisRequest
  ) {
    return this.mediaAnalysisClient.start(request);
  }
  reviewSponsorMediaAnalysis(
    request: import('@openg7/funding-core').SponsorMediaAnalysisReviewRequest
  ) {
    return this.mediaAnalysisClient.review(request);
  }
  getPreparationAssistance(contributionId: string) {
    return this.preparationAssistanceClient.read(contributionId);
  }
  getPreparationAssistanceSummary(contributionId: string) {
    return this.preparationAssistanceClient.summary(contributionId);
  }
  rerunPreparationAssistanceSummary(
    request: import('@openg7/funding-core').PreparationAssistanceRunRequest
  ) {
    return this.preparationAssistanceClient.rerunSummary(request);
  }
  savePreparationAssistanceSource(
    request: import('@openg7/funding-core').PreparationAssistanceSourceRequest
  ) {
    return this.preparationAssistanceClient.source(request);
  }
  startPreparationAssistanceRun(
    request: import('@openg7/funding-core').PreparationAssistanceRunRequest
  ) {
    return this.preparationAssistanceClient.run(request);
  }
  reviewPreparationAssistance(
    request: import('@openg7/funding-core').PreparationAssistanceReviewRequest
  ) {
    return this.preparationAssistanceClient.review(request);
  }
  applyPreparationAssistance(
    request: import('@openg7/funding-core').PreparationAssistanceApplyRequest
  ) {
    return this.preparationAssistanceClient.apply(request);
  }
  historicalSponsorshipAudit(
    query: Parameters<FundingAdminHistoricalAuditClient['preview']>[0]
  ) {
    return this.historicalAuditClient.preview(query);
  }
  reviewHistoricalSponsorshipEvidence(
    request: import('@openg7/funding-core').SponsorshipHistoricalAuditReviewRequest
  ) {
    return this.historicalAuditClient.review(request);
  }
  sponsorshipTimingCommand(
    request: import('@openg7/funding-core').SponsorshipTimingCommandRequest
  ) {
    return this.commitmentsClient.timing(request);
  }
  getSponsorshipCommitment(contributionId: string) {
    return this.commitmentsClient.get(contributionId);
  }
  qualifySponsorshipCommitment(
    payload: import('@openg7/funding-core').SponsorshipCommitmentQualificationRequest
  ) {
    return this.commitmentsClient.qualify(payload);
  }
  adjustSponsorshipObligation(
    payload: import('@openg7/funding-core').SponsorshipObligationAdjustmentRequest
  ) {
    return this.commitmentsClient.adjust(payload);
  }
  sponsorshipCommitmentAdoptionPreview(
    pageSize: 25 | 50 = 25,
    cursor?: string
  ) {
    return this.commitmentsClient.adoptionPreview(pageSize, cursor);
  }
  private readonly moderationClient = new FundingAdminModerationClient(
    this.session
  );
  moderationContent(subject: import('@openg7/funding-core').ModerationSubject) {
    return this.moderationClient.content(subject);
  }
  moderationDecision(
    subject: import('@openg7/funding-core').ModerationSubject,
    decision: import('@openg7/funding-core').ModerationDecisionInput
  ) {
    return this.moderationClient.decide(subject, decision);
  }
  moderationCases(subject: import('@openg7/funding-core').ModerationSubject) {
    return this.moderationClient.cases(subject);
  }
  moderationDecisions(
    subject: import('@openg7/funding-core').ModerationSubject
  ) {
    return this.moderationClient.decisions(subject);
  }
  moderationIndependentReview(decisionId: string, requestId: string) {
    return this.moderationClient.independentReview(decisionId, requestId);
  }
  moderationReconsiderations(
    subject: import('@openg7/funding-core').ModerationSubject
  ) {
    return this.moderationClient.reconsiderations(subject);
  }
  resolveModerationReconsideration(
    appealId: string,
    subject: import('@openg7/funding-core').ModerationSubject,
    decision: import('@openg7/funding-core').ModerationDecisionInput
  ) {
    return this.moderationClient.resolveReconsideration(
      appealId,
      subject,
      decision
    );
  }
  assignModeration(
    subject: import('@openg7/funding-core').ModerationSubject,
    assignedTo: string | null,
    expectedAssignedTo: string | null
  ) {
    return this.moderationClient.assign(
      subject,
      assignedTo,
      expectedAssignedTo
    );
  }
  stripeBackfill(
    payload?: import('@openg7/funding-core').AdminStripeBackfillRequest,
    id?: string
  ): Promise<{
    run: import('@openg7/funding-core').AdminStripeBackfillRun | null;
  }> {
    return this.operationsClient.stripeBackfill(payload, id);
  }
  async contributionActivity(
    query: { before?: string; after?: string; id?: string } = {}
  ): Promise<import('@openg7/funding-core').ContributionActivityResponse> {
    return this.activityClient.contributionActivity(query);
  }
  async claimContributionToasts(ids: string[]): Promise<{ ids: string[] }> {
    return this.activityClient.claimContributionToasts(ids);
  }
  pilotageProgramme(): Promise<ProgrammeState> {
    return this.pilotageClient.pilotageProgramme();
  }
  proposeProgramme(
    feedId: PublicationFeedId,
    cadence: number,
    includeApproved: boolean
  ): Promise<{ version: string; plan: ProgrammePlan }> {
    return this.pilotageClient.proposeProgramme(
      feedId,
      cadence,
      includeApproved
    );
  }
  editorialVariant(
    id: string,
    version: number,
    instruction: string
  ): Promise<{
    intent: EditorialIntent;
    before: string;
    after: string;
    deliveryId: string;
    version: number;
    feedId: PublicationFeedId;
  }> {
    return this.pilotageClient.editorialVariant(id, version, instruction);
  }
  async pilotage(
    query: { page?: number; domain?: string; id?: string } = {}
  ): Promise<PilotState> {
    return this.pilotageClient.pilotage(query);
  }
  async pilotageCommand(command: PilotCommand): Promise<PilotReceipt> {
    return this.pilotageClient.pilotageCommand(command);
  }
  async pilotageReceipt(id: string): Promise<PilotReceipt> {
    return this.pilotageClient.pilotageReceipt(id);
  }
  async acknowledgePilotReceipt(
    requestId: string,
    reason: string
  ): Promise<PilotReceipt> {
    return this.pilotageClient.acknowledgePilotReceipt(requestId, reason);
  }
  publicationReliabilityIncidents(
    filter: import('@openg7/funding-core').PublicationReliabilityIncidentFilter = {}
  ): Promise<
    import('@openg7/funding-core').PublicationReliabilityIncidentPage
  > {
    return this.publicationsClient.publicationReliabilityIncidents(filter);
  }

  publicationAutomation(
    command?: PublicationAutomationCommand,
    filter: import('@openg7/funding-core').PublicationAutomationFilter = {}
  ): Promise<PublicationAutomationState | { id?: string }> {
    return this.publicationsClient.publicationAutomation(command, filter);
  }
  sandboxFlowCapability(contributionId?: string) {
    return this.engineRoomClient.sandboxFlowCapability(contributionId);
  }
  sandboxFixture(contributionId: string, requestId?: string) {
    return this.engineRoomClient.sandboxFixture(contributionId, requestId);
  }
  fillSandboxFixture(
    input: import('@openg7/funding-core').SandboxFixtureRequest
  ) {
    return this.engineRoomClient.fillSandboxFixture(input);
  }
  engineRoom(
    scope: import('@openg7/funding-core').EngineRoomScope = {}
  ): Promise<import('@openg7/funding-core').EngineRoomSnapshot> {
    return this.engineRoomClient.engineRoom(scope);
  }
  preflightConnector(
    input?: import('@openg7/funding-core').PreflightConnectorControlRequest,
    requestId?: string
  ) {
    return this.engineRoomClient.preflightConnector(input, requestId);
  }
  preflightRepair(
    input?: { requestId: string; confirmation: 'PREPARE_REPAIR_DIAGNOSIS' },
    requestId?: string
  ) {
    return this.engineRoomClient.preflightRepair(input, requestId);
  }

  preflightRuntime(
    input?: import('@openg7/funding-core').PreflightRuntimeStartRequest,
    requestId?: string
  ): Promise<import('@openg7/funding-core').PreflightRuntimeStatus> {
    return this.engineRoomClient.preflightRuntime(input, requestId);
  }
  publicationMedia(
    deliveryId?: string
  ): Promise<{ id: string; url: string; alt: string; company: string }[]> {
    return this.publicationsClient.publicationMedia(deliveryId);
  }
  publicationImagePreview(
    deliveryId: string,
    version: number,
    expectedHash: string,
    imageIndex?: number
  ): Promise<Blob> {
    return this.publicationsClient.publicationImagePreview(
      deliveryId,
      version,
      expectedHash,
      imageIndex
    );
  }
  authMode(): Promise<'oidc' | 'token'> {
    return this.session.authMode();
  }

  identitySignInUrl(returnUrl: string): string {
    return this.session.identitySignInUrl(returnUrl);
  }

  restoreSession(): Promise<boolean> {
    return this.session.restoreSession();
  }

  signOut(): Promise<void> {
    return this.session.signOut();
  }

  accessAccounts(): Promise<AdminAccessResponse> {
    return this.session.accessAccounts();
  }

  updateAccess(
    input: (AdminAccessAccount | { sessionId: string }) & {
      confirmation: string;
    }
  ): Promise<void> {
    return this.session.updateAccess(input);
  }

  getSelectedSponsorship(): string | undefined {
    return this.session.getSelectedSponsorship();
  }

  selectSponsorship(id: string | null): void {
    this.session.selectSponsorship(id);
  }
  async refreshWorkQueue(): Promise<void> {
    await this.workQueueClient.refresh();
  }

  getSponsorshipProgress(
    token: string,
    sponsorshipId?: string,
    signal?: AbortSignal
  ): Promise<AdminSponsorshipProgressResponse> {
    return this.sponsorshipsClient.getSponsorshipProgress(
      token,
      sponsorshipId,
      signal
    );
  }

  getSponsorshipPreparation(
    contributionId: string
  ): Promise<import('@openg7/funding-core').AdminDossierPreparationReceipt> {
    return this.sponsorshipsClient.getSponsorshipPreparation(contributionId);
  }

  approveSponsorshipPreparation(
    payload: import('@openg7/funding-core').AdminDossierPreparationApproveRequest
  ): Promise<import('@openg7/funding-core').AdminDossierPreparationReceipt> {
    return this.sponsorshipsClient.approveSponsorshipPreparation(payload);
  }

  openSandboxEvents(signal: AbortSignal): Promise<Response> {
    return this.session.requestAdmin('/admin/sandbox-events', {
      auth: 'saved',
      method: 'GET',
      cache: 'no-store',
      signal,
      headers: { Accept: 'text/event-stream' }
    });
  }

  getPaymentJourney(
    contributionId: string
  ): Promise<import('@openg7/funding-core').AdminPaymentJourneyResponse> {
    return this.session.requestAdminData(
      `/admin/payment-journey?${new URLSearchParams({ contributionId })}`,
      { auth: 'saved', method: 'GET', cache: 'no-store' }
    );
  }

  /** Authenticated transport; the optional automatic-run client stays lazy. */
  automaticRunRequest(suffix: string, body?: object): Promise<Response> {
    return this.session.requestAdminJson(`/admin/automatic-runs${suffix}`, {
      auth: 'saved',
      method: body ? 'POST' : 'GET',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body
    });
  }

  captureSession(): () => boolean {
    return this.session.captureSession();
  }

  getSavedAdminToken(): string {
    return this.session.getSavedAdminToken();
  }

  saveAdminToken(token: string): void {
    this.session.saveAdminToken(token);
  }

  clearAdminSession(): void {
    this.session.clearAdminSession();
  }

  hasValidAdminSession(): boolean {
    return this.session.hasValidAdminSession();
  }

  canManagePublicationCalendar(): boolean {
    return this.canUseOperatorActions();
  }

  signIn(token: string): Promise<AdminSessionResponse> {
    return this.session.signIn(token);
  }
  async getWorkQueue(
    token: string,
    query: AdminWorkQueueQuery = {}
  ): Promise<AdminWorkQueueResponse> {
    return this.workQueueClient.read(token, query);
  }

  getDashboard(token: string): Promise<AdminDashboardOverview> {
    return this.diagnosticsClient.getDashboard(token);
  }

  getCockpit<T extends 'metrics' | 'activity' | 'systems' | 'journeys'>(
    block: T,
    token: string
  ): Promise<
    {
      metrics: AdminCockpitMetrics;
      activity: AdminCockpitActivity;
      systems: AdminCockpitSystems;
      journeys: AdminPlatformJourneys;
    }[T]
  > {
    return this.diagnosticsClient.getCockpit(block, token);
  }

  getAssistantFinancialOverview(token: string) {
    return this.assistantClient.getAssistantFinancialOverview(token);
  }
  getAssistantConversation(token: string) {
    return this.assistantClient.getAssistantConversation(token);
  }
  async getAssistantSummary(token: string): Promise<AdminAssistantSummary> {
    return this.assistantClient.getAssistantSummary(token);
  }

  async getAssistantContext(
    token: string,
    sponsorshipId?: string
  ): Promise<AdminAssistantContextResponse> {
    return this.assistantClient.getAssistantContext(token, sponsorshipId);
  }

  requestSponsorshipInformation(
    token: string,
    payload: AdminInformationRequest
  ): Promise<AdminInformationRequestResult> {
    return this.sponsorshipsClient.requestSponsorshipInformation(
      token,
      payload
    );
  }

  getInformationRequestReceipt(
    token: string,
    input: AdminInformationRequestReceiptRequest
  ): Promise<AdminInformationRequestReceipt> {
    return this.sponsorshipsClient.getInformationRequestReceipt(token, input);
  }

  getSponsorshipAccessRecipient(
    token: string,
    contributionId: string
  ): Promise<{ recipient: string | null }> {
    return this.sponsorshipsClient.getSponsorshipAccessRecipient(
      token,
      contributionId
    );
  }

  resendSponsorshipAccess(
    token: string,
    payload: import('@openg7/funding-core').AdminSponsorshipAccessRequest
  ): Promise<import('@openg7/funding-core').AdminSponsorshipAccessResult> {
    return this.sponsorshipsClient.resendSponsorshipAccess(token, payload);
  }

  async queryAssistant(
    token: string,
    payload: AdminAssistantQueryRequest
  ): Promise<AdminAssistantQueryResponse> {
    return this.assistantClient.queryAssistant(token, payload);
  }

  async prepareAssistantDraft(
    token: string,
    payload: AdminAssistantPrepareRequest
  ): Promise<AdminAssistantPrepareResponse> {
    return this.assistantClient.prepareAssistantDraft(token, payload);
  }

  databaseBackups(
    requestId?: string,
    payload?: import('@openg7/funding-core').AdminBackupRequest
  ): Promise<
    | import('@openg7/funding-core').AdminBackupsResponse
    | import('@openg7/funding-core').AdminDatabaseBackup
  > {
    return this.operationsClient.databaseBackups(requestId, payload);
  }

  getSetupStatus(token: string): Promise<AdminSetupStatusResponse> {
    return this.operationsClient.getSetupStatus(token);
  }

  sendEmailTest(
    token: string,
    payload: AdminEmailTestRequest
  ): Promise<AdminEmailTestResult> {
    return this.operationsClient.sendEmailTest(token, payload);
  }

  getEmailTest(
    token: string,
    requestId: string
  ): Promise<AdminEmailTestResult> {
    return this.operationsClient.getEmailTest(token, requestId);
  }

  getEmailQueue(
    token: string,
    id?: string,
    status?: AdminEmailQueueMessageStatus,
    cursor?: string
  ): Promise<AdminEmailQueueResponse> {
    return this.operationsClient.getEmailQueue(token, id, status, cursor);
  }

  retryEmailQueueMessage(
    token: string,
    payload: AdminEmailQueueRetryRequest
  ): Promise<AdminEmailQueueRetryResult> {
    return this.operationsClient.retryEmailQueueMessage(token, payload);
  }

  reconcileEmailDelivery(
    token: string,
    payload: AdminEmailDeliveryReconcileRequest
  ): Promise<{
    updated: boolean;
    message: AdminEmailQueueMessageRecord | null;
  }> {
    return this.operationsClient.reconcileEmailDelivery(token, payload);
  }

  async getSponsorshipInvoices(
    token: string,
    contributionId?: string
  ): Promise<AdminSponsorshipInvoicesResponse> {
    return this.documentsClient.getSponsorshipInvoices(token, contributionId);
  }

  async backfillSponsorshipInvoices(
    token: string,
    payload: AdminSponsorshipInvoiceBackfillRequest
  ): Promise<AdminSponsorshipInvoiceBackfillResult> {
    return this.documentsClient.backfillSponsorshipInvoices(token, payload);
  }

  async resendSponsorshipInvoice(
    token: string,
    payload: AdminSponsorshipInvoiceResendRequest
  ): Promise<AdminSponsorshipInvoiceResendResult> {
    return this.documentsClient.resendSponsorshipInvoice(token, payload);
  }

  async getDocumentResendReceipt(
    token: string,
    input: AdminDocumentResendReceiptRequest
  ): Promise<AdminDocumentResendReceipt> {
    return this.documentsClient.getDocumentResendReceipt(token, input);
  }

  async getSponsorshipInvoicePdf(
    token: string,
    invoiceId: string
  ): Promise<Blob> {
    return this.documentsClient.getSponsorshipInvoicePdf(token, invoiceId);
  }

  async resendSponsorshipCreditNote(
    token: string,
    payload: AdminSponsorshipCreditNoteResendRequest
  ): Promise<AdminSponsorshipCreditNoteResendResult> {
    return this.documentsClient.resendSponsorshipCreditNote(token, payload);
  }

  async getSponsorshipCreditNotePdf(
    token: string,
    creditNoteId: string
  ): Promise<Blob> {
    return this.documentsClient.getSponsorshipCreditNotePdf(
      token,
      creditNoteId
    );
  }

  getStripeEvent(
    token: string,
    eventId: string
  ): Promise<AdminStripeEventResponse> {
    return this.diagnosticsClient.getStripeEvent(token, eventId);
  }

  search(
    token: string,
    query: AdminSearchRequest,
    signal: AbortSignal
  ): Promise<AdminSearchResponse> {
    return this.diagnosticsClient.search(token, query, signal);
  }

  async getContributions(
    token: string,
    contributionId?: string
  ): Promise<AdminContributionsResponse> {
    return this.accountingClient.getContributions(token, contributionId);
  }

  async getContributionsCsv(
    token: string,
    selection: AdminContributionsExportRequest
  ): Promise<string> {
    return this.accountingClient.getContributionsCsv(token, selection);
  }

  async getExpenses(
    token: string,
    expenseId?: string
  ): Promise<AdminExpensesResponse> {
    return this.accountingClient.getExpenses(token, expenseId);
  }

  async getExpenseCreateReceipt(
    token: string,
    requestId: string
  ): Promise<AdminExpenseCreateReceipt> {
    return this.accountingClient.getExpenseCreateReceipt(token, requestId);
  }

  async createExpense(
    token: string,
    payload: AdminExpenseCreateRequest
  ): Promise<AdminExpenseMutationResult> {
    return this.accountingClient.createExpense(token, payload);
  }

  async updateExpense(
    token: string,
    payload: AdminExpenseUpdateRequest
  ): Promise<AdminExpenseMutationResult> {
    return this.accountingClient.updateExpense(token, payload);
  }

  async getTransparency(token: string): Promise<AdminTransparencyResponse> {
    return this.accountingClient.getTransparency(token);
  }

  getPublicationDrafts(
    token: string,
    id?: string,
    signal?: AbortSignal
  ): Promise<AdminPublicationDraftsResponse> {
    return this.publicationsClient.getPublicationDrafts(token, id, signal);
  }

  createPublicationDraft(
    token: string,
    payload: AdminPublicationDraftCreateRequest
  ): Promise<AdminPublicationDraftMutationResult> {
    return this.publicationsClient.createPublicationDraft(token, payload);
  }

  updatePublicationDraft(
    token: string,
    payload: AdminPublicationDraftUpdateRequest
  ): Promise<AdminPublicationDraftMutationResult> {
    return this.publicationsClient.updatePublicationDraft(token, payload);
  }

  getPublicationBatches(
    token: string,
    id?: string,
    signal?: AbortSignal
  ): Promise<AdminPublicationBatchesResponse> {
    return this.publicationsClient.getPublicationBatches(token, id, signal);
  }

  createPublicationBatch(
    token: string,
    payload: AdminPublicationBatchCreateRequest
  ): Promise<AdminPublicationBatchMutationResult> {
    return this.publicationsClient.createPublicationBatch(token, payload);
  }

  getPublicationSlots(
    token: string,
    id?: string,
    signal?: AbortSignal
  ): Promise<AdminPublicationSlotsResponse> {
    return this.publicationsClient.getPublicationSlots(token, id, signal);
  }

  publicationSeries(
    token: string,
    payload: PublicationSeriesRequest,
    preview: boolean
  ): Promise<PublicationSeriesResult> {
    return this.publicationsClient.publicationSeries(token, payload, preview);
  }

  createPublicationSlot(
    token: string,
    payload: AdminPublicationSlotCreateRequest
  ): Promise<AdminPublicationSlotMutationResult> {
    return this.publicationsClient.createPublicationSlot(token, payload);
  }

  updatePublicationSlot(
    token: string,
    payload: AdminPublicationSlotUpdateRequest
  ): Promise<AdminPublicationSlotMutationResult> {
    return this.publicationsClient.updatePublicationSlot(token, payload);
  }

  assignBatchToPublicationSlot(
    token: string,
    payload: AdminPublicationSlotAssignBatchRequest
  ): Promise<AdminPublicationSlotMutationResult> {
    return this.publicationsClient.assignBatchToPublicationSlot(token, payload);
  }

  assignDraftToPublicationSlot(
    token: string,
    payload: AdminPublicationSlotAssignDraftRequest
  ): Promise<AdminPublicationSlotMutationResult> {
    return this.publicationsClient.assignDraftToPublicationSlot(token, payload);
  }

  /** @deprecated Use the final publication review and authorization flow. */
  publishPublicationSlot(
    token: string,
    payload: AdminPublicationSlotLifecycleRequest
  ): Promise<AdminPublicationSlotMutationResult> {
    return this.publicationsClient.publishPublicationSlot(token, payload);
  }

  cancelPublicationSlot(
    token: string,
    payload: AdminPublicationSlotLifecycleRequest
  ): Promise<AdminPublicationSlotMutationResult> {
    return this.publicationsClient.cancelPublicationSlot(token, payload);
  }

  assignDraftToBatch(
    token: string,
    payload: AdminPublicationBatchAssignRequest
  ): Promise<AdminPublicationDraftMutationResult> {
    return this.publicationsClient.assignDraftToBatch(token, payload);
  }

  unassignDraftFromBatch(
    token: string,
    payload: AdminPublicationBatchUnassignRequest
  ): Promise<AdminPublicationDraftMutationResult> {
    return this.publicationsClient.unassignDraftFromBatch(token, payload);
  }

  schedulePublicationBatch(
    token: string,
    payload: AdminPublicationBatchScheduleRequest
  ): Promise<AdminPublicationBatchMutationResult> {
    return this.publicationsClient.schedulePublicationBatch(token, payload);
  }

  /** @deprecated Use the final publication review and authorization flow. */
  publishPublicationBatch(
    token: string,
    payload: AdminPublicationBatchLifecycleRequest
  ): Promise<AdminPublicationBatchMutationResult> {
    return this.publicationsClient.publishPublicationBatch(token, payload);
  }

  getSocialPublicationJobs(
    token: string,
    signal?: AbortSignal
  ): Promise<AdminSocialPublicationJobsResponse> {
    return this.publicationsClient.getSocialPublicationJobs(token, signal);
  }

  /** @deprecated Use the final publication review and authorization flow. */
  publishSocialPublicationBatch(
    token: string,
    payload: AdminSocialPublicationBatchPublishRequest
  ): Promise<AdminSocialPublicationBatchPublishResult> {
    return this.publicationsClient.publishSocialPublicationBatch(
      token,
      payload
    );
  }

  cancelPublicationBatch(
    token: string,
    payload: AdminPublicationBatchLifecycleRequest
  ): Promise<AdminPublicationBatchMutationResult> {
    return this.publicationsClient.cancelPublicationBatch(token, payload);
  }

  getAuditLog(token: string, entryId?: string): Promise<AdminAuditLogResponse> {
    return this.diagnosticsClient.getAuditLog(token, entryId);
  }

  getPublicationCandidates(
    token: string,
    page: number,
    signal: AbortSignal
  ): Promise<AdminPublicationCandidatesResponse> {
    return this.sponsorshipsClient.getPublicationCandidates(
      token,
      page,
      signal
    );
  }

  getSponsorships(
    token: string,
    query?: AdminSponsorshipListQuery,
    signal?: AbortSignal
  ): Promise<AdminSponsorshipListResponse> {
    return this.sponsorshipsClient.getSponsorships(token, query, signal);
  }

  uploadSponsorLogo(
    token: string,
    contributionId: string,
    expectedVersion: string,
    logo: File
  ): Promise<AdminSponsorLogoUploadResult> {
    return this.sponsorshipsClient.uploadSponsorLogo(
      token,
      contributionId,
      expectedVersion,
      logo
    );
  }

  getSponsorLogoPreview(token: string, contributionId: string): Promise<Blob> {
    return this.sponsorshipsClient.getSponsorLogoPreview(token, contributionId);
  }

  deleteSponsorLogo(
    token: string,
    contributionId: string,
    expectedVersion: string,
    confirmation: string
  ): Promise<AdminSponsorLogoDeleteResult> {
    return this.sponsorshipsClient.deleteSponsorLogo(
      token,
      contributionId,
      expectedVersion,
      confirmation
    );
  }

  getSponsorMedia(
    token: string,
    contributionId: string
  ): Promise<SponsorshipMediaResponse> {
    return this.sponsorshipsClient.getSponsorMedia(token, contributionId);
  }

  getSponsorMediaPreview(token: string, assetId: string): Promise<Blob> {
    return this.sponsorshipsClient.getSponsorMediaPreview(token, assetId);
  }

  mediaWorkspace(contributionId: string) {
    return this.mediaReviewClient.read(contributionId);
  }
  mediaRules(request: SponsorMediaRuleRequest) {
    return this.mediaMutation(() => this.mediaReviewClient.rules(request));
  }
  mediaBatch(request: SponsorMediaBatchRequest) {
    return this.mediaMutation(() => this.mediaReviewClient.batch(request));
  }
  mediaBatchPlan(request: SponsorMediaBatchPlanRequest) {
    return this.mediaReviewClient.plan(request);
  }
  mediaBatchExecute(request: SponsorMediaBatchExecuteRequest) {
    return this.mediaMutation(() => this.mediaReviewClient.execute(request));
  }
  mediaApproveAllPlan(request: SponsorMediaApproveAllPlanRequest) {
    return this.mediaReviewClient.approveAllPlan(request);
  }
  mediaApproveAllExecute(request: SponsorMediaApproveAllExecuteRequest) {
    return this.mediaMutation(() =>
      this.mediaReviewClient.approveAllExecute(request)
    );
  }
  mediaApproveAllReceipt(contributionId: string, requestId: string) {
    return this.mediaReviewClient.approveAllReceipt(contributionId, requestId);
  }
  mediaPreview(assetId: string, expectedVersion: string) {
    return this.mediaReviewClient.preview(assetId, expectedVersion);
  }
  mediaThumbnail(assetId: string, expectedVersion?: string) {
    return this.mediaReviewClient.thumbnail(assetId, expectedVersion);
  }
  mediaExport(
    input: import('@openg7/funding-core').SponsorMediaExportRequest
  ): Promise<Blob> {
    return this.mediaMutation(() => this.mediaReviewClient.export(input));
  }
  mediaReceipt(contributionId: string, requestId: string) {
    return this.mediaReviewClient.receipt(contributionId, requestId);
  }
  mediaHistory(contributionId: string, assetId: string, cursor?: string) {
    return this.mediaReviewClient.history(contributionId, assetId, cursor);
  }
  mediaUpload(
    contributionId: string,
    kind: import('@openg7/funding-core').SponsorMediaKind,
    file: File,
    requestId: string
  ) {
    return this.mediaMutation(() =>
      this.mediaReviewClient.upload(contributionId, kind, file, requestId)
    );
  }
  private async mediaMutation<T>(run: () => Promise<T>): Promise<T> {
    this.mediaMutationCount++;
    this.mediaMutationBusy.set(true);
    try {
      return await run();
    } finally {
      this.mediaMutationCount--;
      this.mediaMutationBusy.set(this.mediaMutationCount > 0);
    }
  }

  reviewSponsorMedia(
    token: string,
    payload: AdminSponsorMediaReviewRequest
  ): Promise<AdminSponsorMediaReviewResult> {
    return this.sponsorshipsClient.reviewSponsorMedia(token, payload);
  }
  updateSponsorMediaMetadata(
    token: string,
    payload: import('@openg7/funding-core').AdminSponsorMediaMetadataRequest
  ) {
    return this.sponsorshipsClient.updateSponsorMediaMetadata(token, payload);
  }
  updateSponsorMediaUsage(
    payload: import('@openg7/funding-core').AdminSponsorMediaUsageRequest
  ) {
    return this.sponsorshipsClient.updateSponsorMediaUsage(payload);
  }
  decideSponsorMediaPreference(
    payload: import('@openg7/funding-core').AdminSponsorMediaPreferenceDecisionRequest
  ) {
    return this.sponsorshipsClient.decideSponsorMediaPreference(payload);
  }

  deleteSponsorMedia(
    token: string,
    payload: AdminSponsorMediaDeleteRequest
  ): Promise<SponsorMediaDeleteResult> {
    return this.sponsorshipsClient.deleteSponsorMedia(token, payload);
  }

  getSponsorshipInterventions(
    token: string,
    sponsorshipId: string,
    before?: string
  ): Promise<SponsorshipInterventionsResponse> {
    return this.sponsorshipsClient.getSponsorshipInterventions(
      token,
      sponsorshipId,
      before
    );
  }

  recordSponsorshipIntervention(
    token: string,
    payload: SponsorshipInterventionRequest
  ): Promise<SponsorshipIntervention> {
    return this.sponsorshipsClient.recordSponsorshipIntervention(
      token,
      payload
    );
  }

  updateSponsorshipDetails(
    token: string,
    payload: AdminSponsorshipDetailsRequest
  ): Promise<AdminSponsorshipDetailsResult> {
    return this.sponsorshipsClient.updateSponsorshipDetails(token, payload);
  }

  reviewSponsorship(
    token: string,
    payload: AdminSponsorshipReviewRequest
  ): Promise<AdminSponsorshipReviewResult> {
    return this.sponsorshipsClient.reviewSponsorship(token, payload);
  }

  refundSponsorship(
    token: string,
    payload: AdminSponsorshipRefundRequest
  ): Promise<AdminSponsorshipRefundResult> {
    return this.sponsorshipsClient.refundSponsorship(token, payload);
  }

  updateSponsorshipPublication(
    token: string,
    payload: AdminSponsorshipPublicationRequest
  ): Promise<AdminSponsorshipPublicationResult> {
    return this.sponsorshipsClient.updateSponsorshipPublication(token, payload);
  }

  setSponsorshipWebsiteVisibility(
    token: string,
    payload: SponsorshipWebsiteVisibilityRequest
  ): Promise<void> {
    return this.sponsorshipsClient.setSponsorshipWebsiteVisibility(
      token,
      payload
    );
  }
}
