import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import {
  AdminIconComponent,
  type AdminIconName
} from '../admin-ui/admin-icon.component.js';

@Component({
  selector: 'openg7-fund-report-card',
  standalone: true,
  imports: [RouterLink, AdminIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'region', '[attr.aria-label]': 'heading()' },
  template: `
    <header>
      <openg7-admin-icon [name]="icon()" />
      <h3>{{ heading() }}</h3>
      <ng-content select="[cardTools]" />
    </header>
    <div class="reading"><ng-content /></div>
    <footer>
      <a [routerLink]="destination()" [queryParams]="queryParams()"
        >{{ linkLabel() }} <openg7-admin-icon name="arrow"
      /></a>
      <ng-content select="[cardLink]" />
    </footer>
  `,
  styles: `
    @reference '../../../../../styles/tailwind.css';
    :host {
      position: relative;
      @apply tw:flex tw:flex-col tw:min-w-0;
      gap: 0.5rem;
      padding: 1rem 1.25rem;
      background: var(--admin-panel);
      border: 1px solid var(--admin-border);
      border-radius: var(--admin-radius-card);
      color: var(--admin-text);
    }
    header,
    a {
      @apply tw:flex tw:items-center;
      gap: 0.55rem;
    }
    header {
      flex-wrap: wrap;
    }
    header > openg7-admin-icon {
      color: var(--admin-accent);
    }
    h3 {
      flex: 1;
      margin: 0;
      font-size: 1.05rem;
      line-height: 1.25;
    }
    .reading {
      min-width: 0;
      flex: 1;
    }
    footer {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.15rem 1rem;
      border-top: 1px solid var(--admin-border);
      padding-top: 0.4rem;
      padding-inline-end: 2.5rem;
    }
    a {
      width: fit-content;
      max-width: 100%;
      min-height: 1.75rem;
      font-weight: 600;
      font-size: 0.85rem;
      color: var(--admin-accent);
    }
    a:focus-visible {
      outline: 2px solid var(--admin-focus);
      outline-offset: 2px;
    }
  `
})
export class FundReportCardComponent {
  readonly heading = input.required<string>();
  readonly icon = input.required<AdminIconName>();
  readonly queryParams = input<Record<string, string>>();
  readonly destination = input.required<string>();
  readonly linkLabel = input.required<string>();
}
