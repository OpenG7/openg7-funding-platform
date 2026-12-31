import {
  type AnimationCallbackEvent,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  contentChild,
  effect,
  inject,
  input,
  linkedSignal,
  ElementRef,
  viewChildren,
  output,
  signal,
  untracked,
  viewChild
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  matchesSandboxAi,
  publicationFormatCapability,
  publicationLane,
  type PublicationLane,
  type SponsorMediaWorkspace
} from '@openg7/funding-core';
import type {
  AdminServicePreparationReceipt,
  EngineRoomSnapshot,
  PublicationDelivery,
  SandboxAiProvider,
  PreflightRuntimeStatus,
  SponsorshipWebsiteVisibilityRequest
} from '@openg7/funding-core';

import examEn from '../../../../../assets/i18n/admin-preflight-examination.en.json' with { type: 'json' };
import examFr from '../../../../../assets/i18n/admin-preflight-examination.fr-CA.json' with { type: 'json' };
import en from '../../../../../assets/i18n/admin-publication-monitor.en.json' with { type: 'json' };
import fr from '../../../../../assets/i18n/admin-publication-monitor.fr-CA.json' with { type: 'json' };
import { publicationWarningCodes } from '../../models/admin-publication-warning-presentation.js';
import {
  publicationMonitor,
  type PublicationMonitorRow
} from '../../models/admin-sponsorship-publication-monitor.js';
import { publicHttpsUrl } from '../../models/public-sponsors.utils.js';
import { matchesSandboxCalendarVersion } from '../../models/sandbox-order.js';
import type { SandboxControl } from '../../models/sandbox-workshop.js';
import { AdminConfirmationService } from '../../services/admin-confirmation.service.js';
import { AdminPublicationMonitorController } from '../../services/admin-publication-monitor.controller.js';
import {
  confirmWebsiteVisibility,
  websiteVisibilityErrorKey
} from '../../services/admin-sponsor-publication-workflow.js';
import { fundingAdminIdentityKey } from '../../services/funding-admin-identity-key.js';
import { AdminDashboardRequestError } from '../../services/funding-admin-session.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';
import { adminMotionQuery } from '../admin-ui/admin-motion.js';
import { expiredCalendarProposal } from '../admin-sponsors/publication-calendar-cards.js';
import {
  AdminPublicationChainComponent,
  type PublicationChainMotors
} from '../admin-sponsors/admin-publication-chain.component.js';
import {
  AdminStatusLightComponent,
  type AdminStatusLightTone
} from '../admin-ui/admin-status-light.component.js';
import { preflightBlockerLabel } from '../admin-preflight-examination/admin-preflight-examination.presentation.js';
import { projectServiceMedia } from '../admin-preflight-examination/preflight-service-media.js';
import { MediaReviewWorkspaceController } from '../media-review/media-review-workspace.controller.js';

import { EngineSandboxDecisionComponent } from './engine-sandbox-decision.component.js';
import { ServicePhotoChecks } from './engine-service-gallery.component.js';
import { EngineServiceReviewComponent } from './engine-service-review.component.js';
import { heartbeatState } from './engine-room-view.js';
import { EngineServiceApprovalsComponent } from './engine-service-approvals.component.js';
import {
  calendarMotorState,
  matchesCalendarProvider,
  publicationsMotorState
} from './sandbox-publication-motors.js';

export interface SandboxPublicationTiming {
  slotState: 'proposed' | 'confirmed' | null;
  label: string;
  at: string;
  date: string;
  time: string;
}

export type SandboxPublicationTarget = { contributionId: string } & (
  | {
      kind: 'control';
      control: SandboxControl;
      obligationId: string | null;
      fromWorkshop: boolean;
    }
  | { kind: 'workshop'; obligationId: string | null }
  | {
      kind: 'examination';
      obligationId: string;
      focusConsent?: boolean;
    }
  | { kind: 'calendar'; obligationId: string }
  | {
      kind: 'delivery';
      obligationId: string;
      deliveryId: string;
      feedId: string;
    }
);

export interface SandboxPublicationRequest {
  target: SandboxPublicationTarget;
  opener: HTMLElement;
}

