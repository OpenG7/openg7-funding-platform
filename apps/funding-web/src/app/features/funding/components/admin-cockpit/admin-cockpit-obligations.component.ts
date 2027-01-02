import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { FundingI18nService } from '../../services/funding-i18n.service.js';

import { AdminCockpitStatusComponent } from './admin-cockpit-status.component.js';
import { FundReportCardComponent } from './fund-report-card.component.js';
import { createCockpitBlock } from './cockpit-block.js';

/** Portfolio totals from the qualified obligation flow, independent of financial availability. */
@Component({
  selector: 'openg7-admin-cockpit-obligations',
  standalone: true,
  imports: [
    FundReportCardComponent,
    TranslatePipe,
    AdminCockpitStatusComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let data = block.data();
    @let totals = data?.totals;
    <openg7-fund-report-card
      data-og7="cockpit-obligations"
      icon="heartHandshake"
      [heading]="'admin.dashboard.obligations.title' | translate"
      destination="/admin/fundraiser/campaigns"
      [linkLabel]="'admin.dashboard.obligations.view' | translate"
    >
      @if (totals) {
        <dl>
          <div class="primary">
            <dt>{{ 'admin.dashboard.obligations.qualified' | translate }}</dt>
            <dd>{{ numberFormat().format(totals.qualified) }}</dd>
          </div>
          <div class="open">
            <dt>{{ 'admin.dashboard.obligations.open' | translate }}</dt>
            <dd>{{ numberFormat().format(totals.open) }}</dd>
          </div>
        </dl>
        @if (measuredTotal(); as total) {
          <progress
            [value]="totals.qualified"
            [max]="total"
            [attr.aria-label]="'admin.fundReport.progress' | translate"
            [attr.aria-valuetext]="
              'admin.fundReport.ratio'
                | translate: { qualified: totals.qualified, total }
            "
          ></progress>
        }
        <div class="timing">
          <p [class.late]="totals.overdue > 0">
            {{
              'admin.dashboard.obligations.overdue'
                | translate: { count: totals.overdue }
            }}
          </p>
          @if (totals.undated || data?.excludedDossiers) {
            <details>
              <summary>{{ 'admin.fundReport.coverage' | translate }}</summary>
              @if (totals.undated) {
                <p>
                  {{
                    'admin.dashboard.obligations.undated'
                      | translate: { count: totals.undated }
                  }}
                </p>
              }
              @if (data?.excludedDossiers) {
                <p>
                  {{
                    'admin.dashboard.obligations.excluded'
                      | translate: { count: data?.excludedDossiers }
                  }}
                </p>
              }
            </details>
          }
        </div>
      } @else {
        <p>{{ 'admin.dashboard.notAvailable' | translate }}</p>
      }
      <openg7-admin-cockpit-status
        [iconOnly]="true"
        [state]="block.state()"
        [stale]="!!data && block.stale()"
        [refreshLabel]="'admin.dashboard.obligations.refresh' | translate"
        (refresh)="block.load()"
      />
    </openg7-fund-report-card>
  `,
  styles: `
    openg7-fund-report-card {
      height: 100%;
    }
    dl,
    p,
    dd {
      margin: 0;
    }
    dl,
    p,
    details {
      font-size: 0.85rem;
      color: var(--admin-muted);
    }
    .primary {
      display: flex;
      flex-direction: column-reverse;
    }
    .primary dd {
      color: var(--admin-success);
      font-variant-numeric: tabular-nums;
      font-size: clamp(2rem, 4vw, 2.5rem);
      font-weight: 650;
      line-height: 1.12;
    }
    .open {
      display: flex;
      gap: 0.65rem;
      margin-top: 0.35rem;
    }
    .open dd {
      color: var(--admin-accent);
      font-weight: 650;
    }
    progress {
      display: block;
      width: 100%;
      height: 0.3rem;
      accent-color: var(--admin-success);
      margin: 0.35rem 0;
    }
    summary {
      cursor: pointer;
      min-height: 1.65rem;
      color: var(--admin-accent);
    }
    summary:focus-visible {
      outline: 2px solid var(--admin-focus);
    }
    .timing {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 0 1rem;
    }
    .timing details[open] {
      flex-basis: 100%;
    }
    .late {
      color: var(--admin-warning);
    }
  `
})
export class AdminCockpitObligationsComponent {
  readonly refreshKey = input(0);
  readonly block = createCockpitBlock('obligations', this.refreshKey);
  private readonly i18n = inject(FundingI18nService);
  readonly numberFormat = computed(
    () => new Intl.NumberFormat(this.i18n.currentLanguage())
  );

  readonly measuredTotal = computed(() => {
    const totals = this.block.data()?.totals;
    return totals ? totals.qualified + totals.open : null;
  });
}
