import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input
} from '@angular/core';

import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';
import { AdminStatusLightComponent } from '../admin-ui/admin-status-light.component.js';

import type { EngineSupervision } from './engine-supervision.js';

/** Funding presentation organism: explains dated observations in the side inspector. */
@Component({
  selector: 'openg7-engine-supervision',
  standalone: true,
  imports: [AdminIconComponent, AdminStatusLightComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (model().workerActivity; as activity) {
      <section
        class="evidence-panel worker-activity"
        data-og7="engine-worker-activity"
        [attr.aria-label]="t('workerActivity.title')"
      >
        <h3>
          <openg7-admin-icon name="clock" />{{ t('workerActivity.title') }}
        </h3>
        <p class="activity-scope">{{ t('workerActivity.scope') }}</p>
        <dl>
          <div
            data-og7="engine-worker-presence"
            [attr.data-og7-id]="activity.presence"
          >
            <dt>{{ t('workerActivity.presence') }}</dt>
            <dd>
              <span class="fact-state"
                ><openg7-status-light
                  [tone]="
                    activity.presence === 'recent'
                      ? 'enabled'
                      : activity.presence === 'stale'
                        ? 'attention'
                        : 'unknown'
                  "
                />{{ t('workerActivity.states.' + activity.presence) }}</span
              >
              @if (activity.lastSeenAt) {
                <small
                  ><time [attr.datetime]="activity.lastSeenAt">{{
                    date(activity.lastSeenAt, true)
                  }}</time></small
                >
              }
            </dd>
          </div>
          <div data-og7="engine-worker-completed">
            <dt>{{ t('workerActivity.completed') }}</dt>
            <dd>
              @if (activity.lastCycleCompletedAt) {
                <time [attr.datetime]="activity.lastCycleCompletedAt">{{
                  date(activity.lastCycleCompletedAt, true)
                }}</time>
              } @else {
                {{ t('noMeasurement') }}
              }
            </dd>
          </div>
          <div data-og7="engine-worker-started">
            <dt>{{ t('workerActivity.started') }}</dt>
            <dd>
              @if (activity.lastCycleStartedAt) {
                <time [attr.datetime]="activity.lastCycleStartedAt">{{
                  date(activity.lastCycleStartedAt, true)
                }}</time>
              } @else {
                {{ t('noMeasurement') }}
              }
            </dd>
          </div>
          <div data-og7="engine-worker-paused">
            <dt>{{ t('workerActivity.paused') }}</dt>
            <dd>
              @if (activity.lastPausedAt) {
                <time [attr.datetime]="activity.lastPausedAt">{{
                  date(activity.lastPausedAt, true)
                }}</time>
              } @else {
                {{ t('noMeasurement') }}
              }
            </dd>
          </div>
        </dl>
        <article
          data-og7="engine-worker-error"
          [attr.data-tone]="
            activity.lastErrorAt && !activity.recovered ? 'error' : 'configured'
          "
        >
          <h4>{{ t('workerActivity.error') }}</h4>
          @if (activity.lastErrorAt) {
            <p>
              {{ t('workerActivity.failed') }}
              <time [attr.datetime]="activity.lastErrorAt">{{
                date(activity.lastErrorAt, true)
              }}</time>
            </p>
            @if (activity.lastErrorCode) {
              <code>{{ activity.lastErrorCode }}</code>
            }
            @if (activity.recovered) {
              <p>{{ t('workerActivity.recovered') }}</p>
            }
          } @else {
            <p>{{ t('workerActivity.noError') }}</p>
          }
        </article>
        <p class="activity-scope">{{ t('workerActivity.limit') }}</p>
      </section>
    }
    <section
      class="evidence-panel"
      data-og7="engine-evidence"
      [attr.aria-label]="t('evidenceTitle')"
    >
      <h3><openg7-admin-icon name="audit" />{{ t('evidenceTitle') }}</h3>
      <dl>
        @for (fact of model().observations; track fact.id) {
          <div
            [attr.data-tone]="fact.tone"
            data-og7="engine-observation"
            [attr.data-og7-id]="fact.id"
          >
            <dt>{{ t('dimensions.' + fact.id) }}</dt>
            <dd>
              <span class="fact-state"
                ><openg7-status-light [tone]="fact.tone" />{{
                  t('states.' + fact.state)
                }}</span
              >
              @if (fact.at) {
                <small
                  >{{ timeLabel(fact.id) }}
                  <time [attr.datetime]="fact.at">{{
                    date(fact.at)
                  }}</time></small
                >
              } @else {
                <small>{{ t('noMeasurement') }}</small>
              }
            </dd>
          </div>
        }
      </dl>
      <details>
        <summary>{{ t('evidenceLimitTitle') }}</summary>
        <p>{{ t('evidenceLimit') }}</p>
      </details>
    </section>
  `,
  styleUrl: './engine-supervision.component.css'
})
export class EngineSupervisionComponent {
  readonly model = input.required<EngineSupervision>();
  private readonly i18n = inject(FundingI18nService);
  readonly t = (key: string) => this.i18n.t('admin.engineRoom.cockpit.' + key);
  timeLabel(id: string): string {
    if (id === 'execution') return this.t('workerActivity.signalAt');
    return this.i18n.t(
      id === 'verification'
        ? 'admin.destinationSettings.checkedAt'
        : id === 'relay'
          ? 'admin.engineRoom.lastRelaySeen'
          : 'admin.engineRoom.observedAt'
    );
  }
  date(value: string, seconds = false): string {
    return new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      dateStyle: 'medium',
      timeStyle: seconds ? 'medium' : 'short'
    }).format(new Date(value));
  }
}
