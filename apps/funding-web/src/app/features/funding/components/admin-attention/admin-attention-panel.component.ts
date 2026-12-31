import { FormsModule } from '@angular/forms';
import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  OnChanges,
  OnInit,
  PLATFORM_ID,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import {
  WORK_QUEUE_TYPES,
  WORK_QUEUE_PRIORITIES,
  type AdminWorkQueueQuery,
  type AdminWorkQueueResponse
} from '@openg7/funding-core';

import { workQueueReturn } from '../../models/admin-work-queue-navigation.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminWorkQueueRefreshService } from '../../services/admin-work-queue-refresh.service.js';
import {
  AdminDashboardRequestError,
  FundingAdminService
} from '../../services/funding-admin.service.js';
import { fundingAdminIdentityKey } from '../../services/funding-admin-identity-key.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';

import { AdminAttentionListComponent } from './admin-attention-list.component.js';

/** Owns loading and URL filters for the queue or its independent cockpit summary. */
@Component({
  selector: 'openg7-admin-attention-panel',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    TranslatePipe,
    AdminIconComponent,
    AdminAttentionListComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-attention-panel.component.html',
  styleUrls: [
    '../admin-ui/admin-theme.css',
    '../admin-ui/admin-controls.css',
    './admin-attention.css'
  ]
})
export class AdminAttentionPanelComponent implements OnInit, OnChanges {
  readonly compact = input(false);
  readonly refreshKey = input(0);
  readonly data = signal<AdminWorkQueueResponse | null>(null);
  readonly state = signal<
    'loading' | 'ready' | 'error' | 'forbidden' | 'unavailable'
  >('loading');
  readonly query = signal<AdminWorkQueueQuery>({});
  readonly filtersOpen = signal(false);
  readonly activeFilters = computed(() => {
    const { type, priority, due } = this.query();
    return [type, priority, due !== 'all' && due].filter(Boolean).length;
  });
  private readonly injector = inject(Injector);
  readonly returnTo = signal('/admin/fundraiser/attention');
  readonly types = WORK_QUEUE_TYPES;
  readonly priorities = WORK_QUEUE_PRIORITIES;
  private readonly prioritySelect =
    viewChild<ElementRef<HTMLSelectElement>>('prioritySelect');
  readonly actionPriorities = this.priorities.filter(
    (priority) => priority !== 'informational'
  );
  private readonly admin = inject(FundingAdminService);
  private readonly i18n = inject(FundingI18nService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly platform = inject(PLATFORM_ID);
  private readonly destroy = inject(DestroyRef);
  private readonly queueRefresh = inject(AdminWorkQueueRefreshService);
  private initialized = false;
  private generation = 0;
  private backgroundLoading = false;
  private session = this.contextKey();

  constructor() {
    effect(() => {
      const session = this.contextKey();
      if (session === this.session) return;
      this.session = session;
      untracked(() => {
        ++this.generation;
        this.data.set(null);
        if (!this.initialized) return;
        if (this.admin.hasValidAdminSession()) void this.load();
        else {
          this.state.set('loading');
          void this.router.navigate(['/admin/login'], {
            queryParams: { returnUrl: this.router.url, sessionExpired: '1' }
          });
        }
      });
    });
  }

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platform)) return;
    this.initialized = true;
    this.destroy.onDestroy(this.queueRefresh.connect(() => this.load(true)));
    if (this.compact()) {
      this.returnTo.set('/admin/fundraiser/attention?due=today');
      void this.load();
      return;
    }
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe((params) => {
        this.query.set({
          type: (params.get('type') ||
            undefined) as AdminWorkQueueQuery['type'],
          priority: (params.get('priority') ||
            undefined) as AdminWorkQueueQuery['priority'],
          due: (params.get('due') || 'all') as AdminWorkQueueQuery['due'],
          page: Number(params.get('page') || 1),
          pageSize: 25,
          itemId: params.get('itemId') || undefined
        });
        if (this.activeFilters()) this.filtersOpen.set(true);
        this.returnTo.set(workQueueReturn(this.router, 'attention', params));
        this.data.set(null);
        void this.load();
      });
  }
  ngOnChanges(): void {
    if (this.initialized && this.compact()) void this.load();
  }
  private contextKey(): string {
    return fundingAdminIdentityKey(this.admin);
  }

  async load(quiet = false): Promise<void> {
    if (
      this.destroy.destroyed ||
      (quiet && (this.backgroundLoading || this.state() === 'loading'))
    )
      return;
    const background = quiet && this.state() === 'ready';
    if (background) this.backgroundLoading = true;
    const generation = ++this.generation;
    const session = this.contextKey();
    const current = () =>
      generation === this.generation &&
      !this.destroy.destroyed &&
      session === this.contextKey();
    if (!background) this.state.set('loading');
    try {
      if (!this.admin.hasValidAdminSession())
        throw new AdminDashboardRequestError(401);
      const response = await this.admin.getWorkQueue(
        this.admin.getSavedAdminToken(),
        this.compact() ? { due: 'today', pageSize: 4 } : this.query()
      );
      if (!current()) return;
      this.data.set(response.available ? response : null);
      this.state.set(response.available ? 'ready' : 'unavailable');
    } catch (error) {
      if (!current()) return;
      if (error instanceof AdminDashboardRequestError && error.status === 401) {
        this.data.set(null);
        // The session effect clears every view and redirects once.
        this.admin.clearAdminSession();
      } else if (
        error instanceof AdminDashboardRequestError &&
        error.status === 403
      ) {
        this.data.set(null);
        this.state.set('forbidden');
      } else this.state.set('error');
    } finally {
      if (background) this.backgroundLoading = false;
    }
  }
  togglePriority(priority: (typeof this.actionPriorities)[number]): void {
    if (this.query().itemId) return;
    // The summary is removed while the new page loads. Keep keyboard focus on its filter.
    this.filtersOpen.set(true);
    afterNextRender(
      () => this.prioritySelect()?.nativeElement.focus({ preventScroll: true }),
      { injector: this.injector }
    );
    this.filter('priority', this.query().priority === priority ? '' : priority);
  }
  filter(key: string, value: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { [key]: value || null, page: null, itemId: null },
      queryParamsHandling: 'merge'
    });
  }
  date(value: string): string {
    return new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      timeZone: 'America/Toronto',
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(new Date(value));
  }
  page(page: number): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page },
      queryParamsHandling: 'merge'
    });
  }
}
