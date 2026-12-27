import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input
} from '@angular/core';
import type { AdminPreparationReceiptData } from '@openg7/funding-core';
import { TranslatePipe } from '@ngx-translate/core';

import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';

import { AdminBenefitCountsComponent } from './admin-benefit-counts.component.js';

/** Read-only facts shared by the preparation receipt and the sponsor agreement. */
@Component({
  selector: 'openg7-admin-preparation-trace',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AdminIconComponent, AdminBenefitCountsComponent, TranslatePipe],
  template: `
    @let item = receipt();
    @if (item.payment.confirmedAt; as confirmedAt) {
      <p data-og7="preparation-trace-paid">
        {{
          'admin.automatic.portfolio.receipt.confirmedAt'
            | translate: { date: date(confirmedAt) }
        }}
      </p>
    }
    <ng-content />
    <h5>{{ 'admin.automatic.portfolio.receipt.drafts' | translate }}</h5>
    <ul data-og7="preparation-receipt-drafts">
      @for (draft of item.drafts; track draft.id) {
        <li>
          <openg7-admin-icon name="publications" />
          <span>
            {{
              'admin.automatic.portfolio.channels.' + draft.channel | translate
            }}
            ·
            {{
              'admin.automatic.portfolio.targets.' + draft.target | translate
            }}
          </span>
          <strong>{{ draftState(draft.status) }}</strong>
        </li>
      } @empty {
        <li>{{ 'admin.automatic.portfolio.receipt.noDrafts' | translate }}</li>
      }
    </ul>
    @if (item.balance; as balance) {
      <openg7-admin-benefit-counts
        data-og7="preparation-trace-balance"
        [balance]="balance"
      />
    }
    <p>
      {{ 'admin.automatic.portfolio.receipt.fullVersion' | translate }}
      <code data-og7="preparation-trace-version">{{ item.version }}</code>
    </p>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
      overflow-wrap: anywhere;
      container-type: inline-size;
    }
    h5 {
      margin-block: 0.75rem 0.35rem;
      font-size: 0.85rem;
    }
    p {
      margin-block: 0.3rem;
      line-height: 1.45;
      font-size: 0.875rem;
    }
    ul {
      padding: 0;
      margin: 0;
    }
    code {
      display: block;
      color: var(--admin-muted);
      font-size: 0.8rem;
      white-space: normal;
    }
    li {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: start;
      gap: 0.4rem;
      margin-block: 0.4rem;
      font-size: 0.8rem;
    }
    strong {
      font-size: 0.75rem;
      text-align: end;
      max-width: 7rem;
    }
    @container (max-width: 20rem) {
      li {
        grid-template-columns: auto minmax(0, 1fr);
      }
      strong {
        grid-column: 2;
        text-align: start;
        max-width: none;
      }
    }
  `
})
export class AdminPreparationTraceComponent {
  readonly receipt = input.required<AdminPreparationReceiptData>();
  private readonly i18n = inject(FundingI18nService);

  date(value: string): string {
    const date = new Date(value);
    return Number.isFinite(date.valueOf())
      ? new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
          dateStyle: 'short',
          timeStyle: 'short',
          timeZone: 'America/Toronto'
        }).format(date)
      : '—';
  }

  draftState(status: string): string {
    const key = 'admin.automatic.portfolio.receipt.draftStates.' + status;
    const label = this.i18n.t(key);
    return label === key
      ? this.i18n.t('admin.automatic.portfolio.receipt.unknownFact')
      : label;
  }
}
