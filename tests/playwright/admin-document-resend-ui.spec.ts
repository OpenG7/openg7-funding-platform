import { readFile } from 'node:fs/promises';

import type { Download, Page } from '@playwright/test';
import type {
  AdminDocumentResendReceipt,
  AdminDocumentResendReceiptRequest,
  AdminSponsorshipInvoiceRecord
} from '@openg7/funding-core';

import { expect, test } from './support/test.js';
import { expectAdminPageFits } from './support/admin-design-review.js';
import {
  id,
  creditId,
  date,
  invoice,
  secondInvoice,
  twoInvoiceListing,
  seedSession
} from './support/admin-invoice-fixtures.js';

function recordDelivery(
  invoices: AdminSponsorshipInvoiceRecord[],
  payload: Record<string, unknown>,
  sent: boolean
): AdminSponsorshipInvoiceRecord[] {
  const status: Pick<
    AdminSponsorshipInvoiceRecord,
    'last_email_status' | 'last_email_recipient' | 'last_email_sent_at'
  > = {
    last_email_status: sent ? 'sent' : 'queued',
    last_email_recipient: String(payload['to']),
    last_email_sent_at: sent ? date : null
  };
  return invoices.map((candidate) => ({
    ...candidate,
    ...(candidate.id === payload['invoiceId'] ? status : {}),
    credit_notes: candidate.credit_notes.map((creditNote) =>
      creditNote.id === payload['creditNoteId']
        ? { ...creditNote, ...status }
        : creditNote
    )
  }));
}

type ReceiptStatus = Extract<
  AdminDocumentResendReceipt,
  { found: true }
>['deliveryStatus'];

async function documentReceiptFixtures(page: Page, language: string) {
  await page.addInitScript(seedSession, language);
  const calls: Record<string, unknown>[] = [];
  const reads: AdminDocumentResendReceiptRequest[] = [];
  const unexpectedWrites: string[] = [];
  const state = {
    outcome: 'queued' as ReceiptStatus | 'missing' | 'unavailable',
    latestStatus: null as ReceiptStatus | null,
    documents: structuredClone([invoice])
  };
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === 'POST' && url.pathname.endsWith('/resend')) {
      const payload = request.postDataJSON();
      calls.push(payload);
      state.documents = recordDelivery(state.documents, payload, false);
      return route.abort('failed');
    }
    if (request.method() !== 'GET') {
      unexpectedWrites.push(url.pathname);
      return route.fulfill({ status: 503, json: {} });
    }
    if (url.pathname.endsWith('/sponsorship-documents/resend-receipt')) {
      const input: AdminDocumentResendReceiptRequest = {
        requestId: url.searchParams.get('requestId')!,
        documentId: url.searchParams.get('documentId')!,
        documentKind: url.searchParams.get('documentKind') as
          'invoice' | 'credit_note'
      };
      reads.push(input);
      if (state.outcome === 'unavailable')
        return route.fulfill({
          status: 503,
          json: { code: 'DOCUMENT_RECEIPT_UNAVAILABLE' }
        });
      if (state.outcome === 'missing')
        return route.fulfill({ json: { ...input, found: false } });
      const status = state.latestStatus ?? state.outcome;
      state.documents = state.documents.map((candidate) => ({
        ...candidate,
        ...(candidate.id === input.documentId
          ? { last_email_status: status }
          : {}),
        credit_notes: candidate.credit_notes.map((credit) =>
          credit.id === input.documentId
            ? { ...credit, last_email_status: status }
            : credit
        )
      }));
      return route.fulfill({
        json: {
          ...input,
          found: true,
          messageId: `receipt-${input.documentId}`,
          acceptedAt: '2026-10-19T18:30:00.000Z',
          deliveryStatus: state.outcome,
          sentAt: state.outcome === 'sent' ? '2026-10-19T18:31:00.000Z' : null
        }
      });
    }
    if (url.pathname.endsWith('/sponsorship-invoices'))
      return route.fulfill({
        json: { ...twoInvoiceListing, invoices: state.documents }
      });
    return route.fulfill({ status: 503, json: {} });
  });
  return { calls, reads, state, unexpectedWrites };
}

function receiptControls(page: Page, english: boolean, credit = false) {
  const documentId = credit ? creditId : id;
  const panel = credit ? page.locator('[data-og7="credit-note"]') : page;
  return {
    documentId,
    recipient: panel.getByLabel(
      credit
        ? english
          ? 'Credit note recipient'
          : 'Destinataire avoir'
        : english
          ? 'Recipient'
          : 'Destinataire',
      { exact: true }
    ),
    send: panel.getByRole('button', {
      name: credit
        ? english
          ? 'Resend credit note'
          : 'Renvoyer avoir'
        : english
          ? 'Resend'
          : 'Renvoyer',
      exact: true
    }),
    check: page.locator(
      `[data-og7="document-receipt-check"][data-og7-id="${documentId}"]`
    ),
    messageLink: page.locator(
      `[data-og7="document-email-status"][data-og7-id="${documentId}"]`
    )
  };
}

