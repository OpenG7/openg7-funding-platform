import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { ResponsibilityBalance } from '@openg7/funding-core';
import { TranslatePipe } from '@ngx-translate/core';

/** All counts come from one server balance, including waivers and unknowns. */
@Component({
  selector: 'openg7-admin-benefit-counts',
  standalone: true,
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dl
      [attr.aria-label]="'admin.automatic.portfolio.promisesTitle' | translate"
    >
      @for (metric of metrics; track metric) {
        <div>
          <dt>
            {{
              'admin.automatic.portfolio.compact.benefits.' + metric | translate
            }}
          </dt>
          <dd data-og7="benefit-count" [attr.data-og7-id]="metric">
            {{ balance()[metric] }}
          </dd>
        </div>
      }
    </dl>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
      container-type: inline-size;
    }
    dl {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 0.75rem;
      padding: 0.75rem;
      margin-block: 0.75rem;
      background: var(--admin-subtle);
      border-radius: var(--admin-radius-control);
    }
    dt {
      color: var(--admin-muted);
      font-size: 0.75rem;
      overflow-wrap: anywhere;
    }
    dd {
      margin: 0.15rem 0 0;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    @container (max-width: 27rem) {
      dl {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      div:first-child {
        grid-column: 1/-1;
      }
    }
  `
})
export class AdminBenefitCountsComponent {
  readonly balance = input.required<ResponsibilityBalance>();
  readonly metrics = [
    'expected',
    'fulfilled',
    'waived',
    'outstanding',
    'unknown'
  ] as const;
}
