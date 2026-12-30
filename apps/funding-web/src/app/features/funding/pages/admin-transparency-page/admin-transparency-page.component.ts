import { TranslatePipe } from '@ngx-translate/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import type { AdminTransparencyResponse } from '@openg7/funding-core';

import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminLayoutComponent } from '../../components/admin-layout/admin-layout.component.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';
import { AdminDashboardRequestError } from '../../services/funding-admin-session.js';

import { AdminTransparencySummaryComponent } from './admin-transparency-summary.component.js';
import { AdminTransparencySnapshotComponent } from './admin-transparency-snapshot.component.js';
import { AdminTransparencyAllocationsComponent } from './admin-transparency-allocations.component.js';
import type {
  AdminTransparencyDateFormatter,
  AdminTransparencyMoneyFormatter
} from './admin-transparency-presentation.models.js';

@Component({
  selector: 'openg7-admin-transparency-workspace',
  standalone: true,
  imports: [
    TranslatePipe,
    CommonModule,
    AdminTransparencySummaryComponent,
    AdminTransparencySnapshotComponent,
    AdminTransparencyAllocationsComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-transparency-page.component.html',
  styleUrls: [
    '../../components/admin-ui/admin-theme.css',
    '../../components/admin-ui/admin-controls.css',
    '../../components/admin-ui/admin-forms.css',
    './admin-transparency-page.component.css'
  ]
})
class AdminTransparencyWorkspaceComponent implements OnInit {
  readonly i18n = inject(FundingI18nService);
  private readonly admin = inject(FundingAdminService);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  private loadGeneration = 0;

  readonly transparency = signal<AdminTransparencyResponse | null>(null);
  readonly readError = signal('');
  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly publishedExpenses = computed(
    () =>
      this.transparency()?.expenses.filter((expense) =>
        ['published', 'active'].includes(expense.status)
      ) ?? []
  );

  ngOnInit(): void {
    this.destroy.onDestroy(() => this.loadGeneration++);
    void this.loadTransparency();
  }

  async loadTransparency(): Promise<void> {
    if (this.destroy.destroyed) return;
    const generation = ++this.loadGeneration;
    const current = this.admin.captureSession();
    this.state.set('loading');
    this.readError.set('');

    try {
      const response = await this.admin.getTransparency(
        this.admin.getSavedAdminToken()
      );
      if (generation !== this.loadGeneration || !current()) return;
      this.transparency.set(response);
      this.state.set('ready');
    } catch (error) {
      if (generation !== this.loadGeneration || !current()) return;
      this.state.set('error');
      if (!(error instanceof AdminDashboardRequestError)) return;
      if (error.status === 401 || error.status === 403) {
        this.transparency.set(null);
        this.readError.set(
          error.status === 401
            ? 'admin.access.sessionExpired'
            : 'admin.privacy.forbidden'
        );
        if (error.status === 401) {
          this.admin.clearAdminSession();
          void this.router.navigate(['/admin/login'], {
            queryParams: { returnUrl: this.router.url, sessionExpired: '1' }
          });
        }
      } else if (error.code === 'ADMIN_FINANCIAL_CURRENCY_CONFLICT') {
        this.transparency.set(null);
        this.readError.set('admin.financial.currencyConflict');
      }
    }
  }

  readonly formatMoney: AdminTransparencyMoneyFormatter = (
    amount,
    currency
  ) => {
    return new Intl.NumberFormat(this.i18n.currentLanguage(), {
      style: 'currency',
      currency: currency || 'CAD'
    }).format(amount);
  };

  readonly dateLabel: AdminTransparencyDateFormatter = (value) => {
    if (!value) {
      return this.i18n.t('admin.dashboard.notAvailable');
    }

    return new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(new Date(value));
  };
}

@Component({
  selector: 'openg7-admin-transparency-page',
  standalone: true,
  imports: [AdminLayoutComponent, AdminTransparencyWorkspaceComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <openg7-admin-layout>
      @for (key of sessions(); track key) {
        <openg7-admin-transparency-workspace />
      }
    </openg7-admin-layout>
  `
})
export class AdminTransparencyPageComponent {
  readonly sessions = inject(FundingAdminService).activeSessionKeys;
}
