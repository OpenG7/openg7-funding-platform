import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  output,
  viewChild
} from '@angular/core';
import type {
  AdminSponsorshipProgress,
  PublicationWorkshopState
} from '@openg7/funding-core';

import { sandboxOrder } from '../../models/sandbox-order.js';
import { AdminSandboxFlowService } from '../../services/admin-sandbox-flow.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';

/** Guided text recipe; human decisions open the existing, independently authorized owners. */
@Component({
  selector: 'openg7-engine-sandbox-flow',
  standalone: true,
  imports: [AdminIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: [
    '../admin-ui/admin-controls.css',
    './engine-simulation-lab.component.css',
    './engine-sandbox-flow.component.css'
  ],
  template: `
    <section
      class="simulation-guided-flow"
      data-og7="sandbox-full-flow"
      [attr.aria-label]="t('scenarios')"
    >
      <details
        class="simulation-scenarios"
        [open]="!flow.active() && flow.phase() !== 'complete'"
      >
        <summary data-og7="sandbox-scenarios-toggle">
          {{ t('scenarios') }}
        </summary>
        @let cohere = mode() === 'cohere';
        @let reuse = mode() === 'reuse';
        <div class="scenario" data-og7="sandbox-scenario">
          <div class="scenario-brief">
            <div class="scenario-scope">
              <h3>
                {{ t('title') }} <span>{{ amount() }}</span>
              </h3>
              <div class="scenario-networks">
                @for (channel of networks(); track channel) {
                  <span
                    ><openg7-admin-icon
                      [name]="channel === 'facebook' ? 'facebook' : 'linkedin'"
                      [filled]="true"
                    />{{ t(channel) }}</span
                  >
                }
              </div>
              <p>{{ t('scope') }}</p>
            </div>
            @if (eligible()) {
              <div class="scenario-roles">
                <div>
                  <openg7-admin-icon
                    [name]="reuse ? 'calendar' : 'wandSparkles'"
                  />
                  <strong>{{ t(reuse ? 'slotsReady' : 'automation') }}</strong>
                  <p id="sandbox-flow-automation">
                    {{
                      t(
                        reuse
                          ? 'reuseSlots'
                          : cohere
                            ? 'prepareCohere'
                            : 'prepareMock'
                      )
                    }}
                  </p>
                </div>
                <div>
                  <openg7-admin-icon name="shieldCheck" />
                  <strong>{{ t('review') }}</strong>
                  <p id="sandbox-flow-review">
                    {{ t(reuse ? 'remainingDecisions' : 'decisions') }}
                  </p>
                </div>
              </div>
            } @else {
              <p class="scenario-requirements">
                <openg7-admin-icon name="info" />{{ t('requirements') }}
              </p>
            }
          </div>
          @if (eligible() && !flow.active() && flow.phase() !== 'complete') {
            <div class="scenario-launch">
              <label>
                <input
                  type="checkbox"
                  data-og7="sandbox-flow-accept"
                  aria-labelledby="sandbox-flow-consent"
                  aria-describedby="sandbox-flow-notice sandbox-flow-automation sandbox-flow-review"
                  [checked]="flow.accepted() === mode()"
                  [disabled]="readFailed() || fixtureBusy()"
                  (change)="accept($event)"
                />
                <span>
                  <strong id="sandbox-flow-consent">{{
                    t(
                      reuse
                        ? 'confirmReuse'
                        : cohere
                          ? 'confirmCohere'
                          : 'confirm'
                    )
                  }}</strong>
                  <small
                    id="sandbox-flow-notice"
                    [class.billable]="cohere"
                    data-og7="sandbox-flow-notice"
                  >
                    <openg7-admin-icon [name]="cohere ? 'warning' : 'info'" />
                    {{
                      t(reuse ? 'reuseNotice' : cohere ? 'cost' : 'mockNotice')
                    }}
                  </small>
                </span>
              </label>
              <button
                type="button"
                class="admin-button"
                data-og7="sandbox-flow-start"
                [disabled]="
                  readFailed() ||
                  fixtureBusy() ||
                  flow.accepted() !== mode() ||
                  flow.busy()
                "
                (click)="flow.start()"
              >
                <openg7-admin-icon
                  [name]="flow.bound() ? 'refresh' : 'play'"
                  [filled]="!flow.bound()"
                />
                {{ t(reuse ? 'continue' : flow.bound() ? 'resume' : 'start') }}
              </button>
            </div>
          }
        </div>
      </details>
      @if (flow.bound()) {
        <section
          class="guide"
          data-og7="sandbox-guide"
          [attr.data-state]="controlState()"
          [class.needs-review]="!!flow.decisionPhase()"
        >
          <div class="guide-header">
            <div
              #status
              tabindex="-1"
              class="guide-status"
              role="status"
              aria-atomic="true"
              data-og7="sandbox-flow-state"
              [attr.data-state]="controlState()"
            >
              <span class="guide-icon">
                <openg7-admin-icon [name]="statusIcon()" />
              </span>
              <div>
                <h3>{{ t('headings.' + controlState()) }}</h3>
                <p>{{ t('phases.' + controlState()) }}</p>
              </div>
            </div>
            @if (flow.decisionPhase(); as phase) {
              <button
                type="button"
                class="admin-button guide-open"
                data-og7="sandbox-guide-open"
                (click)="openDecision.emit()"
              >
                {{ decisionLabel(phase) }}
                <openg7-admin-icon name="arrow" />
              </button>
            } @else if (nextService(); as id) {
              <button
                type="button"
                class="admin-button guide-open"
                data-og7="sandbox-guide-service"
                (click)="openService.emit(id)"
              >
                {{ t('seeService') }} <openg7-admin-icon name="arrow" />
              </button>
            }
          </div>
          @if (
            !readFailed() &&
            flow.phase() !== 'uncertain' &&
            flow.phase() !== 'unavailable'
          ) {
            <details
              class="guide-details"
              [open]="!flow.decisionPhase()"
              data-og7="sandbox-flow-summary"
            >
              <summary>
                <span class="guide-summary-label"
                  ><openg7-admin-icon name="invoices" />{{ t('summary') }}</span
                >
                <span class="guide-progress">
                  <span>{{ progressLabel() }}</span>
                  <span
                    class="guide-track"
                    role="progressbar"
                    [attr.aria-label]="t('progress')"
                    [attr.aria-valuenow]="flow.percent()"
                    data-og7="sandbox-guide-progress"
                  >
                    @for (step of flow.steps(); track step.id) {
                      <i [class.done]="step.done"></i>
                    }
                  </span>
                  <strong>{{ flow.percent() }} %</strong>
                </span>
              </summary>
              <ol class="guide-steps" data-og7="sandbox-flow-steps">
                @let timing = deliverySteps.has(currentStep() ?? '');
                @for (step of flow.steps(); track step.id; let index = $index) {
                  @let current = step.id === currentStep();
                  @let awaitingTime = current && waitingForPublicationTime();
                  <li
                    [attr.data-state]="step.done ? 'complete' : 'pending'"
                    [attr.aria-current]="current ? 'step' : null"
                  >
                    <span aria-hidden="true">
                      @if (step.done) {
                        <openg7-admin-icon name="check" />
                      } @else {
                        {{ index + 1 }}
                      }
                    </span>
                    <strong>{{
                      t('steps.' + (awaitingTime ? 'publicationTime' : step.id))
                    }}</strong>
                    <small>
                      @if (
                        awaitingTime ||
                        (timing && !step.done && deliverySteps.has(step.id))
                      ) {
                        <span
                          class="delivery-time"
                          data-og7="sandbox-delivery-time"
                          [attr.data-og7-id]="step.id"
                          aria-hidden="true"
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.7"
                            stroke-linecap="round"
                          >
                            @if (current) {
                              <circle cx="12" cy="12" r="10" />
                              <path d="M12 12 8 9" />
                              <path class="clock-hand" d="M12 12V5" />
                              <circle
                                cx="12"
                                cy="12"
                                r="1.5"
                                fill="currentColor"
                                stroke="none"
                              />
                            } @else {
                              <g class="hourglass">
                                <path
                                  d="M5 2h14M5 22h14M6 2v3q0 4 6 7 6-3 6-7V2M6 22v-3q0-4 6-7 6 3 6 7v3"
                                />
                                <g fill="currentColor" stroke="none">
                                  <path class="sand-top" d="M8 6h8l-4 4Z" />
                                  <path class="sand-bottom" d="M8 18h8l-4-4Z" />
                                </g>
                              </g>
                            }
                          </svg>
                        </span>
                      }
                      @if (!awaitingTime) {
                        {{
                          t(
                            step.done ? 'done' : current ? 'current' : 'waiting'
                          )
                        }}
                      }
                    </small>
                  </li>
                }
              </ol>
              @for (job of flow.deliveries(); track job.id) {
                <p class="guide-receipt">
                  <strong>{{
                    t(
                      job.feedId === 'openg7:facebook' ? 'facebook' : 'linkedin'
                    )
                  }}</strong>
                  {{ format(job.publicationFormat) }}
                  {{
                    t(
                      'deliveryStates.' +
                        (job.status === 'published' &&
                        !job.externalPostId?.trim()
                          ? 'missingReceipt'
                          : job.status)
                    )
                  }}
                  @if (
                    job.status === 'published' && job.externalPostId?.trim()
                  ) {
                    <span
                      >{{ t('receipt') }}
                      <code>{{ job.externalPostId }}</code></span
                    >
                  }
                </p>
              }
            </details>
          }
          @if (flow.active() || flow.phase() === 'paused') {
            <div class="guide-controls">
              @if (flow.active()) {
                <button
                  type="button"
                  class="admin-button guide-pause"
                  data-og7="sandbox-flow-pause"
                  aria-describedby="sandbox-guide-pause-help"
                  (click)="flow.pause()"
                >
                  <span aria-hidden="true"></span>
                  {{ t('pause') }}
                </button>
              }
              <p id="sandbox-guide-pause-help">
                <openg7-admin-icon name="info" />
                {{ t('pauseHelp') }}
              </p>
            </div>
          }
        </section>
      }
    </section>
  `
})
export class EngineSandboxFlowComponent {
  readonly flow = inject(AdminSandboxFlowService);
  readonly observedWorkshop = input.required<PublicationWorkshopState | null>();
  readonly observedDossier = input.required<AdminSponsorshipProgress | null>();
  readonly order = computed(() => sandboxOrder(this.observedDossier()));
  readonly networks = computed(() => [
    ...new Set(this.order()?.social.map((item) => item.channel))
  ]);
  readonly eligible = computed(
    () =>
      this.flow.eligible() &&
      (this.order()?.supported === true ||
        (this.flow.bound() && this.readFailed()))
  );
  readonly mode = computed(() =>
    this.flow.launchMode(this.observedWorkshop(), this.observedDossier())
  );
  readonly openService = output<string>();
  readonly nextService = computed(() => {
    if (this.controlState() === 'website')
      return this.flow.webPending()?.obligation.id;
    if (this.controlState() === 'grouping')
      return [...this.flow.waitingGroup()][0];
    return null;
  });
  readonly openDecision = output<void>();
  readonly readFailed = this.flow.sandbox.trackingFailed;
  readonly fixtureBusy = input(false);
  readonly controlState = computed(() =>
    this.readFailed() && this.flow.phase() !== 'paused'
      ? 'unavailable'
      : this.flow.phase()
  );
  readonly currentStep = computed(() =>
    this.flow.active() ? this.flow.steps().find((step) => !step.done)?.id : null
  );
  readonly waitingForPublicationTime = computed(() => {
    if (
      this.currentStep() !== 'authorization' ||
      !['scheduling', 'sending'].includes(this.flow.phase())
    )
      return false;
    const jobs = this.flow.byPassage();
    const waiting = this.flow.waitingGroup();
    const slots = this.flow.slots();
    const now = Date.now();
    return this.flow.social().every(({ id }) => {
      const job = jobs.get(id);
      if (job)
        return ['approved', 'publishing', 'published'].includes(job.status);
      if (waiting.has(id)) return true;
      const reservation = slots.get(id)?.slot?.reservation;
      return (
        reservation?.sandboxDispatchRecorded === true &&
        Date.parse(reservation.startsAt) > now
      );
    });
  });
  readonly deliverySteps = new Set([
    'individualDelivery',
    'collectiveDelivery'
  ]);
  readonly statusIcon = computed(() => {
    switch (this.controlState()) {
      case 'review':
        return 'userRoundPen';
      case 'adoption':
        return 'publications';
      case 'authorization':
        return 'send';
      case 'calendar':
      case 'calendar_waiting':
        return 'calendar';
      case 'complete':
        return 'check';
      case 'uncertain':
      case 'unavailable':
        return 'warning';
      default:
        return 'clock';
    }
  });
  private readonly i18n = inject(FundingI18nService);
  private readonly status = viewChild<ElementRef<HTMLElement>>('status');
  constructor() {
    effect(() => {
      if (!this.flow.active() && this.flow.accepted() !== this.mode())
        this.flow.accepted.set(null);
    });
    afterRenderEffect(() => {
      this.controlState();
      const status = this.status()?.nativeElement;
      if (
        status &&
        status.ownerDocument.activeElement === status.ownerDocument.body
      )
        status.focus({ preventScroll: true });
    });
  }
  private readonly prefix = 'admin.engineRoom.cockpit.simulation.';
  amount(): string {
    const amount = this.flow.sandbox.journey()?.amountMinor;
    return amount
      ? this.i18n.t(this.prefix + 'fullFlow.amount', { amount: amount / 100 })
      : '';
  }
  format(format?: string): string {
    return this.i18n.t(this.prefix + 'publications.formats.' + format);
  }
  t(key: string): string {
    return this.i18n.t(this.prefix + 'fullFlow.' + key);
  }
  decisionLabel(phase: string): string {
    return this.i18n.t(this.prefix + 'decision.open.' + phase);
  }
  progressLabel(): string {
    return this.i18n.t(this.prefix + 'fullFlow.count', {
      done: this.flow.completedSteps(),
      total: this.flow.steps().length
    });
  }
  accept(event: Event): void {
    this.flow.accepted.set(
      (event.target as HTMLInputElement).checked ? this.mode() : null
    );
  }
}
