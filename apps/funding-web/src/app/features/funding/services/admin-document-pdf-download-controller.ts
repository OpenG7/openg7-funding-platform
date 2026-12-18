import { computed, signal } from '@angular/core';
import type {
  AdminSponsorshipCreditNoteRecord,
  AdminSponsorshipInvoiceRecord
} from '@openg7/funding-core';

import type { DocumentDownloadState } from '../pages/admin-invoices-page/admin-invoice.models.js';

import type { FundingAdminService } from './funding-admin.service.js';
import type { AdminDocumentDeliveryBrowser } from './admin-document-delivery-browser.js';

interface DocumentDownload {
  state: DocumentDownloadState;
  message: string;
}

interface AdminDocumentPdfDownloadPorts {
  readonly admin: Pick<
    FundingAdminService,
    'getSponsorshipInvoicePdf' | 'getSponsorshipCreditNotePdf'
  >;
  adminToken(): string;
  selectedInvoice(): AdminSponsorshipInvoiceRecord | null;
  browser(): AdminDocumentDeliveryBrowser | null;
  messageFromError(error: unknown): string;
  handleAccessError(error: unknown): boolean;
  isActive(scope: number): boolean;
  currentScope(): number;
}

/** Owns PDF retrieval, filename safety and browser download feedback. */
export class AdminDocumentPdfDownloadController {
  private readonly downloads = signal<
    Partial<Record<string, DocumentDownload>>
  >({});
  readonly invoiceState = computed(
    () =>
      this.downloads()[`invoice:${this.ports.selectedInvoice()?.id}`]?.state ??
      'idle'
  );
  readonly invoiceMessage = computed(
    () =>
      this.downloads()[`invoice:${this.ports.selectedInvoice()?.id}`]
        ?.message ?? ''
  );

  constructor(private readonly ports: AdminDocumentPdfDownloadPorts) {}

  resetScope(): void {
    this.downloads.set({});
  }

  creditNoteState(id: string): DocumentDownloadState {
    return this.downloads()[`credit-note:${id}`]?.state ?? 'idle';
  }

  creditNoteMessage(id: string): string {
    return this.downloads()[`credit-note:${id}`]?.message ?? '';
  }

  async downloadInvoice(invoice: AdminSponsorshipInvoiceRecord): Promise<void> {
    await this.downloadDocumentPdf(
      { kind: 'invoice', id: invoice.id, number: invoice.invoice_number },
      (token) => this.ports.admin.getSponsorshipInvoicePdf(token, invoice.id)
    );
  }

  async downloadCreditNote(
    creditNote: AdminSponsorshipCreditNoteRecord
  ): Promise<void> {
    await this.downloadDocumentPdf(
      {
        kind: 'credit-note',
        id: creditNote.id,
        number: creditNote.credit_note_number
      },
      (token) =>
        this.ports.admin.getSponsorshipCreditNotePdf(token, creditNote.id)
    );
  }

  private async downloadDocumentPdf(
    document: { kind: 'invoice' | 'credit-note'; id: string; number: string },
    load: (token: string) => Promise<Blob>
  ): Promise<void> {
    const browser = this.ports.browser();
    const token = this.ports.adminToken();
    const scope = this.ports.currentScope();
    const key = `${document.kind}:${document.id}`;
    if (
      !this.ports.isActive(scope) ||
      !browser ||
      !token ||
      this.downloads()[key]?.state === 'loading'
    )
      return;
    this.setDownload(key, { state: 'loading', message: '' });
    try {
      const blob = await load(token);
      if (!this.ports.isActive(scope)) return;
      browser.saveBlob(blob, this.pdfFilename(document.number));
      this.setDownload(key, { state: 'idle', message: '' });
    } catch (error) {
      if (!this.ports.isActive(scope)) return;
      if (this.ports.handleAccessError(error)) return;
      this.setDownload(key, {
        state: 'error',
        message: this.ports.messageFromError(error)
      });
    }
  }

  private setDownload(key: string, download: DocumentDownload): void {
    this.downloads.update((current) => ({ ...current, [key]: download }));
  }

  private pdfFilename(documentNumber: string): string {
    const safeDocumentNumber = documentNumber
      .replace(/[^A-Za-z0-9._-]+/gu, '-')
      .replace(/^-+|-+$/gu, '');
    return `openg7-${safeDocumentNumber || 'document'}.pdf`;
  }
}
