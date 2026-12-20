import { NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  PLATFORM_ID,
  TemplateRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  ActivatedRoute,
  convertToParamMap,
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationSkipped,
  NavigationStart,
  Router,
  RouterLink,
  type UrlTree
} from '@angular/router';
import type {
  AdminPreparationCheck,
  AdminSponsorshipProgress,
  PublicationWorkshopState,
  SandboxAiProvider,
  AdminPreflightWorkSessionCheckpoint,
  AdminPreflightWorkSessionFilters,
  AdminServicePreparationDecisionRequest,
  AdminServicePreparationSaveDraftRequest,
  AdminServicePreparationDecisionKind,
  AdminServicePreparationReceipt
} from '@openg7/funding-core';

import en from '../../../../../assets/i18n/admin-preflight-examination.en.json' with { type: 'json' };
import fr from '../../../../../assets/i18n/admin-preflight-examination.fr-CA.json' with { type: 'json' };
import {
  sandboxWorkshopStatus,
  type SandboxControl
} from '../../models/sandbox-workshop.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminDashboardRequestError } from '../../services/funding-admin-session.js';
import { matchesDraft } from '../../services/funding-admin-preflight-examination.client.js';
import { AdminConfirmationService } from '../../services/admin-confirmation.service.js';
import { AdminPreflightWorkSessionCoordinator } from '../../services/admin-preflight-work-session-coordinator.js';
import { AdminSponsorshipConsentController } from '../../services/admin-sponsorship-consent-controller.js';
import { AdminAssistantContextComponent } from '../admin-assistant/admin-assistant-context.component.js';
import { AdminDrawerComponent } from '../admin-ui/admin-drawer.component.js';
import { FundingModerationActionsComponent } from '../admin-moderation/funding-moderation-actions.component.js';
import {
  AdminIconComponent,
  type AdminIconName
} from '../admin-ui/admin-icon.component.js';
import { publicationReturnId } from '../admin-sponsors/publication-monitor-navigation.js';
import { AdminPublicationWorkshopComponent } from '../admin-sponsors/admin-publication-workshop.component.js';

import { PreflightServicePreviewComponent } from './preflight-service-preview.component.js';
import { AdminSponsorshipConsentFormComponent } from './admin-sponsorship-consent-form.component.js';
import {
  blockerOwnerCode,
  guidedCheckKey,
  guidedOwnerUrl,
  preflightApprovalGuidance,
  preflightBlockerLabel,
  preflightCheckLabel,
  preflightCheckState,
  preflightControl,
  preflightInterventions,
  preflightOwnerUrl
} from './admin-preflight-examination.presentation.js';
import type {
  InterventionAction,
  PreflightApprovalGuidance
} from './admin-preflight-examination.presentation.js';
import { projectPreflightExaminationNavigation } from './admin-preflight-examination-navigation.js';

type Section = 'preview' | 'text' | 'media' | 'checks' | 'details' | 'history';
type Viewport = 'desktop' | 'tablet' | 'mobile';
type State =
  'loading' | 'ready' | 'unavailable' | 'forbidden' | 'not_found' | 'expired';
