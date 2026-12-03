import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  inject,
  viewChild
} from '@angular/core';

import { AdminSandboxFlowService } from '../../services/admin-sandbox-flow.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';

/** Guided text recipe; human decisions open the existing, independently authorized owners. */
@Component({
  selector: 'openg7-engine-sandbox-flow',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: [
    '../admin-ui/admin-controls.css',
    './engine-simulation-lab.component.css'
  ],
  template: `
    <section
      class="simulation-tracker"
      data-og7="sandbox-full-flow"
      [attr.aria-label]="t('title')"
    >
      <h3>{{ t('title') }}</h3>
      <p>{{ t('scope') }}</p>
      @if (flow.eligible()) {
        @if (!flow.active() && flow.phase() !== 'complete') {
          <label
            ><input
              type="checkbox"
              data-og7="sandbox-flow-accept"
              [checked]="flow.accepted()"
              (change)="accept($event)"
            />
            {{ t('confirm') }}</label
          >
          <button
            type="button"
            class="admin-button"
            data-og7="sandbox-flow-start"
            [disabled]="!flow.accepted() || flow.busy()"
            (click)="flow.start()"
          >
            {{ t(flow.bound() ? 'resume' : 'start') }}
          </button>
        }
      } @else {
        <p>{{ t('requirements') }}</p>
      }
      @if (flow.bound()) {
        <p
          #status
          tabindex="-1"
          class="simulation-flow-status"
          role="status"
          data-og7="sandbox-flow-state"
          [attr.data-state]="flow.phase()"
        >
          {{ t('phases.' + flow.phase()) }}
        </p>
        @if (flow.phase() !== 'uncertain' && flow.phase() !== 'unavailable') {
          <ol
            class="simulation-timeline simulation-flow-timeline"
            data-og7="sandbox-flow-steps"
          >
            @for (step of flow.steps(); track step.id; let index = $index) {
              <li [attr.data-state]="step.done ? 'complete' : 'pending'">
                <span class="step-number">{{ index + 1 }}</span
                ><strong>{{ t('steps.' + step.id) }}</strong
                ><span class="step-state">{{
                  t(step.done ? 'done' : 'waiting')
                }}</span>
              </li>
            }
          </ol>
          <p>{{ t('progress') }} {{ flow.percent() }} %</p>
          <progress
            [value]="flow.percent()"
            max="100"
            [attr.aria-label]="t('progress')"
          ></progress>
          @for (job of flow.deliveries(); track job.id) {
            <p>
              {{ job.feedId }} · {{ t('deliveryStates.' + job.status) }}
              @if (job.status === 'published' && job.externalPostId) {
                · {{ t('receipt') }} {{ job.externalPostId }}
              }
            </p>
          }
        }
        <div class="simulation-actions">
          @if (flow.nextUrl(); as url) {
            <a
              class="admin-button"
              data-og7="sandbox-flow-human-action"
              [href]="url"
              target="_blank"
              rel="noopener noreferrer"
              >{{ t('humanAction') }}</a
            >
          }
          @if (flow.active()) {
            <button
              type="button"
              class="admin-button"
              data-og7="sandbox-flow-pause"
              (click)="flow.pause()"
            >
              {{ t('pause') }}
            </button>
          }
        </div>
        <p>{{ t('pauseHelp') }}</p>
      }
    </section>
  `
})
export class EngineSandboxFlowComponent {
  readonly flow = inject(AdminSandboxFlowService);
  private readonly i18n = inject(FundingI18nService);
  private readonly status = viewChild<ElementRef<HTMLElement>>('status');
  constructor() {
    afterRenderEffect(() => {
      this.flow.phase();
      const status = this.status()?.nativeElement;
      if (
        status &&
        status.ownerDocument.activeElement === status.ownerDocument.body
      )
        status.focus({ preventScroll: true });
    });
  }
  t(key: string): string {
    return this.i18n.t('admin.engineRoom.cockpit.simulation.fullFlow.' + key);
  }
  accept(event: Event): void {
    this.flow.accepted.set((event.target as HTMLInputElement).checked);
  }
}
