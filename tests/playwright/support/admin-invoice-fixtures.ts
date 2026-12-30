import type { AdminSponsorshipInvoiceRecord } from '@openg7/funding-core';
import type { Page } from '@playwright/test';

import { expect } from './test.js';
import { blockAdminReviewWrites } from './admin-design-review.js';

export const id = '10000000-0000-4000-8000-000000000711';
export const creditId = '10000000-0000-4000-8000-000000000712';
export const date = '2026-09-23T12:00:00Z';
const shared = {
  contribution_id: id,
  public_reference: 'OG7-SYNTHETIC',
  stripe_payment_intent_id: null,
  issued_at: date,
  currency: 'CAD',
  subtotal: 500,
  tax: 0,
  total: 500,
  tax_label: '',
  issuer_name: 'OpenG7',
  issuer_email: null,
  issuer_address: null,
  issuer_tax_id: null,
  sponsor_name: 'Entreprise synthétique',
  sponsor_contact_name: 'Contact synthétique',
  sponsor_contact_email: 'original@example.test',
  sponsor_website_url: null,
  line_items: [
    { description: 'Commandite', quantity: 1, unit_amount: 500, total: 500 }
  ],
  notes: null,
  last_email_status: 'sent',
  last_email_recipient: 'original@example.test',
  last_email_sent_at: date,
  last_email_error: null
};
export const invoice: AdminSponsorshipInvoiceRecord = {
  ...shared,
  id,
  invoice_number: 'INV-SYNTHETIC',
  stripe_session_id: 'cs_test_document',
  paid_at: date,
  credit_notes: [
    {
      ...shared,
      id: creditId,
      invoice_id: id,
      invoice_number: 'INV-SYNTHETIC',
      credit_note_number: 'CN-SYNTHETIC',
      stripe_refund_id: 're_test_document'
    }
  ]
};
export const secondInvoice: AdminSponsorshipInvoiceRecord = {
  ...invoice,
  id: '10000000-0000-4000-8000-000000000713',
  contribution_id: '10000000-0000-4000-8000-000000000714',
  public_reference: 'OG7-SYNTHETIC-B',
  invoice_number: 'INV-SYNTHETIC-B',
  tax_label: 'TPS / TVQ',
  stripe_session_id: 'cs_test_document_b',
  sponsor_name: 'Entreprise synthétique B',
  sponsor_contact_email: 'other@example.test',
  last_email_recipient: 'other@example.test',
  credit_notes: []
};
export const twoInvoiceListing = {
  data_source: 'database',
  invoices: [invoice, secondInvoice],
  last_updated_at: date,
  summary: {
    total_count: 2,
    total_amount: 1000,
    credit_note_count: 1,
    total_credited: 500,
    failed_email_count: 0,
    currency: 'CAD'
  }
};

export function seedSession(language: string): void {
  localStorage.setItem('openg7.language', language);
  sessionStorage.setItem(
    'openg7-admin-session-token',
    'openg7-admin-session.document-fixture'
  );
  sessionStorage.setItem(
    'openg7-admin-session-expires-at',
    '2099-01-01T00:00:00Z'
  );
}

/** Use the destination suite's own API responses for the linked record. */
export async function checkInvoiceLink(
  page: Page,
  contributionId: string,
  href: string,
  inspectRecord: () => Promise<void>
): Promise<void> {
  await page.route('**/api/**/sponsorship-invoices', (route) =>
    route.fulfill({
      json: {
        ...twoInvoiceListing,
        invoices: [
          invoice,
          { ...secondInvoice, contribution_id: contributionId }
        ]
      }
    })
  );
  const writes = await blockAdminReviewWrites(page);
  await page.goto('/admin/fundraiser/invoices');
  const row = page.locator(
    `[data-og7="invoice-selection"][data-og7-id="${secondInvoice.id}"]`
  );
  await row.click();
  await page.locator(`[data-og7="invoice-trail"] a[href="${href}"]`).click();
  await inspectRecord();
  await page.goBack();
  await expect(row).toHaveAttribute('aria-pressed', 'true');
  await expect(row).toBeFocused();
  expect(writes).toEqual([]);
}
