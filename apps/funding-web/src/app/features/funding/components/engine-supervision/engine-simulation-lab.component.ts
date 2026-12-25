import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  TemplateRef,
  afterNextRender,
  afterRenderEffect,
  computed,
  effect,
  untracked,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild
} from '@angular/core';
import type {
  EngineRoomSnapshot,
  PreflightRuntimeStatus,
  SponsorMediaWorkspace,
  AdminPaymentJourneyStep
} from '@openg7/funding-core';

import type { SandboxControl } from '../../models/sandbox-workshop.js';
import { fundingAdminIdentityKey } from '../../services/funding-admin-identity-key.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';
import {
  observeSandbox,
  type SandboxSync
} from '../../services/sandbox-events.js';
import { AdminSandboxService } from '../../services/admin-sandbox.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminStatusLightComponent } from '../admin-ui/admin-status-light.component.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';
import { AdminSandboxFlowService } from '../../services/admin-sandbox-flow.service.js';
import { MediaReviewWorkspaceComponent } from '../media-review/media-review-workspace.component.js';
import { AdminPublicationWorkshopComponent } from '../admin-sponsors/admin-publication-workshop.component.js';

import { EngineSandboxFlowComponent } from './engine-sandbox-flow.component.js';
import { EngineSandboxWebsiteComponent } from './engine-sandbox-website.component.js';
import { EngineSandboxFixtureComponent } from './engine-sandbox-fixture.component.js';
import { EngineSandboxDecisionComponent } from './engine-sandbox-decision.component.js';
import { EngineSimulationConfigurationComponent } from './engine-simulation-configuration.component.js';
import { EnginePublicationWorkspaceComponent } from './engine-publication-workspace.component.js';
import {
  EngineSandboxPublicationsComponent,
  type SandboxPublicationRequest,
  type SandboxPublicationTarget
} from './engine-sandbox-publications.component.js';

