import { CommonModule, DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  effect,
  output,
  untracked,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  ActivatedRoute,
  NavigationEnd,
  Router,
  RouterLink
} from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { distinctUntilChanged, filter, map, startWith } from 'rxjs';
import type {
  AdminPublicationBatchesResponse,
  AdminPublicationDraftsResponse,
  AdminPublicationSlotsResponse,
  AdminSocialPublicationJobsResponse,
  AdminPublicationCandidate
} from '@openg7/funding-core';

import { AdminLayoutComponent } from '../../components/admin-layout/admin-layout.component.js';
import { AdminIconComponent } from '../../components/admin-ui/admin-icon.component.js';
import { AdminPublicationQueueComponent } from '../../components/admin-publications/admin-publication-queue.component.js';
import { AdminPublicationRegisterComponent } from '../../components/admin-publications/admin-publication-register.component.js';
import { AdminAutomaticPreparationDirective } from '../../components/admin-automatic/admin-automatic-preparation.directive.js';
import { AdminConfirmationService } from '../../services/admin-confirmation.service.js';
import {
  AdminDashboardRequestError,
  FundingAdminService
} from '../../services/funding-admin.service.js';
import { AdminPublicationChainComponent } from '../../components/admin-sponsors/admin-publication-chain.component.js';

import { AdminPublicationDraftsPanelComponent } from './panels/admin-publication-drafts-panel.component.js';
import { AdminPublicationSlotsPanelComponent } from './panels/admin-publication-slots-panel.component.js';
import { AdminPublicationBatchesPanelComponent } from './panels/admin-publication-batches-panel.component.js';
import type {
  PublicationAutomationTarget,
  PublicationLoadState
} from './publication-panels.contracts.js';

type PublicationView = 'overview' | 'drafts' | 'batches' | 'calendar';

