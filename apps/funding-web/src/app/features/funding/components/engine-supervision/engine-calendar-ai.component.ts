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

import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';
import { EngineMotorComponent } from '../admin-ui/engine-motor.component.js';
import { AdminStatusLightComponent } from '../admin-ui/admin-status-light.component.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { calendarDestination } from '../admin-sponsors/publication-calendar-cards.js';

import { heartbeatState } from './engine-room-view.js';
@Component({
  selector: 'openg7-engine-calendar-ai',
  standalone: true,
  imports: [
    AdminIconComponent,
    EngineMotorComponent,
    RouterLink,
    AdminStatusLightComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './engine-calendar-ai.component.html',
  styleUrl: './engine-calendar-ai.component.css'
})
export class EngineCalendarAiComponent {
  readonly destination = calendarDestination;
  readonly observation = input<CalendarAiObservation | null>(null);
  readonly enabled = input<boolean | null>(false);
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
      : !this.observation()?.available || this.enabled() === null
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
  t(key: string, params?: Record<string, unknown>): string {
    return this.i18n.t('admin.engineRoom.cockpit.calendarAi.' + key, params);
  }
  date(at: string, zone: string, part: 'date' | 'time'): string {
    return new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      dateStyle: part === 'date' ? 'medium' : undefined,
      timeStyle: part === 'time' ? 'short' : undefined,
      timeZone: zone
    }).format(new Date(at));
  }
  cost(amount: number): string {
    return new Intl.NumberFormat(this.i18n.currentLanguage(), {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 6
    }).format(amount);
  }
}