async function loseDocumentResponse(
  page: Page,
  fixture: Awaited<ReturnType<typeof documentReceiptFixtures>>,
  controls: ReturnType<typeof receiptControls>
) {
  const before = fixture.calls.length;
  await controls.recipient.fill('corrected@example.test');
  await controls.send.click();
  await page.locator('[data-og7="confirm-action"]').click();
  await expect.poll(() => fixture.calls.length).toBe(before + 1);
  await expect(controls.check).toBeEnabled();
  await expect(controls.send).toBeDisabled();
  await expect(controls.recipient).toHaveAttribute('readonly', '');
}

async function checkReceiptWithKeyboard(
  page: Page,
  check: ReturnType<typeof receiptControls>['check'],
  english: boolean
) {
  await expect(check).toHaveText(
    english ? 'Check the existing request' : 'Vérifier la demande existante'
  );
  await check.focus();
  await expect(check).toBeFocused();
  const requested = page.waitForRequest(
    (request) =>
      request.method() === 'GET' &&
      new URL(request.url()).pathname.endsWith(
        '/sponsorship-documents/resend-receipt'
      )
  );
  await page.keyboard.press('Enter');
  await requested;
}

const storedDocumentRequests = (page: Page) =>
  page.evaluate(() =>
    Object.entries(sessionStorage)
      .filter(([key]) => key.startsWith('openg7-admin-document-resend:'))
      .map(([, requestId]) => requestId)
  );

