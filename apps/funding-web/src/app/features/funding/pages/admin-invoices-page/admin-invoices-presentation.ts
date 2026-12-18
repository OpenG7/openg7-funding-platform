import type {
  AdminSponsorshipCreditNoteRecord,
  AdminSponsorshipInvoiceRecord
} from '@openg7/funding-core';

import type {
  AdminInvoiceDetailView,
  AdminInvoiceListRow,
  DocumentDownloadState,
  DocumentResendState
} from './admin-invoice.models.js';

interface InvoiceDeliveryPresentationPorts {
  invoicePdfState(): DocumentDownloadState;
  invoicePdfMessage(): string;
  resendState(): DocumentResendState;
  resendMessage(): string;
  resendEmail(): string;
  resendMessageIds(): Readonly<Record<string, string>>;
  canVerifyReceipt(id: string): boolean;
  checkingReceipt(id: string): boolean;
  creditNotePdfStateFor(id: string): DocumentDownloadState;
  creditNotePdfMessageFor(id: string): string;
  creditNoteResendEmail(creditNote: AdminSponsorshipCreditNoteRecord): string;
  creditNoteResendStateFor(id: string): DocumentResendState;
  creditNoteResendMessageFor(id: string): string;
}

export interface AdminInvoicesPresentationPorts {
  language(): string;
  translate(key: string): string;
  readonly delivery: InvoiceDeliveryPresentationPorts;
}

/** Invoice and credit note labels and view models for the routed invoice page. */
export class AdminInvoicesPresentation {
  constructor(private readonly ports: AdminInvoicesPresentationPorts) {}

  listRows(
    invoices: readonly AdminSponsorshipInvoiceRecord[]
  ): readonly AdminInvoiceListRow[] {
    return invoices.map((invoice) => ({
      invoice,
      dateLabel: this.dateLabel(invoice.paid_at || invoice.issued_at),
      totalLabel: this.formatMoney(invoice.total, invoice.currency)
    }));
  }

  detailView(
    invoice: AdminSponsorshipInvoiceRecord | null
  ): AdminInvoiceDetailView | null {
    if (!invoice) return null;
    const delivery = this.ports.delivery;
    return {
      invoice,
      totalLabel: this.formatMoney(invoice.total, invoice.currency),
      subtotalLabel: this.formatMoney(invoice.subtotal, invoice.currency),
      taxLabel: this.formatMoney(invoice.tax, invoice.currency),
      creditedTotalLabel: this.formatMoney(
        this.creditedTotal(invoice),
        invoice.currency
      ),
      paidAtLabel: this.dateLabel(invoice.paid_at),
      issuedAtLabel: this.dateLabel(invoice.issued_at),
      lastEmailSentAtLabel: this.dateLabel(invoice.last_email_sent_at),
      contactLabel: this.contactLabel(invoice),
      lineItems: invoice.line_items.map((line) => ({
        line,
        unitAmountLabel: this.formatMoney(line.unit_amount, invoice.currency),
        totalLabel: this.formatMoney(line.total, invoice.currency)
      })),
      creditNotes: invoice.credit_notes.map((creditNote) => ({
        record: creditNote,
        totalLabel: this.formatMoney(creditNote.total, creditNote.currency),
        issuedAtLabel: this.dateLabel(creditNote.issued_at),
        lastEmailSentAtLabel: this.dateLabel(creditNote.last_email_sent_at),
        download: {
          state: delivery.creditNotePdfStateFor(creditNote.id),
          message: delivery.creditNotePdfMessageFor(creditNote.id)
        },
        delivery: {
          id: creditNote.id,
          serverStatus: creditNote.last_email_status,
          canVerifyReceipt: delivery.canVerifyReceipt(creditNote.id),
          checkingReceipt: delivery.checkingReceipt(creditNote.id),
          email: delivery.creditNoteResendEmail(creditNote),
          state: delivery.creditNoteResendStateFor(creditNote.id),
          message: delivery.creditNoteResendMessageFor(creditNote.id),
          messageId: delivery.resendMessageIds()[creditNote.id] ?? null
        }
      })),
      download: {
        state: delivery.invoicePdfState(),
        message: delivery.invoicePdfMessage()
      },
      delivery: {
        id: invoice.id,
        serverStatus: invoice.last_email_status,
        canVerifyReceipt: delivery.canVerifyReceipt(invoice.id),
        checkingReceipt: delivery.checkingReceipt(invoice.id),
        email: delivery.resendEmail(),
        state: delivery.resendState(),
        message: delivery.resendMessage(),
        messageId: delivery.resendMessageIds()[invoice.id] ?? null
      }
    };
  }

  creditedTotal(invoice: AdminSponsorshipInvoiceRecord): number {
    return invoice.credit_notes.reduce(
      (total, creditNote) => total + creditNote.total,
      0
    );
  }

  formatMoney(value: number, currency: string): string {
    return new Intl.NumberFormat(this.ports.language(), {
      style: 'currency',
      currency: currency || 'CAD'
    }).format(value);
  }

  dateLabel(value: string | null): string {
    if (!value) return this.ports.translate('admin.legacy.absent');
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat(this.ports.language(), {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(date);
  }

  shortDateLabel(value: string | null): string {
    if (!value) return this.ports.translate('admin.legacy.absent');
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat(this.ports.language(), {
      dateStyle: 'medium'
    }).format(date);
  }

  contactLabel(invoice: AdminSponsorshipInvoiceRecord): string {
    return invoice.sponsor_contact_name || invoice.sponsor_name;
  }
}
