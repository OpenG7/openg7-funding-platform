import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterNextRender,
  inject,
  effect,
  signal
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { ContributionActivityService } from '../../services/contribution-activity.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminDrawerComponent } from '../admin-ui/admin-drawer.component.js';

@Component({
  selector: 'openg7-contribution-activity',
  standalone: true,
  imports: [RouterLink, TranslatePipe, AdminDrawerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './contribution-activity.component.html',
  styleUrls: [
    '../admin-ui/admin-theme.css',
    '../admin-ui/admin-controls.css',
    './contribution-activity.component.css'
  ]
})
export class ContributionActivityComponent {
  readonly activity = inject(ContributionActivityService);
  readonly i18n = inject(FundingI18nService);
  readonly arrival = signal(false);
  constructor() {
    let previousIds = new Set<string>();
    effect((onCleanup) => {
      const ids = this.activity.toastIds();
      const hasNew = ids.some((id) => !previousIds.has(id));
      previousIds = new Set(ids);
      this.arrival.set(hasNew);
      if (hasNew) {
        const timer = setTimeout(() => this.arrival.set(false), 8000);
        onCleanup(() => clearTimeout(timer));
      }
    });
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const disconnect = this.activity.connect();
      destroy.onDestroy(disconnect);
    });
  }
  amount(value: number, currency: string): string {
    return new Intl.NumberFormat(this.i18n.currentLanguage(), {
      style: 'currency',
      currency
    }).format(value / 100);
  }
  date(value: string): string {
    return new Date(value).toLocaleString(this.i18n.currentLanguage());
  }
}