for (const { language, width } of [
  { language: 'fr-CA', width: 390 },
  { language: 'en', width: 1536 }
]) {
  const english = language === 'en';
  test(`document receipt recovers queued invoice and sent credit note without another POST in ${language} at ${width}px`, async ({
    page
  }) => {
    await page.setViewportSize({ width, height: 950 });
    const fixture = await documentReceiptFixtures(page, language);
    await page.goto('/admin/fundraiser/invoices');
    for (const credit of [false, true]) {
      const controls = receiptControls(page, english, credit);
      fixture.state.outcome = credit ? 'sent' : 'queued';
      await loseDocumentResponse(page, fixture, controls);
      const submitted = fixture.calls.at(-1)!;
      await checkReceiptWithKeyboard(page, controls.check, english);
      await expect(controls.messageLink).toHaveAttribute(
        'href',
        `/admin/fundraiser/email-queue?messageId=receipt-${controls.documentId}`
      );
      await expect(controls.check).toHaveCount(0);
      await expect(controls.send).toBeEnabled();
      const read = fixture.reads.at(-1)!;
      expect(read).toEqual({
        requestId: submitted['requestId'],
        documentId: controls.documentId,
        documentKind: credit ? 'credit_note' : 'invoice'
      });
      await controls.messageLink.focus();
      await expect(controls.messageLink).toBeFocused();
    }
    expect(fixture.calls).toHaveLength(2);
    expect(fixture.reads).toHaveLength(2);
    expect(await storedDocumentRequests(page)).toEqual([]);
    expect(fixture.unexpectedWrites).toEqual([]);
    await expectAdminPageFits(page);
  });

  test(`document receipt absence and unavailability retain the uncertain request in ${language} at ${width}px`, async ({
    page
  }) => {
    await page.setViewportSize({ width, height: 950 });
    const fixture = await documentReceiptFixtures(page, language);
    await page.goto('/admin/fundraiser/invoices');
    const controls = receiptControls(page, english);
    await loseDocumentResponse(page, fixture, controls);
    const requestId = fixture.calls[0]['requestId'];
    for (const outcome of ['missing', 'unavailable'] as const) {
      fixture.state.outcome = outcome;
      await checkReceiptWithKeyboard(page, controls.check, english);
      await expect(
        page.getByText(
          outcome === 'missing'
            ? english
              ? 'No matching receipt is available. The outcome remains uncertain; the request stays blocked and no new email was sent.'
              : 'Aucun reçu correspondant n’est disponible. Le résultat reste incertain ; la demande reste bloquée et aucun nouvel envoi n’a été effectué.'
            : english
              ? 'The receipt could not be checked. The request stays blocked; retry the check before making another request.'
              : 'Le reçu n’a pas pu être vérifié. La demande reste bloquée ; réessayez la vérification avant toute nouvelle demande.',
          { exact: true }
        )
      ).toBeVisible();
      await expect(controls.check).toBeEnabled();
      await expect(controls.send).toBeDisabled();
      await expect(controls.recipient).toHaveAttribute('readonly', '');
      expect(await storedDocumentRequests(page)).toEqual([requestId]);
      await page.reload();
      await expect(controls.check).toBeEnabled();
      await expect(controls.send).toBeDisabled();
      await expect(controls.recipient).toHaveAttribute('readonly', '');
    }
    expect(fixture.reads.map((read) => read.requestId)).toEqual([
      requestId,
      requestId
    ]);
    expect(fixture.calls).toHaveLength(1);
    expect(fixture.unexpectedWrites).toEqual([]);
  });

  test(`document receipt sending and uncertainty keep the same UUID across reloads in ${language} at ${width}px`, async ({
    page
  }, testInfo) => {
    await page.setViewportSize({ width, height: 950 });
    const fixture = await documentReceiptFixtures(page, language);
    await page.goto('/admin/fundraiser/invoices');
    const controls = receiptControls(page, english);
    await loseDocumentResponse(page, fixture, controls);
    const requestId = fixture.calls[0]['requestId'];
    for (const outcome of ['sending', 'uncertain'] as const) {
      fixture.state.outcome = outcome;
      for (const reload of [false, true]) {
        if (reload) await page.reload();
        await expect(controls.check).toBeEnabled();
        await checkReceiptWithKeyboard(page, controls.check, english);
        await expect(controls.messageLink).toHaveAttribute(
          'href',
          `/admin/fundraiser/email-queue?messageId=receipt-${id}`
        );
        await expect(controls.check).toBeEnabled();
        await expect(controls.send).toBeDisabled();
        await expect(controls.recipient).toHaveAttribute('readonly', '');
        expect(await storedDocumentRequests(page)).toEqual([requestId]);
      }
    }
    expect(fixture.reads.map((read) => read.requestId)).toEqual(
      Array(4).fill(requestId)
    );
    expect(fixture.calls).toHaveLength(1);
    expect(fixture.unexpectedWrites).toEqual([]);
    await expectAdminPageFits(page);
    await controls.check.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: testInfo.outputPath(`document-receipt-${language}-${width}.png`),
      animations: 'disabled'
    });
  });

  test(`document receipt queued cannot unlock a newer uncertain delivery in ${language} at ${width}px`, async ({
    page
  }) => {
    await page.setViewportSize({ width, height: 950 });
    const fixture = await documentReceiptFixtures(page, language);
    await page.goto('/admin/fundraiser/invoices');
    const controls = receiptControls(page, english);
    await loseDocumentResponse(page, fixture, controls);
    fixture.state.latestStatus = 'uncertain';
    await checkReceiptWithKeyboard(page, controls.check, english);
    await expect(controls.messageLink).toHaveAttribute(
      'href',
      `/admin/fundraiser/email-queue?messageId=receipt-${id}`
    );
    await expect(controls.check).toHaveCount(0);
    await expect(controls.send).toBeDisabled();
    await expect(controls.recipient).toHaveAttribute('readonly', '');
    await page.reload();
    await expect(controls.send).toBeDisabled();
    await expect(controls.recipient).toHaveAttribute('readonly', '');
    expect(fixture.calls).toHaveLength(1);
    expect(fixture.reads).toHaveLength(1);
    expect(fixture.unexpectedWrites).toEqual([]);
  });
}

