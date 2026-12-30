import type { Router } from '@angular/router';
import type { AdminSponsorshipInvoiceRecord } from '@openg7/funding-core';

export interface InvoiceSelection {
  readonly id: string;
  readonly contributionId: string;
}

export type InvoiceFilter = 'all' | 'credit' | 'failed';

function normalize(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

export function filterInvoices(
  invoices: readonly AdminSponsorshipInvoiceRecord[],
  search: string,
  filter: InvoiceFilter
): readonly AdminSponsorshipInvoiceRecord[] {
  const query = normalize(search);
  if (!query && filter === 'all') return invoices;
  return invoices.filter((invoice) => {
    if (filter === 'credit' && !invoice.credit_notes.length) return false;
    if (filter === 'failed' && invoice.last_email_status !== 'failed')
      return false;
    return (
      !query ||
      [
        invoice.invoice_number,
        invoice.sponsor_name,
        invoice.public_reference,
        ...invoice.credit_notes.map((note) => note.credit_note_number)
      ].some((value) => value && normalize(value).includes(query))
    );
  });
}

// RouterLink.info lives only on the Angular navigation, never in history.state.
export class InvoiceTrail {
  constructor(
    readonly origin: string,
    readonly revision: number,
    readonly selection: InvoiceSelection,
    readonly search: string,
    readonly filter: InvoiceFilter
  ) {}

  static returning(router: Router, revision: number): InvoiceTrail | null {
    const navigation = router.currentNavigation();
    const trail = navigation?.previousNavigation?.extras.info;
    return navigation?.trigger === 'popstate' &&
      navigation.finalUrl &&
      trail instanceof InvoiceTrail &&
      trail.revision === revision &&
      trail.origin === router.serializeUrl(navigation.finalUrl)
      ? trail
      : null;
  }
}
