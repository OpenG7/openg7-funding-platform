import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';
import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild
} from '@angular/core';
import type {
  AdminSponsorshipCreditNoteRecord,
  AdminSponsorshipInvoiceRecord,
  AdminSponsorshipInvoicesResponse
} from '@openg7/funding-core';

import { AdminInspectionService } from '../../services/admin-inspection.service.js';
import { AdminConfirmationService } from '../../services/admin-confirmation.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminLayoutComponent } from '../../components/admin-layout/admin-layout.component.js';
import { AdminAutomaticPreparationDirective } from '../../components/admin-automatic/admin-automatic-preparation.directive.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';
import { AdminDashboardRequestError } from '../../services/funding-admin-session.js';
import { AdminDocumentDeliveryController } from '../../services/admin-document-delivery-controller.js';
import { adminDocumentDeliveryBrowser } from '../../services/admin-document-delivery-browser.js';
import { adminFinancialCapabilities } from '../../services/admin-financial-capabilities.js';

import { AdminInvoiceListComponent } from './admin-invoice-list.component.js';
import { AdminInvoiceDetailComponent } from './admin-invoice-detail.component.js';
import { AdminInvoicesPresentation } from './admin-invoices-presentation.js';
import type { AdminDocumentRecipientChange } from './admin-invoice.models.js';
import {
  filterInvoices,
  InvoiceTrail,
  type InvoiceFilter,
  type InvoiceSelection
} from './admin-invoice-register.js';

type LoadState = 'idle' | 'loading' | 'ready' | 'error';