@Component({
  selector: 'openg7-admin-publications-page',
  standalone: true,
  imports: [
    CommonModule,
    AdminLayoutComponent,
    AdminPublicationChainComponent,
    AdminIconComponent,
    AdminPublicationQueueComponent,
    AdminAutomaticPreparationDirective,
    AdminPublicationDraftsPanelComponent,
    AdminPublicationSlotsPanelComponent,
    AdminPublicationBatchesPanelComponent,
    RouterLink,
    TranslatePipe
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-publications-page.component.html',
  styleUrls: [
    '../../components/admin-ui/admin-theme.css',
    '../../components/admin-ui/admin-controls.css',
    './admin-publications-page.component.css'
  ]
})
class AdminPublicationsWorkspaceComponent implements OnInit {
  readonly calendarObligationId = signal<string | null>(null);
  readonly calendarSponsorshipId = signal<string | null>(null);
  private readonly admin = inject(FundingAdminService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly destroy = inject(DestroyRef);
  private readonly session = this.admin.identityKey();
  private readonly confirmation = inject(AdminConfirmationService);
  readonly accessDenied = output<void>();
  private readonly denied = signal(false);
  private read?: AbortController;
  readonly candidatesLoading = signal(false);
  readonly publicationPath = '/admin/fundraiser/publications';
  readonly publicationSpaces = ['drafts', 'batches', 'calendar'] as const;
  readonly navigationParams = signal<Record<string, string>>({});
  readonly productionParams = computed(() => ({
    ...this.navigationParams(),
    view: 'production'
  }));
  readonly activeView = signal<PublicationView>('overview');
  readonly selectedDraftId = signal<string | null>(null);
  readonly selectedBatchId = signal<string | null>(null);
  readonly selectedSlotId = signal<string | null>(null);
  readonly draftTargetId = signal<string | null>(null);
  readonly showEligible = signal(false);
  readonly newBatchOpen = signal(false);
  readonly newSlotOpen = signal(false);
  readonly notice = signal('');
  private readonly target = signal<string | null>(null);
  get targetId(): string | null {
    return this.target();
  }
  readonly targetFound = computed(
    () =>
      !this.targetId ||
      [...this.slots(), ...this.batches(), ...this.drafts()].some(
        (item) => item.id === this.targetId
      )
  );
  readonly sponsorships = signal<readonly AdminPublicationCandidate[]>([]);
  readonly draftsResponse = signal<AdminPublicationDraftsResponse | null>(null);
  readonly batchesResponse = signal<AdminPublicationBatchesResponse | null>(
    null
  );
  readonly slotsResponse = signal<AdminPublicationSlotsResponse | null>(null);
  readonly socialJobsResponse =
    signal<AdminSocialPublicationJobsResponse | null>(null);
  readonly state = signal<PublicationLoadState>('idle');
  readonly drafts = computed(() => this.draftsResponse()?.drafts ?? []);
  readonly batches = computed(() => this.batchesResponse()?.batches ?? []);
  readonly slots = computed(() => this.slotsResponse()?.slots ?? []);
  // A stable callback lets panels await the single shared refresh after mutations.
  readonly reload = (scope?: 'drafts'): Promise<void> => this.load(scope);

  ngOnInit(): void {
    this.destroy.onDestroy(() => this.read?.abort());
    // Read both path and query parameters after a completed navigation so a
    // history traversal cannot briefly apply parameters from two different URLs.
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        startWith(null),
        map(() => this.router.url),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroy)
      )
      .subscribe(() => {
        const params = this.route.snapshot.queryParamMap;
        const sponsorshipId = params.get('sponsorshipId');
        this.calendarObligationId.set(params.get('obligationId'));
        this.calendarSponsorshipId.set(
          sponsorshipId &&
            /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(sponsorshipId)
            ? sponsorshipId
            : null
        );
        const view = (this.route.snapshot.paramMap.get('workspace') ??
          'overview') as PublicationView;
        const targetView = params.has('slotId')
          ? 'calendar'
          : params.has('batchId')
            ? 'batches'
            : params.has('draftId')
              ? 'drafts'
              : null;
        // Existing attention and search links continue to open the right page.
        if (targetView && view !== targetView) {
          void this.router.navigate([this.publicationPath, targetView], {
            queryParams: this.route.snapshot.queryParams,
            replaceUrl: true
          });
          return;
        }
        const previousView = this.activeView();
        const previousTarget = this.target();
        const target =
          params.get('slotId') ||
          params.get('batchId') ||
          params.get('draftId');
        this.target.set(target);
        this.activeView.set(view);
        this.navigationParams.set(
          params.has('returnTo') ? { returnTo: params.get('returnTo')! } : {}
        );
        if (params.has('slotId')) this.selectedSlotId.set(params.get('slotId'));
        if (params.has('batchId'))
          this.selectedBatchId.set(params.get('batchId'));
        if (params.has('draftId')) {
          this.selectedDraftId.set(params.get('draftId'));
        }
        this.draftTargetId.set(params.get('draftId'));
        if (previousView !== view) this.notice.set('');
        if (this.state() === 'idle' || previousTarget !== target) {
          void this.load();
        } else if (target) {
          this.focusObject(target);
        }
        if (!target && previousView !== view) {
          afterNextRender(
            () => this.document.getElementById('publication-heading')?.focus(),
            { injector: this.injector }
          );
        }
      });
  }

  private current(signal?: AbortSignal): boolean {
    return (
      !this.destroy.destroyed &&
      !signal?.aborted &&
      this.session === this.admin.identityKey() &&
      !this.denied()
    );
  }

  // A refused write can leave read access intact. Keep the local edit in that case.
  mutationFailed(error: unknown): void {
    if (error instanceof AdminDashboardRequestError && error.status === 403) {
      this.state.set('error');
      return;
    }
    this.failed(error);
  }

  private failed(error: unknown): void {
    if (!this.current()) return;
    if (
      error instanceof AdminDashboardRequestError &&
      (error.status === 401 || error.status === 403)
    ) {
      this.denied.set(true);
      this.read?.abort();
      this.confirmation.answer(false);
      this.accessDenied.emit();
      if (error.status === 401) {
        this.admin.clearAdminSession();
        void this.router.navigate(['/admin/login'], {
          queryParams: { returnUrl: this.router.url, sessionExpired: '1' }
        });
      }
      return;
    }
    this.state.set('error');
  }

  async load(scope: 'all' | 'drafts' = 'all'): Promise<void> {
    if (!this.current()) return;
    this.read?.abort();
    this.read = new AbortController();
    const { signal } = this.read;
    const params = this.route.snapshot.queryParamMap;
    const token = this.admin.getSavedAdminToken();
    const draftsOnly = scope === 'drafts' && this.state() === 'ready';
    this.state.set('loading');
    if (!draftsOnly) this.socialJobsResponse.set(null);
    try {
      const [drafts, batches, slots] = await Promise.all([
        this.admin.getPublicationDrafts(
          token,
          params.get('draftId') ?? undefined,
          signal
        ),
        draftsOnly
          ? this.batchesResponse()
          : this.admin.getPublicationBatches(
              token,
              params.get('batchId') ?? undefined,
              signal
            ),
        draftsOnly
          ? this.slotsResponse()
          : this.admin.getPublicationSlots(
              token,
              params.get('slotId') ?? undefined,
              signal
            )
      ]);
      if (!this.current(signal)) return;
      this.draftsResponse.set(drafts);
      this.batchesResponse.set(batches);
      this.slotsResponse.set(slots);
      this.state.set('ready');
      if (this.targetId) this.focusObject(this.targetId);
    } catch (error) {
      if (this.current(signal)) this.failed(error);
    }
  }

  // Load private, view-specific data only while its panel is in use.
  constructor() {
    effect((onCleanup) => {
      const view = this.activeView();
      const candidates = view === 'drafts' && this.showEligible();
      if (!candidates) this.sponsorships.set([]);
      if (this.state() !== 'ready' || (!candidates && view !== 'batches'))
        return;
      const request = new AbortController();
      onCleanup(() => request.abort());
      untracked(() => {
        if (candidates) void this.loadCandidates(request.signal);
        else if (!this.socialJobsResponse()) void this.loadJobs(request.signal);
      });
    });
  }

  private async loadJobs(signal: AbortSignal): Promise<void> {
    try {
      const jobs = await this.admin.getSocialPublicationJobs(
        this.admin.getSavedAdminToken(),
        signal
      );
      if (this.current(signal)) this.socialJobsResponse.set(jobs);
    } catch (error) {
      if (this.current(signal)) this.failed(error);
    }
  }

  private async loadCandidates(signal: AbortSignal): Promise<void> {
    this.sponsorships.set([]);
    this.candidatesLoading.set(true);
    const candidates: AdminPublicationCandidate[] = [];
    const token = this.admin.getSavedAdminToken();
    try {
      for (let page = 1; ; page++) {
        const result = await this.admin.getPublicationCandidates(
          token,
          page,
          signal
        );
        if (!this.current(signal)) return;
        candidates.push(...result.candidates);
        if (!result.hasNextPage) break;
      }
      this.sponsorships.set(candidates);
    } catch (error) {
      if (this.current(signal)) this.failed(error);
    } finally {
      if (this.current(signal)) this.candidatesLoading.set(false);
    }
  }

  async focusBatch(batchId: string): Promise<void> {
    if (
      !(await this.router.navigate([this.publicationPath, 'batches'], {
        queryParams: this.navigationParams()
      }))
    )
      return;
    this.selectedBatchId.set(batchId);
    this.focusObject(batchId);
  }

  focusObject(id: string): void {
    if (!this.current()) return;
    const read = this.read;
    afterNextRender(
      () => {
        if (!this.current(read?.signal)) return;
        const target = this.document.getElementById('attention-object-' + id);
        target?.focus({ preventScroll: true });
        target?.scrollIntoView({ block: 'center' });
      },
      { injector: this.injector }
    );
  }

  prepareDraft(): void {
    this.showEligible.set(true);
  }

  async openAutomation(target: PublicationAutomationTarget): Promise<void> {
    await this.router.navigate([this.publicationPath + '/automation'], {
      queryParams: { batchId: target.batchId, feedId: target.feedId }
    });
  }
}

