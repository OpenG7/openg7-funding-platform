import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { distinctUntilChanged, map } from 'rxjs';
import { ActivatedRoute } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import {
  DestroyRef,
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import type {
  AdminAuditLogEntry,
  AdminAuditLogResponse
} from '@openg7/funding-core';

import { auditCorrelation } from '../../models/admin-audit-correlation.js';
import { AdminInspectionService } from '../../services/admin-inspection.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminIconComponent } from '../../components/admin-ui/admin-icon.component.js';
import { AdminLayoutComponent } from '../../components/admin-layout/admin-layout.component.js';
import {
  AdminDashboardRequestError,
  FundingAdminService
} from '../../services/funding-admin.service.js';

@Component({
  selector: 'openg7-admin-audit-page',
  standalone: true,
  imports: [TranslatePipe, AdminIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-audit-page.component.html',
  styleUrls: [
    '../../components/admin-ui/admin-theme.css',
    '../../components/admin-ui/admin-controls.css',
    '../../components/admin-ui/admin-forms.css',
    './admin-audit-page.component.css'
  ]
})
class AdminAuditWorkspaceComponent implements OnInit {
  readonly i18n = inject(FundingI18nService);
  private readonly destroyRef = inject(DestroyRef);
  private requestGeneration = 0;
  exactId: string | undefined;
  private readonly route = inject(ActivatedRoute);

  readonly inspection = inject(AdminInspectionService);
  private readonly admin = inject(FundingAdminService);

  private readonly current = this.admin.captureSession();
  readonly forbidden = signal(false);
  readonly response = signal<AdminAuditLogResponse | null>(null);
  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly search = signal<string>('');
  readonly pageSize = 20;
  private readonly requestedPage = signal(1);
  readonly entries = computed(() => this.response()?.entries ?? []);
  readonly filteredEntries = computed(() => {
    const search = this.search().trim().toLowerCase();

    if (!search) {
      return this.entries();
    }

    return this.entries().filter((entry) =>
      [
        entry.id,
        auditCorrelation(entry),
        entry.action,
        entry.entity_type,
        entry.entity_id,
        entry.summary,
        entry.actor
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(search)
    );
  });

  readonly pageCount = computed(() =>
    Math.max(1, Math.ceil(this.filteredEntries().length / this.pageSize))
  );
  readonly page = computed(() =>
    Math.min(this.requestedPage(), this.pageCount())
  );
  readonly visibleEntries = computed(() => {
    const start = (this.page() - 1) * this.pageSize;
    return this.filteredEntries().slice(start, start + this.pageSize);
  });

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => {
      this.requestGeneration++;
      this.inspection.close();
    });
    this.route.queryParamMap
      .pipe(
        map((params) => params.get('entryId') ?? undefined),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((id) => {
        this.exactId = id;
        this.response.set(null);
        this.clearSearch();

        void this.loadAuditLog();
      });
  }

  async loadAuditLog(): Promise<void> {
    if (!this.current()) return;
    const generation = ++this.requestGeneration;
    this.forbidden.set(false);
    this.state.set('loading');

    try {
      const result = await this.admin.getAuditLog(
        this.admin.getSavedAdminToken(),
        this.exactId
      );
      if (generation !== this.requestGeneration || !this.current()) return;
      this.response.set(result);
      this.requestedPage.set(this.page());
      this.state.set('ready');
    } catch (error) {
      if (generation !== this.requestGeneration || !this.current()) return;
      if (
        error instanceof AdminDashboardRequestError &&
        (error.status === 401 || error.status === 403)
      ) {
        this.response.set(null);
        this.clearSearch();
        this.inspection.close();
        if (error.status === 401) this.admin.clearAdminSession();
        else this.forbidden.set(true);
      }
      this.state.set('error');
    }
  }

  setSearch(event: Event): void {
    this.search.set(this.valueFromEvent(event));
    this.requestedPage.set(1);
  }

  clearSearch(): void {
    this.search.set('');
    this.requestedPage.set(1);
  }

  previousPage(): void {
    this.requestedPage.set(Math.max(1, this.page() - 1));
  }

  nextPage(): void {
    this.requestedPage.set(Math.min(this.pageCount(), this.page() + 1));
  }

  entityLabel(entry: AdminAuditLogEntry): string {
    return entry.entity_id
      ? `${entry.entity_type} ${entry.entity_id}`
      : entry.entity_type;
  }

  dateLabel(value: string | null): string {
    if (!value) {
      return this.i18n.t('admin.dashboard.notAvailable');
    }

    return new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(new Date(value));
  }

  private valueFromEvent(event: Event): string {
    return (event.target as HTMLInputElement | null)?.value ?? '';
  }
}

@Component({
  selector: 'openg7-admin-audit-route',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AdminLayoutComponent, AdminAuditWorkspaceComponent],
  template: `
    <openg7-admin-layout [collapsibleTools]="true">
      @for (key of sessions(); track key) {
        <openg7-admin-audit-page />
      }
    </openg7-admin-layout>
  `
})
export class AdminAuditPageComponent {
  readonly sessions = inject(FundingAdminService).activeSessionKeys;
}