@Component({
  selector: 'openg7-admin-invoices-page',
  standalone: true,
  imports: [
    RouterLink,
    CommonModule,
    AdminLayoutComponent,
    AdminAutomaticPreparationDirective,
    TranslatePipe,
    AdminInvoiceListComponent,
    AdminInvoiceDetailComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <openg7-admin-layout>
      <section class="admin-content" data-og7="invoice-workspace">
        <header class="admin-topbar">
          <div>
            <h1>{{ 'admin.legacy.factures_commandite' | translate }}</h1>
            <a
              class="admin-link"
              routerLink="/admin/fundraiser"
              fragment="journey-invoicing"
              >{{ 'admin.dashboard.registryDiagnostic' | translate }}</a
            >
          </div>
          <nav>
            <button
              type="button"
              data-og7="invoice-backfill"
              (click)="backfillInvoices()"
              [openg7AutomaticPrepare]="'invoice-backfill'"
              [automaticFor]="contributionId ?? null"
              [automaticExecutionMode]="'confirmation_required'"
              (automaticPrepare)="backfillInvoices()"
              [disabled]="
                !canBackfill() ||
                state() !== 'ready' ||
                backfillState() === 'sending'
              "
            >
              {{
                backfillState() === 'sending'
                  ? ('admin.legacy.generation' | translate)
                  : contributionId
                    ? ('admin.attention.generateInvoice' | translate)
                    : ('admin.legacy.generer_factures_manquantes' | translate)
              }}
            </button>
            <button
              type="button"
              (click)="loadInvoices()"
              [disabled]="state() === 'loading'"
            >
              {{ 'admin.legacy.actualiser' | translate }}
            </button>
          </nav>
        </header>

        @if (!canBackfill()) {
          <p class="state" data-og7="financial-read-only" role="status">
            {{ 'admin.financialSafety.ownerRequired' | translate }}
          </p>
        }

        @if (contributionId) {
          <p class="state" data-og7="attention-invoice-target">
            {{
              'admin.attention.targetInvoice'
                | translate: { id: contributionId }
            }}
          </p>
        }
        <p class="state" *ngIf="state() === 'loading'" aria-live="polite">
          {{ 'admin.legacy.chargement_des_factures' | translate }}
        </p>
        <p
          class="state state-error"
          *ngIf="state() === 'error'"
          aria-live="polite"
        >
          {{
            loadErrorMessage() ||
              ('admin.legacy.impossible_de_charger_les_factures_verifiez_database_url_et_la_mi'
                | translate)
          }}
        </p>
        @if (state() === 'error' && data()) {
          <p role="status" data-og7="financial-stale">
            {{ 'admin.privacy.stale' | translate }}
          </p>
        }
        <p
          class="state"
          [class.state-error]="backfillState() === 'error'"
          *ngIf="backfillMessage()"
          aria-live="polite"
        >
          {{ backfillMessage() }}
        </p>

        <ng-container *ngIf="data() as response">
          <section
            class="admin-summary-grid"
            [attr.aria-label]="'admin.legacy.resume_factures' | translate"
          >
            <article>
              <span>{{ 'admin.legacy.factures' | translate }}</span>
              <strong>{{ response.summary.total_count }}</strong>
              <small>{{ 'admin.legacy.commandites_payees' | translate }}</small>
            </article>
            <article>
              <span>{{ 'admin.legacy.total_facture' | translate }}</span>
              <strong>
                {{
                  formatMoney(
                    response.summary.total_amount,
                    response.summary.currency
                  )
                }}
              </strong>
              <small>{{ response.summary.currency }}</small>
            </article>
            <article>
              <span>{{ 'admin.legacy.total_credite' | translate }}</span>
              <strong>
                {{
                  formatMoney(
                    response.summary.total_credited,
                    response.summary.currency
                  )
                }}
              </strong>
              <small>{{
                'admin.legacy.p0_avoir_s'
                  | translate: { p0: response.summary.credit_note_count }
              }}</small>
            </article>
            <article>
              <span>{{ 'admin.legacy.courriels_echoues' | translate }}</span>
              <strong>{{ response.summary.failed_email_count }}</strong>
              <small>{{
                'admin.legacy.dernier_statut_facture' | translate
              }}</small>
            </article>
            <article>
              <span>{{ 'admin.legacy.mis_a_jour' | translate }}</span>
              <strong>{{ shortDateLabel(response.last_updated_at) }}</strong>
              <small>{{ 'admin.legacy.snapshot_admin' | translate }}</small>
            </article>
          </section>

          @if (selectionMissing()) {
            <p class="state" role="status" data-og7="invoice-unavailable">
              {{ 'admin.registers.invoiceUnavailable' | translate }}
            </p>
          }
          <section
            class="invoices-board"
            [attr.aria-label]="'admin.legacy.factures_admin' | translate"
          >
            <openg7-admin-invoice-list
              [rows]="invoiceListRows()"
              [total]="invoices().length"
              [(search)]="search"
              [(filter)]="filter"
              [selectedId]="selectedInvoiceId()"
              (selected)="selectInvoice($event)"
            />
            <openg7-admin-invoice-detail
              [trail]="trail()"
              [view]="invoiceDetailView()"
              [canManage]="canManage()"
              (invoiceDownload)="downloadInvoicePdf($event)"
              (invoiceInspection)="
                inspection.invoice($event.id, $event.contribution_id)
              "
              (invoiceResend)="resendInvoice($event)"
              (invoiceVerifyReceipt)="verifyInvoiceReceipt($event)"
              (invoiceRecipientChange)="setResendEmail($event)"
              (creditNoteDownload)="downloadCreditNotePdf($event)"
              (creditNoteResend)="resendCreditNote($event)"
              (creditNoteVerifyReceipt)="verifyCreditNoteReceipt($event)"
              (creditNoteRecipientChange)="setCreditNoteResendEmail($event)"
            />
          </section>
        </ng-container>
      </section>
    </openg7-admin-layout>
  `,
  styleUrls: [
    '../../components/admin-ui/admin-theme.css',
    '../../components/admin-ui/admin-controls.css',
    '../../components/admin-ui/admin-forms.css',
    './admin-invoices-page.component.css'
  ]
})
export class AdminInvoicesPageComponent implements OnInit {
  private readonly i18n = inject(FundingI18nService);
  private readonly confirmation = inject(AdminConfirmationService);
  readonly inspection = inject(AdminInspectionService);
  private readonly admin = inject(FundingAdminService);

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly list = viewChild(AdminInvoiceListComponent);
  private returning = InvoiceTrail.returning(
    this.router,
    this.admin.sessionGeneration()
  );
  private loadGeneration = 0;
  private sessionExpired = false;
  contributionId: string | undefined;

  readonly adminToken = signal('');
  readonly state = signal<LoadState>('idle');
  readonly loadErrorMessage = signal('');
  readonly search = signal('');
  readonly filter = signal<InvoiceFilter>('all');
  private readonly selection = signal<InvoiceSelection | null>(null);
  readonly data = signal<AdminSponsorshipInvoicesResponse | null>(null);
  readonly invoices = computed(() => this.data()?.invoices ?? []);
  readonly visibleInvoices = computed(() =>
    filterInvoices(this.invoices(), this.search(), this.filter())
  );
  readonly selectedInvoice = computed(() => {
    const selected = this.selection();
    return (
      selected &&
      (this.invoices().find(
        (invoice) =>
          invoice.id === selected.id &&
          invoice.contribution_id === selected.contributionId
      ) ??
        null)
    );
  });
  readonly selectedInvoiceId = computed(() => this.selectedInvoice()?.id ?? '');
  readonly selectionMissing = computed(
    () => !!this.selection() && !this.selectedInvoice()
  );
  readonly trail = computed(() => {
    const selected = this.selection();
    return (
      selected &&
      new InvoiceTrail(
        this.router.url,
        this.admin.sessionGeneration(),
        selected,
        this.search(),
        this.filter()
      )
    );
  });

  private readonly financialCapabilities = computed(() =>
    adminFinancialCapabilities(this.admin.identity(), this.adminToken())
  );
  readonly canManage = computed(
    () =>
      this.financialCapabilities().canResendDocuments &&
      this.state() === 'ready'
  );
  readonly canBackfill = computed(
    () => this.financialCapabilities().canBackfillInvoices
  );
  private readonly delivery = new AdminDocumentDeliveryController({
    admin: this.admin,
    adminToken: () => {
      const token = this.adminToken() || this.admin.getSavedAdminToken();
      this.adminToken.set(token);
      return token;
    },
    canManage: () =>
      adminFinancialCapabilities(
        this.admin.identity(),
        this.admin.getSavedAdminToken()
      ).canResendDocuments && this.state() === 'ready',
    canBackfill: () =>
      adminFinancialCapabilities(
        this.admin.identity(),
        this.admin.getSavedAdminToken()
      ).canBackfillInvoices && this.state() === 'ready',
    invoices: () => this.invoices(),
    selectedInvoice: () => this.selectedInvoice(),
    contributionId: () => this.contributionId,
    refreshInvoices: () => this.loadInvoices(),
    confirm: (message, detail) => this.confirmation.confirm(message, detail),
    t: (key, params) => this.i18n.t(key, params),
    browser: adminDocumentDeliveryBrowser,
    accessRevision: () => this.admin.sessionGeneration(),
    onAccessDenied: (status) => this.accessDenied(status)
  });
  readonly backfillState = this.delivery.backfillState;
  readonly backfillMessage = this.delivery.backfillMessage;
  readonly resendState = this.delivery.resendState;
  readonly resendMessage = this.delivery.resendMessage;
  readonly resendEmail = this.delivery.resendEmail;
  readonly resendMessageIds = this.delivery.resendMessageIds;
  readonly invoicePdfState = this.delivery.invoicePdfState;
  readonly invoicePdfMessage = this.delivery.invoicePdfMessage;
  private readonly presentation = new AdminInvoicesPresentation({
    language: () => this.i18n.currentLanguage(),
    translate: (key) => this.i18n.t(key),
    delivery: this.delivery
  });

  readonly invoiceListRows = computed(() =>
    this.presentation.listRows(this.visibleInvoices())
  );
  readonly invoiceDetailView = computed(() => {
    const selected = this.selectedInvoice();
    return selected && this.visibleInvoices().includes(selected)
      ? this.presentation.detailView(selected)
      : null;
  });

  constructor() {
    let generation = this.admin.sessionGeneration();
    effect(() => {
      const next = this.admin.sessionGeneration();
      if (generation === next) return;
      // Guards can restore a different, valid session while leaving this route.
      const navigating = this.router.currentNavigation();
      untracked(() => {
        this.clearPrivate();
        this.adminToken.set('');
        if (navigating) return;
        generation = next;
        if (this.admin.hasValidAdminSession()) void this.loadInvoices();
        else this.expireSession();
      });
    });
  }

  private clearPrivate(): void {
    this.loadGeneration++;
    this.data.set(null);
    this.returning = null;
    this.selection.set(null);
    this.search.set('');
    this.filter.set('all');
    this.delivery.resetScope();
    this.confirmation.answer(false);
    this.inspection.close();
  }

  private expireSession(clearSession = false): void {
    this.clearPrivate();
    this.adminToken.set('');
    if (this.sessionExpired) return;
    this.sessionExpired = true;
    if (clearSession) this.admin.clearAdminSession();
    void this.router.navigate(['/admin/login'], {
      queryParams: { returnUrl: this.router.url, sessionExpired: '1' }
    });
  }

  private accessDenied(status: 401 | 403): void {
    this.clearPrivate();
    this.state.set('error');
    this.loadErrorMessage.set(
      this.i18n.t(
        status === 401
          ? 'admin.access.sessionExpired'
          : 'admin.privacy.forbidden'
      )
    );
    if (status === 401) this.expireSession(true);
  }

  ngOnInit(): void {
    this.adminToken.set(this.admin.getSavedAdminToken());
    this.destroy.onDestroy(() => {
      this.loadGeneration++;
      this.delivery.dispose();
    });
    let initial = true;
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe((params) => {
        this.contributionId = params.get('contributionId') ?? undefined;
        if (!initial) this.clearPrivate();
        initial = false;
        void this.loadInvoices();
      });
  }

  async loadInvoices(): Promise<void> {
    const generation = ++this.loadGeneration;
    const accessRevision = this.admin.sessionGeneration();
    const token = this.adminToken() || this.admin.getSavedAdminToken();
    this.adminToken.set(token);
    this.state.set('loading');
    this.loadErrorMessage.set('');

    try {
      const response = await this.admin.getSponsorshipInvoices(
        token,
        this.contributionId
      );
      if (
        generation !== this.loadGeneration ||
        accessRevision !== this.admin.sessionGeneration()
      )
        return;
      await this.delivery.restorePendingDocuments(response.invoices);
      if (
        generation !== this.loadGeneration ||
        accessRevision !== this.admin.sessionGeneration()
      )
        return;
      this.data.set(response);
      this.restoreSelection();
      this.state.set('ready');
    } catch (error) {
      if (
        generation !== this.loadGeneration ||
        accessRevision !== this.admin.sessionGeneration()
      )
        return;
      if (
        error instanceof AdminDashboardRequestError &&
        (error.status === 401 || error.status === 403)
      ) {
        this.accessDenied(error.status);
        return;
      }
      if (
        error instanceof AdminDashboardRequestError &&
        error.code === 'ADMIN_FINANCIAL_CURRENCY_CONFLICT'
      ) {
        this.clearPrivate();
        this.state.set('error');
        this.loadErrorMessage.set(
          this.i18n.t('admin.financial.currencyConflict')
        );
        return;
      }
      this.state.set('error');
      this.loadErrorMessage.set(this.messageFromError(error));
    }
  }

  private restoreSelection(): void {
    const returning = this.returning;
    this.returning = null;
    if (returning && returning.revision === this.admin.sessionGeneration()) {
      this.selection.set(returning.selection);
      this.search.set(returning.search);
      this.filter.set(returning.filter);
      afterNextRender(() => this.list()?.focusSelection(), {
        injector: this.injector
      });
    }
    const invoice = this.selection()
      ? this.selectedInvoice()
      : this.invoices()[0];
    if (invoice) this.selectInvoice(invoice);
  }

  selectInvoice(invoice: AdminSponsorshipInvoiceRecord): void {
    this.selection.set({
      id: invoice.id,
      contributionId: invoice.contribution_id
    });
    this.delivery.ensureCreditNoteResendDrafts(invoice);
  }

  setResendEmail(change: AdminDocumentRecipientChange): void {
    this.delivery.setResendEmail(change);
  }

  setCreditNoteResendEmail(change: AdminDocumentRecipientChange): void {
    this.delivery.setCreditNoteResendEmail(change);
  }

  backfillInvoices(): Promise<void> {
    return this.delivery.backfillInvoices();
  }

  downloadInvoicePdf(invoice: AdminSponsorshipInvoiceRecord): Promise<void> {
    return this.delivery.downloadInvoicePdf(invoice);
  }

  downloadCreditNotePdf(
    creditNote: AdminSponsorshipCreditNoteRecord
  ): Promise<void> {
    return this.delivery.downloadCreditNotePdf(creditNote);
  }

  resendInvoice(invoice: AdminSponsorshipInvoiceRecord): Promise<void> {
    return this.delivery.resendInvoice(invoice);
  }

  verifyInvoiceReceipt(invoice: AdminSponsorshipInvoiceRecord): Promise<void> {
    return this.delivery.verifyInvoiceReceipt(invoice);
  }

  verifyCreditNoteReceipt(
    creditNote: AdminSponsorshipCreditNoteRecord
  ): Promise<void> {
    return this.delivery.verifyCreditNoteReceipt(creditNote);
  }

  resendCreditNote(
    creditNote: AdminSponsorshipCreditNoteRecord
  ): Promise<void> {
    return this.delivery.resendCreditNote(creditNote);
  }

  creditedTotal(invoice: AdminSponsorshipInvoiceRecord): number {
    return this.presentation.creditedTotal(invoice);
  }

  formatMoney(value: number, currency: string): string {
    return this.presentation.formatMoney(value, currency);
  }

  dateLabel(value: string | null): string {
    return this.presentation.dateLabel(value);
  }

  shortDateLabel(value: string | null): string {
    return this.presentation.shortDateLabel(value);
  }

  contactLabel(invoice: AdminSponsorshipInvoiceRecord): string {
    return this.presentation.contactLabel(invoice);
  }

  private messageFromError(error: unknown): string {
    return error instanceof Error
      ? error.message
      : this.i18n.t('admin.messages.operation_admin_impossible');
  }
}