/** One exact promised passage, reviewed through Funding's existing preparation owner. */
@Component({
  selector: 'openg7-admin-preflight-examination',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    RouterLink,
    AdminIconComponent,
    AdminPublicationWorkshopComponent,
    PreflightServicePreviewComponent,
    AdminDrawerComponent,
    AdminSponsorshipConsentFormComponent,
    AdminAssistantContextComponent,
    FundingModerationActionsComponent
  ],
  templateUrl: './admin-preflight-examination.component.html',
  styleUrls: [
    '../admin-ui/admin-theme.css',
    '../admin-ui/admin-controls.css',
    './admin-preflight-examination.component.css',
    './admin-preflight-work-session.css'
  ],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdminPreflightExaminationComponent {
  readonly contributionId = input.required<string>();
  readonly obligationId = input.required<string>();
  readonly embedded = input(false);
  readonly trackingInterrupted = input(false);
  readonly focusConsent = input(false);
  private consentFocused = false;
  readonly siblingRequested = output<string>();
  readonly workshopRequested = output<void>();
  readonly workshopState = input<PublicationWorkshopState | null>(null);
  readonly workshopDossier = input<AdminSponsorshipProgress | null>(null);
  readonly draftAdopted = output<void>();
  readonly inlineWorkshop =
    viewChild<AdminPublicationWorkshopComponent>('inlineWorkshop');
  readonly transferring = signal(false);
  readonly sandboxProvider = input<SandboxAiProvider | null>(null);
  readonly controlRequested = output<SandboxControl>();
  readonly draftStep = computed(() => {
    const provider = this.sandboxProvider();
    return provider
      ? sandboxWorkshopStatus(
          this.workshopState(),
          this.contributionId(),
          this.obligationId(),
          provider
        )
      : 'unavailable';
  });
  readonly returnRequested = output<void>();
  readonly decisionActions = viewChild<TemplateRef<unknown>>('decisionActions');
  private readonly actionsTrigger =
    viewChild<ElementRef<HTMLElement>>('actionsTrigger');
  readonly admin = inject(FundingAdminService);
  readonly work = inject(AdminPreflightWorkSessionCoordinator);
  readonly i18n = inject(FundingI18nService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly routeParams = toSignal(this.route.queryParamMap);
  // A local selection keeps the same revision checks without changing the host URL.
  private readonly localParams = linkedSignal(() =>
    convertToParamMap({
      sponsorshipId: this.contributionId(),
      obligationId: this.obligationId()
    })
  );
  private readonly params = computed(() =>
    this.embedded() ? this.localParams() : this.routeParams()
  );
  readonly publicationReturn = computed(() =>
    publicationReturnId(this.params()?.get('publicationReturn'))
  );
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly injector = inject(Injector);
  private readonly confirmation = inject(AdminConfirmationService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly title = viewChild<ElementRef<HTMLElement>>('title');
  private readonly reasonInput =
    viewChild<ElementRef<HTMLTextAreaElement>>('reasonInput');
  private readonly enlargedDialog =
    viewChild<ElementRef<HTMLDialogElement>>('enlargedDialog');
  private readonly enlargeButton =
    viewChild<ElementRef<HTMLButtonElement>>('enlargeButton');
  readonly state = signal<State>('loading');
  readonly receipt = signal<AdminServicePreparationReceipt | null>(null);
  readonly section = signal<Section>('preview');
  readonly viewport = signal<Viewport>('desktop');
  readonly enlarged = signal(false);
  readonly consentOpened = signal(false);
  readonly consentRequestOpened = signal(false);
  readonly consentRequestBusy = signal(false);
  readonly textReviewBusy = signal(false);
  private readonly textReviewContext = signal<{
    contributionId: string;
    obligationId: string;
    draftId: string;
    version: string;
    identity: string;
  } | null>(null);
  readonly textReviewSubject = computed(() => {
    const context = this.textReviewContext(),
      receipt = this.receipt();
    return context &&
      this.state() === 'ready' &&
      receipt?.draft?.kind === 'publication' &&
      receipt.contributionId === context.contributionId &&
      receipt.service.id === context.obligationId &&
      receipt.draft.id === context.draftId &&
      receipt.version === context.version &&
      this.work.identityKey() === context.identity
      ? { type: 'publication_draft' as const, id: context.draftId }
      : null;
  });
  readonly consent = new AdminSponsorshipConsentController({
    client: this.admin.sponsorshipConsent,
    permitted: () =>
      this.state() === 'ready' &&
      !this.readOnly() &&
      !this.busy() &&
      !this.mediaBusy() &&
      !this.work.busy() &&
      !this.consentRequestBusy() &&
      !this.work.unresolved() &&
      !this.decisionUncertain() &&
      !this.draftUncertain(),
    confirm: (intent, summary) =>
      this.confirmation.confirm(
        this.t('consent.confirm', { date: intent.agreedOn }),
        summary.contributionId
      ),
    refreshPreparation: async () => {
      const key = this.selectionKey;
      await this.load(true, true);
      if (key !== this.selectionKey || this.state() !== 'ready')
        throw new Error('CONSENT_PREPARATION_REFRESH_REQUIRED');
    },
    accessLost: (status) => this.mediaAccessLost(status),
    storage: () =>
      this.browser
        ? (this.host.nativeElement.ownerDocument.defaultView?.sessionStorage ??
          null)
        : null
  });
  readonly sections: readonly Section[] = [
    'preview',
    'text',
    'media',
    'checks',
    'details',
    'history'
  ];
  readonly viewports: readonly Viewport[] = ['desktop', 'tablet', 'mobile'];
  readonly pendingDecision = signal<AdminServicePreparationDecisionKind | null>(
    null
  );
  readonly reason = signal('');
  readonly reasonInvalid = signal(false);
  readonly busy = signal(false);
  readonly mediaBusy = signal(false);
  readonly stale = signal(false);
  readonly message = signal<string | null>(null);
  readonly success = signal(false);
  readonly workNotice = signal<string | null>(null);
  readonly sessionExpanded = signal(false);
  readonly sourceChanged = signal(false);
  readonly decisionUncertain = signal(false);
  readonly decisionReconciled = signal(false);
  readonly draftUncertain = signal(false);
  readonly draftSourceConflict = signal(false);
  readonly draftTitle = signal('');
  readonly draftBody = signal('');
  readonly draftDisclosure = signal('');
  readonly savedReason = signal('');
  readonly savedPending = signal<AdminServicePreparationDecisionKind | null>(
    null
  );
  readonly draftDirty = computed(() => {
    const draft = this.receipt()?.draft;
    return (
      draft?.kind === 'publication' &&
      (this.draftTitle() !== draft.title ||
        this.draftBody() !== draft.body ||
        this.draftDisclosure() !== draft.disclosureText)
    );
  });
  readonly localDirty = computed(
    () =>
      this.draftDirty() ||
      this.reason() !== this.savedReason() ||
      this.pendingDecision() !== this.savedPending()
  );
  readonly continuationBlocked = computed(
    () =>
      this.busy() ||
      this.transferring() ||
      this.mediaBusy() ||
      this.consent.busy() ||
      this.consentRequestBusy() ||
      this.textReviewBusy() ||
      this.consent.uncertain() ||
      this.work.busy() ||
      this.work.unresolved() ||
      this.work.error() === 'conflict' ||
      this.decisionUncertain() ||
      this.draftUncertain()
  );
  readonly socialEditable = computed(
    () =>
      this.receipt()?.draft?.kind === 'publication' &&
      !this.readOnly() &&
      ['draft', 'pending_review'].includes(
        this.receipt()?.draft?.status ?? ''
      ) &&
      !['fulfilled', 'adjusted'].includes(
        this.receipt()?.service.obligationState ?? ''
      )
  );
  readonly finishDialog =
    viewChild<ElementRef<HTMLDialogElement>>('finishDialog');
  readonly leaveDialog =
    viewChild<ElementRef<HTMLDialogElement>>('leaveDialog');
  readonly leavePending = signal(false);
  private leaveResolve: ((accepted: boolean) => void) | null = null;
  private departureAccepted = false;
  private restoredCheckpoint = '';
  private decisionIntent: AdminServicePreparationDecisionRequest | null = null;
  private pendingDraft: AdminServicePreparationSaveDraftRequest | null = null;
  private draftAcknowledged = false;
  private readonly urlNormalizations = new Set<{
    url: string;
    selection: string;
    navigationId: number | null;
  }>();
  readonly versionMismatch = computed(() => {
    const expected = this.params()?.get('preparationVersion');
    return (
      !!expected && !!this.receipt() && expected !== this.receipt()!.version
    );
  });
  readonly readOnly = computed(() => this.admin.identity()?.role === 'reader');
  readonly sessionNeedsAttention = computed(() => {
    const session = this.work.current();
    return !!(
      (session && session.status !== 'active') ||
      this.sourceChanged() ||
      this.work.error() ||
      this.work.unresolved() ||
      this.decisionUncertain() ||
      this.draftUncertain()
    );
  });
  readonly canRequestConsent = computed(
    () =>
      this.state() === 'ready' &&
      !this.readOnly() &&
      !this.continuationBlocked() &&
      this.receipt()?.checks.some(
        (check) =>
          this.guidedCheckKey(check.code) === 'consent' &&
          check.state !== 'complete' &&
          check.state !== 'not_required'
      ) === true
  );
  readonly canDecide = computed(
    () =>
      this.state() === 'ready' &&
      this.receipt()?.canDecide === true &&
      !this.readOnly() &&
      !this.busy() &&
      !this.mediaBusy() &&
      !this.consent.busy() &&
      !this.consentRequestBusy() &&
      !this.textReviewBusy() &&
      !this.consent.uncertain() &&
      !this.work.busy() &&
      !this.work.unresolved() &&
      (!this.work.current() || this.work.current()?.status === 'active') &&
      !this.decisionUncertain() &&
      !this.draftUncertain() &&
      !this.draftDirty() &&
      !this.stale() &&
      !this.versionMismatch()
  );
  readonly canApprove = computed(
    () => this.canDecide() && this.receipt()?.canApprove === true
  );
  /** Explains existing guards; the projection does not grant approval authority. */
  readonly approvalReason = computed<PreflightApprovalGuidance | null>(() => {
    const receipt = this.receipt();
    return preflightApprovalGuidance({
      canApprove: this.canApprove(),
      readOnly: this.readOnly(),
      busy:
        this.busy() ||
        this.mediaBusy() ||
        this.consent.busy() ||
        this.consentRequestBusy() ||
        this.textReviewBusy() ||
        this.work.busy() ||
        this.state() === 'loading',
      ready: this.state() === 'ready',
      uncertain:
        this.work.unresolved() ||
        this.consent.uncertain() ||
        this.decisionUncertain() ||
        this.draftUncertain(),
      sessionInactive:
        !!this.work.current() && this.work.current()?.status !== 'active',
      stale:
        this.stale() ||
        this.versionMismatch() ||
        this.draftSourceConflict() ||
        this.work.error() === 'conflict',
      draftDirty: this.draftDirty(),
      socialEditable: this.socialEditable(),
      hasDecision: !!receipt?.decision,
      hasDraft: !!receipt?.draft,
      serviceClosed: receipt?.blockers.includes('service_closed') ?? false,
      hasBlockers: (receipt?.blockers.length ?? 0) > 0,
      canDecide: receipt?.canDecide === true
    });
  });
  readonly needsPublicationDraft = computed(
    () =>
      this.receipt()?.service.channel !== 'website' &&
      (this.receipt()?.blockers.includes('service_draft_missing') ?? false)
  );
  readonly showDraftSteps = computed(
    () =>
      this.embedded() &&
      this.approvalReason() === 'missing-draft' &&
      this.needsPublicationDraft() &&
      !this.receipt()?.blockers.includes('service_closed')
  );
  // The preview and footer already guide the transfer of a missing social draft.
  readonly attentionBlockers = computed(() => {
    const blockers = this.receipt()?.blockers ?? [];
    return this.showDraftSteps()
      ? blockers.filter((code) => code !== 'service_draft_missing')
      : blockers;
  });
  readonly sidebar = computed(() => {
    const receipt = this.receipt();
    return this.embedded() && receipt
      ? preflightInterventions(receipt, this.attentionBlockers())
      : { groups: [], remaining: receipt?.checks ?? [] };
  });
  readonly nextIntervention = computed(() => {
    const reason = this.approvalReason();
    if (
      this.sessionNeedsAttention() ||
      (reason !== 'incomplete' &&
        reason !== 'missing-draft' &&
        reason !== 'closed')
    )
      return null;
    return this.sidebar().groups[0]?.action ?? null;
  });
  readonly guidanceReason = computed(() => {
    const reason = this.approvalReason();
    if (!this.embedded()) return reason;
    switch (reason) {
      case 'dirty':
      case 'buffer-readonly':
        return reason;
      case 'incomplete':
      case 'missing-draft':
        return this.showDraftSteps() || this.attentionBlockers().length
          ? null
          : reason;
      case 'uncertain':
      case 'stale':
        return this.sessionNeedsAttention() ? null : reason;
      default:
        return null;
    }
  });
  readonly approvalHelpId = computed(() => {
    if (this.guidanceReason()) return 'examination-approval-guidance';
    if (!this.embedded() || !this.approvalReason()) return null;
    if (!this.readOnly() && this.sessionNeedsAttention())
      return 'examination-session';
    return this.sidebar().groups.length ? 'examination-interventions' : null;
  });
  readonly inlineDossier = computed(() => {
    const dossier = this.workshopDossier();
    return this.showDraftSteps() &&
      (this.draftStep() === 'ready' || this.transferring()) &&
      dossier?.contributionId === this.contributionId()
      ? dossier
      : null;
  });
  async adoptInline(): Promise<void> {
    const editor = this.inlineWorkshop();
    if (
      !editor?.canAdopt() ||
      this.continuationBlocked() ||
      this.draftStep() !== 'ready'
    )
      return;
    this.transferring.set(true);
    try {
      await editor.adopt();
    } finally {
      this.transferring.set(false);
    }
  }
  async onDraftAdopted(): Promise<void> {
    const key = this.selectionKey;
    this.draftAdopted.emit();
    await this.load(true);
    if (!this.disposed && this.sameSelection(key) && this.state() === 'ready')
      this.selectSection('preview');
  }
  async openPublicationWorkshop(): Promise<void> {
    const key = this.selectionKey;
    if (!this.embedded() || !(await this.prepareDeparture())) return;
    if (this.sameSelection(key)) this.workshopRequested.emit();
  }
  embeddedControl(code: string): SandboxControl | null {
    return this.embedded()
      ? preflightControl(code, this.receipt()?.service.channel === 'website')
      : null;
  }
  interventionLabel(action: InterventionAction): string {
    switch (action) {
      case 'consent':
        return this.t(
          this.readOnly()
            ? 'guided.actions.viewConsent'
            : 'guided.actions.consent'
        );
      case 'textReview':
        return this.t('guided.actions.textReview');
      case 'workshop':
        return this.t('approvalSteps.workshop');
      case 'text':
      case 'details':
        return this.t('sections.' + action);
      default:
        return this.t('approvalSteps.controls.' + action);
    }
  }
  runIntervention(action: InterventionAction): void {
    if (!this.embedded() || this.continuationBlocked()) return;
    switch (action) {
      case 'consent':
        return void this.openConsent();
      case 'textReview':
        return this.openTextReview();
      case 'workshop':
        return void this.openPublicationWorkshop();
      case 'text':
      case 'details':
        return this.selectSection(action);
      default:
        return void this.openControl(action);
    }
  }
  async openControl(control: SandboxControl): Promise<void> {
    const key = this.selectionKey;
    if (
      this.embedded() &&
      (await this.prepareDeparture()) &&
      this.sameSelection(key)
    )
      this.controlRequested.emit(control);
  }
  readonly needsSponsorProfile = computed(() =>
    this.receipt()?.blockers.some((code) =>
      [
        'company_missing',
        'presentation_missing',
        'public_consent_missing'
      ].includes(code)
    )
  );
  readonly dossierCompletionLink = computed(() => {
    const raw = this.receipt()?.links.dossier ?? null;
    const link = this.ownerLink(raw);
    if (link && raw?.split(/[?#]/, 1)[0] === '/admin/fundraiser/sponsors')
      link.queryParams = { ...link.queryParams, tab: 'identity' };
    return link;
  });
  readonly confirmedCount = computed(
    () =>
      this.receipt()?.checks.filter((check) => check.state === 'complete')
        .length ?? 0
  );
  readonly interventionCount = computed(() => {
    const { groups, remaining } = this.sidebar();
    // Count actionable groups before later steps such as reviewing a missing draft.
    if (groups.length) return groups.length;
    return (
      remaining.filter((check) => check.state === 'missing').length +
      (this.receipt()?.canDecide ? 1 : 0)
    );
  });
  readonly navigation = computed(() => {
    return projectPreflightExaminationNavigation(
      this.receipt(),
      this.work.current(),
      this.obligationId(),
      this.filters().deskStatus
    );
  });
  readonly position = computed(() => this.navigation().position);
  private serial = 0;
  private disposed = false;
  private request?: AbortController;
  private selectionKey = '';
  private decisionSerial = 0;

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationStart) {
        for (const normalization of this.urlNormalizations) {
          if (
            normalization.selection === this.selectionKey &&
            normalization.url === event.url
          )
            normalization.navigationId = event.id;
        }
      }
      const normalizationEvent =
        'id' in event &&
        [...this.urlNormalizations].some(
          (normalization) =>
            normalization.selection === this.selectionKey &&
            (normalization.navigationId === event.id ||
              (event instanceof NavigationSkipped &&
                normalization.url === event.url))
        );
      if (
        !normalizationEvent &&
        (event instanceof NavigationCancel ||
          event instanceof NavigationError ||
          event instanceof NavigationSkipped)
      )
        this.cancelDeparture();
      if (event instanceof NavigationEnd && !normalizationEvent)
        this.departureAccepted = false;
    });
    effect(() => {
      const language = this.i18n.currentLanguage();
      untracked(() =>
        this.i18n.mergeTranslations(language, {
          admin: { preflightExamination: language === 'en' ? en : fr }
        })
      );
    });
    effect(() => {
      const contribution = this.contributionId(),
        obligation = this.obligationId(),
        session = this.work.identityKey();
      untracked(() => {
        const key = `${session}:${contribution}:${obligation}`;
        if (!this.browser || key === this.selectionKey) return;
        this.selectionKey = key;
        this.consent.setScope(contribution, session);
        this.consentOpened.set(false);
        this.consentRequestOpened.set(false);
        this.consentRequestBusy.set(false);
        this.textReviewContext.set(null);
        this.textReviewBusy.set(false);
        ++this.decisionSerial;
        this.busy.set(false);
        this.mediaBusy.set(false);
        this.receipt.set(null);
        this.section.set('preview');
        this.viewport.set('desktop');
        this.pendingDecision.set(null);
        this.reason.set('');
        this.reasonInvalid.set(false);
        this.message.set(null);
        this.success.set(false);
        this.workNotice.set(null);
        this.sessionExpanded.set(false);
        this.sourceChanged.set(false);
        this.decisionUncertain.set(false);
        this.decisionReconciled.set(false);
        this.draftUncertain.set(false);
        this.draftSourceConflict.set(false);
        this.decisionIntent = null;
        this.pendingDraft = null;
        this.draftTitle.set('');
        this.draftBody.set('');
        this.draftDisclosure.set('');
        this.draftAcknowledged = false;
        this.restoredCheckpoint = '';
        this.savedReason.set('');
        this.savedPending.set(null);
        this.departureAccepted = false;
        this.urlNormalizations.clear();
        this.answerLeave(false);
        this.closeEnlarged();
        void this.load(false, false, true);
      });
    });
    effect((cleanup) => {
      const unsafe =
        this.localDirty() ||
        this.busy() ||
        this.consent.busy() ||
        this.consentRequestBusy() ||
        this.textReviewBusy() ||
        this.consent.uncertain() ||
        this.work.busy() ||
        this.decisionUncertain() ||
        this.draftUncertain();
      if (!this.browser || !unsafe) return;
      const view = this.host.nativeElement.ownerDocument.defaultView;
      const preventLoss = (event: BeforeUnloadEvent) => {
        event.preventDefault();
        event.returnValue = '';
      };
      view?.addEventListener('beforeunload', preventLoss);
      cleanup(() => view?.removeEventListener('beforeunload', preventLoss));
    });
    effect(() => {
      const receipt = this.receipt();
      this.work.current();
      if (receipt) untracked(() => void this.restoreCheckpoint(receipt));
    });
    inject(DestroyRef).onDestroy(() => {
      this.disposed = true;
      ++this.serial;
      ++this.decisionSerial;
      this.request?.abort();
      this.consent.dispose();
      this.enlargedDialog()?.nativeElement.close();
      this.finishDialog()?.nativeElement.close();
      this.leaveDialog()?.nativeElement.close();
      this.answerLeave(false);
    });
  }

  t(key: string, params?: Record<string, unknown>): string {
    return this.i18n.t(`admin.preflightExamination.${key}`, params);
  }
  channel(service = this.receipt()?.service): string {
    return this.t(`channels.${service?.channel ?? 'website'}`);
  }
  serviceIcon(): AdminIconName {
    const channel = this.receipt()?.service.channel;
    return channel === 'facebook' || channel === 'linkedin' ? channel : 'globe';
  }
  icon(section: Section): AdminIconName {
    return (
      {
        preview: 'dashboard',
        text: 'publications',
        media: 'transparency',
        checks: 'audit',
        details: 'invoices',
        history: 'clock'
      } as const
    )[section];
  }
  formatDate(value: string | null | undefined): string {
    if (!value || !Number.isFinite(Date.parse(value)))
      return this.t('notAvailable');
    return new Intl.DateTimeFormat(
      this.i18n.currentLanguage() === 'en' ? 'en-CA' : 'fr-CA',
      { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Toronto' }
    ).format(new Date(value));
  }
  checkLabel(check: AdminPreparationCheck): string {
    return preflightCheckLabel((key) => this.t(key), check);
  }
  checkState(check: AdminPreparationCheck): string {
    return preflightCheckState((key) => this.t(key), check);
  }
  blockerLabel(code: string): string {
    return preflightBlockerLabel((key) => this.t(key), code);
  }
  ownerUrl(url: string | null | undefined): string | null {
    return this.embedded() ? null : preflightOwnerUrl(url);
  }
  ownerLink(raw: string | null): UrlTree | null {
    const owner = this.ownerUrl(raw);
    return owner ? this.router.parseUrl(owner) : null;
  }

  async load(
    acceptVersion = false,
    preserveMessage = false,
    focus = false
  ): Promise<void> {
    if (!this.browser || this.disposed || this.busy()) return;
    this.request?.abort();
    const request = new AbortController();
    this.request = request;
    const ticket = ++this.serial,
      key = this.selectionKey;
    this.state.set('loading');
    this.success.set(false);
    if (!preserveMessage) this.message.set(null);
    const uuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuid.test(this.contributionId()) || !uuid.test(this.obligationId())) {
      this.receipt.set(null);
      this.state.set('not_found');
      return;
    }
    if (!this.admin.hasValidAdminSession()) {
      this.purgeGuidedAccess();
      this.receipt.set(null);
      this.state.set('expired');
      return;
    }
    try {
      const receipt = await this.admin.preflightExamination.read(
        this.contributionId(),
        this.obligationId(),
        request.signal
      );
      if (!this.current(ticket, key)) return;
      const keepEditor = this.draftDirty();
      this.receipt.set(receipt);
      this.applyDraftReceipt(receipt, !keepEditor);
      await this.restoreCheckpoint(receipt);
      if (!this.current(ticket, key)) return;
      this.state.set('ready');
      this.stale.set(
        this.decisionUncertain() ||
          this.draftUncertain() ||
          this.draftSourceConflict()
      );
      if (
        !this.draftSourceConflict() &&
        (acceptVersion || !this.params()?.get('preparationVersion'))
      )
        await this.recordVersion(receipt.version);
      if (
        this.embedded() &&
        this.focusConsent() &&
        !this.consentFocused &&
        this.current(ticket, key)
      ) {
        this.consentFocused = true;
        this.openGuided('public_consent');
      } else if (focus)
        afterNextRender(
          () => this.title()?.nativeElement.focus({ preventScroll: true }),
          { injector: this.injector }
        );
    } catch (error) {
      if (!this.current(ticket, key) || request.signal.aborted) return;
      const status =
        error instanceof AdminDashboardRequestError ? error.status : 0;
      if (status === 401 || status === 403) this.purgeGuidedAccess();
      if (status === 401 || status === 403 || status === 404)
        this.receipt.set(null);
      this.state.set(
        status === 401
          ? 'expired'
          : status === 403
            ? 'forbidden'
            : status === 404
              ? 'not_found'
              : 'unavailable'
      );
      this.stale.set(this.receipt() !== null);
    }
  }

  selectSection(section: Section): void {
    if (this.mediaBusy() || this.transferring()) return;
    this.section.set(section);
    afterNextRender(
      () =>
        this.host.nativeElement
          .querySelector<HTMLElement>('#examination-content-title')
          ?.focus(),
      { injector: this.injector }
    );
  }
  openGuided(code?: string): void {
    if (this.mediaBusy() || this.transferring()) return;
    this.section.set('checks');
    afterNextRender(
      () => {
        const checks = this.host.nativeElement.querySelectorAll<HTMLElement>(
          '[data-og7="examination-guided-check"]'
        );
        const target = code
          ? Array.from(checks).find(
              (element) => element.dataset['og7Id'] === code
            )
          : null;
        (
          target ??
          this.host.nativeElement.querySelector<HTMLElement>(
            '#examination-content-title'
          )
        )?.focus();
      },
      { injector: this.injector }
    );
  }
  focusApprovalGuidance(): void {
    const id = this.guidanceReason()
      ? 'examination-guidance-panel'
      : this.approvalHelpId();
    if (id) this.focusPanel(id);
  }
  private focusPanel(id: string): void {
    const panel = this.host.nativeElement.querySelector<HTMLElement>('#' + id);
    panel?.focus({ preventScroll: true });
    panel?.scrollIntoView({
      block: id === 'examination-interventions' ? 'start' : 'center'
    });
  }
  closeActions(menu: HTMLDetailsElement, event?: Event): void {
    if (!this.embedded() || !menu.open) return;
    event?.preventDefault();
    event?.stopPropagation();
    menu.open = false;
    this.actionsTrigger()?.nativeElement.focus({ preventScroll: true });
  }
  leaveActions(menu: HTMLDetailsElement, event: FocusEvent): void {
    if (this.embedded() && !menu.contains(event.relatedTarget as Node | null))
      menu.open = false;
  }
  toggleSession(): void {
    this.sessionExpanded.update((expanded) => !expanded);
    afterNextRender(
      () => {
        if (this.sessionExpanded()) this.focusPanel('examination-session');
        else this.actionsTrigger()?.nativeElement.focus();
      },
      { injector: this.injector }
    );
  }
  guidedCheckKey(code: string): string {
    return guidedCheckKey(code);
  }
  guidedOwnerUrl(code: string): string | null {
    return this.embedded() ? null : guidedOwnerUrl(this.receipt(), code);
  }
  async guidedOwnerRequested(event: Event, code: string): Promise<void> {
    event.preventDefault();
    await this.navigateOwner(this.guidedOwnerUrl(code));
  }
  blockerOwnerCode(code: string): string {
    return blockerOwnerCode(code);
  }
  async openConsent(): Promise<void> {
    if (
      this.state() !== 'ready' ||
      this.busy() ||
      this.mediaBusy() ||
      this.work.busy() ||
      this.consent.busy() ||
      this.consentRequestBusy() ||
      this.textReviewBusy()
    )
      return;
    this.consent.setScope(this.contributionId(), this.work.identityKey());
    this.consentRequestOpened.set(false);
    this.consentOpened.set(true);
    await this.consent.read();
  }
  closeConsent(): void {
    if (!this.consent.busy()) this.consentOpened.set(false);
  }
  openConsentRequest(): void {
    if (!this.canRequestConsent()) return;
    this.consentOpened.set(false);
    this.textReviewContext.set(null);
    this.consentRequestOpened.set(true);
  }
  closeConsentRequest(): void {
    if (!this.consentRequestBusy()) this.consentRequestOpened.set(false);
  }
  async refreshConsent(): Promise<void> {
    await this.consent.read(true);
    if (
      this.consent.summary()?.effectiveConsent &&
      !this.consent.uncertain() &&
      this.state() === 'ready'
    )
      await this.load(true, true);
  }
  openTextReview(): void {
    const receipt = this.receipt();
    if (
      this.continuationBlocked() ||
      this.state() !== 'ready' ||
      receipt?.draft?.kind !== 'publication'
    )
      return;
    this.textReviewContext.set({
      contributionId: receipt.contributionId,
      obligationId: receipt.service.id,
      draftId: receipt.draft.id,
      version: receipt.version,
      identity: this.work.identityKey()
    });
  }
  closeTextReview(): void {
    if (!this.textReviewBusy()) this.textReviewContext.set(null);
  }
  async textReviewChanged(): Promise<void> {
    this.textReviewContext.set(null);
    this.textReviewBusy.set(false);
    await this.load(true, true);
  }
  startDecision(kind: AdminServicePreparationDecisionKind): void {
    if (!this.canDecide() || (kind === 'approved' && !this.canApprove()))
      return;
    if (kind === 'approved') {
      void this.decide(kind);
      return;
    }
    this.pendingDecision.set(kind);
    this.reasonInvalid.set(false);
    afterNextRender(() => this.reasonInput()?.nativeElement.focus(), {
      injector: this.injector
    });
  }
  async submitReason(event: Event): Promise<void> {
    event.preventDefault();
    const kind = this.pendingDecision();
    if (!kind || !this.canDecide()) return;
    if (
      this.reason().trim().length < 10 ||
      this.reason().trim().length > 2000
    ) {
      this.reasonInvalid.set(true);
      this.reasonInput()?.nativeElement.focus();
      return;
    }
    await this.decide(kind);
  }
  setReason(event: Event): void {
    this.reason.set((event.target as HTMLTextAreaElement).value);
    this.reasonInvalid.set(false);
  }
  cancelReason(): void {
    this.pendingDecision.set(null);
    this.reason.set('');
    this.reasonInvalid.set(false);
  }

  private async decide(
    kind: AdminServicePreparationDecisionKind,
    retry = false
  ): Promise<void> {
    const receipt = this.receipt();
    if (
      !receipt ||
      (!retry &&
        (!this.canDecide() || (kind === 'approved' && !this.canApprove()))) ||
      (retry &&
        (!this.decisionIntent ||
          this.busy() ||
          this.work.busy() ||
          this.work.unresolved() ||
          this.readOnly()))
    )
      return;
    const ticket = ++this.decisionSerial,
      key = this.selectionKey;
    const reason = this.reason().trim();
    this.busy.set(true);
    this.message.set(null);
    this.success.set(false);
    const draft = this.embedded() && kind === 'approved' ? receipt.draft : null;
    const { target, ordinal, quantity } = receipt.service;
    const accepted = await this.confirmation.confirm(
      this.t(`confirm.${kind}`, {
        reference: receipt.reference,
        channel: this.channel(),
        version: receipt.version.slice(0, 8)
      }),
      draft
        ? [
            `${this.channel()} · ${target === 'openg20' ? 'OpenG20' : 'OpenG7'} · ${ordinal}/${quantity}`,
            draft.title,
            draft.body,
            draft.disclosureText
          ]
            .filter(Boolean)
            .join('\n\n')
        : receipt.reference,
      draft ? this.request?.signal : undefined
    );
    if (
      !accepted ||
      this.trackingInterrupted() ||
      this.disposed ||
      !this.sameSelection(key) ||
      ticket !== this.decisionSerial ||
      this.receipt() !== receipt ||
      this.versionMismatch()
    ) {
      if (ticket === this.decisionSerial) this.busy.set(false);
      return;
    }
    try {
      const intent: AdminServicePreparationDecisionRequest = retry
        ? this.decisionIntent!
        : {
            contributionId: receipt.contributionId,
            obligationId: receipt.service.id,
            expectedVersion: receipt.version,
            requestId: crypto.randomUUID(),
            confirmed: true,
            decision: kind,
            ...(kind === 'approved' ? {} : { reason })
          };
      this.decisionIntent = intent;
      this.decisionReconciled.set(false);
      if (
        !(await this.ensureSession(receipt)) ||
        this.trackingInterrupted() ||
        !this.sameSelection(key) ||
        ticket !== this.decisionSerial
      )
        return;
      if (
        !retry &&
        !(await this.persistCheckpoint('checkpoint', receipt, {
          pendingDecision: kind,
          reason,
          decisionRequestId: intent.requestId,
          expectedPreparationVersion: intent.expectedVersion,
          view: this.section()
        }))
      )
        return;
      if (
        this.disposed ||
        this.trackingInterrupted() ||
        !this.sameSelection(key) ||
        ticket !== this.decisionSerial
      )
        return;
      this.decisionUncertain.set(true);
      const result = await this.admin.preflightExamination.decide(intent);
      if (
        this.disposed ||
        !this.sameSelection(key) ||
        ticket !== this.decisionSerial
      )
        return;
      if (
        result.status !== kind ||
        !matchesDraft(receipt, result.decision, kind) ||
        !matchesDraft(result, result.decision, kind) ||
        result.decision?.reason !== (intent.reason || null)
      )
        throw new AdminDashboardRequestError(409);
      ++this.serial;
      this.request?.abort();
      this.receipt.set(result);
      this.decisionIntent = null;
      this.decisionUncertain.set(false);
      this.state.set('ready');
      this.stale.set(false);
      this.pendingDecision.set(null);
      this.reason.set('');
      this.message.set(`decided.${kind}`);
      this.success.set(true);
      this.workNotice.set('decisionConfirmed');
      await this.persistCheckpoint('checkpoint', result, {
        pendingDecision: null,
        reason: '',
        view: this.section()
      });
      await this.recordVersion(result.version);
    } catch (error) {
      if (
        this.disposed ||
        !this.sameSelection(key) ||
        ticket !== this.decisionSerial
      )
        return;
      const status =
        error instanceof AdminDashboardRequestError ? error.status : 0;
      this.message.set(
        status === 409
          ? 'errors.conflict'
          : status === 401
            ? 'errors.expired'
            : status === 403
              ? 'errors.forbidden'
              : 'errors.uncertain'
      );
      this.stale.set(true);
      this.decisionUncertain.set(
        status !== 409 && status !== 401 && status !== 403
      );
      if (!this.decisionUncertain()) {
        this.decisionIntent = null;
        if (status === 409)
          await this.persistCheckpoint('checkpoint', receipt, {
            pendingDecision: this.pendingDecision(),
            reason: this.reason(),
            view: this.section()
          });
      }
      if (status === 401 || status === 403) {
        this.receipt.set(null);
        this.state.set(status === 401 ? 'expired' : 'forbidden');
      }
      // An uncertain write is reconciled by a human-triggered GET; never replayed automatically.
    } finally {
      if (ticket === this.decisionSerial) this.busy.set(false);
    }
  }
  async back(): Promise<void> {
    if (this.embedded()) {
      this.returnRequested.emit();
      return;
    }
    if (this.continuationBlocked() || !(await this.canLeave())) return;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        view: 'desk',
        sponsorshipId: null,
        obligationId: null,
        preparationVersion: null,
        reviewReturn: this.obligationId()
      },
      queryParamsHandling: 'merge'
    });
  }
  async returnToPublication(): Promise<void> {
    const contributionId = this.publicationReturn();
    if (!contributionId) return;
    await this.navigateOwner(
      `/admin/fundraiser/sponsors?sponsorshipId=${contributionId}&tab=publication#dossier-publication`
    );
  }
  async next(offset: number, defer = false): Promise<void> {
    if (this.continuationBlocked() || !(await this.canLeave())) return;
    const receipt = this.receipt();
    if (!receipt) return;
    const target =
      offset > 0 ? this.navigation().next : this.navigation().previous;
    if (
      this.embedded() &&
      target &&
      target.contributionId !== this.contributionId()
    ) {
      this.cancelDeparture();
      return;
    }
    if (!this.readOnly() && this.work.current()?.status === 'active') {
      if (!(await this.ensureSession(receipt))) {
        this.departureAccepted = false;
        return;
      }
      if (
        !(await this.persistCheckpoint(defer ? 'defer' : 'checkpoint', receipt))
      ) {
        this.departureAccepted = false;
        return;
      }
      const session = this.work.current()!;
      if (!target) {
        this.departureAccepted = false;
        this.openFinish();
        return;
      }
      if (
        !(await this.work.command('visit', {
          contributionId: target.contributionId,
          obligationId: target.obligationId
        }))
      ) {
        this.departureAccepted = false;
        return;
      }
      if (this.embedded()) {
        this.siblingRequested.emit(target.obligationId);
        return;
      }
      await this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {
          sponsorshipId: target.contributionId,
          obligationId: target.obligationId,
          preparationVersion: null,
          workSession: session.id
        },
        queryParamsHandling: 'merge'
      });
      return;
    }
    if (this.embedded()) {
      if (target) this.siblingRequested.emit(target.obligationId);
      else this.cancelDeparture();
      return;
    }
    const item = receipt.siblings[this.position() - 1 + offset];
    if (!item) return;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        sponsorshipId: item.contributionId,
        obligationId: item.id,
        preparationVersion: null
      },
      queryParamsHandling: 'merge'
    });
  }
  openEnlarged(): void {
    if (!this.browser) return;
    this.enlarged.set(true);
    afterNextRender(() => this.enlargedDialog()?.nativeElement.showModal(), {
      injector: this.injector
    });
  }
  closeEnlarged(): void {
    if (!this.browser) return;
    const dialog = this.enlargedDialog()?.nativeElement;
    if (dialog?.open) {
      dialog.close();
      this.enlargeButton()?.nativeElement.focus();
    }
    this.enlarged.set(false);
  }
  setDraft(field: 'title' | 'body' | 'disclosure', event: Event): void {
    const value = (event.target as HTMLInputElement | HTMLTextAreaElement)
      .value;
    ({
      title: this.draftTitle,
      body: this.draftBody,
      disclosure: this.draftDisclosure
    })[field].set(value);
    this.workNotice.set(null);
  }
  async startWork(): Promise<void> {
    const receipt = this.receipt();
    if (!receipt || this.continuationBlocked()) return;
    const key = this.selectionKey;
    const checkpoint = this.personalCheckpoint();
    const started =
      this.work.current()?.status === 'finished'
        ? await this.work.start(receipt, this.filters())
        : await this.ensureSession(receipt);
    if (started && this.sameSelection(key))
      await this.persistCheckpoint('checkpoint', receipt, checkpoint);
  }
  async resumeWork(): Promise<void> {
    if (this.continuationBlocked() || !(await this.work.command('resume')))
      return;
    this.workNotice.set('resumed');
    this.restoredCheckpoint = '';
    await this.load(true, true);
  }
  private filters(): AdminPreflightWorkSessionFilters {
    const params = this.params();
    const stage = params?.get('deskStatus');
    const page = Number(params?.get('deskPage') ?? '1');
    return {
      ...([
        'to_prepare',
        'to_review',
        'to_deliver',
        'delivered',
        'all'
      ].includes(stage ?? '')
        ? {
            deskStatus: stage as AdminPreflightWorkSessionFilters['deskStatus']
          }
        : {}),
      ...(params?.get('deskSearch')
        ? { deskSearch: params.get('deskSearch')!.slice(0, 120) }
        : {}),
      ...(Number.isSafeInteger(page) && page > 0 ? { deskPage: page } : {})
    };
  }
  private async ensureSession(
    receipt: AdminServicePreparationReceipt
  ): Promise<boolean> {
    const session = this.work.current();
    if (session && session.status !== 'active') return false;
    if (!session) return this.work.start(receipt, this.filters());
    if (this.work.item(receipt.contributionId, receipt.service.id)) return true;
    return this.work.command('visit', {
      contributionId: receipt.contributionId,
      obligationId: receipt.service.id,
      observedVersion: receipt.version
    });
  }
  private personalCheckpoint(): AdminPreflightWorkSessionCheckpoint {
    const reason = this.departureAccepted ? this.savedReason() : this.reason();
    const pending = this.departureAccepted
      ? this.savedPending()
      : this.pendingDecision();
    return {
      pendingDecision: this.decisionIntent?.decision ?? pending,
      reason,
      view: this.section(),
      ...(this.decisionIntent
        ? {
            decisionRequestId: this.decisionIntent.requestId,
            expectedPreparationVersion: this.decisionIntent.expectedVersion
          }
        : {})
    };
  }
  private async persistCheckpoint(
    action: 'checkpoint' | 'defer' | 'pause' | 'finish',
    receipt = this.receipt(),
    checkpoint = this.personalCheckpoint()
  ): Promise<boolean> {
    if (!receipt) return false;
    const key = this.selectionKey;
    const saved = await this.work.command(action, {
      contributionId: receipt.contributionId,
      obligationId: receipt.service.id,
      observedVersion: receipt.version,
      checkpoint,
      filters: this.filters()
    });
    if (!saved || !this.sameSelection(key)) return false;
    this.savedReason.set(checkpoint.reason);
    this.savedPending.set(
      checkpoint.pendingDecision === 'approved'
        ? null
        : checkpoint.pendingDecision
    );
    const session = this.work.current();
    if (
      session &&
      !this.leavePending() &&
      this.params()?.get('workSession') !== session.id
    ) {
      await this.normalizeUrl({ workSession: session.id });
    }
    return true;
  }
  private applyDraftReceipt(
    receipt: AdminServicePreparationReceipt,
    reset: boolean
  ): void {
    const draft = receipt.draft;
    if (this.pendingDraft && this.draftAcknowledged) {
      const matchesSavedInput =
        draft?.title === this.pendingDraft.title &&
        draft.body === this.pendingDraft.body &&
        draft.disclosureText === this.pendingDraft.disclosureText;
      this.pendingDraft = null;
      this.draftAcknowledged = false;
      this.draftUncertain.set(false);
      this.draftSourceConflict.set(!matchesSavedInput);
      if (!matchesSavedInput) this.sourceChanged.set(true);
      reset = matchesSavedInput;
      this.workNotice.set(matchesSavedInput ? 'draftSaved' : 'sourceChanged');
    }
    if (reset && !this.pendingDraft) {
      this.draftTitle.set(draft?.title ?? '');
      this.draftBody.set(draft?.body ?? '');
      this.draftDisclosure.set(draft?.disclosureText ?? '');
    }
  }
  private async restoreCheckpoint(
    receipt: AdminServicePreparationReceipt
  ): Promise<void> {
    const session = this.work.current();
    const item = this.work.item(receipt.contributionId, receipt.service.id);
    if (!session || !item) return;
    const key = `${session.id}:${receipt.contributionId}:${receipt.service.id}`;
    if (key !== this.restoredCheckpoint && !this.localDirty()) {
      this.restoredCheckpoint = key;
      const checkpoint = item.checkpoint;
      this.reason.set(checkpoint.reason);
      this.savedReason.set(checkpoint.reason);
      this.pendingDecision.set(
        checkpoint.pendingDecision === 'approved'
          ? null
          : checkpoint.pendingDecision
      );
      this.savedPending.set(
        checkpoint.pendingDecision === 'approved'
          ? null
          : checkpoint.pendingDecision
      );
      if (this.sections.includes(checkpoint.view as Section))
        this.section.set(checkpoint.view as Section);
      this.sourceChanged.set(
        !!item.observedVersion && item.observedVersion !== receipt.version
      );
      if (
        checkpoint.pendingDecision &&
        checkpoint.decisionRequestId &&
        checkpoint.expectedPreparationVersion
      ) {
        this.decisionIntent = {
          contributionId: receipt.contributionId,
          obligationId: receipt.service.id,
          expectedVersion: checkpoint.expectedPreparationVersion,
          requestId: checkpoint.decisionRequestId,
          confirmed: true,
          decision: checkpoint.pendingDecision,
          ...(checkpoint.pendingDecision === 'approved'
            ? {}
            : { reason: checkpoint.reason })
        };
        this.decisionUncertain.set(true);
      }
    }
    if (
      this.decisionIntent &&
      receipt.history.some(
        (decision) =>
          decision.requestId === this.decisionIntent!.requestId &&
          decision.decision === this.decisionIntent!.decision
      )
    ) {
      const active =
        receipt.decision?.requestId === this.decisionIntent.requestId &&
        matchesDraft(receipt, receipt.decision, this.decisionIntent.decision);
      this.decisionIntent = null;
      this.decisionUncertain.set(false);
      this.pendingDecision.set(null);
      this.reason.set('');
      this.savedReason.set('');
      this.savedPending.set(null);
      this.workNotice.set(active ? 'decisionConfirmed' : 'sourceChanged');
      this.sourceChanged.set(false);
      if (!active) this.message.set('errors.conflict');
      if (
        session.status === 'active' &&
        !this.work.busy() &&
        !this.work.unresolved()
      )
        await this.persistCheckpoint('checkpoint', receipt, {
          pendingDecision: null,
          reason: '',
          view: this.section()
        });
    }
  }
  async saveDraft(retry = false): Promise<boolean> {
    const receipt = this.receipt();
    if (
      this.trackingInterrupted() ||
      !receipt ||
      (!retry &&
        (!this.socialEditable() ||
          this.state() !== 'ready' ||
          this.stale() ||
          this.versionMismatch() ||
          !this.draftDirty() ||
          this.continuationBlocked())) ||
      (retry &&
        (!this.pendingDraft ||
          this.busy() ||
          this.work.busy() ||
          this.work.unresolved() ||
          this.readOnly()))
    )
      return false;
    const key = this.selectionKey;
    if (
      !retry &&
      (!(await this.ensureSession(receipt)) || !this.sameSelection(key))
    )
      return false;
    const session = this.work.current()!;
    const input: AdminServicePreparationSaveDraftRequest = retry
      ? this.pendingDraft!
      : {
          contributionId: receipt.contributionId,
          obligationId: receipt.service.id,
          expectedVersion: receipt.version,
          requestId: crypto.randomUUID(),
          title: this.draftTitle(),
          body: this.draftBody(),
          disclosureText: this.draftDisclosure(),
          workSessionId: session.id,
          expectedSessionRevision: session.revision
        };
    this.pendingDraft = input;
    this.draftAcknowledged = false;
    this.busy.set(true);
    this.workNotice.set(null);
    try {
      const result = await this.admin.preflightWorkSessions.saveDraft(input);
      if (!this.sameSelection(key) || this.disposed) return false;
      this.pendingDraft = null;
      this.receipt.set(result.receipt);
      this.applyDraftReceipt(result.receipt, true);
      this.work.adopt(result.session);
      this.stale.set(false);
      this.draftUncertain.set(false);
      this.workNotice.set('draftSaved');
      await this.recordVersion(result.receipt.version);
      return true;
    } catch (error) {
      if (!this.sameSelection(key) || this.disposed) return false;
      const status =
        error instanceof AdminDashboardRequestError ? error.status : 0;
      this.stale.set(true);
      this.draftUncertain.set(![401, 403, 409].includes(status));
      if (!this.draftUncertain()) this.pendingDraft = null;
      this.message.set(
        status === 409
          ? 'errors.conflict'
          : status === 403
            ? 'errors.forbidden'
            : 'errors.uncertain'
      );
      if (status === 401 || status === 403) {
        this.receipt.set(null);
        this.draftTitle.set('');
        this.draftBody.set('');
        this.draftDisclosure.set('');
        this.state.set(status === 401 ? 'expired' : 'forbidden');
      }
      return false;
    } finally {
      if (this.sameSelection(key)) this.busy.set(false);
    }
  }
  async saveAll(): Promise<boolean> {
    if (this.continuationBlocked()) return false;
    if (this.draftDirty() && !(await this.saveDraft())) return false;
    const receipt = this.receipt();
    if (!receipt || !(await this.ensureSession(receipt))) return false;
    return this.persistCheckpoint('checkpoint', receipt);
  }
  async saveLater(): Promise<void> {
    if (!(await this.saveAll()) || !(await this.persistCheckpoint('pause')))
      return;
    this.workNotice.set('checkpointSaved');
    await this.back();
  }
  async reconcileWork(): Promise<void> {
    if (this.busy() || this.work.busy()) return;
    await this.work.load(
      this.work.current()?.id ?? this.params()?.get('workSession') ?? undefined,
      true,
      this.pendingDraft?.requestId
    );
    const command = this.work.checkedCommand();
    this.draftAcknowledged =
      !!this.pendingDraft &&
      command?.status === 'applied' &&
      command.requestId === this.pendingDraft.requestId;
    await this.load(true, true);
    this.decisionReconciled.set(
      this.state() === 'ready' &&
        this.decisionUncertain() &&
        this.decisionIntent !== null
    );
  }
  async retryDecision(): Promise<void> {
    if (this.decisionIntent && this.decisionReconciled())
      await this.decide(this.decisionIntent.decision, true);
  }
  async retryDraft(): Promise<void> {
    if (
      this.pendingDraft &&
      this.canRetryDraft() &&
      (await this.confirmation.confirm(this.work.t('retry')))
    )
      await this.saveDraft(true);
  }
  canRetryDraft(): boolean {
    const checked = this.work.checkedCommand();
    return (
      !!this.pendingDraft &&
      checked?.status === 'not_found' &&
      checked.requestId === this.pendingDraft.requestId
    );
  }
  async openOwner(kind: 'delivery' | 'evidence' | 'media'): Promise<void> {
    if (this.embedded()) {
      if (kind === 'delivery') await this.openPublicationWorkshop();
      else this.selectSection(kind === 'media' ? 'media' : 'history');
      return;
    }
    const receipt = this.receipt();
    const url =
      kind === 'media' && receipt
        ? `/admin/fundraiser/sponsors?sponsorshipId=${receipt.contributionId}&tab=media#dossier-media-gallery`
        : this.ownerUrl(receipt?.links[kind] ?? null);
    await this.navigateOwner(url);
  }
  private async prepareDeparture(): Promise<boolean> {
    if (this.continuationBlocked() || !(await this.canLeave())) return false;
    return (
      this.work.current()?.status !== 'active' ||
      this.persistCheckpoint('checkpoint')
    );
  }
  private async navigateOwner(url: string | null): Promise<void> {
    if (!url || !(await this.prepareDeparture())) return;
    await this.router.navigateByUrl(url);
  }
  mediaAccessLost(status: 401 | 403): void {
    this.purgeGuidedAccess();
    this.request?.abort();
    ++this.serial;
    ++this.decisionSerial;
    this.busy.set(false);
    this.receipt.set(null);
    this.draftTitle.set('');
    this.draftBody.set('');
    this.draftDisclosure.set('');
    this.reason.set('');
    this.savedReason.set('');
    this.pendingDecision.set(null);
    this.savedPending.set(null);
    this.state.set(status === 401 ? 'expired' : 'forbidden');
  }
  private purgeGuidedAccess(): void {
    this.consentOpened.set(false);
    this.consentRequestOpened.set(false);
    this.consentRequestBusy.set(false);
    this.textReviewContext.set(null);
    this.textReviewBusy.set(false);
    this.consent.clearAccess();
  }
  openFinish(): void {
    if (!this.browser || this.busy() || this.work.busy() || this.mediaBusy())
      return;
    this.finishDialog()?.nativeElement.showModal();
  }
  closeFinish(): void {
    this.finishDialog()?.nativeElement.close();
  }
  async finishWork(discard = false): Promise<void> {
    if (this.continuationBlocked()) return;
    if (discard) {
      if (!(await this.confirmation.confirm(this.work.t('discardConfirm'))))
        return;
      this.departureAccepted = true;
    } else if (!(await this.saveAll())) return;
    if (!(await this.persistCheckpoint('finish'))) {
      this.departureAccepted = false;
      return;
    }
    this.closeFinish();
    await this.back();
  }
  canLeave(): boolean | Promise<boolean> {
    const navigation = this.router.currentNavigation();
    if (
      navigation &&
      [...this.urlNormalizations].some(
        (normalization) =>
          normalization.selection === this.selectionKey &&
          normalization.url ===
            this.router.serializeUrl(navigation.extractedUrl)
      )
    )
      return true;
    if (!this.admin.hasValidAdminSession()) return true;
    if (this.continuationBlocked()) return false;
    if (this.departureAccepted || !this.localDirty()) return true;
    if (this.leavePending()) return false;
    this.leavePending.set(true);
    const result = new Promise<boolean>((resolve) => {
      this.leaveResolve = resolve;
    });
    this.leaveDialog()?.nativeElement.showModal();
    return result;
  }
  async leaveWithSave(): Promise<void> {
    if (this.trackingInterrupted()) return;
    if (await this.saveAll()) this.answerLeave(true);
  }
  answerLeave(accepted: boolean): void {
    if (accepted) this.departureAccepted = true;
    this.leaveDialog()?.nativeElement.close();
    this.leavePending.set(false);
    const resolve = this.leaveResolve;
    this.leaveResolve = null;
    resolve?.(accepted);
  }
  cancelDeparture(): void {
    this.departureAccepted = false;
    this.answerLeave(false);
  }
  private async recordVersion(version: string): Promise<void> {
    // Saving from a departure dialog must let its original navigation finish.
    if (this.leavePending()) return;
    await this.normalizeUrl({ preparationVersion: version });
  }
  private async normalizeUrl(params: Record<string, string>): Promise<void> {
    if (this.embedded()) {
      const previous = this.localParams();
      this.localParams.set(
        convertToParamMap({
          ...Object.fromEntries(
            previous.keys.map((key) => [key, previous.get(key)])
          ),
          ...params
        })
      );
      return;
    }
    const tree = this.router.createUrlTree([], {
      relativeTo: this.route,
      queryParams: params,
      queryParamsHandling: 'merge'
    });
    const normalization = {
      url: this.router.serializeUrl(tree),
      selection: this.selectionKey,
      navigationId: null as number | null
    };
    this.urlNormalizations.add(normalization);
    try {
      await this.router.navigateByUrl(tree, { replaceUrl: true });
    } finally {
      this.urlNormalizations.delete(normalization);
    }
  }
  private current(ticket: number, key: string): boolean {
    return !this.disposed && ticket === this.serial && this.sameSelection(key);
  }
  private sameSelection(key: string): boolean {
    const params = this.params();
    return (
      key === this.selectionKey &&
      key ===
        `${this.work.identityKey()}:${params?.get('sponsorshipId') ?? ''}:${params?.get('obligationId') ?? ''}`
    );
  }
}
