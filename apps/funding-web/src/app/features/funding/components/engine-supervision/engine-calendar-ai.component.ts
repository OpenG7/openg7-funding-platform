import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { CalendarAiObservation } from '@openg7/funding-core';

import { EngineMotorComponent } from '../admin-ui/engine-motor.component.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
@Component({
  selector: 'openg7-engine-calendar-ai',
  standalone: true,
  imports: [EngineMotorComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section
    data-og7="engine-calendar-ai"
    [attr.aria-label]="t('title')"
  >
    <button
      type="button"
      [attr.aria-expanded]="opened()"
      aria-controls="calendar-ai-proposals"
      (click)="opened.set(!opened())"
    >
      <openg7-engine-motor symbol="AI" [state]="tone()" /><strong>{{
        t('title')
      }}</strong
      ><span>{{ t('states.' + status()) }}</span>
    </button>
    <p>{{ t('relay') }}</p>
    @if (opened()) {
      <div id="calendar-ai-proposals">
        <p>{{ t('help') }}</p>
        @for (job of observation()?.jobs ?? []; track job.id) {
          <article>
            <p>
              {{ t('states.' + job.state) }} ?
              {{
                job.simulated === true
                  ? t('simulation')
                  : job.simulated === false
                    ? t('inference')
                    : t('notObserved')
              }}
            </p>
            @if (job.errorCode) {
              <p>
                {{ t('blocked') }} <code>{{ job.errorCode }}</code>
              </p>
            }
            @if (job.state === 'review_ready') {
              <ul>
                @for (slot of job.slots; track slot.id) {
                  <li>
                    {{ slot.feedId }} ?
                    {{ date(slot.startsAt, slot.timezone) }} ? {{ slot.reason }}
                  </li>
                }
              </ul>
            }
            <a routerLink="/admin/fundraiser/publications/calendar">{{
              t('openCalendar')
            }}</a>
          </article>
        } @empty {
          <p>{{ t('empty') }}</p>
        }
        @if (observation()?.partial) {
          <p>{{ t('partial') }}</p>
        }
      </div>
    }
  </section>`,
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
        margin-block: 1rem;
      }
      section {
        padding: 1rem;
        border: 1px solid #53768b;
        border-radius: 1rem;
        background: #102d3e;
        color: #e2edf3;
      }
      button {
        display: flex;
        align-items: center;
        gap: 1rem;
        width: 100%;
        color: inherit;
        background: transparent;
        border: 0;
        cursor: pointer;
        text-align: start;
      }
      button:focus-visible,
      a:focus-visible {
        outline: 3px solid #8acfff;
        outline-offset: 4px;
      }
      openg7-engine-motor {
        display: block;
        width: 7rem;
        max-width: 30%;
      }
      article {
        border-top: 1px solid #53768b;
        padding-block: 1rem;
      }
      a {
        color: #8acfff;
      }
      li {
        overflow-wrap: anywhere;
      }
      strong {
        font-size: 1.2rem;
      }
    `
  ]
})
export class EngineCalendarAiComponent {
  readonly observation = input<CalendarAiObservation | null>(null);
  readonly enabled = input(false);
  readonly stale = input(false);
  readonly heartbeat = input<string | null>(null);
  readonly opened = signal(false);
  private readonly i18n = inject(FundingI18nService);
  readonly status = computed(() =>
    this.stale() || !this.observation()?.available
      ? 'unavailable'
      : !this.enabled()
        ? 'paused'
        : !this.heartbeat() ||
            Date.now() - Date.parse(this.heartbeat()!) > 45000
          ? 'unavailable'
          : this.observation()!.jobs.some((j) => j.state === 'processing')
            ? 'processing'
            : this.observation()!.jobs.some((j) => j.state === 'blocked')
              ? 'blocked'
              : this.observation()!.jobs.some((j) => j.state === 'review_ready')
                ? 'review_ready'
                : 'waiting'
  );
  readonly tone = computed<
    'off' | 'running' | 'attention' | 'ready' | 'unknown'
  >(
    () =>
      (
        ({
          paused: 'off',
          processing: 'running',
          blocked: 'attention',
          review_ready: 'ready',
          unavailable: 'unknown',
          waiting: 'ready'
        }) as const
      )[this.status()]
  );
  t(key: string): string {
    return this.i18n.t('admin.engineRoom.cockpit.calendarAi.' + key);
  }
  date(at: string, zone: string): string {
    return new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: zone
    }).format(new Date(at));
  }
}
