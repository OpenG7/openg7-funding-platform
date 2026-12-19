import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  TemplateRef,
  afterNextRender,
  afterRenderEffect,
  effect,
  computed,
  inject,
  input,
  signal,
  viewChild
} from '@angular/core';
import type {
  EngineRoomSnapshot,
  PreflightRuntimeStatus,
  SponsorMediaWorkspace,
  AdminPaymentJourneyStep
} from '@openg7/funding-core';

import { AdminSandboxService } from '../../services/admin-sandbox.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminStatusLightComponent } from '../admin-ui/admin-status-light.component.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';
import { AdminSandboxFlowService } from '../../services/admin-sandbox-flow.service.js';
import { MediaReviewWorkspaceComponent } from '../media-review/media-review-workspace.component.js';

import { EngineSandboxFlowComponent } from './engine-sandbox-flow.component.js';
import { EngineSandboxFixtureComponent } from './engine-sandbox-fixture.component.js';
import { EngineSandboxDecisionComponent } from './engine-sandbox-decision.component.js';
import { EngineSimulationConfigurationComponent } from './engine-simulation-configuration.component.js';
import { EngineSandboxPublicationsComponent } from './engine-sandbox-publications.component.js';

/** Admin organism: launch a synthetic customer journey in the existing isolated sandbox. */
@Component({
  selector: 'openg7-engine-simulation-lab',
  standalone: true,
  imports: [
    MediaReviewWorkspaceComponent,
    RouterLink,
    NgTemplateOutlet,
    EngineSimulationConfigurationComponent,
    AdminStatusLightComponent,
    AdminIconComponent,
    EngineSandboxFlowComponent,
    EngineSandboxFixtureComponent,
    EngineSandboxDecisionComponent,
    EngineSandboxPublicationsComponent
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
  readonly sandbox = inject(AdminSandboxService);
  readonly flow = inject(AdminSandboxFlowService);
  private readonly i18n = inject(FundingI18nService);
  private readonly document = inject(DOCUMENT);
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
  readonly profileMethod = signal<'manual' | 'demo'>('manual');
  readonly mediaApprovalBusy = signal(false);
  readonly mediaInventory = signal<SponsorMediaWorkspace | null>(null);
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
  private readonly profileContext = computed(
    () => this.sandbox.journey()?.contributionId
  );
  readonly profileMethods = [
    { id: 'manual', icon: 'userRoundPen' },
    { id: 'demo', icon: 'wandSparkles' }
  ] as const;
  private readonly profileHeading =
    viewChild<ElementRef<HTMLElement>>('profileHeading');
  readonly fixture = viewChild(EngineSandboxFixtureComponent);
  readonly decision = viewChild(EngineSandboxDecisionComponent);
  readonly humanStep = computed(
    () =>
      this.flow.bound() &&
      this.flow.active() &&
      ['review', 'adoption', 'calendar', 'authorization'].includes(
        this.flow.phase()
      )
  );
  readonly stages = [
    { id: 'payment', icon: 'invoices' },
    { id: 'preparation', icon: 'settings' },
    { id: 'review', icon: 'audit' },
    { id: 'delivery', icon: 'send' }
  ] as const;
  readonly resultState = computed(() => {
    const journey = this.sandbox.journey();
    if (!journey) return 'ready';
    if (this.flow.bound()) {
      const phase = this.flow.phase();
      if (['uncertain', 'unavailable'].includes(phase)) return 'error';
      if (['review', 'adoption', 'calendar', 'authorization'].includes(phase))
        return 'action_required';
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
    effect(() => {
      this.profileContext();
      this.profileMethod.set('manual');
    });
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
      const refresh = () => {
        if (this.document.visibilityState !== 'hidden') {
          void this.sandbox.refreshJourney();
          void this.flow.advance();
        }
      };
      refresh();
      const timer = setInterval(refresh, 5000);
      this.document.addEventListener('visibilitychange', refresh);
      destroy.onDestroy(() => {
        clearInterval(timer);
        this.document.removeEventListener('visibilitychange', refresh);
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
