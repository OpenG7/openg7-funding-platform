import { readFundingCoreSource } from './support/funding-core-source.mjs';
import { readFundingPersistenceSource } from './support/funding-persistence-source.mjs';
import {
  readAdminSponsorsSource,
  readAdminSponsorsComponentSource
} from './support/admin-sponsors-source.mjs';
import { readAdminPublicationsSource } from './support/admin-publications-source.mjs';
import { readFundingApiSource } from './support/funding-api-source.mjs';
import { translatedUiSource } from './support/translated-ui-source.mjs';
import { readFundingAdminSource } from './support/funding-admin-source.mjs';
import { readEmailNotificationSource } from './support/email-notification-source.mjs';
import { readAdminAccountingSource } from './support/admin-accounting-source.mjs';
import { readAdminOperationsSource } from './support/admin-operations-source.mjs';
import { readAdminSurfaceSource } from './support/admin-surface-source.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const read = (path) => fs.readFileSync(path, 'utf8');

const assertIncludesAll = (source, values, label) => {
  source = translatedUiSource(source);
  for (const value of values) {
    assert.ok(source.includes(value), `${label} must include ${value}`);
  }
};

test('admin back-office exposes dashboard, contributions, and CSV export', () => {
  const routes = read('apps/funding-web/src/app/admin.routes.ts');
  const adminService = readFundingAdminSource();
  const dashboardPage =
    read(
      'apps/funding-web/src/app/features/funding/pages/admin-dashboard-page/admin-dashboard-page.component.ts'
    ) +
    read(
      'apps/funding-web/src/app/features/funding/pages/admin-dashboard-page/admin-dashboard-page.component.html'
    );
  const cockpitActivity = read(
    'apps/funding-web/src/app/features/funding/components/admin-cockpit/admin-cockpit-activity.component.ts'
  );
  const loginPage = read(
    'apps/funding-web/src/app/features/funding/pages/admin-login-page/admin-login-page.component.ts'
  );
  const contributionsPage = readAdminAccountingSource('contributions');
  const expensesPage = readAdminAccountingSource('expenses');
  const transparencyPage = readAdminSurfaceSource('transparency');
  const publicationsPage = readAdminPublicationsSource();
  const auditPage =
    read(
      'apps/funding-web/src/app/features/funding/pages/admin-audit-page/admin-audit-page.component.ts'
    ) +
    read(
      'apps/funding-web/src/app/features/funding/pages/admin-audit-page/admin-audit-page.component.html'
    );
  const setupPage = readAdminOperationsSource('setup');
  const sponsorsPage = readAdminSponsorsSource();
  const sponsorsResults = readAdminSponsorsComponentSource(
    'list-results/admin-sponsors-results'
  );
  const sponsorDetailHeader = read(
    'apps/funding-web/src/app/features/funding/components/admin-sponsors/admin-sponsor-detail-header.component.ts'
  );
  const sponsorDetailTabs = read(
    'apps/funding-web/src/app/features/funding/components/admin-sponsors/admin-sponsor-detail-tabs.component.ts'
  );
  const sponsorDetailOverview = readAdminSponsorsComponentSource(
    'admin-sponsor-detail-overview'
  );
  const sponsorNote = read(
    'apps/funding-web/src/app/features/funding/components/admin-sponsors/admin-sponsor-note.component.ts'
  );
  const sponsorDetailMedia = read(
    'apps/funding-web/src/app/features/funding/components/admin-sponsors/admin-sponsor-detail-media.component.ts'
  );
  const sponsorLogoPanel = readAdminSponsorsComponentSource(
    'detail-media/admin-sponsor-logo-panel'
  );
  const invoicesPage = readAdminAccountingSource('invoices');
  const emailQueuePage = readAdminOperationsSource('email-queue');
  const adminNav = read(
    'apps/funding-web/src/app/features/funding/components/admin-nav/admin-nav.component.ts'
  );
  const siteMusic = read(
    'apps/funding-web/src/app/features/funding/services/site-music.service.ts'
  );
  const api =
    readFundingApiSource() +
    read('apps/funding-api/src/http-transport.ts') +
    read('apps/funding-api/src/sponsor-media-limits.ts');
  const webhookService = read(
    'apps/funding-api/src/stripe-webhook/financial-handlers.ts'
  );
  const refundService = read('apps/funding-api/src/stripe-refunds.service.ts');
  const emailService = readEmailNotificationSource();
  const emailQueue = readFundingPersistenceSource('email');
  const pdfService = read(
    'apps/funding-api/src/sponsorship-document-pdf.service.ts'
  );
  const apiPackage = read('apps/funding-api/package.json');
  const repository = readFundingPersistenceSource('contributions');
  const adminRepository = readFundingPersistenceSource('administration');
  const invoiceRepository = read(
    'apps/funding-api/src/sponsorship-documents/invoices.read.ts'
  );
  const invoiceBackfill = read(
    'apps/funding-api/src/sponsorship-documents/invoices.backfill.ts'
  );
  const creditNoteRepository = read(
    'apps/funding-api/src/sponsorship-documents/credit-notes.repository.ts'
  );
  const documentQueries = read(
    'apps/funding-api/src/sponsorship-documents/queries.ts'
  );
  const documentMapping = read(
    'apps/funding-api/src/sponsorship-invoice.mapping.ts'
  );
  const migration = read(
    'apps/funding-api/migrations/007_add_admin_audit_and_publication_drafts.sql'
  );
  const refundStatusMigration = read(
    'apps/funding-api/migrations/013_add_sponsorship_refund_status.sql'
  );
  const refundAmountReasonMigration = read(
    'apps/funding-api/migrations/014_add_sponsorship_refund_amount_reason.sql'
  );
  const core = readFundingCoreSource(
    'admin-contributions',
    'admin-expenses',
    'admin-system',
    'sponsorship-documents',
    'sponsorship-contracts',
    'admin-pagination',
    'sponsor-media',
    'publication-contracts',
    'admin-audit'
  );
  const adminDocs = read('docs/technical/admin-api.md');

  assertIncludesAll(
    routes,
    [
      "path: 'login'",
      'AdminLoginPageComponent',
      'adminSessionRequired',
      "createUrlTree(['/admin/login']",
      "path: 'fundraiser'",
      'canMatch: [adminSessionRequired]',
      'AdminDashboardPageComponent',
      "path: 'fundraiser/contributions'",
      'AdminContributionsPageComponent',
      "path: 'fundraiser/invoices'",
      'AdminInvoicesPageComponent',
      "path: 'fundraiser/publications'",
      'AdminPublicationsPageComponent',
      "path: 'fundraiser/expenses'",
      'AdminExpensesPageComponent',
      "path: 'fundraiser/transparency'",
      'AdminTransparencyPageComponent',
      "path: 'fundraiser/audit'",
      'AdminAuditPageComponent',
      "path: 'fundraiser/email-queue'",
      'AdminEmailQueuePageComponent',
      "path: 'fundraiser/setup'",
      'AdminSetupPageComponent'
    ],
    'admin Angular routes'
  );

  assertIncludesAll(
    adminNav,
    [
      "url: '/admin/fundraiser'",
      "url: '/admin/fundraiser/contributions'",
      "url: '/admin/fundraiser/sponsors'",
      "url: '/admin/fundraiser/invoices'",
      "url: '/admin/fundraiser/publications'",
      "url: '/admin/fundraiser/expenses'",
      "url: '/admin/fundraiser/transparency'",
      "url: '/admin/fundraiser/audit'",
      "url: '/admin/fundraiser/email-queue'",
      "url: '/admin/fundraiser/setup'"
    ],
    'admin navigation'
  );

  assertIncludesAll(
    siteMusic,
    [
      'isAdminRoute()',
      "routerPath.startsWith('/admin/')",
      "browserPath.startsWith('/admin/')",
      'this.isAvailable.set(false)',
      'this.stopMusic()'
    ],
    'admin music suppression'
  );

  assertIncludesAll(
    adminService,
    [
      'getDashboard',
      '/admin/dashboard',
      'getSetupStatus',
      '/admin/setup-status',
      'sendEmailTest',
      '/admin/email/test',
      'getEmailQueue',
      '/admin/email-queue',
      'retryEmailQueueMessage',
      '/admin/email-queue/retry',
      'getSponsorshipInvoices',
      '/admin/sponsorship-invoices',
      'backfillSponsorshipInvoices',
      '/admin/sponsorship-invoices/backfill',
      'resendSponsorshipInvoice',
      '/admin/sponsorship-invoices/resend',
      'getSponsorshipInvoicePdf',
      '/admin/sponsorship-invoices/pdf',
      'resendSponsorshipCreditNote',
      '/admin/sponsorship-credit-notes/resend',
      'getSponsorshipCreditNotePdf',
      '/admin/sponsorship-credit-notes/pdf',
      'getContributions',
      '/admin/contributions',
      'getContributionsCsv',
      '/admin/contributions.csv',
      'getExpenses',
      '/admin/expenses',
      'updateExpense',
      '/admin/expenses/update',
      'getTransparency',
      '/admin/transparency',
      'getPublicationDrafts',
      '/admin/publication-drafts',
      'updatePublicationDraft',
      '/admin/publication-drafts/update',
      'getAuditLog',
      '/admin/audit-log',
      'uploadSponsorLogo',
      'getSponsorLogoPreview',
      'deleteSponsorLogo',
      '/admin/sponsorships/logo',
      '/admin/sponsorships/logo/delete',
      'reviewSponsorship',
      '/admin/sponsorships/review',
      'refundSponsorship',
      '/admin/sponsorships/refund',
      'AdminSponsorshipListQuery',
      'URLSearchParams',
      'expectedVersion',
      'errorMessageFromResponse',
      'FormData',
      'getSavedAdminToken',
      'saveAdminToken',
      'clearAdminSession',
      'restoreSession',
      'signIn',
      'createAdminSession',
      '/admin/session',
      'openg7-admin-session-token',
      'openg7-admin-session-expires-at'
    ],
    'admin service'
  );

  assertIncludesAll(
    loginPage,
    ['Acces admin', 'signIn()', 'restoreSession', 'navigateByUrl', 'returnUrl'],
    'admin login page'
  );

  assertIncludesAll(
    dashboardPage,
    [
      'sponsorship_review.pending',
      'feed_publication.active',
      'stripe_events.failed',
      'openg7-admin-cockpit-activity',
      '[showContributionsLink]="true"',
      'openg7-admin-attention-panel'
    ],
    'admin dashboard page'
  );
  assert.equal(
    (dashboardPage.match(/<openg7-admin-cockpit-activity\b/g) ?? []).length,
    1,
    'the cockpit exposes one recent activity feed'
  );
  assertIncludesAll(
    cockpitActivity,
    [
      'data.items',
      'item.adminUrl',
      'showContributionsLink()',
      'routerLink="/admin/fundraiser/contributions"'
    ],
    'cockpit activity and contribution access'
  );
  assertIncludesAll(
    read('apps/funding-api/src/contributions-dashboard.repository.ts'),
    ['recent_contributions: recentContributions'],
    'preserved admin dashboard API contract'
  );
  for (const source of [
    'apps/funding-web/src/app/features/funding/components/admin-pilotage/editorial-programme.component.html',
    'apps/funding-web/src/app/features/funding/pages/admin-editorial-programme-page/admin-editorial-programme-page.component.html'
  ]) {
    assert.doesNotMatch(
      read(source),
      /openg7AutomaticPrepare|automaticPrepare/,
      'editorial confirmations remain outside the automatic preparation catalogue'
    );
  }

  assertIncludesAll(
    contributionsPage,
    [
      'filteredContributions',
      'typeFilter',
      'statusFilter',
      'publicFilter',
      'exportCsv',
      'saveCsv',
      'contribution.public_reference',
      'reference-cell',
      'selectedContributionId',
      'queryParamMap',
      'Détail de la contribution'
    ],
    'admin contributions page'
  );

  assertIncludesAll(
    sponsorsPage,
    [
      'sponsorListRows',
      'reviewFilter',
      'feedFilter',
      'paymentFilter',
      'pagination().totalItems',
      'response.items ?? response.sponsorships',
      'sponsors-board',
      'sponsor-detail-panel',
      'selectedSponsorDetailHeader',
      'openg7-admin-sponsor-detail-header',
      'data-og7="dossier-back"',
      '(click)="closeDetails()"',
      'selectedSponsorNote',
      'openg7-admin-sponsor-detail-overview',
      'selectedSponsorDetailIdentity',
      'openg7-admin-sponsor-detail-identity',
      'openg7-admin-sponsor-detail-tabs',
      'visibleCount',
      'activeCount',
      'totalContribution',
      'uploadLogo',
      'deleteLogo',
      'logoPreviewSourceFor',
      'secondary-danger-action',
      'sponsorship.public_reference',
      'copyReference',
      'sponsorLogoMaxBytes',
      'review-toast',
      'selection-pulse',
      'sponsorshipProcessingState',
      'sponsorshipRowStateClass',
      'scrollSelectedSponsorshipIntoView',
      'scrollIntoView',
      'reviewMessageTimers',
      'setTimeout(() => {',
      '}, 3000)',
      'reviewSuccessMessage',
      'openRejectionPanel',
      'confirmRejection',
      'rejection-workflow',
      'notifySponsor',
      'refundHandling',
      'refund-workflow',
      'openRefundPanel',
      'confirmRefund',
      'refundConfirmationText',
      'refundActionId',
      'canRefundSponsorship',
      'refundWorkflowStatusLabel',
      'refundWorkflowTimelineLabel',
      'refundWorkflowStatusClass',
      'stripeRefundReasonLabel',
      'refundAmountFor',
      'refundDraftAmountLabel',
      'setRefundDraftReason',
      'refundAmount',
      'refundReason',
      'refundHistoryEntriesFor',
      'refundAuditEntriesFor',
      'refundHistoryEntryClass',
      'SponsorRefundHistoryEntry',
      "activeTab() === 'refund'",
      'sponsorship_refund_status',
      'refund-badge',
      'refund-processing',
      'refund-completed',
      'refund-summary-grid',
      'data-og7="dossier-refund-timeline"',
      'data-og7="dossier-refund-audit"',
      'metadataString',
      'refundHandlingAuditLabel',
      'creditNoteNumber',
      'refundNotificationResultLabel',
      'Envoyer le courriel de remboursement',
      'refundSponsorship',
      'admin_audit_entries',
      'adminAuditLabel',
      'adminHistoryActor(entry.actor',
      '{{ entry.actorLabel }}',
      '{{ entry.actorDetail }}',
      'paymentEligibilityMessage',
      'canApproveSponsorship',
      'canSavePublication',
      'expectedVersion: sponsorship.version',
      'messageFromError'
    ],
    'admin sponsorship filters'
  );

  assertIncludesAll(
    sponsorsResults,
    [
      'data-og7="sponsor-row"',
      '[attr.data-og7-id]="row.id"',
      '[attr.aria-current]',
      'selectedSponsorshipId() === row.id',
      '(click)="selectSponsorship.emit(row.id)"',
      'row.reviewStatusLabel',
      'row.visibilityLabel',
      'row.feedStatusLabel',
      'row.paymentStatusLabel',
      'row.refundWorkflowStatusLabel'
    ],
    'admin sponsorship selectable rows and independent statuses'
  );

  assertIncludesAll(
    sponsorDetailHeader,
    [
      'AdminSponsorDetailHeaderView',
      'ChangeDetectionStrategy.OnPush',
      'detail-header',
      'detail-badges',
      'detail-meta'
    ],
    'admin sponsor detail header component'
  );

  assertIncludesAll(
    sponsorDetailTabs,
    [
      'SponsorDetailsTab',
      'ChangeDetectionStrategy.OnPush',
      'detail-tabs',
      'activeTabChange',
      'aria-current'
    ],
    'admin sponsor detail tabs component'
  );

  assertIncludesAll(
    sponsorDetailOverview,
    [
      'SponsorOverviewView',
      'ChangeDetectionStrategy.OnPush',
      'data-og7="overview-stat"',
      'data-og7="overview-priority"',
      'data-og7="overview-domains"',
      'navigate = output<OverviewDestination>()'
    ],
    'read-only statistical overview'
  );
  assertIncludesAll(
    sponsorNote,
    [
      'AdminSponsorNoteView',
      'reviewNoteChange = output<string>()',
      'saveReviewNote = output<void>()',
      'onReviewNoteInput',
      '<label for="sponsor-review-note">',
      'id="sponsor-review-note"',
      'is-dirty'
    ],
    'private note editor in the global dossier toolbar'
  );

  assertIncludesAll(
    sponsorDetailMedia,
    [
      'AdminSponsorDetailIdentityView',
      'ChangeDetectionStrategy.OnPush',
      'moderationChanged = output<void>()',
      '<openg7-media-review-workspace'
    ],
    'admin sponsor detail media component'
  );
  const mediaWorkspace = read(
    'apps/funding-web/src/app/features/funding/components/media-review/media-review-workspace.component.html'
  );
  const mediaWorkspaceComponent = read(
    'apps/funding-web/src/app/features/funding/components/media-review/media-review-workspace.component.ts'
  );
  const mediaCommandsComponent = read(
    'apps/funding-web/src/app/features/funding/components/media-review/media-review-commands.component.ts'
  );
  const mediaCommands = read(
    'apps/funding-web/src/app/features/funding/components/media-review/media-review-commands.component.html'
  );
  assertIncludesAll(
    mediaWorkspace,
    [
      'data-og7="media-gallery"',
      'data-og7="media-inspector"',
      '<openg7-media-review-commands',
      '[commands]="commands"',
      '[view]="this"',
      '[thumbnails]="thumbnails"'
    ],
    'media workspace gallery, inspector and composed command surface'
  );
  assertIncludesAll(
    mediaWorkspaceComponent,
    [
      "from './media-review-commands.component.js'",
      'MediaReviewCommandsComponent'
    ],
    'media workspace command component dependency'
  );
  assert.match(
    mediaWorkspaceComponent,
    /imports:\s*\[[\s\S]*?MediaReviewCommandsComponent/,
    'media workspace imports the rendered command component'
  );
  assertIncludesAll(
    mediaCommandsComponent,
    [
      "selector: 'openg7-media-review-commands'",
      "templateUrl: './media-review-commands.component.html'",
      'input.required<MediaReviewCommands>()'
    ],
    'media command component owns the command controller and its template'
  );
  assertIncludesAll(
    mediaCommands,
    [
      'data-og7="media-batch-manifest"',
      'data-og7="media-manifest-confirmation"',
      'data-og7="media-batch-execute"'
    ],
    'media workspace selection and explicit human manifest'
  );

  assertIncludesAll(
    sponsorLogoPanel,
    [
      'secondary-danger-action',
      'compact-definition-list',
      'data-og7="admin-sponsor-logo-upload"',
      'image/png,image/jpeg,image/webp'
    ],
    'admin sponsor logo panel'
  );

  assertIncludesAll(
    mediaWorkspace,
    ['data-og7="media-inspector-alt"', "t('altText')"],
    'single media inspector'
  );

  assertIncludesAll(
    invoicesPage,
    [
      'getSponsorshipInvoices',
      'resendSponsorshipInvoice',
      'selectedInvoice',
      'selectedInvoiceId',
      'credit_notes',
      'credit-notes-panel',
      'downloadInvoicePdf',
      'downloadCreditNotePdf',
      'backfillInvoices',
      'backfillSponsorshipInvoices',
      'Generer factures manquantes',
      'created_count',
      'remaining_count',
      'Telecharger PDF',
      'saveBlob',
      'last_email_status',
      'last_email_recipient',
      'credit_note_number',
      'invoice_number',
      'line_items',
      'stripe_refund_id',
      'stripe_session_id',
      'Renvoyer avoir',
      'Renvoyer'
    ],
    'admin invoice page'
  );
  assert.ok(
    invoicesPage.includes('backfillMessage') ||
      invoicesPage.includes('backfillResultMessage'),
    'admin invoice page must expose backfill result feedback'
  );

  assertIncludesAll(
    emailQueuePage,
    [
      'AdminEmailQueueResponse',
      'getEmailQueue',
      'retryEmailQueueMessage',
      'filteredMessages',
      'statusFilter',
      'retryMessage',
      'Relancer',
      'queued_count',
      'failed_count',
      'retryable_count',
      'last_error'
    ],
    'admin email queue page'
  );

  assertIncludesAll(
    expensesPage,
    [
      'createExpense',
      'saveExpense',
      'filteredExpenses',
      'published',
      'archived'
    ],
    'admin expenses page'
  );

  assertIncludesAll(
    transparencyPage,
    [
      'getTransparency',
      'publishedExpenses',
      'public_summary',
      'expenses_summary'
    ],
    'admin transparency page'
  );

  assertIncludesAll(
    publicationsPage,
    [
      'eligibleSponsorships',
      'createPublicationDraft',
      'updatePublicationDraft',
      'copyDraft',
      'pending_review',
      'published'
    ],
    'admin publications page'
  );

  assertIncludesAll(
    auditPage,
    ['getAuditLog', 'filteredEntries', 'entityLabel', 'Journal admin'],
    'admin audit page'
  );

  assertIncludesAll(
    setupPage,
    [
      'getSetupStatus',
      'sendEmailTest',
      'tourSteps',
      'data-tour-anchor="stripe"',
      'data-tour-anchor="email"',
      'data-tour-anchor="queue"',
      'data-tour-anchor="database"',
      'SMTP_ENABLED',
      'SMTP_PASSWORD',
      'MAIL_FROM_ADDRESS',
      'FUNDING_ADMIN_NOTIFICATION_EMAIL',
      'FUNDING_ADMIN_REVIEW_REMINDER_ENABLED',
      'FUNDING_ADMIN_REVIEW_REMINDER_MIN_AGE_DAYS',
      'FUNDING_ADMIN_REVIEW_REMINDER_POLL_INTERVAL_MS',
      'FUNDING_ADMIN_REVIEW_REMINDER_MAX_ITEMS',
      'STRIPE_SECRET_KEY',
      'STRIPE_WEBHOOK_SECRET',
      'DATABASE_URL'
    ],
    'admin setup page'
  );

  assertIncludesAll(
    api,
    [
      "'/admin/dashboard'",
      "'/admin/setup-status'",
      "'/admin/email/test'",
      "'/admin/email-queue'",
      "'/admin/email-queue/retry'",
      "'/admin/sponsorship-invoices'",
      "'/admin/sponsorship-invoices/backfill'",
      "'/admin/sponsorship-invoices/pdf'",
      "'/admin/sponsorship-invoices/resend'",
      "'/admin/sponsorship-credit-notes/pdf'",
      "'/admin/sponsorship-credit-notes/resend'",
      'listAdminSponsorshipInvoices',
      'getSponsorshipInvoiceById',
      'getAdminSponsorshipInvoiceById',
      'backfillMissingSponsorshipInvoices',
      'renderSponsorshipInvoicePdf',
      'renderSponsorshipCreditNotePdf',
      "'application/pdf'",
      'queueAdminDocumentResend',
      'queueSponsorshipCreditNoteEmail',
      'queueSponsorshipRejectionEmail',
      'queueSponsorshipRefundEmail',
      'sponsorship_invoice.backfill',
      'buildAdminSetupStatus',
      'queueEmailConfigurationTest',
      'getEmailQueueStatus',
      'listAdminEmailQueue',
      'retryAdminEmailQueueMessage',
      'email_queue.retry',
      'AdminEmailQueueRetryResult',
      "'/admin/contributions'",
      "'/admin/contributions.csv'",
      "'/admin/session'",
      "'/admin/sponsorships/logo'",
      "'/admin/sponsorships/logo/delete'",
      "'/admin/sponsorships/media'",
      "'/admin/sponsorships/media/review'",
      "'/admin/sponsorships/media/delete'",
      "'/sponsorship-followup/media'",
      "'/sponsorship-followup/media/delete'",
      "'/admin/sponsorships/review'",
      "'/admin/sponsorships/refund'",
      'parseAdminSponsorshipsQuery',
      'adminSponsorshipPageSizes',
      'SPONSORSHIP_CONCURRENT_UPDATE',
      'SPONSORSHIP_PAYMENT_NOT_ELIGIBLE',
      'SPONSORSHIP_REFUND_NOT_ELIGIBLE',
      'isValidAdminExpectedVersion',
      'stripe.refunds.create',
      'sponsorship_refund.stripe_full',
      'sponsorship_refund.stripe_partial',
      'requestedRefundAmountCents',
      'reason: refundReason',
      'refundWorkflowStatus',
      'fullRefund',
      'refundReason',
      'createSponsorshipCreditNoteForRefund',
      'sponsorship-refund-email:',
      'getSponsorshipRefundTarget',
      'updateSponsorshipRefundWorkflowStatus',
      'updateContributionStatusByPaymentIntent',
      'SPONSOR_LOGO_PUBLIC_PATH_PREFIX',
      'FUNDING_SPONSOR_LOGO_STORAGE_DIR',
      'FUNDING_SPONSOR_LOGO_MAX_BYTES',
      'FUNDING_SPONSOR_MEDIA_MAX_BYTES',
      'FUNDING_SPONSOR_MEDIA_MAX_SUPPORTING_IMAGES',
      'processSponsorImage',
      'sponsorship.media.${reviewStatus}',
      'parseMultipartFormData',
      'detectSponsorLogoFileType',
      'deleteControlledSponsorLogoFile',
      'getAdminSponsorshipLogoUrl',
      'clearSponsorshipLogoUrl',
      'isPublicApprovedSponsorshipLogoUrl',
      'sponsorship.logo.upload',
      'sponsorship.logo.delete',
      "'/admin/expenses'",
      "'/admin/expenses/update'",
      "'/admin/transparency'",
      "'/admin/publication-drafts'",
      "'/admin/publication-drafts/update'",
      "'/admin/audit-log'",
      'ensureAdminAccess',
      'createAdminSession',
      'verifyAdminSession',
      'FUNDING_ADMIN_SESSION_SECRET',
      'FUNDING_ADMIN_SESSION_TTL_MINUTES',
      'public_reference',
      'insertAdminAuditLog',
      'exportAdminContributions',
      'writeCsv'
    ],
    'admin API routes'
  );

  assertIncludesAll(
    read('apps/funding-api/src/sponsor-media/persistence-write.ts'),
    ['sponsorship.media.upload', 'insertAdminAuditLog(client,'],
    'transactional sponsor media upload owner'
  );

  assertIncludesAll(
    webhookService,
    [
      'charge.refunded',
      'syncStripeChargeRefunds',
      'eventId: event.id',
      'statusUpdated: result.statusUpdated'
    ],
    'Stripe refund webhook'
  );

  assertIncludesAll(
    refundService,
    [
      "refund.status === 'succeeded'",
      "'stripe-refund:' + refund.id",
      'settleSponsorshipRefundOperation',
      'confirmedAmount >= charge.amount',
      "status: 'refunded'"
    ],
    'Stripe confirmed refund synchronization'
  );

  assertIncludesAll(
    emailService,
    [
      "'sponsorship_rejection'",
      "'sponsorship_refund'",
      "'sponsorship_credit_note'",
      'queueSponsorshipRejectionEmail',
      'queueSponsorshipRefundEmail',
      'queueSponsorshipCreditNoteEmail',
      'renderSponsorshipRejectionEmail',
      'renderSponsorshipRefundEmail',
      'renderSponsorshipCreditNoteEmail',
      'refundHandling',
      'listAdminEmailQueue',
      'getAdminEmailQueueMessageById',
      'retryAdminEmailQueueMessage'
    ],
    'admin rejection email service'
  );
  assertIncludesAll(
    emailQueue,
    ["to_regclass('public.email_messages')", 'AdminEmailQueueResponse'],
    'admin email queue repository'
  );

  assertIncludesAll(
    pdfService,
    [
      "import PDFDocument from 'pdfkit';",
      'renderSponsorshipInvoicePdf',
      'renderSponsorshipCreditNotePdf',
      'sponsorshipInvoicePdfFilename',
      'sponsorshipCreditNotePdfFilename'
    ],
    'admin sponsorship PDF service'
  );

  assertIncludesAll(apiPackage, ['"pdfkit"', '"@types/pdfkit"'], 'API package');

  assertIncludesAll(
    repository,
    [
      'getAdminDashboard',
      'listAdminContributions',
      'getAdminContributionsSummary',
      'getAdminStripeEventSummary',
      'listRecentAdminContributions',
      'AdminSponsorshipListInput',
      'AdminSponsorshipListResult',
      'mapAdminSponsorshipRow',
      'listAdminSponsorshipAuditEntries',
      "to_regclass('public.admin_audit_log')",
      'admin_audit_entries: adminAuditEntries',
      'adminSponsorshipListOrderBy',
      'payment_not_eligible',
      'updated_at::text AS version',
      'getSponsorshipRefundTarget',
      'updateSponsorshipRefundWorkflowStatus',
      'updateSponsorshipRefundWorkflowStatusByPaymentIntent',
      'allowedSponsorshipRefundWorkflowStatuses',
      'allowedSponsorshipStripeRefundReasons',
      'sponsorship_refund_status',
      'sponsorship_refund_amount_cents',
      'sponsorship_refund_reason',
      'stripe_payment_intent_id',
      'updateSponsorshipLogoUrl',
      'clearSponsorshipLogoUrl',
      'getAdminSponsorshipLogoUrl',
      'previous_logo_url',
      'isPublicApprovedSponsorshipLogoUrl'
    ],
    'admin repository'
  );

  assertIncludesAll(
    adminRepository,
    [
      'listAdminPublicationDrafts',
      'createAdminPublicationDraft',
      'updateAdminPublicationDraft',
      'listAdminExpenses',
      'createAdminExpense',
      'updateAdminExpense',
      'input.publishedAt === undefined',
      'insertAdminAuditLog',
      'listAdminAuditLog',
      'allowedPublicationDraftStatuses'
    ],
    'admin publication and audit repository'
  );

  assertIncludesAll(
    invoiceRepository,
    [
      'listAdminSponsorshipInvoices',
      'getSponsorshipInvoiceById',
      'getAdminSponsorshipInvoiceById',
      'latestInvoiceEmailJoin',
      'AdminSponsorshipInvoicesResponse'
    ],
    'admin invoice repository'
  );

  assertIncludesAll(
    invoiceBackfill,
    [
      'backfillMissingSponsorshipInvoices',
      'SponsorshipInvoiceBackfillCandidateRow',
      'invoice.id IS NULL'
    ],
    'invoice backfill repository'
  );
  assertIncludesAll(
    creditNoteRepository,
    [
      'getAdminSponsorshipCreditNoteById',
      'createSponsorshipCreditNoteForRefund',
      "metadata->>'creditNoteId'"
    ],
    'admin credit note repository'
  );
  assertIncludesAll(documentQueries, ['last_email_status'], 'document queries');
  assertIncludesAll(documentMapping, ['credit_notes'], 'document mapping');

  assertIncludesAll(
    migration,
    [
      'admin_audit_log',
      'sponsor_publication_drafts',
      'idx_sponsor_publication_drafts_unique_channel'
    ],
    'admin publication and audit migration'
  );

  assertIncludesAll(
    refundStatusMigration,
    [
      'sponsorship_refund_status',
      "'not_requested'",
      "'completed'",
      'sponsorship_refund_requested_at',
      'sponsorship_refund_processed_at',
      'sponsorship_refund_completed_at',
      'sponsorship_refund_id',
      'sponsorship_refund_error',
      'fund_contributions_sponsorship_refund_status_check',
      'idx_fund_contributions_sponsorship_refund_status'
    ],
    'admin sponsorship refund status migration'
  );

  assertIncludesAll(
    refundAmountReasonMigration,
    [
      'sponsorship_refund_amount_cents',
      'sponsorship_refund_reason',
      'fund_contributions_sponsorship_refund_amount_check',
      'fund_contributions_sponsorship_refund_reason_check',
      "'requested_by_customer'",
      "'duplicate'",
      "'fraudulent'"
    ],
    'admin sponsorship refund amount and reason migration'
  );

  assertIncludesAll(
    core,
    [
      'AdminDashboardResponse',
      'readonly recent_contributions: readonly AdminContributionRecord[];',
      'AdminContributionRecord',
      'AdminContributionsResponse',
      'AdminContributionsSummary',
      'AdminExpenseRecord',
      'AdminExpensesResponse',
      'AdminTransparencyResponse',
      'AdminSessionResponse',
      'AdminSetupStatusResponse',
      'AdminEmailTestRequest',
      'AdminEmailTestResult',
      'AdminEmailQueueResponse',
      'AdminEmailQueueMessageRecord',
      'AdminEmailQueueRetryRequest',
      'AdminEmailQueueRetryResult',
      'AdminSponsorshipInvoiceRecord',
      'AdminSponsorshipCreditNoteRecord',
      'AdminSponsorshipInvoicesResponse',
      'AdminSponsorshipInvoiceBackfillRequest',
      'AdminSponsorshipInvoiceBackfillResult',
      'AdminSponsorshipInvoiceResendRequest',
      'AdminSponsorshipInvoiceResendResult',
      'AdminSponsorshipCreditNoteResendRequest',
      'AdminSponsorshipCreditNoteResendResult',
      'AdminSponsorshipRejectionRefundHandling',
      'AdminSponsorshipRefundRequest',
      'AdminSponsorshipRefundResult',
      'AdminSponsorshipRefundWorkflowStatus',
      'AdminSponsorshipStripeRefundReason',
      'readonly sponsorship_refund_status: AdminSponsorshipRefundWorkflowStatus;',
      'readonly sponsorship_refund_amount: number | null;',
      'readonly sponsorship_refund_reason: AdminSponsorshipStripeRefundReason | null;',
      'readonly refundWorkflowStatus: AdminSponsorshipRefundWorkflowStatus;',
      'readonly fullRefund: boolean;',
      'AdminPagination',
      'readonly admin_audit_entries: readonly AdminAuditLogEntry[];',
      'readonly version: string;',
      'readonly items: readonly AdminSponsorshipRecord[];',
      'readonly expectedVersion: string;',
      'AdminSponsorLogoUploadResult',
      'AdminSponsorLogoDeleteResult',
      'public_reference',
      'PublicationDraftStatus',
      'AdminPublicationDraftRecord',
      'AdminAuditLogEntry'
    ],
    'admin shared contracts'
  );

  assertIncludesAll(
    [
      adminDocs,
      read('docs/technical/public-api.md'),
      read('docs/operations/database-migrations.md')
    ].join('\n'),
    [
      '/admin/fundraiser',
      '/admin/fundraiser/setup',
      '/admin/fundraiser/email-queue',
      '/admin/fundraiser/invoices',
      'POST /api/admin/session',
      'GET /api/admin/dashboard',
      'GET /api/admin/setup-status',
      'POST /api/admin/email/test',
      'GET /api/admin/email-queue',
      'POST /api/admin/email-queue/retry',
      'GET /api/admin/sponsorship-invoices',
      'POST /api/admin/sponsorship-invoices/backfill',
      'GET /api/admin/sponsorship-invoices/pdf?invoiceId=<uuid>',
      'POST /api/admin/sponsorship-invoices/resend',
      'GET /api/admin/sponsorship-credit-notes/pdf?creditNoteId=<uuid>',
      'POST /api/admin/sponsorship-credit-notes/resend',
      'POST /api/admin/sponsorships/logo',
      'GET /api/admin/sponsorships/logo',
      'POST /api/admin/sponsorships/logo/delete',
      'POST /api/admin/sponsorships/refund',
      'GET /api/public/sponsor-logos/<file>',
      'GET /api/admin/contributions',
      'POST /api/admin/contributions.csv',
      'GET /api/admin/expenses',
      'GET /api/admin/transparency',
      'GET /api/admin/publication-drafts',
      'GET /api/admin/audit-log',
      '007_add_admin_audit_and_publication_drafts.sql',
      '010_create_email_messages.sql',
      '011_create_sponsorship_invoices.sql',
      '012_create_sponsorship_credit_notes.sql',
      '013_add_sponsorship_refund_status.sql',
      '014_add_sponsorship_refund_amount_reason.sql'
    ],
    'admin docs'
  );
});
