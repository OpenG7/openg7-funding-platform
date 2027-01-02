import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  viewChild,
  effect,
  untracked,
  PLATFORM_ID,
  inject,
  signal
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import type {
  AdminDashboardOverview,
  AdminPlatformJourneyId
} from '@openg7/funding-core';

import { AdminAttentionPanelComponent } from '../../components/admin-attention/admin-attention-panel.component.js';
import { AdminLayoutComponent } from '../../components/admin-layout/admin-layout.component.js';
import { AdminBadgeComponent } from '../../components/admin-ui/admin-badge.component.js';
import { AdminIconComponent } from '../../components/admin-ui/admin-icon.component.js';
import { AdminCockpitMetricsComponent } from '../../components/admin-cockpit/admin-cockpit-metrics.component.js';
import { AdminCockpitObligationsComponent } from '../../components/admin-cockpit/admin-cockpit-obligations.component.js';
import { AdminFundMapComponent } from '../../components/admin-cockpit/admin-fund-map.component.js';
import { AdminCockpitActivityComponent } from '../../components/admin-cockpit/admin-cockpit-activity.component.js';
import { AdminCockpitSystemsComponent } from '../../components/admin-cockpit/admin-cockpit-systems.component.js';
import { AdminPlatformJourneysComponent } from '../../components/admin-cockpit/admin-platform-journeys.component.js';
import {
  AdminDashboardRequestError,
  FundingAdminService
} from '../../services/funding-admin.service.js';
import { fundingAdminIdentityKey } from '../../services/funding-admin-identity-key.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';

const registryDiagnostics = new Map<string, AdminPlatformJourneyId>([
  ['journey-contribution', 'contribution'],
  ['journey-invoicing', 'invoicing'],
  ['journey-sponsorship', 'sponsorship'],
  ['journey-publication', 'publication']
]);

@Component({
  selector: 'openg7-admin-dashboard-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslatePipe,
    AdminLayoutComponent,
    AdminAttentionPanelComponent,
    AdminBadgeComponent,
    AdminIconComponent,
    AdminCockpitMetricsComponent,
    AdminCockpitObligationsComponent,
    AdminFundMapComponent,
    AdminCockpitActivityComponent,
    AdminCockpitSystemsComponent,
    AdminPlatformJourneysComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-dashboard-page.component.html',
  styleUrls: [
    '../../components/admin-ui/admin-theme.css',
    '../../components/admin-ui/admin-controls.css',
    './admin-dashboard-page.component.css'
  ]
})
export class AdminDashboardPageComponent {
  private readonly destroy = inject(DestroyRef);
  private readonly admin = inject(FundingAdminService);
  private readonly router = inject(Router);
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment, {
    requireSync: true
  });
  private readonly supervision =
    viewChild.required<ElementRef<HTMLDetailsElement>>('supervision');
  readonly canConfigure = this.admin.canUseOwnerActions;
  private readonly platformId = inject(PLATFORM_ID);
  readonly i18n = inject(FundingI18nService);
  readonly attentionRefresh = signal(0);
  readonly mapOpen = signal(false);
  readonly supervisionOpen = signal(false);
  readonly requestedJourney = computed(
    () => registryDiagnostics.get(this.fragment() ?? '') ?? null
  );
  readonly metricsOpen = signal(false);
  readonly dashboard = signal<AdminDashboardOverview | null>(null);
  readonly readError = signal('');
  readonly state = signal<
    'idle' | 'loading' | 'ready' | 'error' | 'forbidden' | 'unavailable'
  >('idle');

  constructor() {
    afterRenderEffect(() => {
      if (this.fragment() !== 'systems' && !this.requestedJourney()) return;
      const section = this.supervision().nativeElement;
      section.open = true;
      section.querySelector('summary')?.focus({ preventScroll: true });
      section.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
    let previous = '';
    effect(() => {
      const key = fundingAdminIdentityKey(this.admin);
      if (key === previous) return;
      previous = key;
      untracked(() => {
        this.dashboard.set(null);
        this.state.set('idle');
        if (
          isPlatformBrowser(this.platformId) &&
          this.admin.hasValidAdminSession()
        )
          void this.loadDashboard();
      });
    });
  }

  onSupervisionToggle(open: boolean): void {
    this.supervisionOpen.set(open);
    if (!open && (this.fragment() === 'systems' || this.requestedJourney())) {
      void this.router.navigate([], {
        queryParamsHandling: 'preserve',
        replaceUrl: true,
        scroll: 'manual'
      });
    }
  }

  async loadDashboard(): Promise<void> {
    if (this.state() === 'loading') return;
    const token = this.admin.getSavedAdminToken();
    if (!token) {
      await this.returnToLogin();
      return;
    }
    const identity = fundingAdminIdentityKey(this.admin);
    const current = () =>
      !this.destroy.destroyed &&
      identity === fundingAdminIdentityKey(this.admin);
    if (this.state() !== 'idle')
      this.attentionRefresh.update((value) => value + 1);
    this.state.set('loading');
    this.readError.set('');
    try {
      const dashboard = await this.admin.getDashboard(token);
      if (!current()) return;
      if (dashboard.data_available === false) {
        this.dashboard.set(null);
        this.state.set('unavailable');
        return;
      }
      this.dashboard.set(dashboard);
      this.state.set('ready');
    } catch (error) {
      if (!current()) return;
      if (
        error instanceof AdminDashboardRequestError &&
        error.code === 'ADMIN_FINANCIAL_CURRENCY_CONFLICT'
      ) {
        this.dashboard.set(null);
        this.readError.set('admin.financial.currencyConflict');
        this.state.set('error');
        return;
      }
      if (error instanceof AdminDashboardRequestError && error.status === 401) {
        await this.returnToLogin();
      } else if (
        error instanceof AdminDashboardRequestError &&
        error.status === 403
      ) {
        this.dashboard.set(null);
        this.state.set('forbidden');
      } else {
        // Keep the last successful snapshot, with a visible stale-data notice.
        this.state.set('error');
      }
    }
  }

  formatCount(count: number): string {
    return new Intl.NumberFormat(this.i18n.currentLanguage()).format(count);
  }

  dateLabel(value: string | null, dateOnly = false): string {
    if (!value || !Number.isFinite(Date.parse(value)))
      return this.i18n.t('admin.dashboard.notAvailable');
    return new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      timeZone: 'America/Toronto',
      dateStyle: dateOnly ? 'long' : 'medium',
      ...(dateOnly ? {} : { timeStyle: 'short' as const })
    }).format(new Date(value));
  }

  private async returnToLogin(): Promise<void> {
    this.dashboard.set(null);
    this.admin.clearAdminSession();
    await this.router.navigate(['/admin/login'], {
      queryParams: { returnUrl: '/admin/fundraiser' }
    });
  }
}
