import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { CalendarAiObservation } from '@openg7/funding-core';

import { EngineMotorComponent } from '../admin-ui/engine-motor.component.js';
import { AdminStatusLightComponent } from '../admin-ui/admin-status-light.component.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';

import { heartbeatState } from './engine-room-view.js';
@Component({
  selector: 'openg7-engine-calendar-ai',
  standalone: true,
  imports: [EngineMotorComponent, RouterLink, AdminStatusLightComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section
    data-og7="engine-calendar-ai"
    [attr.aria-label]="t('title')"
  >
    @if (!detailsOnly()) {
      <button
        type="button"
        class="calendar-machine"
        [attr.aria-pressed]="selected()"
        aria-controls="room-inspector"
        (click)="inspected.emit()"
      >
        <span class="owner">AI</span>
        <strong>{{ t('title') }}</strong>
        <span class="mission">{{ t('mission') }}</span>
        <openg7-engine-motor symbol="AI" [state]="motorState()" />
        <span class="state"
          ><openg7-status-light [tone]="tone()" />{{
            t('states.' + status())
          }}</span
        >
      </button>
    } @else {
      <div id="calendar-ai-proposals">
        <p class="state">
          <openg7-status-light [tone]="tone()" />{{ t('states.' + status()) }}
        </p>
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
          @if (observation()?.available && !stale()) {
            <p>{{ t('empty') }}</p>
          }
        }
        @if (observation()?.partial) {
          <p>{{ t('partial') }}</p>
        }
        <a routerLink="/admin/fundraiser/publications/calendar">{{
          t('openCalendar')
        }}</a>
      </div>
    }
  </section>`,
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
        height: 100%;
      }
      section {
        height: 100%;
        color: #eef7ff;
      }
      button {
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.7rem;
        width: 100%;
        height: 100%;
        padding: 1rem 0.65rem;
        color: inherit;
        background: linear-gradient(#193747, #0b202c);
        border: 1px solid #587b8c;
        border-radius: 1rem;
        font: inherit;
        cursor: pointer;
      }
      button:hover,
      button[aria-pressed='true'] {
        border-color: #ffd27a;
        box-shadow:
          inset 0 1px #ffe1a566,
          0 0 18px #ffd27a22;
      }
      button:focus-visible,
      a:focus-visible {
        outline: 3px solid #ffe19e;
        outline-offset: 4px;
      }
      openg7-engine-motor {
        display: block;
        width: 100%;
        --motor-height: 10rem;
        --motor-width: 15rem;
        margin-top: auto;
      }
      .owner {
        font-size: 0.7rem;
        letter-spacing: 0.16em;
        color: #ffd27a;
      }
      strong {
        font-size: 1.15rem;
        line-height: 1.25;
        min-height: 2.5em;
        display: grid;
        place-items: center;
      }
      .mission {
        font-size: 0.8rem;
        color: #bbcede;
        line-height: 1.5;
      }
      .state {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        font-size: 0.8rem;
        line-height: 1.4;
        color: #bbcede;
      }
      button .state {
        border-top: 1px solid #416174;
        padding-top: 0.7rem;
        width: 100%;
      }
      article {
        border-top: 1px solid #53768b;
        padding-block: 1rem;
      }
      a {
        display: inline-block;
        color: #8ce5ff;
        padding-block: 0.6rem;
      }
      p {
        line-height: 1.6;
      }
      li,
      code {
        overflow-wrap: anywhere;
      }
      @container (max-width: 68rem) {
        .calendar-machine {
          display: grid;
          grid-template-columns: 8rem minmax(0, 1fr);
          padding: 1rem;
          text-align: start;
        }
        .calendar-machine openg7-engine-motor {
          grid-column: 1;
          grid-row: 1 / 5;
          margin: 0;
          --motor-height: 7rem;
          --motor-width: 10rem;
        }
        .calendar-machine > :not(openg7-engine-motor) {
          grid-column: 2;
        }
        .calendar-machine strong {
          min-height: 0;
          display: block;
        }
        .calendar-machine .state {
          justify-content: start;
        }
      }
      @media (forced-colors: active) {
        button {
          border-color: ButtonText;
        }
      }
    `
  ]
})
export class EngineCalendarAiComponent {
  readonly observation = input<CalendarAiObservation | null>(null);
  readonly enabled = input(false);
  readonly stale = input(false);
  readonly heartbeat = input<string | null>(null);
  readonly detailsOnly = input(false);
  readonly selected = input(false);
  readonly now = input(Date.now());
  readonly inspected = output<void>();
  private readonly i18n = inject(FundingI18nService);
  readonly status = computed(() =>
    this.stale()
      ? 'stale'
      : !this.observation()?.available
        ? 'unavailable'
        : !this.enabled()
          ? 'paused'
          : heartbeatState(this.heartbeat(), this.now()) !== 'recent'
            ? 'unavailable'
            : this.observation()!.jobs.some((j) => j.state === 'processing')
              ? 'processing'
              : this.observation()!.jobs.some((j) => j.state === 'blocked')
                ? 'blocked'
                : this.observation()!.jobs.some(
                      (j) => j.state === 'review_ready'
                    )
                  ? 'review_ready'
                  : 'waiting'
  );
  readonly tone = computed<
    'off' | 'running' | 'attention' | 'ready' | 'unknown'
  >(
    () =>
      (
        ({
          stale: 'unknown',
          paused: 'off',
          processing: 'running',
          blocked: 'attention',
          review_ready: 'ready',
          unavailable: 'unknown',
          waiting: 'ready'
        }) as const
      )[this.status()]
  );
  readonly motorState = computed(() => {
    const tone = this.tone();
    return tone === 'ready' ? 'unknown' : tone;
  });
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
