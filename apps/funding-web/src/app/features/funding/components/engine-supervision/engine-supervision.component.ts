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
    return this.i18n.t(
      id === 'verification'
        ? 'admin.destinationSettings.checkedAt'
        : id === 'relay'
          ? 'admin.engineRoom.lastRelaySeen'
          : 'admin.engineRoom.observedAt'
    );
  }
  date(value: string): string {
    return new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(new Date(value));
  }
}