/** Service approvals and the separate website decision for the current sandbox order. */
@Component({
  selector: 'openg7-engine-sandbox-publications',
  providers: [ServicePhotoChecks],
  standalone: true,
  imports: [
    RouterLink,
    AdminIconComponent,
    AdminStatusLightComponent,
    EngineServiceApprovalsComponent,
    EngineServiceReviewComponent,
    AdminPublicationChainComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './engine-sandbox-publications.component.html',
  styleUrls: [
    '../admin-ui/admin-controls.css',
    './engine-sandbox-publications.component.css'
  ]
})
export class EngineSandboxPublicationsComponent {
  readonly openRequested = output<SandboxPublicationRequest>();
  readonly approvalsChanged = output<void>();
  readonly trackingInterrupted = input(false);
  readonly suspended = computed(
    () => this.trackingInterrupted() || !!this.tracking.error()
  );
  private readonly approvals = viewChild(EngineServiceApprovalsComponent);
  private readonly chain = viewChild(AdminPublicationChainComponent);
  readonly inventory = input<SponsorMediaWorkspace | null>(null);
  readonly waitingGroup = input<ReadonlySet<string> | null>(null);
  readonly receipts = input<ReadonlyMap<string, PublicationDelivery> | null>(
    null
  );
  readonly mediaBusy = input(false);
  readonly flowBusy = input(false);
  private readonly panel = viewChild(EngineServiceReviewComponent);
  private readonly selectors =
    viewChildren<ElementRef<HTMLButtonElement>>('opener');
  readonly blocksExit = computed(
    () =>
      !!(
        this.websiteBusy() ||
        this.chain()?.busy() ||
        this.chain()?.batchAction() ||
        this.approvals()?.busy() ||
        this.panel()?.locked() ||
        this.media.busy() ||
        (this.panel() && this.media.plan() && !this.media.uncertain())
      )
  );
  readonly approvalBusy = computed(
    () => this.blocksExit() || this.media.uncertain()
  );
  readonly navigationLocked = computed(
    () => this.approvalBusy() || this.mediaBusy() || this.suspended()
  );
  readonly locked = computed(() => this.navigationLocked() || this.flowBusy());
  readonly sandboxProvider = input.required<SandboxAiProvider>();
  readonly contributionId = input.required<string>();
  readonly reference = input.required<string>();
  readonly refreshToken = input<unknown>();
  /** Already observed by the engine room; this view never starts or probes a service. */
  readonly engineSnapshot = input<EngineRoomSnapshot | null>(null);
  readonly now = input(Date.now());
  readonly runtime = input<PreflightRuntimeStatus | null>(null);
  private readonly admin = inject(FundingAdminService);
  private readonly confirmation = inject(AdminConfirmationService);
  private readonly lifetime = new AbortController();
  private readonly checks = inject(ServicePhotoChecks);
  private readonly i18n = inject(FundingI18nService);
  readonly tracking = new AdminPublicationMonitorController(this.admin, {
    poll: false,
    context: 'sandbox'
  });
  private context = '';
  private deniedContext?: string;
  denyAccess(): void {
    this.deniedContext = this.context;
    this.tracking.reset();
    this.tracking.error.set('forbidden');
    this.media.setScope('');
    this.lastInventory = null;
    this.checks.reset();
    this.selection.set('');
  }
  readonly media = new MediaReviewWorkspaceController({
    admin: this.admin,
    permitted: () =>
      this.admin.hasValidAdminSession() &&
      this.admin.identity()?.role !== 'reader' &&
      !this.websiteBusy() &&
      !this.mediaBusy() &&
      !this.flowBusy() &&
      !this.suspended() &&
      !this.approvals()?.busy(),
    changed: () => this.reviewChanged(),
    unauthorized: () => this.admin.clearAdminSession()
  });
  readonly selection = linkedSignal(() => {
    this.contributionId();
    return '';
  });
  private readonly injector = inject(Injector);
  readonly laneFilter = linkedSignal<PublicationLane | null>(() => {
    this.contributionId();
    return null;
  });
  readonly selectedLane = computed(() => {
    const lane = this.laneFilter();
    return lane && this.lanes()?.[lane].total ? lane : null;
  });
  readonly visibleCards = computed(() => {
    const lane = this.selectedLane();
    const cards = this.cards().filter((card) =>
      lane ? card.lane === lane : !card.handedOff
    );
    if (lane !== 'individual') return cards;
    return cards.sort(
      (a, b) =>
        (a.timing ? Date.parse(a.timing.at) : Infinity) -
        (b.timing ? Date.parse(b.timing.at) : Infinity)
    );
  });
  async leaveCard(event: AnimationCallbackEvent, id: string): Promise<void> {
    const element = event.target as HTMLElement;
    try {
      if (
        this.selectedLane() ||
        element.dataset['lane'] ||
        !this.cards().some(
          (card) => card.row.obligation.id === id && card.handedOff
        )
      )
        return;
      if (element.contains(element.ownerDocument.activeElement))
        this.selectors()[this.selectedIndex()]?.nativeElement.focus();
      element.inert = true;
      if (
        adminMotionQuery(element.ownerDocument.defaultView)?.matches !== false
      )
        return;
      await element
        .animate(
          [
            { transform: 'none', opacity: 1 },
            { transform: 'translateY(4px) scale(.97)', offset: 0.18 },
            {
              transform: 'translateY(-8px) scale(1.02)',
              opacity: 1,
              offset: 0.48
            },
            { transform: 'translateY(-30px) scale(.8)', opacity: 0 }
          ],
          {
            duration: 480,
            easing: 'ease-in-out',
            fill: 'forwards',
            id: 'collective-handoff'
          }
        )
        .finished.catch(() => undefined);
    } finally {
      event.animationComplete();
    }
  }
  readonly editorialComplete = computed(() => {
    const cards = this.visibleCards();
    return cards.length > 0 && cards.every((card) => card.editorialApproved);
  });
  readonly scheduleComplete = computed(() => {
    const cards = this.visibleCards().filter(
      ({ row }) => row.obligation.channel !== 'website'
    );
    return (
      cards.length > 0 &&
      cards.every(
        ({ row, timing }) =>
          timing?.slotState === 'confirmed' ||
          ['scheduled', 'publishing', 'delivered', 'simulated'].includes(
            row.status
          )
      )
    );
  });
  readonly slotProposals = computed(() => {
    const chain = this.chain();
    return new Map(
      this.visibleCards().flatMap(({ row, timing }) => {
        const proposal =
          timing?.slotState === 'proposed' && chain?.cardProposal(row.calendar);
        return proposal ? [[row.obligation.id, proposal] as const] : [];
      })
    );
  });
  readonly laneObligations = computed(() =>
    this.selectedLane()
      ? new Set(this.visibleCards().map((card) => card.row.obligation.id))
      : null
  );
  readonly selectedId = computed(() =>
    this.visibleCards().some(
      ({ row }) => row.obligation.id === this.selection()
    )
      ? this.selection()
      : (this.visibleCards()[0]?.row.obligation.id ?? '')
  );
  readonly selectedIndex = computed(() =>
    this.visibleCards().findIndex(
      (card) => card.row.obligation.id === this.selectedId()
    )
  );
  private readonly decision = contentChild(EngineSandboxDecisionComponent);
  readonly pendingId = computed(() => {
    const job = this.decision()?.delivery();
    if (!job) return null;
    return (
      [...(this.receipts() ?? [])].find(
        ([, item]) => item.id === job.id
      )?.[0] ?? null
    );
  });
  private readonly reviewKey = computed(() => {
    const job = this.decision()?.delivery();
    return JSON.stringify([this.selectedId(), job?.id, job?.version]);
  });
  readonly expanded = linkedSignal({
    source: this.reviewKey,
    computation: () => false
  });
  readonly active = computed(() => this.visibleCards()[this.selectedIndex()]);
  private monitorRead?: Promise<void>;
  private readonly websitePhase = signal<'checking' | 'saving' | null>(null);
  readonly websiteBusy = computed(() => !!this.websitePhase());
  readonly websiteError = linkedSignal(() => {
    this.contributionId();
    fundingAdminIdentityKey(this.admin);
    return '';
  });
  readonly website = computed(() => {
    const row = this.active()?.row;
    if (row?.obligation.channel !== 'website') return null;
    const site = this.tracking.progress()?.website;
    if (site?.visible || ['pending', 'blocked'].includes(row.obligation.state))
      return site;
    return null;
  });
  readonly websiteWritable = computed(
    () =>
      this.admin.hasValidAdminSession() &&
      this.admin.identity()?.role !== 'reader'
  );
  readonly canPublishWebsite = computed(() => {
    const site = this.website();
    return (
      !!site?.version &&
      site.visible === false &&
      site.canPublish === true &&
      this.websiteWritable() &&
      !this.websiteError() &&
      !this.locked()
    );
  });

  siteLabel(key: string): string {
    return this.i18n.t('admin.dossier.publicationBridge.site.' + key);
  }
  readonly websiteStatus = computed(() => {
    const site = this.website();
    if (this.websitePhase() === 'checking') return this.t('checkingWebsite');
    if (this.websiteBusy()) return this.siteLabel('saving');
    if (site?.visible) return this.t('websiteVisible');
    if (this.websiteError()) return this.i18n.t(this.websiteError());
    if (!this.websiteWritable()) return this.t('webSettings.readOnly');
    if (!site?.version) return this.siteLabel('status.unknown');
    if (site.canPublish) return this.siteLabel('status.hidden');
    const blockers = publicationWarningCodes(site.blockers ?? [])
      .map((code) => this.m('warning.' + code))
      .filter((message) => !message.startsWith('admin.publicationMonitor.'));
    return blockers.join(' ') || this.siteLabel('status.blocked');
  });

  async onApprovalsChanged(approvedWebsiteId?: string): Promise<void> {
    const context = this.context;
    if (
      approvedWebsiteId &&
      !this.locked() &&
      !this.selectedLane() &&
      this.tracking.progress()?.website?.visible === false &&
      this.visibleCards().some(
        ({ row }) =>
          row.obligation.id === approvedWebsiteId &&
          row.obligation.channel === 'website'
      )
    ) {
      this.select(approvedWebsiteId);
      await this.publishWebsite('batch');
    }
    // Advancing the guided simulation locks the panel. Refresh once, after
    // the operator has confirmed or declined the separate website decision.
    if (!this.lifetime.signal.aborted && context === this.context)
      this.approvalsChanged.emit();
  }

  async publishWebsite(source: 'card' | 'batch' = 'card'): Promise<void> {
    const dossier = this.tracking.progress();
    if (!dossier || !this.canPublishWebsite()) return;
    const id = this.contributionId();
    const selection = this.selectedId();
    const identity = fundingAdminIdentityKey(this.admin);
    const current = () =>
      !this.lifetime.signal.aborted &&
      id === this.contributionId() &&
      selection === this.selectedId() &&
      identity === fundingAdminIdentityKey(this.admin) &&
      this.websiteWritable();
    await confirmWebsiteVisibility(
      {
        progress: () => this.tracking.progress(),
        t: (key) => this.i18n.t(key),
        confirm: async (message, label) => {
          if (
            !(await this.confirmation.confirm(
              message,
              label,
              this.lifetime.signal
            )) ||
            !current()
          )
            return false;
          // A periodic read can start while the confirmation drawer is open.
          // Finish that read before comparing the version the operator reviewed.
          if (this.tracking.loading()) {
            this.websitePhase.set('checking');
            try {
              await this.monitorRead;
            } finally {
              this.websitePhase.set(null);
            }
          }
          return current();
        },
        canAct: () => current() && this.canPublishWebsite(),
        onInvalidated: () => {
          if (current() && !this.website()?.visible)
            this.websiteError.set(
              this.website()?.version !== dossier.website?.version
                ? 'admin.dossier.conflict'
                : 'admin.dossier.publicationBridge.site.help.unknown'
            );
        },
        submit: (command) => this.submitWebsite(command, current, source)
      },
      id,
      dossier.companyName || dossier.reference,
      true
    );
  }

  private async submitWebsite(
    command: SponsorshipWebsiteVisibilityRequest,
    current: () => boolean,
    source: 'card' | 'batch'
  ): Promise<void> {
    this.websitePhase.set('saving');
    try {
      await this.admin.setSponsorshipWebsiteVisibility(
        this.admin.getSavedAdminToken(),
        command
      );
      if (!current()) return;
      const reload = this.tracking.load(
        command.contributionId,
        this.reference(),
        this.context
      );
      if (source === 'card') this.approvalsChanged.emit();
      await reload;
      if (current() && !this.website()?.visible)
        this.websiteError.set(
          'admin.dossier.publicationBridge.site.help.unknown'
        );
    } catch (error) {
      if (!current()) return;
      const status =
        error instanceof AdminDashboardRequestError ? error.status : null;
      if (status === 401) this.admin.clearAdminSession();
      else if (status === 403) this.denyAccess();
      else this.websiteError.set(websiteVisibilityErrorKey(error));
    } finally {
      this.websitePhase.set(null);
    }
  }

  async refreshWebsite(): Promise<void> {
    if (this.locked() || this.tracking.loading()) return;
    await this.tracking.load(
      this.contributionId(),
      this.reference(),
      this.context
    );
    if (!this.tracking.error()) this.websiteError.set('');
  }
  select(id: string): void {
    if (this.navigationLocked()) return;
    this.selection.set(id);
    const button = this.selectors().find(
      (ref) => ref.nativeElement.dataset['og7Id'] === id
    )?.nativeElement;
    const rail = button?.closest<HTMLElement>('.conveyor-scroll');
    if (button && rail) {
      const box = button.getBoundingClientRect(),
        bounds = rail.getBoundingClientRect();
      if (box.left < bounds.left || box.right > bounds.right)
        rail.scrollLeft +=
          box.left - bounds.left - (bounds.width - box.width) / 2;
    }
  }
  async approveSlots(id?: string): Promise<void> {
    const chain = this.chain();
    if (
      !chain ||
      this.locked() ||
      chain.batchDisabled() ||
      this.monitor()?.complete
    )
      return;
    const selected = Array.from(this.slotProposals().values()).filter(
      (proposal) => id === undefined || proposal.obligationId === id
    );
    const first = selected[0];
    if (!first || selected.some((item) => chain.locked(item.job))) return;
    const opener = this.selectors().find(
      (ref) => ref.nativeElement.dataset['og7Id'] === first.obligationId
    )?.nativeElement;
    if (id) this.select(id);
    const previous = this.tracking.workshop();
    await chain.requestAction(id ? 'confirm' : 'confirmCards', selected);
    if (this.lifetime.signal.aborted) return;
    if (!id && this.chain() === chain && this.tracking.workshop() !== previous)
      this.approvalsChanged.emit();
    if (!opener) return;
    afterNextRender(
      () => {
        const doc = opener.ownerDocument;
        if (opener.isConnected && doc.activeElement === doc.body)
          opener.focus({ preventScroll: true });
      },
      { injector: this.injector }
    );
  }
  reviewDelivery(): void {
    const id = this.pendingId();
    if (!id || this.navigationLocked()) return;
    this.focusService(id);
    this.expanded.set(true);
    afterNextRender(
      () => {
        if (this.expanded()) this.decision()?.focus();
      },
      { injector: this.injector }
    );
  }
  focusService(id: string): void {
    if (
      this.navigationLocked() ||
      !this.cards().some((card) => card.row.obligation.id === id)
    )
      return;
    if (!this.visibleCards().some((card) => card.row.obligation.id === id)) {
      this.laneFilter.set(
        this.cards().some(
          (card) => card.row.obligation.id === id && card.handedOff
        )
          ? 'collective'
          : null
      );
      this.selection.set(id);
      afterNextRender(
        () => {
          if (this.selectedId() === id)
            this.selectors()[this.selectedIndex()]?.nativeElement.focus();
        },
        { injector: this.injector }
      );
      return;
    }
    this.select(id);
    this.selectors()[this.selectedIndex()]?.nativeElement.focus();
  }
  step(direction: number, event?: Event): void {
    if (this.navigationLocked()) return;
    const cards = this.visibleCards();
    const next =
      (this.selectedIndex() + direction + cards.length) % cards.length;
    if (!cards[next]) return;
    this.select(cards[next].row.obligation.id);
    if (event) {
      event.preventDefault();
      this.selectors()[next]?.nativeElement.focus({ preventScroll: true });
    }
  }
  reviewChanged(): void {
    this.approvals()?.refreshPreview();
    this.approvalsChanged.emit();
  }
  readonly monitor = computed(() => {
    const dossier = this.tracking.progress();
    const error = this.tracking.error();
    return dossier &&
      dossier.contributionId === this.contributionId() &&
      (!error || (error === 'unavailable' && this.panel()?.editing()))
      ? publicationMonitor(
          dossier,
          this.tracking.workshop(),
          null,
          this.tracking.services()
        )
      : null;
  });
  readonly interventions = computed(
    () =>
      this.monitor()?.rows.filter(
        (row) =>
          row.workflow?.responsibility === 'admin' ||
          row.queueService?.stage === 'to_review'
      ).length ?? 0
  );
  readonly mechanicalIssue = computed(() => {
    const engine = this.engineSnapshot()?.preflight;
    if (engine && (!engine.available || engine.connection === 'unavailable'))
      return 'unavailable';
    if (engine && !engine.connectorEnabled && !engine.localPreparationEnabled)
      return 'unconfigured';
    if (
      this.runtime()?.target === 'preflight' &&
      this.runtime()?.state === 'stopped'
    )
      return 'stopped';
    return null;
  });
  readonly connectorState = computed(() => {
    const engine = this.engineSnapshot()?.preflight;
    if (!engine) return 'unknown';
    if (!engine.available || engine.connection === 'unavailable')
      return 'unavailable';
    if (engine.connectorEnabled) return 'enabled';
    return engine.localPreparationEnabled ? 'standalone' : 'disabled';
  });
  private readonly missionRunning = computed(() => {
    const mission = this.tracking.workshop()?.mission;
    const engine = this.engineSnapshot()?.preflight;
    return (
      !!engine?.available &&
      (engine.connectorEnabled || engine.localPreparationEnabled) &&
      !this.mechanicalIssue() &&
      !this.tracking.loading() &&
      !!this.monitor() &&
      this.runtime()?.target === 'preflight' &&
      this.runtime()?.state === 'running' &&
      !!mission &&
      !mission.errorCode &&
      ['running', 'processing', 'in_progress'].includes(mission.status)
    );
  });
  readonly productionActive = computed(
    () =>
      this.missionRunning() &&
      !!this.monitor()?.rows.some((row) => row.status === 'preparing')
  );
  readonly motorState = computed(() => {
    if (this.mechanicalIssue()) return 'error';
    if (this.productionActive()) return 'running';
    const runtime = this.runtime();
    return runtime?.target === 'preflight' && runtime.state === 'running'
      ? 'verified'
      : 'unknown';
  });
  readonly chainMotors = computed<PublicationChainMotors>(() => {
    const snapshot = this.engineSnapshot();
    const workshop = this.tracking.workshop();
    const monitor = this.monitor();
    const now = Math.max(this.now(), Date.now());
    if (
      !snapshot ||
      !monitor ||
      !workshop ||
      workshop.contributionId !== this.contributionId() ||
      heartbeatState(this.tracking.checkedAt(), now) !== 'recent'
    )
      return {
        preflight: 'unknown',
        calendar: 'unknown',
        publications: 'unknown',
        groups: 'unknown'
      };

    const stopped = this.mechanicalIssue() === 'stopped';
    const laneState = (lane: PublicationLane) => {
      const cards = this.cards().filter((card) => card.lane === lane);
      if (!cards.length) return 'idle' as const;
      return publicationsMotorState(
        snapshot,
        cards.map((card) => card.row),
        now,
        this.receipts(),
        new Set(
          cards
            .filter((card) => card.grouping)
            .map((card) => card.row.obligation.id)
        )
      );
    };
    return {
      preflight:
        stopped || this.mechanicalIssue() === 'unconfigured'
          ? 'off'
          : this.preparationFailure()
            ? 'error'
            : workshop.mission?.status === 'waiting_input'
              ? 'attention'
              : this.motorState(),
      calendar: stopped
        ? 'off'
        : calendarMotorState(
            snapshot,
            workshop,
            monitor.rows,
            this.sandboxProvider(),
            now
          ),
      publications: laneState('individual'),
      groups: laneState('collective')
    };
  });
  readonly preparationFailure = computed(() => {
    const mission = this.tracking.workshop()?.mission;
    return !!(
      mission &&
      !['waiting_input', 'superseded'].includes(mission.status) &&
      !['SOURCE_UPDATED', 'preflight_source_obsolete'].includes(
        mission.errorCode ?? ''
      ) &&
      (mission.errorCode ||
        mission.status === 'failed' ||
        ['failed', 'uncertain'].includes(mission.delivery))
    );
  });
  readonly technicalFailure = computed(() => {
    const issue = this.mechanicalIssue();
    if (issue) return issue;
    const mission = this.tracking.workshop()?.mission;
    const rows = this.monitor()?.rows ?? [];
    if (
      (this.preparationFailure() && mission?.delivery === 'uncertain') ||
      rows.some((row) => row.workflow?.state === 'uncertain')
    )
      return 'uncertain';
    if (this.preparationFailure()) {
      if (mission?.delivery === 'failed') return 'deliveryFailed';
      return mission?.errorCode === 'PREFLIGHT_LEASE_EXPIRED'
        ? 'leaseExpired'
        : 'preparationError';
    }
    if (rows.some((row) => row.publication?.deliveryStatus === 'failed'))
      return 'deliveryFailed';
    return rows.some((row) => this.tone(row) === 'error')
      ? 'serviceError'
      : null;
  });

  constructor() {
    effect(() => {
      const language = this.i18n.currentLanguage();
      untracked(() =>
        this.i18n.mergeTranslations(language, {
          admin: {
            publicationMonitor: language === 'en' ? en : fr,
            preflightExamination: language === 'en' ? examEn : examFr
          }
        })
      );
    });
    effect(() => {
      const id = this.contributionId();
      const reference = this.reference();
      this.refreshToken();
      const context = `${id}:${fundingAdminIdentityKey(this.admin)}`;
      untracked(() => {
        if (context === this.deniedContext) return;
        this.deniedContext = undefined;
        if (
          this.context === context &&
          (this.tracking.loading() || this.websiteBusy())
        )
          return;
        this.context = context;
        this.monitorRead = this.tracking.load(id, reference, context);
      });
    });
    effect(() => {
      const id = this.contributionId(),
        incoming = this.inventory(),
        identity = fundingAdminIdentityKey(this.admin);
      const needed = this.monitor()?.rows.some((row) => this.showsMedia(row));
      untracked(() => {
        const scope = JSON.stringify([identity, id]);
        if (this.mediaSession !== scope) {
          this.media.setScope('');
          this.mediaSession = scope;
          this.checks.reset();
          this.lastInventory = null;
        }
        if (this.deniedContext) return;
        this.media.setScope(id);
        // A monitor tick must not restore the inventory preceding a local decision.
        const fresh = incoming && incoming !== this.lastInventory;
        if (needed && incoming) this.lastInventory = incoming;
        if (
          !needed ||
          this.media.busy() ||
          this.media.plan() ||
          this.media.uncertain() ||
          this.media.error()
        )
          return;
        if (
          fresh &&
          incoming.contributionId === id &&
          incoming.assets.every((asset) => asset.contributionId === id)
        ) {
          if (incoming.revision !== this.media.data()?.revision)
            this.media.data.set(incoming);
        } else if (!this.media.data() && !this.media.loading())
          void this.media.load();
      });
    });
    inject(DestroyRef).onDestroy(() => {
      this.lifetime.abort();
      this.tracking.dispose();
      this.media.dispose();
    });
  }
  private mediaSession?: string;
  private lastInventory: SponsorMediaWorkspace | null = null;
  private showsMedia(row: PublicationMonitorRow) {
    const { channel, format } = row.obligation;
    return (
      channel === 'website' ||
      (!!format && publicationFormatCapability(channel, format).requiresImage)
    );
  }
  private photos(row: PublicationMonitorRow) {
    const workspace = this.media.data();
    const { channel, target, id } = row.obligation;
    if (!this.showsMedia(row)) return null;
    if (!workspace || workspace.contributionId !== this.contributionId())
      return undefined;
    const projection = projectServiceMedia(
      workspace,
      this.contributionId(),
      id,
      channel,
      target
    );
    return {
      ...projection,
      unverified: projection.previewAssets.some((asset) =>
        this.checks.failed(asset)
      ),
      pending: projection.prepared.filter((item) => !item.eligible).length,
      requiresAssignment: channel !== 'website' && !projection.usesPreparation
    };
  }
  mediaFor(opener: HTMLElement): void {
    this.openRequested.emit({
      opener,
      target: {
        kind: 'control',
        control: 'media',
        contributionId: this.contributionId(),
        obligationId: null,
        fromWorkshop: false
      }
    });
  }
  openDetails(opener: HTMLElement): void {
    const card = this.active();
    if (card && !this.navigationLocked())
      this.openRequested.emit({
        opener: this.selectors()[this.selectedIndex()]?.nativeElement ?? opener,
        target: card.target
      });
  }
  readonly cards = computed(() =>
    (this.monitor()?.rows ?? []).map((row) => {
      const calendar = this.currentCalendar(row);
      const photos = this.photos(row);
      const reviewable = this.canRequestApproval(row);
      const visibleWebsite =
        row.obligation.channel === 'website' &&
        this.tracking.progress()?.website?.visible === true;
      const draft = row.queueService?.content?.body?.trim();
      const preview = draft || row.variant?.body?.trim() || row.summary;
      const job = this.receipts()?.get(row.obligation.id);
      const receipt =
        job?.mode === 'mock' &&
        job.status === 'published' &&
        calendar?.slot?.reservation?.batchId === job.batchId &&
        row.publication?.deliveryMode !== 'live' &&
        job.sponsors.some((sponsor) => sponsor.id === this.contributionId()) &&
        (!row.publication?.deliveryId || row.publication.deliveryId === job.id)
          ? job.externalPostId?.trim()
          : null;
      const lane =
        row.obligation.channel === 'website' ||
        row.obligation.state === 'adjusted'
          ? null
          : publicationLane(row.obligation.format);
      const editorialApproved =
        row.queueService?.preparation.serviceDecision?.decision ===
          'approved' ||
        [
          'approved',
          'scheduled',
          'publishing',
          'delivered',
          'simulated'
        ].includes(row.status);
      const grouping =
        lane === 'collective' &&
        row.obligation.state === 'pending' &&
        !row.publication?.deliveryId &&
        !row.evidence &&
        row.status !== 'exception' &&
        !job &&
        calendar?.state === 'reserved' &&
        (this.waitingGroup()?.has(row.obligation.id) ??
          (row.obligation.minimumParticipants ?? 1) > 1);
      return {
        row,
        ...this.shortcut(row, calendar),
        photos,
        reviewable,
        visibleWebsite,
        lane,
        editorialApproved,
        handedOff:
          lane === 'collective' &&
          editorialApproved &&
          calendar?.state === 'reserved' &&
          row.status !== 'exception' &&
          row.status !== 'obsolete' &&
          row.status !== 'partial' &&
          !reviewable &&
          this.monitor()?.agreementState === 'ready' &&
          !this.suspended(),
        grouping,
        incident:
          row.status === 'exception' &&
          (['error', 'uncertain'].includes(row.workflow?.state ?? '') ||
            ['blocked', 'uncertain', 'failed', 'rejected'].includes(
              row.publication?.deliveryStatus ?? ''
            )),
        receipt,
        authorized: this.authorized(row),
        status: grouping
          ? this.t('grouping')
          : receipt && !row.evidence
            ? this.t('simulated')
            : reviewable && photos?.requiresAssignment
              ? this.t('review.unassigned')
              : reviewable && photos?.prepared.some((p) => p.stale)
                ? this.t('review.outdated')
                : photos?.pending && reviewable
                  ? this.t(
                      photos.pending === 1
                        ? 'review.onePending'
                        : 'review.pending',
                      { count: photos.pending }
                    )
                  : this.status(row, calendar, visibleWebsite),
        tone: this.tone(row, visibleWebsite),
        timing: this.timing(row, calendar),
        calendarProgress: this.calendarProgress(row, calendar, reviewable),
        warning: this.warning(row),
        preview: preview?.slice(0, 220),
        summary: !draft && row.summary !== preview ? row.summary : null,
        previewSource: draft
          ? this.t('draft')
          : row.proposal
            ? this.m('proposalVersion', {
                version: row.variant?.version ?? row.proposal.version
              })
            : null,
        publicUrl:
          row.status === 'delivered'
            ? publicHttpsUrl(row.evidence?.externalPostUrl)
            : null
      };
    })
  );

  readonly lanes = computed(() => {
    if (this.monitor()?.agreementState !== 'ready' || this.suspended())
      return null;
    const progress = (lane: PublicationLane) => {
      const cards = this.cards().filter((card) => card.lane === lane);
      return {
        total: cards.length,
        confirmed: cards.filter((card) => card.row.evidence || card.receipt)
          .length,
        waiting: cards.filter((card) => card.grouping).length
      };
    };
    return {
      individual: progress('individual'),
      collective: progress('collective')
    };
  });
  readonly report = computed(() => {
    const monitor = this.monitor();
    if (
      !monitor?.total ||
      monitor.agreementState !== 'ready' ||
      this.suspended()
    )
      return null;
    const simulated = this.cards().filter(
      (card) => !card.row.evidence && card.receipt
    ).length;
    return {
      percent: Math.floor((100 * monitor.delivered) / monitor.total),
      simulated,
      final: monitor.delivered + simulated === monitor.total
    };
  });

  private canRequestApproval(row: PublicationMonitorRow): boolean {
    return (
      this.admin.hasValidAdminSession() &&
      this.admin.identity()?.role !== 'reader' &&
      (row.obligation.state === 'pending' ||
        row.obligation.state === 'blocked') &&
      !row.evidence &&
      !row.delivery &&
      !row.publication?.deliveryId &&
      !row.queueService?.preparation.serviceDecision &&
      ![
        'approved',
        'delivered',
        'simulated',
        'scheduled',
        'publishing'
      ].includes(row.status)
    );
  }
  readonly waitingTextIds = computed(() => {
    const batch = this.approvals();
    const mission = this.tracking.workshop()?.mission;
    if (
      !batch ||
      batch.error() ||
      this.suspended() ||
      this.preparationFailure() ||
      mission?.status === 'waiting_input' ||
      mission?.status === 'superseded' ||
      !this.approvalItems().some(
        (item) => item.channel === 'website' && batch.readyIds().has(item.id)
      )
    )
      return new Set<string>();
    return batch.awaitingTextIds();
  });
  readonly generatingIds = computed(() => {
    const ids = new Set<string>();
    if (
      !this.missionRunning() ||
      this.suspended() ||
      this.tracking.workshop()?.mission?.delivery !== 'acknowledged'
    )
      return ids;
    const batch = this.approvals();
    for (const item of this.approvalItems()) {
      if (
        item.channel !== 'website' &&
        !batch?.readyIds().has(item.id) &&
        (this.preparingIds().has(item.id) || this.waitingTextIds().has(item.id))
      )
        ids.add(item.id);
    }
    return ids;
  });
  readonly preparingIds = computed(
    () =>
      new Set(
        this.productionActive()
          ? this.visibleCards()
              .filter(
                (card) => card.reviewable && card.row.status === 'preparing'
              )
              .map((card) => card.row.obligation.id)
          : []
      )
  );
  readonly approvalItems = computed(() =>
    this.visibleCards()
      .filter((card) => card.reviewable)
      .map(({ row, photos }) => ({
        id: row.obligation.id,
        channel: row.obligation.channel,
        target: row.obligation.target,
        format: row.obligation.format ?? null,
        ordinal: row.obligation.ordinal,
        content: row.queueService?.content ?? null,
        proposal:
          !row.queueService?.content &&
          row.obligation.channel !== 'website' &&
          row.proposal &&
          row.variant &&
          this.tracking.workshop()?.canSaveSandboxSocialDraft === true &&
          matchesSandboxAi(this.sandboxProvider(), row.proposal.provenance)
            ? {
                id: row.proposal.id,
                title: row.variant.title.trim(),
                body: row.variant.body.trim()
              }
            : null,
        sourceVersion: row.queueService?.preparation.version,
        mediaVersion: JSON.stringify(
          photos?.previewAssets.map(({ id, version }) => [id, version])
        ),
        mediaReady:
          photos === null ||
          (!!photos &&
            !photos.pending &&
            !photos.unverified &&
            !photos.requiresAssignment &&
            !this.media.error())
      }))
  );
  private currentCalendar(row: PublicationMonitorRow) {
    if (!row.calendar) return undefined;
    const { job, slot } = row.calendar;
    const workshop = this.tracking.workshop();
    if (
      !job ||
      job.contributionId !== this.contributionId() ||
      (workshop && !matchesSandboxCalendarVersion(row.calendar, workshop)) ||
      (slot &&
        (slot.feedId !== `${row.obligation.target}:${row.obligation.channel}` ||
          (slot.publicationFormat &&
            slot.publicationFormat !== row.obligation.format))) ||
      !matchesCalendarProvider(this.sandboxProvider(), row.calendar)
    )
      return undefined;
    return row.calendar;
  }

  private shortcut(
    row: PublicationMonitorRow,
    calendar: PublicationMonitorRow['calendar']
  ): { target: SandboxPublicationTarget; action: string } {
    const service = {
      contributionId: this.contributionId(),
      obligationId: row.obligation.id
    };
    if (row.action === 'calendar' && calendar)
      return {
        target: { ...service, kind: 'calendar' },
        action:
          expiredCalendarProposal(calendar, this.now()) &&
          calendar.slot?.canReplan &&
          calendar.job?.planDigest &&
          this.admin.canManagePublicationCalendar()
            ? this.t('chooseAnotherSlot')
            : this.t('openCalendar')
      };
    const deliveryId = row.delivery?.id ?? row.publication?.deliveryId;
    if (deliveryId)
      return {
        target: {
          ...service,
          kind: 'delivery',
          deliveryId,
          feedId: `${row.obligation.target}:${row.obligation.channel}`
        },
        action: this.m('openDelivery')
      };
    return {
      target: { ...service, kind: 'examination' },
      action: this.t('examine')
    };
  }
  label(row: PublicationMonitorRow): string {
    return [
      this.channel(row),
      this.format(row),
      row.obligation.target === 'openg20' ? 'OpenG20' : 'OpenG7',
      this.m('passage', {
        number: row.obligation.ordinal,
        count: row.occurrenceCount
      }),
      ...(this.needsReference(row)
        ? [this.t('reference', { id: row.obligation.id })]
        : [])
    ].join(' · ');
  }
  needsReference(row: PublicationMonitorRow): boolean {
    return (
      (this.monitor()?.rows.filter(
        (other) =>
          other.obligation.channel === row.obligation.channel &&
          other.obligation.target === row.obligation.target &&
          other.obligation.format === row.obligation.format &&
          other.obligation.ordinal === row.obligation.ordinal
      ).length ?? 0) > 1
    );
  }
  channel(row: PublicationMonitorRow): string {
    return this.m('channel.' + row.obligation.channel);
  }
  private status(
    row: PublicationMonitorRow,
    calendar: PublicationMonitorRow['calendar'],
    visibleWebsite: boolean
  ): string {
    const reason = row.workflow?.reason;
    if (
      row.status === 'exception' &&
      !row.publication?.deliveryId &&
      !['error', 'uncertain'].includes(row.workflow?.state ?? '') &&
      row.queueService?.preparation.serviceDecision?.decision === 'approved'
    )
      return this.m('state.approved');
    if (row.status === 'exception') return this.t('blocked');
    if (row.status === 'delivered') return this.m('state.delivered');
    if (row.status === 'simulated') return this.t('simulated');
    if (row.status === 'publishing') return this.m('state.publishing');
    if (row.status === 'scheduled' && row.publication?.deliveryMode === 'mock')
      return this.t('simulationApproved');
    if (row.status === 'scheduled')
      return reason === 'publication_retry_pending'
        ? this.t('retry')
        : this.m('state.scheduled');
    if (row.publication?.deliveryStatus === 'approved')
      return this.t(
        row.publication.deliveryMode === 'mock'
          ? 'simulationApproved'
          : 'authorized'
      );
    if (
      reason === 'publication_authorization_required' ||
      row.publication?.deliveryStatus === 'draft'
    )
      return this.t('authorization');
    if (reason === 'website_publication_required')
      return visibleWebsite
        ? this.siteLabel('status.visible')
        : this.t('websiteReview');
    if (reason === 'duration_in_progress') return this.t('displaying');
    if (
      calendar &&
      !row.publication?.deliveryId &&
      !['obsolete', 'partial'].includes(row.status)
    ) {
      if (calendar.state === 'reserved') return this.t('reserved');
      if (expiredCalendarProposal(calendar, this.now()))
        return this.t('slotExpired');
      return this.i18n.t('admin.publicationChain.states.' + calendar.state);
    }
    return this.m('state.' + row.status);
  }

  private calendarProgress(
    row: PublicationMonitorRow,
    calendar: PublicationMonitorRow['calendar'],
    reviewable: boolean
  ) {
    if (
      this.sandboxProvider() !== 'cohere' ||
      row.obligation.channel === 'website' ||
      !['pending', 'blocked'].includes(row.obligation.state) ||
      row.publication?.deliveryId ||
      row.evidence ||
      row.delivery ||
      this.tracking.error()
    )
      return null;
    const workshop = this.tracking.workshop();
    if (!workshop?.calendarAi?.available || workshop.calendarAi.partial)
      return null;
    const job = calendar?.job;
    if (!job)
      return reviewable && !row.calendar?.job ? 'awaitingApproval' : null;
    if (job.replanObligationId && job.replanObligationId !== row.obligation.id)
      return null;
    if (job.state === 'blocked') return 'calendarFailed';
    if (
      job.errorCode ||
      this.mechanicalIssue() ||
      !this.engineSnapshot()?.preflight.connectorEnabled
    )
      return null;
    if (job.state === 'queued') return 'calendarQueued';
    if (
      (job.state === 'processing' || job.state === 'waiting') &&
      heartbeatState(
        this.engineSnapshot()?.preflight.lastWorkerSeenAt ?? null,
        Math.max(this.now(), Date.now())
      ) === 'recent'
    )
      return 'transmitting';
    return null;
  }

  private timing(
    row: PublicationMonitorRow,
    calendar: PublicationMonitorRow['calendar']
  ): SandboxPublicationTiming | null {
    const moment = (
      label: string,
      at?: string | null,
      timeZone = 'America/Toronto'
    ): SandboxPublicationTiming | null => {
      if (!at || !Number.isFinite(Date.parse(at))) return null;
      try {
        const locale = this.i18n.currentLanguage();
        const instant = new Date(at);
        const date = new Intl.DateTimeFormat(locale, {
          timeZone,
          dateStyle: 'medium'
        }).format(instant);
        const time = new Intl.DateTimeFormat(locale, {
          timeZone,
          hour: 'numeric',
          minute: '2-digit',
          timeZoneName: 'short'
        }).format(instant);
        return {
          slotState:
            label === 'proposed' || label === 'confirmed' ? label : null,
          label: this.t(label),
          at,
          date,
          time
        };
      } catch {
        return null;
      }
    };
    if (row.evidence) return moment('deliveredAt', row.evidence.deliveredAt);
    if (row.status === 'simulated')
      return moment('simulatedAt', row.publication?.publishedAt);
    if (row.obligation.channel === 'website') return null;
    if (
      row.workflow?.reason === 'publication_retry_pending' &&
      row.publication?.nextAttemptAt
    )
      return moment('nextAttempt', row.publication.nextAttemptAt);
    const scheduled = row.workflow?.scheduledAt ?? row.publication?.scheduledAt;
    if (
      scheduled &&
      !['cancelled', 'rejected'].includes(row.publication?.status ?? '')
    )
      return moment('recorded', scheduled);
    const slot = calendar?.slot;
    if (slot && calendar.state === 'reserved')
      return moment('confirmed', slot.reservation?.startsAt, slot.timezone);
    if (slot && calendar.state === 'ready' && !row.publication?.deliveryId)
      return expiredCalendarProposal(calendar, this.now())
        ? null
        : moment('proposed', slot.startsAt, slot.timezone);
    return null;
  }
  format(row: PublicationMonitorRow): string {
    const format = row.obligation.format;
    return row.obligation.channel === 'website'
      ? this.t('websiteVisibility')
      : format
        ? this.t('formats.' + format)
        : this.t('formatUnknown');
  }
  private authorized(row: PublicationMonitorRow): boolean {
    return (
      row.status === 'scheduled' ||
      (row.status === 'approved' &&
        row.publication?.deliveryStatus === 'approved')
    );
  }
  tone(
    row: PublicationMonitorRow,
    visibleWebsite = false
  ): AdminStatusLightTone {
    if (
      (this.preparationFailure() &&
        row.warnings.includes(
          this.tracking.workshop()?.mission?.errorCode ??
            'preparation_unavailable'
        )) ||
      row.workflow?.state === 'error' ||
      row.workflow?.state === 'uncertain' ||
      row.publication?.deliveryStatus === 'failed'
    )
      return 'error';
    if (row.status === 'delivered') return 'ready';
    if (row.status === 'exception') return 'attention';
    if (row.status === 'simulated') return 'configured';
    if (visibleWebsite || this.authorized(row)) return 'enabled';
    if (['preparing', 'publishing'].includes(row.status)) return 'running';
    if (row.status === 'unavailable') return 'unknown';
    if (row.status === 'disabled') return 'off';
    return 'attention';
  }
  reviewWarning(
    receipt: AdminServicePreparationReceipt | undefined,
    fallback: string | null
  ): string | null {
    if (!receipt) return fallback;
    const blocker = receipt.blockers.find(
      (code) => code !== 'service_draft_missing' || !receipt.sandboxProposal
    );
    if (blocker)
      return preflightBlockerLabel(
        (key) => this.i18n.t('admin.preflightExamination.' + key),
        blocker,
        receipt
      );
    return receipt.canApprove ||
      receipt.sandboxProposal?.canApprove ||
      receipt.decision
      ? null
      : fallback;
  }
  private warning(row: PublicationMonitorRow): string | null {
    if (row.status !== 'exception' && row.status !== 'partial') return null;
    const codes = publicationWarningCodes(
      row.warnings.filter((code) => code !== 'preparation_simulated')
    );
    for (const code of codes) {
      const label = this.m('warning.' + code);
      if (label !== 'admin.publicationMonitor.warning.' + code) return label;
      const key = 'admin.engineRoom.cockpit.simulation.stepReasons.' + code;
      const reason = this.i18n.t(key);
      if (reason !== key) return reason;
    }
    return this.m('rowHelp.' + row.status);
  }
  m(key: string, params?: Record<string, string | number>): string {
    return this.i18n.t('admin.publicationMonitor.' + key, params);
  }
  t(key: string, params?: Record<string, string | number>): string {
    return this.i18n.t(
      'admin.engineRoom.cockpit.simulation.publications.' + key,
      params
    );
  }
}
