import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  linkedSignal,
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
import {
  SPONSORSHIP_BENEFIT_DEFINITIONS,
  type SponsorshipObligationChannel,
  type AdminDashboardOverview,
  type AdminPlatformJourneyId
} from '@openg7/funding-core';

import { AdminAttentionPanelComponent } from '../../components/admin-attention/admin-attention-panel.component.js';
import { AdminLayoutComponent } from '../../components/admin-layout/admin-layout.component.js';
import { AdminDrawerComponent } from '../../components/admin-ui/admin-drawer.component.js';
import type { AdminIconName } from '../../components/admin-ui/admin-icon.component.js';
import { AdminBadgeComponent } from '../../components/admin-ui/admin-badge.component.js';
import { AdminIconComponent } from '../../components/admin-ui/admin-icon.component.js';
import { AdminCockpitMetricsComponent } from '../../components/admin-cockpit/admin-cockpit-metrics.component.js';
import { AdminCockpitObligationsComponent } from '../../components/admin-cockpit/admin-cockpit-obligations.component.js';
import {
  FundReportComponent,
  type FundReportSource
} from '../../components/admin-cockpit/fund-report.component.js';
import { FundReportOperationsComponent } from '../../components/admin-cockpit/fund-report-operations.component.js';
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
import { cockpitStationFacts } from '../../components/admin-cockpit/fund-chain.js';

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
    AdminDrawerComponent,
    AdminIconComponent,
    AdminCockpitMetricsComponent,
    AdminCockpitObligationsComponent,
    AdminFundMapComponent,
    FundReportComponent,
    FundReportOperationsComponent,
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
  private readonly finance = viewChild<AdminCockpitMetricsComponent>('finance');
  private readonly watch = viewChild(AdminAttentionPanelComponent);
  private readonly map = viewChild(AdminFundMapComponent);
  private readonly obligations =
    viewChild<AdminCockpitObligationsComponent>('obligations');
  readonly stationFacts = computed(() => {
    const state = this.state();
    return cockpitStationFacts(
      this.dashboard(),
      {
        state: state === 'idle' ? 'loading' : state,
        stale: this.summaryStale()
      },
      this.finance(),
      this.obligations(),
      this.activity()
    );
  });
  readonly reportOpen = signal(false);
  readonly reportTrigger = signal<HTMLElement | null>(null);
  private readonly activity = viewChild(AdminCockpitActivityComponent);
  private readonly report = viewChild(FundReportComponent);
  readonly operationsMessage = computed(() => {
    const state = this.state();
    if (state === 'ready') return '';
    return (
      this.readError() ||
      (state === 'idle'
        ? 'admin.dashboard.loading'
        : 'admin.cockpit.state.' + state)
    );
  });
  readonly reportSources = computed<FundReportSource[]>(() => {
    const source = (
      id: FundReportSource['id'],
      tab: FundReportSource['tab'],
      label: string,
      block:
        | AdminCockpitMetricsComponent['block']
        | AdminCockpitObligationsComponent['block']
        | AdminCockpitActivityComponent['block']
        | undefined,
      partial = false
    ): FundReportSource => {
      const readAt = block?.lastReadAt() ?? null;
      return {
        id,
        tab,
        label,
        state: block?.state() ?? 'loading',
        readAt,
        dateLabel: this.dateLabel(readAt),
        stale: !!block?.data() && block.stale(),
        partial,
        refresh: () => {
          if (block && block.state() !== 'loading') void block.load();
        }
      };
    };
    const metrics = this.finance()?.block;
    const activity = this.activity()?.block;
    const state = this.state();
    return [
      source(
        'metrics',
        'indicators',
        'admin.cockpit.source',
        metrics,
        !!metrics?.data()?.warnings.length
      ),
      source(
        'obligations',
        'indicators',
        'admin.dashboard.obligations.title',
        this.obligations()?.block
      ),
      {
        id: 'dashboard',
        tab: 'operations',
        label: 'admin.dashboard.operations',
        state: state === 'idle' ? 'loading' : state,
        readAt: this.summaryReadAt(),
        dateLabel: this.dateLabel(this.summaryReadAt()),
        recordTime: this.dashboard()?.last_updated_at,
        recordDateLabel: this.dateLabel(
          this.dashboard()?.last_updated_at ?? null
        ),
        stale: this.summaryStale() || !!this.map()?.stale(),
        partial:
          !this.watch()?.data()?.sponsorshipStages ||
          this.watch()?.state() !== 'ready',
        error: this.readError(),
        refresh: () => {
          void this.loadDashboard(false);
          void this.watch()?.load();
        }
      },
      source(
        'activity',
        'activity',
        'admin.cockpit.activity',
        activity,
        !!activity?.data()?.missingSources.length
      )
    ];
  });

  readonly undatedChannels = computed(() => {
    const data = this.obligations()?.block.data();
    const byBenefit = data?.undatedByBenefit;
    if (!data?.available || !byBenefit || !data.totals?.undated) return [];
    const rows = (['website', 'facebook', 'linkedin'] as const).map(
      (channel) => {
        const benefits = SPONSORSHIP_BENEFIT_DEFINITIONS.filter(
          (benefit) => benefit.channel === channel
        )
          .map(({ id }) => ({ id, count: byBenefit[id] ?? 0 }))
          .filter((benefit) => benefit.count > 0);
        return {
          channel,
          benefits,
          count: benefits.reduce((sum, benefit) => sum + benefit.count, 0)
        };
      }
    );
    return rows.reduce((sum, row) => sum + row.count, 0) === data.totals.undated
      ? rows.filter((row) => row.count > 0)
      : [];
  });
  readonly selectedChannel = linkedSignal<
    ReturnType<typeof this.undatedChannels>,
    SponsorshipObligationChannel | null
  >({
    source: this.undatedChannels,
    computation: (channels, previous) =>
      channels.some((row) => row.channel === previous?.value)
        ? previous!.value
        : null
  });

  toggleChannel(channel: SponsorshipObligationChannel): void {
    this.selectedChannel.update((selected) =>
      selected === channel ? null : channel
    );
  }

  readonly indicators = computed(() => {
    const finance = this.finance();
    const obligations = this.obligations();
    const values = finance?.selected();
    const totals = obligations?.block.data()?.totals;
    const map = this.map();
    const financeData = finance?.block.data();
    const count = (value: number | null | undefined) =>
      value == null ? null : this.formatCount(value);
    return [
      {
        label: 'admin.dashboard.received',
        icon: 'contributions',
        target: 'finance',
        value:
          values && finance
            ? finance.money(values.grossMinor)
            : financeData && !financeData.currencies.length
              ? this.i18n.t('admin.overview.noReceipts')
              : null,
        stale: !!financeData && finance?.block.stale()
      },
      {
        label: 'admin.fundReport.overdueObligations',
        icon: 'sponsors',
        target: 'obligations',
        value: count(totals?.overdue),
        stale: !!totals && obligations?.block.stale()
      },
      {
        label: 'admin.fundMap.count',
        icon: 'audit',
        target: 'pilotage',
        value: count(map?.actionTotal()),
        stale: map?.stale()
      },
      {
        label: 'admin.fundReport.undatedObligations',
        icon: 'publications',
        target: 'proof',
        value: count(totals?.undated),
        stale: !!totals && obligations?.block.stale()
      }
    ] as const satisfies ReadonlyArray<{
      label: string;
      icon: AdminIconName;
      target: string;
      value: string | null;
      stale: boolean | null | undefined;
    }>;
  });
  readonly supervisionOpen = signal(false);
  readonly requestedJourney = computed(
    () => registryDiagnostics.get(this.fragment() ?? '') ?? null
  );

  readonly summaryReadAt = signal<string | null>(null);
  private readonly summaryReadFailed = signal(false);
  readonly summaryStale = computed(() => {
    const time = this.dashboard() ? this.summaryReadAt() : null;
    const clock = this.finance()?.block.clock();
    return (
      !!time &&
      (this.summaryReadFailed() ||
        (clock !== undefined && clock - Date.parse(time) > 300_000))
    );
  });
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
    afterRenderEffect({
      read: () => {
        if (!this.reportOpen()) return;
        const target = this.reportTarget();
        if (target !== 'proof' && target !== 'obligations') return;
        this.host.nativeElement
          .querySelector('openg7-admin-cockpit-obligations')
          ?.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    });
    let previous = '';
    effect(() => {
      const key = fundingAdminIdentityKey(this.admin);
      if (key === previous) return;
      previous = key;
      untracked(() => {
        this.dashboard.set(null);
        this.summaryReadAt.set(null);
        this.summaryReadFailed.set(false);
        this.state.set('idle');
        if (
          isPlatformBrowser(this.platformId) &&
          this.admin.hasValidAdminSession()
        )
          void this.loadDashboard();
      });
    });
  }

  private readonly host = inject(ElementRef<HTMLElement>);
  readonly reportTarget = signal('finance');

  openReport(
    target: 'finance' | 'obligations' | 'proof' | 'pilotage' | 'activity',
    trigger: HTMLElement
  ): void {
    if (target === 'pilotage') {
      void this.router.navigateByUrl('/admin/fundraiser/pilotage');
      return;
    }
    this.report()?.selectTab(target === 'activity' ? 'activity' : 'indicators');
    this.reportTrigger.set(trigger);
    this.reportTarget.set(target);
    this.reportOpen.set(true);
  }

  closeSupervision(event: Event): void {
    const section = this.supervision().nativeElement;
    if (!section.open) return;
    event.stopPropagation();
    section.open = false;
    section.querySelector('summary')?.focus();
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

  async loadDashboard(refreshCockpit = true): Promise<void> {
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
    if (refreshCockpit && this.state() !== 'idle')
      this.attentionRefresh.update((value) => value + 1);
    this.state.set('loading');
    this.readError.set('');
    try {
      const dashboard = await this.admin.getDashboard(token);
      if (!current()) return;
      // The API timestamp describes changes in the ledger. Record receipt separately.
      this.summaryReadAt.set(new Date().toISOString());
      this.summaryReadFailed.set(false);
      if (dashboard.data_available === false) {
        this.dashboard.set(null);
        this.state.set('unavailable');
        return;
      }
      this.dashboard.set(dashboard);
      this.state.set('ready');
    } catch (error) {
      if (!current()) return;
      this.summaryReadFailed.set(true);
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
        this.summaryReadAt.set(null);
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
