import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';
import { distinctUntilChanged, map } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import {
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  viewChild
} from '@angular/core';
import type {
  AdminEmailQueueMessageRecord,
  AdminEmailQueueMessageStatus
} from '@openg7/funding-core';

import { AdminInspectionService } from '../../services/admin-inspection.service.js';
import { AdminConfirmationService } from '../../services/admin-confirmation.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminLayoutComponent } from '../../components/admin-layout/admin-layout.component.js';
import { AdminIconComponent } from '../../components/admin-ui/admin-icon.component.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';
import { nextEmailAttempt } from '../../models/admin-email-delivery.js';

import { AdminEmailQueueController } from './admin-email-queue-controller.js';
import { AdminEmailQueueFiltersComponent } from './admin-email-queue-filters.component.js';
import { AdminEmailQueueMessagesComponent } from './admin-email-queue-messages.component.js';
import {
  normalizeEmailQueueStatusFilter,
  type EmailQueueMessageView,
  type EmailQueueStatusFilter
} from './admin-email-queue-presentation.js';
import { AdminEmailQueueSummaryComponent } from './admin-email-queue-summary.component.js';

@Component({
  selector: 'openg7-admin-email-queue-page',
  standalone: true,
  imports: [
    CommonModule,
    AdminIconComponent,
    AdminEmailQueueSummaryComponent,
    AdminEmailQueueFiltersComponent,
    AdminEmailQueueMessagesComponent,
    TranslatePipe
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="admin-content">
      <header class="admin-topbar">
        <div>
          <h1>{{ 'admin.legacy.file_courriel' | translate }}</h1>
        </div>
        <button
          type="button"
          class="admin-button"
          (click)="loadEmailQueue()"
          [disabled]="state() === 'loading'"
        >
          <openg7-admin-icon name="refresh" />
          {{ 'admin.legacy.actualiser' | translate }}
        </button>
      </header>
      @if (targetId) {
        <p class="state" data-og7="attention-object-target">
          {{ 'admin.attention.targetObject' | translate: { id: targetId } }}
        </p>
      }
      @if (targetId && state() === 'ready' && !messages().length) {
        <p role="status">{{ 'admin.attention.objectMissing' | translate }}</p>
      }

      <p class="state" *ngIf="state() === 'loading'" aria-live="polite">
        {{ 'admin.legacy.chargement_de_la_file_courriel' | translate }}
      </p>
      <p
        class="state state-error"
        *ngIf="state() === 'error'"
        aria-live="polite"
      >
        {{ errorMessage() }}
      </p>
      @if (controller.stale()) {
        <p role="status">{{ 'admin.privacy.stale' | translate }}</p>
      }

      <ng-container *ngIf="queue() as response">
        <openg7-admin-email-queue-summary
          [summary]="response.summary"
          [status]="statusFilter()"
          [targeted]="!!targetId"
          (statusChange)="selectStatus($event)"
          [updatedAtLabel]="shortDateLabel(response.last_updated_at)"
        />
        <openg7-admin-email-queue-filters
          [status]="statusFilter()"
          [search]="search()"
          (statusChange)="selectStatus($event)"
          (searchChange)="search.set($event)"
        />
        @if (paginated()) {
          <div class="queue-pages" data-og7="email-pages">
            <div>
              <p
                #pagePosition
                tabindex="-1"
                role="status"
                data-og7="email-page-position"
              >
                {{
                  'admin.registers.emailPage'
                    | translate
                      : {
                          page: controller.page(),
                          count: messageViews().length,
                          total: messages().length
                        }
                }}
              </p>
              <small>{{
                'admin.registers.emailSearchScope' | translate
              }}</small>
            </div>
            <ng-container *ngTemplateOutlet="paging" />
          </div>
        }
        <openg7-admin-email-queue-messages
          [messages]="messageViews()"
          [filtered]="
            !!search().trim() ||
            statusFilter() !== 'all' ||
            paginated() ||
            !!targetId
          "
          [canOperate]="canOperate()"
          [state]="state()"
          [lastFailedAtLabel]="dateLabel(response.summary.last_failed_at)"
          (inspectRequested)="inspection.email($event)"
          (retryRequested)="retryMessage($event)"
          (reconcileRequested)="
            controller.reconcileMessage(
              $event.message,
              $event.outcome,
              $event.evidenceReference
            )
          "
        />
        @if (paginated() && messageViews().length > 10) {
          <div class="queue-pages queue-pages-end" data-og7="email-pages-end">
            <ng-container *ngTemplateOutlet="paging" />
          </div>
        }
        <ng-template #paging>
          <nav
            [attr.aria-label]="'admin.registers.emailNavigation' | translate"
          >
            <button
              type="button"
              class="admin-button"
              data-og7="email-newer"
              [disabled]="!controller.canPage() || controller.page() === 1"
              (click)="changePage('newer')"
            >
              {{ 'admin.registers.newerEmails' | translate }}
            </button>
            <button
              type="button"
              class="admin-button"
              data-og7="email-older"
              [disabled]="!controller.canPage() || !controller.hasOlder()"
              (click)="changePage('older')"
            >
              {{ 'admin.registers.olderEmails' | translate }}
            </button>
          </nav>
        </ng-template>
      </ng-container>
    </section>
  `,
  styleUrls: [
    '../../components/admin-ui/admin-theme.css',
    '../../components/admin-ui/admin-controls.css',
    '../../components/admin-ui/admin-forms.css',
    './admin-email-queue-page.component.css'
  ]
})
class AdminEmailQueueWorkspaceComponent implements OnInit {
  readonly i18n = inject(FundingI18nService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly pagePosition =
    viewChild<ElementRef<HTMLElement>>('pagePosition');

  private readonly confirmation = inject(AdminConfirmationService);
  readonly inspection = inject(AdminInspectionService);
  private readonly admin = inject(FundingAdminService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly canOperate = this.admin.canUseOperatorActions;
  get targetId(): string | undefined {
    return this.controller.targetId();
  }

  readonly controller = new AdminEmailQueueController({
    admin: this.admin,
    token: () => this.admin.getSavedAdminToken(),
    current: this.admin.captureSession(),
    canRecover: this.canOperate,
    t: (key, params) => this.i18n.t(key, params),
    confirm: (message, detail) => this.confirmation.confirm(message, detail),
    onAccessDenied: (status) => {
      this.confirmation.answer(false);
      this.inspection.close();
      if (status === 401) this.admin.clearAdminSession();
    }
  });
  readonly state = this.controller.state;
  readonly errorMessage = this.controller.errorMessage;
  readonly queue = this.controller.queue;
  readonly statusFilter = this.controller.statusFilter;
  readonly search = this.controller.search;
  readonly messages = this.controller.messages;
  readonly paginated = computed(
    () => this.controller.page() > 1 || this.controller.hasOlder()
  );
  readonly messageViews = computed<readonly EmailQueueMessageView[]>(() =>
    this.controller.filteredMessages().map((message) => ({
      message,
      updatedAtLabel: this.dateLabel(message.updated_at),
      statusLabel: this.statusLabel(message.status),
      templateLabel: this.templateLabel(message.template_key),
      nextAttemptAtLabel: this.dateLabel(nextEmailAttempt(message)),
      canRetry: this.controller.canRetry(message),
      canReconcile: this.controller.canReconcile(message),
      retryState: this.controller.retryStateFor(message.id),
      retryMessage: this.controller.retryMessageFor(message.id)
    }))
  );

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => {
      this.controller.dispose();
      this.confirmation.answer(false);
      this.inspection.close();
    });
    this.route.queryParamMap
      .pipe(
        map((params) => ({
          id: params.get('messageId') || undefined,
          status: normalizeEmailQueueStatusFilter(params.get('status') ?? '')
        })),
        distinctUntilChanged((a, b) => a.id === b.id && a.status === b.status),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(({ id, status }) => {
        if (id !== this.targetId) this.controller.setTarget(id);
        if (!id) this.controller.setStatus(status);
        void this.loadEmailQueue();
      });
  }

  selectStatus(status: EmailQueueStatusFilter): void {
    // A deep link always reads its exact message, even if its status has changed.
    if (this.targetId) {
      this.controller.setStatus(status);
      return;
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { status: status === 'all' ? null : status },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }

  loadEmailQueue(): Promise<void> {
    return this.controller.loadEmailQueue();
  }

  async changePage(direction: 'older' | 'newer'): Promise<void> {
    if (
      !(await this.controller.changePage(direction)) ||
      this.destroyRef.destroyed
    )
      return;
    afterNextRender(
      () => {
        const label = this.pagePosition()?.nativeElement;
        label?.focus({ preventScroll: true });
        label?.scrollIntoView({ block: 'center' });
      },
      { injector: this.injector }
    );
  }

  retryMessage(message: AdminEmailQueueMessageRecord): Promise<void> {
    return this.controller.retryMessage(message);
  }

  statusLabel(status: AdminEmailQueueMessageStatus): string {
    switch (status) {
      case 'sent':
        return this.i18n.t('admin.messages.envoye');
      case 'uncertain':
        return this.i18n.t('admin.emailDelivery.uncertain');
      case 'failed':
        return this.i18n.t('admin.messages.echec');
      case 'sending':
        return this.i18n.t('admin.legacy.envoi');
      default:
        return this.i18n.t('admin.legacy.en_file');
    }
  }

  templateLabel(templateKey: string): string {
    return templateKey.replaceAll('_', ' ');
  }

  dateLabel(value: string | null): string {
    if (!value) {
      return this.i18n.t('admin.legacy.absent');
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(date);
  }

  shortDateLabel(value: string | null): string {
    if (!value) {
      return this.i18n.t('admin.legacy.absent');
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      dateStyle: 'medium'
    }).format(date);
  }
}

@Component({
  selector: 'openg7-admin-email-queue-route',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AdminLayoutComponent, AdminEmailQueueWorkspaceComponent],
  template: `
    <openg7-admin-layout>
      @for (key of sessions(); track key) {
        <openg7-admin-email-queue-page />
      }
    </openg7-admin-layout>
  `
})
export class AdminEmailQueuePageComponent {
  readonly sessions = inject(FundingAdminService).activeSessionKeys;
}