for (const language of ['fr-CA', 'en'])
  for (const width of [390, 1280]) {
    test(`document response loss blocks new requests and exposes reconciliation in ${language} at ${width}px`, async ({
      page
    }) => {
      const english = language === 'en';
      await page.setViewportSize({ width, height: 950 });
      await page.addInitScript(seedSession, language);
      const calls: Record<string, unknown>[] = [];
      await page.route('**/api/**', async (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/resend')) {
          calls.push(route.request().postDataJSON());
          return route.abort('failed');
        }
        if (path.endsWith('/sponsorship-invoices'))
          return route.fulfill({
            json: { ...twoInvoiceListing, invoices: [invoice] }
          });
        return route.fulfill({ status: 503, json: {} });
      });
      await page.goto('/admin/fundraiser/invoices');
      for (const kind of ['invoice', 'creditNote'] as const) {
        const docId = kind === 'invoice' ? id : creditId;
        const panel =
          kind === 'invoice' ? page : page.locator('[data-og7="credit-note"]');
        const label =
          kind === 'invoice'
            ? english
              ? 'Recipient'
              : 'Destinataire'
            : english
              ? 'Credit note recipient'
              : 'Destinataire avoir';
        const input = panel.getByLabel(label, { exact: true });
        const send = panel.getByRole('button', {
          name:
            kind === 'invoice'
              ? english
                ? 'Resend'
                : 'Renvoyer'
              : english
                ? 'Resend credit note'
                : 'Renvoyer avoir',
          exact: true
        });
        await input.fill('corrected@example.test');
        await send.focus();
        await page.keyboard.press('Enter');
        const dialog = page.getByRole('dialog');
        await expect(dialog).toContainText('corrected@example.test');
        const before = calls.length;
        await dialog
          .getByRole('button', {
            name: english ? 'Cancel' : 'Annuler',
            exact: true
          })
          .last()
          .click();
        await expect(send).toBeFocused();
        expect(calls).toHaveLength(before);
        await send.click();
        await page.locator('[data-og7="confirm-action"]').click();
        await expect.poll(() => calls.length).toBe(before + 1);
        await expect(send).toBeDisabled();
        await expect(input).toHaveAttribute('readonly', '');
        const link = page.locator(
          `[data-og7="document-email-reconcile"][data-og7-id="${docId}"]`
        );
        await expect(link).toHaveAttribute(
          'href',
          '/admin/fundraiser/email-queue'
        );
        await link.focus();
        await expect(link).toBeFocused();
        const persisted = await page.evaluate(() =>
          Object.entries(sessionStorage).filter(([key]) =>
            key.startsWith('openg7-admin-document-')
          )
        );
        expect(JSON.stringify(persisted)).not.toContain('@');
        await page.reload();
        await expect(send).toBeDisabled();
        await expect(input).toHaveAttribute('readonly', '');
        await expect(link).toBeVisible();
        expect(calls).toHaveLength(before + 1);
      }
    });

    test(`invoice resend stays with its document across selection in ${language} at ${width}px`, async ({
      page
    }) => {
      const english = language === 'en';
      await page.setViewportSize({ width, height: 950 });
      await page.addInitScript(seedSession, language);
      const calls: Record<string, unknown>[] = [];
      let release: ((failed: boolean) => void) | undefined;
      let listLoads = 0;
      let documents = [invoice, secondInvoice];
      const failure = 'Synthetic invoice A resend failure';
      await page.route('**/api/**', async (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/sponsorship-invoices/resend')) {
          const payload = route.request().postDataJSON();
          calls.push(payload);
          const failed = await new Promise<boolean>((resolve) => {
            release = resolve;
          });
          if (failed)
            return route.fulfill({ status: 503, json: { error: failure } });
          documents = recordDelivery(documents, payload, false);
          return route.fulfill({
            json: {
              queued: true,
              attempted: false,
              sent: false,
              messageId: 'message-fixture-a',
              invoice: {
                ...invoice,
                last_email_status: 'queued',
                last_email_recipient: payload.to,
                last_email_sent_at: null
              },
              error: null
            }
          });
        }
        if (path.endsWith('/sponsorship-invoices')) {
          listLoads++;
          return route.fulfill({
            json: { ...twoInvoiceListing, invoices: documents }
          });
        }
        return route.fulfill({ status: 503, json: {} });
      });
      await page.goto('/admin/fundraiser/invoices');
      const select = (number: string) =>
        page.getByRole('button', { name: new RegExp(`^${number}\\s`) }).click();
      const recipient = page.getByLabel(
        english ? 'Recipient' : 'Destinataire',
        {
          exact: true
        }
      );
      const send = page.getByRole('button', {
        name: english ? 'Resend' : 'Renvoyer',
        exact: true
      });
      const sending = page.getByRole('button', {
        name: english ? 'Sending…' : 'Envoi...',
        exact: true
      });
      const queuedMessage = english
        ? 'The invoice email is recorded in the queue. Check its delivery status.'
        : 'Le courriel de la facture est enregistré dans la file. Consultez son état de livraison.';
      const startResend = async () => {
        release = undefined;
        await send.click();
        await expect(page.getByRole('dialog')).toContainText(
          'corrected-a@example.test'
        );
        await page.locator('[data-og7="confirm-action"]').click();
        await expect.poll(() => release !== undefined).toBe(true);
      };
      await recipient.fill('corrected-a@example.test');
      await startResend();
      await select(secondInvoice.invoice_number);
      await expect(send).toBeEnabled();
      await recipient.fill('corrected-b@example.test');
      await select(invoice.invoice_number);
      await expect(sending).toBeDisabled();
      await expect(recipient).toHaveValue('corrected-a@example.test');
      const refresh = page.getByRole('button', {
        name: english ? 'Refresh' : 'Actualiser',
        exact: true
      });
      await refresh.click();
      await expect.poll(() => listLoads).toBe(2);
      await expect(refresh).toBeEnabled();
      await expect(sending).toBeDisabled();
      await expect(recipient).toHaveValue('corrected-a@example.test');
      await sending.dispatchEvent('click');
      await expect(page.getByRole('dialog')).toHaveCount(0);
      expect(calls).toHaveLength(1);
      await select(secondInvoice.invoice_number);
      await expect(recipient).toHaveValue('corrected-b@example.test');
      release!(false);
      await expect
        .poll(() =>
          page.evaluate(
            () =>
              Object.keys(sessionStorage).filter((key) =>
                key.startsWith('openg7-admin-document-resend:')
              ).length
          )
        )
        .toBe(0);
      await expect(page.getByText(queuedMessage, { exact: true })).toHaveCount(
        0
      );
      await expect(
        page.locator('[data-og7="document-email-status"]')
      ).toHaveCount(0);
      await select(invoice.invoice_number);
      await expect(
        page.getByText(queuedMessage, { exact: true })
      ).toBeVisible();
      await expect(
        page.locator(`[data-og7="document-email-status"][data-og7-id="${id}"]`)
      ).toHaveAttribute(
        'href',
        '/admin/fundraiser/email-queue?messageId=message-fixture-a'
      );
      await expect(recipient).toHaveValue('corrected-a@example.test');

      await startResend();
      await select(secondInvoice.invoice_number);
      const failedResponse = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname.endsWith(
            '/sponsorship-invoices/resend'
          ) && response.status() === 503
      );
      release!(true);
      await (await failedResponse).finished();
      await expect(send).toBeEnabled();
      await expect(page.getByText(failure, { exact: true })).toHaveCount(0);
      await select(invoice.invoice_number);
      await expect(
        page.locator('[data-og7="document-email-reconcile"]')
      ).toBeVisible();
      await expect(send).toBeDisabled();
      await expect(recipient).toHaveValue('corrected-a@example.test');
      await select(secondInvoice.invoice_number);
      await expect(page.getByText(failure, { exact: true })).toHaveCount(0);
      await expect(recipient).toHaveValue('corrected-b@example.test');
      await expect(
        page.locator('[data-og7="document-email-status"]')
      ).toHaveCount(0);
      await select(invoice.invoice_number);
      await expect(send).toBeDisabled();
      await expect(
        page.locator('[data-og7="document-email-reconcile"]')
      ).toBeVisible();
      await send.dispatchEvent('click');
      expect(calls).toHaveLength(2);
    });

    test(`document resend captures its recipient before confirmation across selection in ${language} at ${width}px`, async ({
      page
    }) => {
      const english = language === 'en';
      await page.setViewportSize({ width, height: 950 });
      await page.addInitScript(seedSession, language);
      const calls: Record<string, unknown>[] = [];
      let release: (() => void) | undefined;
      let documents = [invoice, secondInvoice];
      await page.route('**/api/**', async (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/resend')) {
          const payload = route.request().postDataJSON();
          calls.push(payload);
          await new Promise<void>((resolve) => {
            release = resolve;
          });
          documents = recordDelivery(documents, payload, false);
          const emailStatus = {
            last_email_status: 'queued',
            last_email_recipient: payload.to,
            last_email_sent_at: null
          };
          return route.fulfill({
            json: {
              queued: true,
              attempted: false,
              sent: false,
              messageId: `message-captured-${payload.confirmation}`,
              ...(payload.invoiceId
                ? { invoice: { ...invoice, ...emailStatus } }
                : {
                    creditNote: { ...invoice.credit_notes[0], ...emailStatus }
                  }),
              error: null
            }
          });
        }
        if (path.endsWith('/sponsorship-invoices'))
          return route.fulfill({
            json: { ...twoInvoiceListing, invoices: documents }
          });
        return route.fulfill({ status: 503, json: {} });
      });
      await page.goto('/admin/fundraiser/invoices');
      const select = (invoiceId: string) =>
        page.locator(
          `[data-og7="invoice-selection"][data-og7-id="${invoiceId}"]`
        );
      for (const kind of ['invoice', 'creditNote'] as const) {
        await select(id).focus();
        await page.keyboard.press('Enter');
        await expect(select(id)).toHaveAttribute('aria-pressed', 'true');
        await expect(select(secondInvoice.id)).toHaveAttribute(
          'aria-pressed',
          'false'
        );
        const docId = kind === 'invoice' ? id : creditId;
        const captured = `captured-${kind}@example.test`;
        const edited = `edited-${kind}@example.test`;
        const panel =
          kind === 'invoice' ? page : page.locator('[data-og7="credit-note"]');
        const recipient = panel.getByLabel(
          kind === 'invoice'
            ? english
              ? 'Recipient'
              : 'Destinataire'
            : english
              ? 'Credit note recipient'
              : 'Destinataire avoir',
          { exact: true }
        );
        await recipient.fill(captured);
        await panel
          .getByRole('button', {
            name:
              kind === 'invoice'
                ? english
                  ? 'Resend'
                  : 'Renvoyer'
                : english
                  ? 'Resend credit note'
                  : 'Renvoyer avoir',
            exact: true
          })
          .click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toContainText(captured);
        // Simulate page updates during the async confirmation boundary.
        await recipient.evaluate((element, email) => {
          (element as HTMLInputElement).value = email;
          element.dispatchEvent(new Event('input', { bubbles: true }));
        }, edited);
        await select(secondInvoice.id).dispatchEvent('click');
        await expect(dialog).toContainText(captured);
        release = undefined;
        await page.locator('[data-og7="confirm-action"]').click();
        await expect.poll(() => release !== undefined).toBe(true);
        expect(calls.at(-1)).toMatchObject({
          confirmation: docId,
          to: captured,
          [kind === 'invoice' ? 'invoiceId' : 'creditNoteId']: docId
        });
        await expect(
          page.getByLabel(english ? 'Recipient' : 'Destinataire', {
            exact: true
          })
        ).toHaveValue('other@example.test');
        const response = page.waitForResponse((candidate) =>
          new URL(candidate.url()).pathname.endsWith('/resend')
        );
        release!();
        await (await response).finished();
        await expect(
          page.locator('[data-og7="document-email-status"]')
        ).toHaveCount(0);
        await select(id).click();
        await expect(
          panel.locator(
            `[data-og7="document-email-status"][data-og7-id="${docId}"]`
          )
        ).toHaveAttribute(
          'href',
          `/admin/fundraiser/email-queue?messageId=message-captured-${docId}`
        );
        await expect(panel.getByText(captured, { exact: true })).toBeVisible();
        if (kind === 'invoice') await expect(recipient).toHaveValue(captured);
      }
      expect(calls).toHaveLength(2);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth)
      ).toBeLessThanOrEqual(width);
    });

    test(`confirmed backfill stays bounded to its target and reloads facts in ${language} at ${width}px`, async ({
      page
    }) => {
      const english = language === 'en';
      await page.setViewportSize({ width, height: 950 });
      await page.addInitScript(seedSession, language);
      const calls: Record<string, unknown>[] = [];
      let release: (() => void) | undefined;
      let listLoads = 0;
      await page.route('**/api/**', async (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/sponsorship-invoices/backfill')) {
          calls.push(route.request().postDataJSON());
          await new Promise<void>((resolve) => {
            release = resolve;
          });
          return route.fulfill({
            json: {
              data_source: 'database',
              eligible_count: 1,
              missing_count: 1,
              processed_count: 1,
              created_count: 1,
              skipped_count: 0,
              remaining_count: 0,
              failed_count: 0,
              invoiceIds: [id],
              invoices: [invoice],
              errors: [],
              last_updated_at: date
            }
          });
        }
        if (path.endsWith('/sponsorship-invoices')) {
          listLoads++;
          return route.fulfill({ json: twoInvoiceListing });
        }
        return route.fulfill({ status: 503, json: {} });
      });
      await page.goto(`/admin/fundraiser/invoices?contributionId=${id}`);
      const generate = page.getByRole('button', {
        name: english
          ? 'Generate invoice for this record'
          : 'Générer la facture de ce dossier',
        exact: true
      });
      await expect(generate).toBeEnabled();
      await generate.focus();
      await expect(generate).toBeFocused();
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog');
      await expect(dialog).toContainText(id);
      await expect(dialog).toContainText(
        english ? 'No email will be sent.' : 'Aucun courriel ne sera envoyé.'
      );
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(generate).toBeFocused();
      expect(calls).toHaveLength(0);
      await page.keyboard.press('Enter');
      await generate.dispatchEvent('click');
      expect(calls).toHaveLength(0);
      await page.locator('[data-og7="confirm-action"]').click();
      await expect.poll(() => calls.length).toBe(1);
      await expect(
        page.getByRole('button', {
          name: english ? 'Generating…' : 'Génération en cours…',
          exact: true
        })
      ).toBeDisabled();
      expect(calls[0]).toEqual({
        limit: 1,
        contributionId: id,
        confirmation: id
      });
      expect(
        await page.evaluate(() =>
          Object.keys(sessionStorage).filter((key) =>
            key.startsWith('openg7-admin-document-resend:')
          )
        )
      ).toEqual([]);
      release!();
      await expect.poll(() => listLoads).toBe(2);
      await expect(generate).toBeEnabled();
      await expect(
        page.getByText(
          english
            ? 'Generation complete: 1 invoice(s) created, 0 already present, 0 error(s).'
            : 'Backfill termine: 1 facture(s) creee(s), 0 deja presente(s), 0 erreur(s).',
          { exact: true }
        )
      ).toBeVisible();
    });

    test(`leaving the page suppresses late PDF and resend UI effects in ${language} at ${width}px`, async ({
      page
    }) => {
      const english = language === 'en';
      await page.setViewportSize({ width, height: 950 });
      await page.addInitScript(seedSession, language);
      let documents = [invoice, secondInvoice];
      const resendRequests: Record<string, unknown>[] = [];
      let releaseResend: (() => void) | undefined;
      let releasePdf: (() => void) | undefined;
      let listLoads = 0;
      await page.route('**/api/**', async (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/sponsorship-invoices/resend')) {
          const payload = route.request().postDataJSON();
          resendRequests.push(payload);
          if (resendRequests.length === 1)
            await new Promise<void>((resolve) => {
              releaseResend = resolve;
            });
          documents = recordDelivery(documents, payload, false);
          return route.fulfill({
            json: {
              ...documents[0],
              queued: true,
              sent: false,
              attempted: false,
              invoice: documents[0],
              messageId: 'message-after-navigation',
              error: null
            }
          });
        }
        if (path.endsWith('/sponsorship-invoices/pdf')) {
          await new Promise<void>((resolve) => {
            releasePdf = resolve;
          });
          return route.fulfill({
            contentType: 'application/pdf',
            body: '%PDF-1.4\nSynthetic late document\n%%EOF'
          });
        }
        if (path.endsWith('/sponsorship-invoices')) {
          listLoads++;
          return route.fulfill({
            json: { ...twoInvoiceListing, invoices: documents }
          });
        }
        return route.fulfill({ status: 503, json: {} });
      });
      await page.goto('/admin/fundraiser/invoices');
      await page
        .getByLabel(english ? 'Recipient' : 'Destinataire', { exact: true })
        .fill('late@example.test');
      await page
        .getByRole('button', {
          name: english ? 'Resend' : 'Renvoyer',
          exact: true
        })
        .click();
      await page.locator('[data-og7="confirm-action"]').click();
      await expect.poll(() => releaseResend !== undefined).toBe(true);
      const detail = page.getByRole('region', {
        name: english ? 'Invoice details' : 'Détail de la facture',
        exact: true
      });
      await detail
        .locator('header')
        .first()
        .getByRole('button', {
          name: english ? 'Download PDF' : 'Télécharger le PDF',
          exact: true
        })
        .click();
      await expect.poll(() => releasePdf !== undefined).toBe(true);
      await page
        .locator('a[href="/admin/fundraiser/assistant"]:visible')
        .first()
        .click();
      await expect(page).toHaveURL(/\/admin\/fundraiser\/assistant$/);
      await expect(page.locator('openg7-admin-invoices-page')).toHaveCount(0);
      const resendResponse = page.waitForResponse((response) =>
        new URL(response.url()).pathname.endsWith(
          '/sponsorship-invoices/resend'
        )
      );
      const pdfResponse = page.waitForResponse((response) =>
        new URL(response.url()).pathname.endsWith('/sponsorship-invoices/pdf')
      );
      const downloaded = page.waitForEvent('download', { timeout: 500 }).then(
        () => true,
        () => false
      );
      releaseResend!();
      releasePdf!();
      await (await resendResponse).finished();
      await (await pdfResponse).finished();
      expect(await downloaded).toBe(false);
      await expect
        .poll(() =>
          page.evaluate(
            () =>
              Object.keys(sessionStorage).filter((key) =>
                key.startsWith('openg7-admin-document-resend:')
              ).length
          )
        )
        .toBe(1);
      expect(listLoads).toBe(1);
      if (width < 861)
        await page
          .locator('button[aria-controls="admin-navigation-content"]')
          .click();
      await page
        .locator('a[href="/admin/fundraiser/invoices"]')
        .first()
        .click();
      await expect.poll(() => listLoads).toBe(2);
      await expect(
        page.getByText('late@example.test', { exact: true })
      ).toBeVisible();
      await expect(
        page.locator('[data-og7="document-email-status"]')
      ).toHaveCount(0);
      await expect(
        page.locator('[data-og7="document-email-reconcile"]')
      ).toBeVisible();
      expect(resendRequests).toHaveLength(1);
    });

    test(`document PDF stays with its document across selection in ${language} at ${width}px`, async ({
      page
    }) => {
      const english = language === 'en';
      await page.setViewportSize({ width, height: 950 });
      await page.addInitScript(seedSession, language);
      const calls: string[] = [];
      let release: ((failed: boolean) => void) | undefined;
      let failure = '';
      const pdf = (docId: string) =>
        `%PDF-1.4\nSynthetic document ${docId}\n%%EOF`;
      await page.route('**/api/**', async (route) => {
        const url = new URL(route.request().url());
        if (url.pathname.endsWith('/pdf')) {
          const docId =
            url.searchParams.get('invoiceId') ??
            url.searchParams.get('creditNoteId')!;
          calls.push(docId);
          if (docId !== secondInvoice.id) {
            const failed = await new Promise<boolean>((resolve) => {
              release = resolve;
            });
            if (failed)
              return route.fulfill({ status: 503, json: { error: failure } });
          }
          return route.fulfill({
            contentType: 'application/pdf',
            body: pdf(docId)
          });
        }
        if (url.pathname.endsWith('/sponsorship-invoices'))
          return route.fulfill({ json: twoInvoiceListing });
        return route.fulfill({ status: 503, json: {} });
      });
      await page.goto('/admin/fundraiser/invoices');
      const select = (number: string) =>
        page.getByRole('button', { name: new RegExp(`^${number}\\s`) }).click();
      const detail = page.getByRole('region', {
        name: english ? 'Invoice details' : 'Détail de la facture',
        exact: true
      });
      const invoiceHeader = detail.locator('header').first();
      const downloadName = english ? 'Download PDF' : 'Télécharger le PDF';
      const loadingName = english ? 'Preparing…' : 'Préparation…';
      const checkDownload = async (
        pending: Promise<Download>,
        docId: string,
        number: string
      ) => {
        const download = await pending;
        expect(download.suggestedFilename()).toBe(`openg7-${number}.pdf`);
        expect(await readFile((await download.path())!, 'utf8')).toBe(
          pdf(docId)
        );
      };
      for (const kind of ['invoice', 'creditNote'] as const) {
        const docId = kind === 'invoice' ? id : creditId;
        const number =
          kind === 'invoice' ? invoice.invoice_number : 'CN-SYNTHETIC';
        failure = `Synthetic PDF failure ${number}`;
        await select(invoice.invoice_number);
        const document =
          kind === 'invoice'
            ? invoiceHeader
            : detail.locator(
                `[data-og7="credit-note"][data-og7-id="${creditId}"]`
              );
        const download = document.getByRole('button', {
          name: downloadName,
          exact: true
        });
        const loading = document.getByRole('button', {
          name: loadingName,
          exact: true
        });
        release = undefined;
        await download.focus();
        await page.keyboard.press('Enter');
        await expect.poll(() => release !== undefined).toBe(true);
        await select(secondInvoice.invoice_number);
        const downloadB = invoiceHeader.getByRole('button', {
          name: downloadName,
          exact: true
        });
        await expect(downloadB).toBeEnabled();
        await select(invoice.invoice_number);
        await expect(loading).toBeDisabled();
        await loading.dispatchEvent('click');
        await select(secondInvoice.invoice_number);
        const downloadedB = page.waitForEvent('download');
        await downloadB.click();
        await checkDownload(
          downloadedB,
          secondInvoice.id,
          secondInvoice.invoice_number
        );
        expect(calls.filter((calledId) => calledId === docId)).toHaveLength(1);
        const failedResponse = page.waitForResponse(
          (response) =>
            new URL(response.url()).pathname.endsWith('/pdf') &&
            response.status() === 503
        );
        release!(true);
        await (await failedResponse).finished();
        await expect(downloadB).toBeEnabled();
        await expect(detail.getByText(failure, { exact: true })).toHaveCount(0);
        await select(invoice.invoice_number);
        await expect(
          document.getByText(failure, { exact: true })
        ).toBeVisible();
        release = undefined;
        await download.click();
        await expect.poll(() => release !== undefined).toBe(true);
        expect(calls.filter((calledId) => calledId === docId)).toHaveLength(2);
        const downloaded = page.waitForEvent('download');
        await select(secondInvoice.invoice_number);
        release!(false);
        await checkDownload(downloaded, docId, number);
        await expect(downloadB).toBeEnabled();
        await expect(detail.getByText(failure, { exact: true })).toHaveCount(0);
        await select(invoice.invoice_number);
        await expect(download).toBeEnabled();
        await expect(document.getByText(failure, { exact: true })).toHaveCount(
          0
        );
      }
    });
  }
