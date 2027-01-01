import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { FundingI18nService } from '../../services/funding-i18n.service.js';

import { formatCockpitDateTime } from './admin-cockpit-date-time.js';
import { AdminCockpitStatusComponent } from './admin-cockpit-status.component.js';
import { createCockpitBlock } from './cockpit-block.js';

/** Portfolio totals from the qualified obligation flow, independent of financial availability. */
@Component({
  selector: 'openg7-admin-cockpit-obligations',
  standalone: true,
  imports: [RouterLink, TranslatePipe, AdminCockpitStatusComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="panel balance-panel"
      data-og7="cockpit-obligations"
      aria-labelledby="overview-obligations-title"
    >
      <header class="heading">
        <h2 id="overview-obligations-title">
          {{ 'admin.dashboard.obligations.title' | translate }}
        </h2>
        <openg7-admin-cockpit-status
          [state]="block.state()"
          [stale]="block.stale()"
          [refreshLabel]="'admin.dashboard.obligations.refresh' | translate"
          (refresh)="block.load()"
        />
      </header>
      @if (block.data(); as data) {
        @if (data.totals; as totals) {
          <p class="meta">
            {{ 'admin.cockpit.asOf' | translate }}
            <time [attr.datetime]="data.generatedAt">{{
              date(data.generatedAt)
            }}</time>
          </p>
          <dl class="facts counts">
            <div>
              <dt>{{ 'admin.dashboard.obligations.qualified' | translate }}</dt>
              <dd>{{ totals.qualified }}</dd>
            </div>
            <div>
              <dt>{{ 'admin.dashboard.obligations.open' | translate }}</dt>
              <dd>{{ totals.open }}</dd>
            </div>
          </dl>
          <p class="deadline" [class.late]="totals.overdue > 0">
            {{
              'admin.dashboard.obligations.overdue'
                | translate: { count: totals.overdue }
            }}
          </p>
          @if (totals.undated) {
            <p class="meta">
              {{
                'admin.dashboard.obligations.undated'
                  | translate: { count: totals.undated }
              }}
            </p>
          }
          @if (data.excludedDossiers) {
            <p class="notice">
              {{
                'admin.dashboard.obligations.excluded'
                  | translate: { count: data.excludedDossiers }
              }}
            </p>
          }
        }
      }
      <a class="balance-link" routerLink="/admin/fundraiser/campaigns"
        >{{ 'admin.dashboard.obligations.view' | translate }} →</a
      >
    </section>
  `,
  styleUrl: './admin-cockpit.css',
  styles: `
    .counts {
      margin-block: 1rem 0;
    }
    .counts div {
      align-items: baseline;
      border-bottom: 1px solid var(--admin-border);
      padding-block: 0.6rem;
    }
    .counts dd {
      font-size: 1.8rem;
      font-weight: 650;
    }
    .deadline {
      margin-block: 0.65rem 1rem;
      padding-inline-start: 0.65rem;
      border-inline-start: 3px solid var(--admin-border);
    }
    .deadline.late {
      color: var(--admin-warning);
      border-color: currentColor;
    }
    .heading {
      flex-wrap: wrap;
    }
  `
})
export class AdminCockpitObligationsComponent {
  readonly refreshKey = input(0);
  readonly block = createCockpitBlock('obligations', this.refreshKey);
  private readonly i18n = inject(FundingI18nService);

  date(value: string): string {
    return formatCockpitDateTime(value, this.i18n.currentLanguage());
  }
}