/** Admin organism: launch a synthetic customer journey in the existing isolated sandbox. */
@Component({
  selector: 'openg7-engine-simulation-lab',
  host: { '[inert]': '!!target() && sandbox.trackingInterrupted()' },
  standalone: true,
  imports: [
    MediaReviewWorkspaceComponent,
    RouterLink,
    NgTemplateOutlet,
    EngineSimulationConfigurationComponent,
    AdminStatusLightComponent,
    AdminIconComponent,
    EngineSandboxFlowComponent,
    EngineSandboxWebsiteComponent,
    EngineSandboxFixtureComponent,
    EngineSandboxDecisionComponent,
    EngineSandboxPublicationsComponent,
    AdminPublicationWorkshopComponent,
    EnginePublicationWorkspaceComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: [
    '../admin-ui/admin-controls.css',
    './engine-simulation-lab.component.css'
  ],
  templateUrl: './engine-simulation-lab.component.html'
})
export class EngineSimulationLabComponent {
  readonly engineSnapshot = input<EngineRoomSnapshot | null>(null);
  readonly now = input(Date.now());
  readonly runtime = input<PreflightRuntimeStatus | null>(null);
  readonly syncState = signal<SandboxSync>('connecting');
  readonly sandbox = inject(AdminSandboxService);
  readonly flow = inject(AdminSandboxFlowService);
  readonly followDispatch = output<void>();
  private readonly i18n = inject(FundingI18nService);
  private readonly document = inject(DOCUMENT);
  private readonly admin = inject(FundingAdminService);
  private readonly injector = inject(Injector);
  readonly publications = viewChild(EngineSandboxPublicationsComponent);
  readonly workspace =
    viewChild<EnginePublicationWorkspaceComponent>('workspace');
  readonly workshop = viewChild<AdminPublicationWorkshopComponent>('workshop');
  readonly website = viewChild<EngineSandboxWebsiteComponent>('website');
  readonly controlReview =
    viewChild<EngineSandboxDecisionComponent>('controlReview');
  readonly controlProfile =
    viewChild<EngineSandboxFixtureComponent>('controlProfile');
  readonly controlMediaBusy = linkedSignal({
    source: () => this.target(),
    computation: () => false
  });
  readonly workshopDossier = computed(() => {
    const target = this.target();
    const dossier = this.publications()?.tracking.progress();
    return (target?.kind === 'workshop' || target?.kind === 'control') &&
      dossier?.contributionId === target.contributionId
      ? dossier
      : null;
  });
  readonly workspaceBusy = computed(
    () =>
      this.workspace()?.busy() ||
      this.publications()?.blocksExit() ||
      this.workshop()?.busy() ||
      this.website()?.busy() ||
      this.controlReview()?.busy() ||
      this.controlProfile()?.busy() ||
      this.controlMediaBusy()
  );
  private readonly workspaceContext = computed(() => {
    const source = this.publications();
    if (
      !source ||
      ['session', 'forbidden', 'not_found'].includes(source.tracking.error())
    )
      return null;
    return [
      fundingAdminIdentityKey(this.admin),
      this.sandbox.journey()?.contributionId,
      this.sandbox.preflightProvider()
    ].join(':');
  });
  readonly target = linkedSignal<
    string | null,
    SandboxPublicationTarget | null
  >({
    source: this.workspaceContext,
    computation: () => null
  });
  readonly serviceTiming = computed(() => {
    const target = this.target();
    return (
      this.publications()
        ?.cards()
        .find((card) => card.row.obligation.id === target?.obligationId)
        ?.timing ?? null
    );
  });
  readonly roomTitle = computed(() => this.i18n.t('admin.engineRoom.title'));
  readonly activeControl = computed(() => {
    const target = this.target();
    return target?.kind === 'control' ? target.control : null;
  });
  readonly backLabel = computed(() => {
    const target = this.target();
    if (target?.kind === 'control' && target.fromWorkshop)
      return this.t('publications.backToWorkshop');
    return this.t(
      (target?.kind === 'workshop' || target?.kind === 'control') &&
        target.obligationId
        ? 'publications.backToService'
        : 'publications.backToEngines'
    );
  });
  readonly workspaceTitle = computed(() => {
    const target = this.target();
    if (!target) return null;
    if (target.kind === 'control')
      return this.t('publications.controls.' + target.control);
    if (target.kind === 'workshop') return this.t('publications.workshopTitle');
    return this.t(
      'publications.' +
        (target.kind === 'examination'
          ? 'examine'
          : target.kind === 'calendar'
            ? 'openCalendar'
            : 'deliveryTitle')
    );
  });
  private origin?: {
    opener: HTMLElement;
    body: HTMLElement;
    scrollTop: number;
  };

  openDecision(): void {
    if (this.flow.decisionPhase() === 'authorization') {
      this.publications()?.reviewDelivery();
      return;
    }
    this.decision()?.focus();
  }

  openPublication({ target, opener }: SandboxPublicationRequest): void {
    const body = opener.closest<HTMLElement>(
      '[data-og7="admin-drawer-content"]'
    );
    if (
      !body ||
      !this.workspaceContext() ||
      this.publications()?.approvalBusy() ||
      this.target() ||
      target.contributionId !== this.sandbox.journey()?.contributionId
    )
      return;
    if (
      target.kind === 'delivery' &&
      this.flow.decisionPhase() === 'authorization' &&
      this.decision()?.delivery()?.id === target.deliveryId
    ) {
      this.publications()?.reviewDelivery();
      return;
    }
    this.origin = { opener, body, scrollTop: body.scrollTop };
    this.target.set(target);
    this.focusPublication();
  }

  openSibling(obligationId: string, focusConsent = false): void {
    const target = this.target();
    if (
      target?.kind !== 'examination' &&
      target?.kind !== 'workshop' &&
      target?.kind !== 'control'
    )
      return;
    this.target.set({
      kind: 'examination',
      focusConsent,
      contributionId: target.contributionId,
      obligationId
    });
    this.focusPublication();
  }

  openWorkshop(): void {
    const target = this.target();
    if (target?.kind !== 'examination') return;
    this.target.set({
      kind: 'workshop',
      contributionId: target.contributionId,
      obligationId: target.obligationId
    });
    this.focusPublication();
  }
  openControl(control: SandboxControl): void {
    const target = this.target();
    if (
      !target ||
      (target.kind !== 'workshop' && target.kind !== 'examination') ||
      this.workspaceBusy()
    )
      return;
    this.target.set({
      kind: 'control',
      control,
      contributionId: target.contributionId,
      obligationId: target.obligationId,
      fromWorkshop: target.kind === 'workshop'
    });
    this.focusPublication();
  }

  refreshAfterDecision(): void {
    // Only an explicitly running guide can take over from the human decision.
    if (this.flow.active() && this.flow.bound()) void this.flow.advance();
    else void this.sandbox.refreshJourney();
  }

  workshopAdopted(): void {
    const target = this.target();
    if (target?.kind !== 'workshop') return;
    this.refreshAfterDecision();
    if (target.obligationId) this.openSibling(target.obligationId);
  }

  private focusPublication(): void {
    afterNextRender(
      () => {
        const body = this.origin?.body;
        if (!body || !this.target()) return;
        body.scrollTop = 0;
        body.focus({ preventScroll: true });
      },
      { injector: this.injector }
    );
  }

  async returnToEngines(): Promise<void> {
    const target = this.target();
    if (!target || !(await this.canLeave()) || target !== this.target()) return;
    if (target.kind === 'control') {
      void this.sandbox.refreshJourney();
      if (target.fromWorkshop) {
        this.target.set({
          kind: 'workshop',
          contributionId: target.contributionId,
          obligationId: target.obligationId
        });
        this.focusPublication();
      } else if (target.obligationId) this.openSibling(target.obligationId);
      return;
    }
    if (target.kind === 'workshop' && target.obligationId) {
      this.openSibling(target.obligationId);
      return;
    }
    const origin = this.origin;
    this.origin = undefined;
    this.target.set(null);
    afterNextRender(
      () => {
        if (!origin || this.target()) return;
        const { opener, body, scrollTop } = origin;
        body.scrollTop = scrollTop;
        (opener.isConnected ? opener : body).focus({ preventScroll: true });
        if (
          opener.isConnected &&
          opener.dataset['og7'] === 'sandbox-publication-shortcut'
        )
          opener.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      },
      { injector: this.injector }
    );
    void this.sandbox.refreshJourney();
  }

  async canLeave(): Promise<boolean> {
    if (this.workspaceBusy()) return false;
    if (this.website()) return this.website()!.canLeave();
    return this.workspace()?.canLeave() ?? true;
  }

  readonly percent = computed(() => {
    const journey = this.sandbox.journey();
    return journey && journey.total > 0
      ? {
          value: Math.min(
            100,
            Math.max(0, Math.floor((journey.completed * 100) / journey.total))
          )
        }
      : null;
  });
  readonly footer = viewChild<TemplateRef<unknown>>('footer');
  readonly configuration = viewChild(EngineSimulationConfigurationComponent);
  readonly mediaApprovalBusy = signal(false);
  readonly mediaInventory = linkedSignal<string, SponsorMediaWorkspace | null>({
    source: computed(() =>
      JSON.stringify([
        fundingAdminIdentityKey(this.admin),
        this.sandbox.journey()?.contributionId
      ])
    ),
    computation: () => null
  });
  readonly decisionRefreshToken = computed(() => {
    const journey = this.sandbox.journey();
    if (!journey) return null;
    const relevantSteps = journey.steps
      .filter((step) => ['identity', 'media', 'review'].includes(step.id))
      .map((step) => [
        step.id,
        step.state,
        step.reason,
        step.adminUrl,
        step.target ?? null,
        step.responsibility ?? null
      ]);
    const inventory = this.mediaInventory();
    const mediaAssets =
      inventory?.contributionId === journey.contributionId
        ? inventory.assets.map((asset) => [
            asset.id,
            asset.version,
            asset.reviewStatus
          ])
        : null;
    return JSON.stringify([
      journey.contributionId,
      journey.state,
      journey.next,
      relevantSteps,
      mediaAssets
    ]);
  });
  mediaOk(step: AdminPaymentJourneyStep): boolean {
    const inventory = this.mediaInventory();
    if (
      step.id !== 'media' ||
      this.sandbox.trackingFailed() ||
      this.mediaApprovalBusy() ||
      !inventory ||
      inventory.contributionId !== this.sandbox.journey()?.contributionId
    )
      return false;
    return inventory.assets.length > 0
      ? inventory.assets.every((asset) => asset.reviewStatus === 'approved')
      : step.state === 'not_required' || step.state === 'complete';
  }
  readonly profileMethod = linkedSignal<string | undefined, 'manual' | 'demo'>({
    source: computed(() => this.sandbox.journey()?.contributionId),
    computation: () => 'demo'
  });
  readonly profileMethods = [
    { id: 'manual', icon: 'userRoundPen' },
    { id: 'demo', icon: 'wandSparkles' }
  ] as const;
  private readonly profileHeading =
    viewChild<ElementRef<HTMLElement>>('profileHeading');
  readonly fixture = viewChild(EngineSandboxFixtureComponent);
  readonly decision = viewChild(EngineSandboxDecisionComponent);
  readonly resultState = computed(() => {
    const journey = this.sandbox.journey();
    if (!journey) return 'ready';
    if (this.flow.bound()) {
      const phase = this.flow.phase();
      if (['uncertain', 'unavailable'].includes(phase)) return 'error';
      if (this.flow.decisionPhase()) return 'action_required';
      if (phase === 'paused') return 'paused';
    }
    if (journey.steps.some((step) => step.state === 'error')) return 'error';
    if (journey.steps.some((step) => this.stepActivity(step) === 'running'))
      return 'running';
    return journey.state;
  });
  mediaRequiresReview(step: AdminPaymentJourneyStep): boolean {
    const inventory = this.mediaInventory();
    return (
      step.id === 'media' &&
      inventory?.contributionId === this.sandbox.journey()?.contributionId &&
      !!inventory?.assets.some((asset) => asset.reviewStatus !== 'approved')
    );
  }
  stepActivity(
    step: AdminPaymentJourneyStep
  ): 'ready' | 'running' | 'attention' | 'error' | 'unknown' {
    if (step.id === 'review' && this.decision()?.busy()) return 'running';
    if (
      this.mediaRequiresReview(step) &&
      ['complete', 'not_required'].includes(step.state)
    )
      return 'attention';
    if (this.mediaOk(step) || step.state === 'complete') return 'ready';
    if (step.state === 'error') return 'error';
    if (step.state === 'blocked') return 'attention';
    if (['pending', 'partial'].includes(step.state)) {
      if (step.reason === 'publication_publishing') return 'running';
      if (step.responsibility === 'admin') return 'attention';
      // Legacy milestones omit responsibility; the server's next action is authoritative.
      const journey = this.sandbox.journey();
      const next = journey?.next;
      if (
        step.responsibility === undefined &&
        journey?.state === 'action_required' &&
        next &&
        next.responsibility !== 'platform' &&
        next.responsibility !== 'none' &&
        next.reason === step.reason &&
        next.adminUrl === step.adminUrl &&
        next.target === step.target
      )
        return 'attention';
    }
    return 'unknown';
  }
  stepStatus(step: AdminPaymentJourneyStep): string {
    if (step.id === 'payment' && step.state === 'complete')
      return this.t('confirmed');
    if (step.id === 'review' && this.decision()?.busy())
      return this.t('decision.processing');
    return this.mediaOk(step)
      ? this.t('mediaOk')
      : this.mediaRequiresReview(step) && step.state === 'not_required'
        ? this.t('console.humanStep')
        : this.stepActivity(step) === 'running'
          ? this.t('console.runningStep')
          : this.stepActivity(step) === 'attention' && step.state !== 'blocked'
            ? this.t('console.humanStep')
            : this.t('stepStates.' + step.state);
  }
  stepTone(step: AdminPaymentJourneyStep) {
    return this.stepActivity(step);
  }
  amount(value: number, currency: string): string {
    return new Intl.NumberFormat(this.i18n.currentLanguage(), {
      style: 'currency',
      currency,
      currencyDisplay: 'code'
    }).format(value / 100);
  }

  profileState(
    step: AdminPaymentJourneyStep
  ): 'working' | 'review' | 'error' | 'complete' | 'waiting' {
    const fixture = this.fixture();
    if (fixture?.state() === 'working') return 'working';
    if (
      fixture?.commandPending() ||
      (this.profileMethod() === 'demo' &&
        ['incomplete', 'unknown', 'stale', 'unavailable'].includes(
          fixture?.state() ?? ''
        ))
    )
      return 'error';
    if (step.state === 'error') return 'error';
    if (step.state === 'complete') return 'complete';
    if (fixture?.receipt()) return 'review';
    return 'waiting';
  }
  profileTone(step: AdminPaymentJourneyStep) {
    const state = this.profileState(step);
    return state === 'working'
      ? 'running'
      : state === 'error'
        ? 'error'
        : state === 'complete'
          ? 'ready'
          : state === 'review'
            ? 'attention'
            : this.stepTone(step);
  }
  selectProfileMethod(method: 'manual' | 'demo'): void {
    if (this.fixture()?.commandPending() || this.fixture()?.busy()) return;
    this.fixture()?.accepted.set(false);
    this.profileMethod.set(method);
  }
  constructor() {
    afterRenderEffect(() => {
      const step = this.sandbox
        .journey()
        ?.steps.find((item) => item.id === 'identity');
      if (
        step &&
        this.profileState(step) === 'complete' &&
        this.document.activeElement?.closest('[data-og7="profile-resolution"]')
      )
        this.profileHeading()?.nativeElement.focus({ preventScroll: true });
    });
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const visible = signal(this.document.visibilityState !== 'hidden');
      const id = computed(() => this.sandbox.journey()?.contributionId);
      const visibility = () => {
        visible.set(this.document.visibilityState !== 'hidden');
        if (visible()) void this.flow.advance();
      };
      effect(
        (cleanup) => {
          if (!visible() || !this.sandbox.available() || !id()) return;
          this.admin.sessionGeneration();
          this.admin.identity();
          cleanup(
            untracked(() =>
              observeSandbox(this.admin, {
                topics: ['calendar', 'publication', 'journey'],
                read: () => void this.sandbox.refreshJourney(),
                status: (state) => this.syncState.set(state)
              })
            )
          );
        },
        { injector: this.injector }
      );
      // Only the guide's own clock and explicit actions may drive its commands.
      visibility();
      const timer = setInterval(() => {
        const panel = this.publications();
        if (!visible() || panel?.blocksExit()) return;
        // While awaiting reservations, keep observing without
        // locking the cards. A confirmed decision advances the guide directly.
        if (
          this.flow.active() &&
          this.flow.bound() &&
          this.flow.phase() === 'calendar' &&
          panel?.slotProposals().size &&
          panel.monitor()?.rows.every(({ obligation, calendar }) => {
            const known = this.flow.slots().get(obligation.id);
            return (
              (calendar?.state === 'reserved') ===
                (known?.state === 'reserved') &&
              (known?.state !== 'reserved' ||
                known.slot?.id === calendar?.slot?.id)
            );
          })
        ) {
          void this.sandbox.refreshJourney();
          return;
        }
        void this.flow.advance();
      }, 5000);
      this.document.addEventListener('visibilitychange', visibility);
      destroy.onDestroy(() => {
        clearInterval(timer);
        this.document.removeEventListener('visibilitychange', visibility);
      });
    });
  }

  stepTitle(step: AdminPaymentJourneyStep): string {
    const own = 'admin.engineRoom.cockpit.simulation.stepTitles.' + step.id;
    const title = this.i18n.t(own);
    return title !== own ? title : this.t('genericStep');
  }
  date(value: string): string {
    return new Date(value).toLocaleString(this.i18n.currentLanguage());
  }
  reason(reason: string): string {
    // Simulation wording must not invite a real publication to fulfill a fictitious order.
    if (reason === 'publication_simulation') return this.t('simulatedDelivery');
    const localKey =
      'admin.engineRoom.cockpit.simulation.stepReasons.' + reason;
    const local = this.i18n.t(localKey);
    if (local !== localKey) return local;
    for (const key of [
      'admin.guidance.paymentJourney.reasons.' + reason,
      'admin.dossier.reasons.' + reason
    ]) {
      const label = this.i18n.t(key);
      if (label !== key) return label;
    }
    return this.t('reasonUnknown');
  }
  t(key: string): string {
    return this.i18n.t('admin.engineRoom.cockpit.simulation.' + key);
  }
  st(key: string): string {
    return this.i18n.t('admin.controller.simulator.' + key);
  }
}
