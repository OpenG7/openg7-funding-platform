import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterNextRender,
  computed,
  inject
} from '@angular/core';
import type { AdminPaymentJourneyStep } from '@openg7/funding-core';

import { AdminSandboxService } from '../../services/admin-sandbox.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminSandboxScenariosComponent } from '../admin-controller/admin-sandbox-scenarios.component.js';
import { AdminStatusLightComponent } from '../admin-ui/admin-status-light.component.js';
import { AdminSandboxFlowService } from '../../services/admin-sandbox-flow.service.js';

import { EngineSandboxFlowComponent } from './engine-sandbox-flow.component.js';

/** Admin organism: launch a synthetic customer journey in the existing isolated sandbox. */
@Component({
  selector: 'openg7-engine-simulation-lab',
  standalone: true,
  imports: [
    AdminSandboxScenariosComponent,
    AdminStatusLightComponent,
    EngineSandboxFlowComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: [
    '../admin-ui/admin-controls.css',
    './engine-simulation-lab.component.css'
  ],
  template: `
    <section data-og7="simulation-lab">
      <p class="simulation-notice">{{ t('boundary') }}</p>
      @if (sandbox.available()) {
        @if (!sandbox.journey()) {
          <p>{{ t('instructions') }}</p>
          <openg7-admin-sandbox-scenarios [expanded]="true" />
        }
        @if (sandbox.journey(); as journey) {
          <openg7-engine-sandbox-flow />
          <section
            class="simulation-tracker"
            data-og7="simulation-tracker"
            [attr.aria-label]="t('trackingTitle')"
          >
            <header>
              <div>
                <h3>{{ t('trackingTitle') }}</h3>
                <p>{{ journey.reference }}</p>
              </div>
              <button
                type="button"
                class="admin-button"
                data-og7="simulation-refresh"
                [disabled]="sandbox.tracking()"
                (click)="sandbox.refreshJourney()"
              >
                {{ t('refresh') }}
              </button>
            </header>
            <p
              role="status"
              data-og7="sandbox-payment-state"
              data-state="confirmed"
              [attr.data-contribution-id]="journey.contributionId"
            >
              {{ st('confirmed') }}
            </p>
            <nav
              class="simulation-actions"
              [attr.aria-label]="st('openJourney')"
            >
              <button
                type="button"
                class="admin-button"
                data-og7="sandbox-payment-open-journey"
                (click)="sandbox.openJourney()"
              >
                {{ st('openJourney') }}
              </button>
              @if (journey.contributionType === 'sponsorship_interest') {
                <a
                  class="admin-button"
                  data-og7="sandbox-payment-open-supplier"
                  [href]="sandbox.providerCheckoutUrl()"
                  target="_blank"
                  rel="noopener noreferrer"
                  >{{ st('openSupplier') }}</a
                >
              }
              <button
                type="button"
                class="admin-button"
                data-og7="sandbox-payment-new"
                [disabled]="sandbox.tracking()"
                (click)="sandbox.newPayment()"
              >
                {{ st('newPayment') }}
              </button>
            </nav>
            @if (sandbox.trackingFailed()) {
              <p role="status" data-og7="simulation-tracking-error">
                {{ t('trackingError') }}
              </p>
            } @else {
              <div class="simulation-tracker-grid">
                <ol class="simulation-timeline" data-og7="simulation-timeline">
                  @for (
                    step of journey.steps;
                    track step.id;
                    let index = $index
                  ) {
                    <li
                      [attr.data-state]="step.state"
                      [attr.aria-current]="
                        nextStep() === step.id ? 'step' : null
                      "
                    >
                      <span class="step-number">{{ index + 1 }}</span>
                      <openg7-status-light
                        [tone]="
                          step.state === 'complete'
                            ? 'ready'
                            : step.state === 'error'
                              ? 'error'
                              : step.state === 'blocked'
                                ? 'attention'
                                : 'unknown'
                        "
                      />
                      <div>
                        <strong>{{ stepTitle(step) }}</strong>
                        <p>{{ reason(step.reason) }}</p>
                      </div>
                      <span class="step-state">{{
                        t('stepStates.' + step.state)
                      }}</span>
                    </li>
                  }
                </ol>
                <aside class="simulation-progress">
                  <h4>{{ t('progress') }}</h4>
                  @if (percent(); as percent) {
                    <strong class="simulation-percent"
                      >{{ percent.value }} %</strong
                    >
                    <progress
                      [value]="journey.completed"
                      [max]="journey.total"
                      [attr.aria-label]="t('progress')"
                    ></progress>
                    <p>
                      {{ journey.completed }} / {{ journey.total }} ·
                      {{ t('settled') }}
                    </p>
                  }
                  <p role="status" data-og7="simulation-situation">
                    {{ t('situations.' + journey.state) }}
                  </p>
                  <p>{{ t('percentageHelp') }}</p>
                  <p>{{ t('refreshHelp') }}</p>
                  @if (sandbox.observedAt(); as observedAt) {
                    <p>
                      {{ t('lastObserved') }}
                      <time [attr.datetime]="observedAt">{{
                        date(observedAt)
                      }}</time>
                    </p>
                  }
                </aside>
              </div>
            }
          </section>
        }
        <section class="simulation-stages" [attr.aria-label]="t('stages')">
          <h3>{{ t('stages') }}</h3>
          <ol>
            <li>{{ t('payment') }}</li>
            <li>{{ t('preparation') }}</li>
            <li>{{ t('review') }}</li>
            <li>{{ t('delivery') }}</li>
          </ol>
          <p>
            {{
              t(
                sandbox.preflightAvailable()
                  ? 'preflightIncluded'
                  : 'preflightMissing'
              )
            }}
          </p>
          <p>{{ t('proof') }}</p>
        </section>
      } @else {
        <p data-og7="simulation-unavailable">{{ t('start') }}</p>
        <pre><code>yarn sandbox:admin</code></pre>
        <p>{{ t('startPreflight') }}</p>
        <pre><code>yarn sandbox:admin --preflight-root {{ t('checkoutPath') }}</code></pre>
        <p>{{ t('openSandbox') }}</p>
      }
    </section>
  `
})
export class EngineSimulationLabComponent {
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
  readonly nextStep = computed(
    () =>
      this.sandbox
        .journey()
        ?.steps.find(
          (step) => !['complete', 'not_required'].includes(step.state)
        )?.id
  );

  constructor() {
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
