import { signal } from '@angular/core';
import { SPONSORSHIP_INVOICE_BACKFILL_CONFIRMATION } from '@openg7/funding-core';
import type { AdminSponsorshipInvoiceBackfillResult } from '@openg7/funding-core';

import type { FundingAdminService } from './funding-admin.service.js';
import type { AdminDocumentDeliveryBrowser } from './admin-document-delivery-browser.js';

export type InvoiceBackfillState = 'idle' | 'sending' | 'done' | 'error';

type Translate = (
  key: string,
  params?: Record<string, string | number>
) => string;

interface InvoiceBackfillPorts {
  readonly admin: Pick<FundingAdminService, 'backfillSponsorshipInvoices'>;
  adminToken(): string;
  canBackfill(): boolean;
  contributionId(): string | undefined;
  refreshInvoices(): Promise<void>;
  confirm(message: string): Promise<boolean>;
  t: Translate;
  browser(): AdminDocumentDeliveryBrowser | null;
  messageFromError(error: unknown): string;
}

interface InvoiceBackfillLifecycle {
  currentScope(): number;
  isActive(scope: number): boolean;
  handleAccessError(error: unknown): boolean;
}

/** Owns the confirmed invoice backfill command within the document page lifecycle. */
export class AdminInvoiceBackfillController {
  readonly state = signal<InvoiceBackfillState>('idle');
  readonly message = signal('');
  private pending = false;

  constructor(
    private readonly ports: InvoiceBackfillPorts,
    private readonly lifecycle: InvoiceBackfillLifecycle
  ) {}

  resetScope(): void {
    this.state.set('idle');
    this.message.set('');
  }

  async run(): Promise<void> {
    const scope = this.lifecycle.currentScope();
    if (!this.canBackfill(scope) || !this.ports.browser() || this.pending)
      return;
    const contributionId = this.ports.contributionId();
    this.pending = true;
    try {
      const confirmed = await this.ports.confirm(
        this.ports
          .t(
            contributionId
              ? 'admin.attention.confirmInvoice'
              : 'admin.confirmation.backfill'
          )
          .replace('{{id}}', contributionId ?? '')
      );
      if (!confirmed || !this.canBackfill(scope)) return;
      this.state.set('sending');
      this.message.set('');
      const result = await this.ports.admin.backfillSponsorshipInvoices(
        this.ports.adminToken(),
        {
          limit: contributionId ? 1 : 250,
          contributionId,
          confirmation:
            contributionId ?? SPONSORSHIP_INVOICE_BACKFILL_CONFIRMATION
        }
      );
      if (!this.lifecycle.isActive(scope)) return;
      this.state.set(result.failed_count > 0 ? 'error' : 'done');
      this.message.set(this.resultMessage(result));
      await this.ports.refreshInvoices();
    } catch (error) {
      if (!this.lifecycle.isActive(scope)) return;
      if (this.lifecycle.handleAccessError(error)) return;
      this.state.set('error');
      this.message.set(this.ports.messageFromError(error));
    } finally {
      this.pending = false;
    }
  }

  private canBackfill(scope: number): boolean {
    return (
      this.lifecycle.isActive(scope) &&
      this.ports.canBackfill() &&
      Boolean(this.ports.adminToken())
    );
  }

  private resultMessage(result: AdminSponsorshipInvoiceBackfillResult): string {
    if (result.eligible_count === 0)
      return this.ports.t(
        'admin.messages.aucune_commandite_payee_admissible_a_facturer'
      );
    if (result.missing_count === 0)
      return this.ports.t(
        'admin.messages.backfill_termine_aucune_facture_manquante_p0_deja_presente_s',
        { p0: result.skipped_count }
      );
    const remaining =
      result.remaining_count > 0
        ? this.ports.t('admin.messages.p0_restante_s_relancez_le_backfill', {
            p0: result.remaining_count
          })
        : '';
    return this.ports.t(
      'admin.messages.backfill_termine_p0_facture_s_creee_s_p1_deja_presente_s_p2_erreur_s_p3',
      {
        p0: result.created_count,
        p1: result.skipped_count,
        p2: result.failed_count,
        p3: remaining
      }
    );
  }
}