@Component({
  selector: 'openg7-admin-publications-route',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AdminPublicationsWorkspaceComponent,
    AdminPublicationRegisterComponent,
    AdminLayoutComponent,
    TranslatePipe
  ],
  template: `@for (key of sessions(); track key) {
    @if (deniedKey() === key) {
      <openg7-admin-layout>
        <p role="alert">{{ 'admin.dashboard.forbiddenHelp' | translate }}</p>
        <button
          type="button"
          class="admin-button"
          (click)="deniedKey.set(null)"
        >
          {{ 'admin.legacy.actualiser' | translate }}
        </button>
      </openg7-admin-layout>
    } @else if (register()) {
      <openg7-admin-publication-register (accessDenied)="deniedKey.set(key)" />
    } @else {
      <openg7-admin-publications-page (accessDenied)="deniedKey.set(key)" />
    }
  }`
})
export class AdminPublicationsPageComponent {
  private readonly route = inject(ActivatedRoute);
  // Keep object links and production spaces on their original controller.
  readonly register = toSignal(
    inject(Router).events.pipe(
      filter((event) => event instanceof NavigationEnd),
      startWith(null),
      map(() => {
        const { paramMap, queryParamMap } = this.route.snapshot;
        return (
          !paramMap.has('workspace') &&
          queryParamMap.get('view') !== 'production' &&
          !['draftId', 'batchId', 'slotId'].some((key) =>
            queryParamMap.has(key)
          )
        );
      })
    ),
    { requireSync: true }
  );
  readonly sessions = inject(FundingAdminService).activeSessionKeys;
  readonly deniedKey = signal<string | null>(null);
}
