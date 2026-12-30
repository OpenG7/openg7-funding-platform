import type { Page } from '@playwright/test';

import { expect, test } from './support/test.js';
import {
  blockAdminReviewWrites,
  captureAdminDesign,
  expectAdminPageFits,
  prepareAdminDesignReview
} from './support/admin-design-review.js';
import {
  invoice,
  secondInvoice,
  twoInvoiceListing,
  seedSession
} from './support/admin-invoice-fixtures.js';

async function documentStyleFixtures(
  page: Page,
  language: string,
  theme: string
) {
  await page.addInitScript(seedSession, language);
  await page.addInitScript((theme) => {
    localStorage.setItem(
      'openg7.pilotage.appearance.v1',
      JSON.stringify({ theme, system: false, density: 'comfortable' })
    );
  }, theme);
  const writes: string[] = [];
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() !== 'GET') {
      writes.push(path);
      return route.fulfill({ status: 503, json: {} });
    }
    if (path.endsWith('/sponsorship-invoices'))
      return route.fulfill({
        json: {
          ...twoInvoiceListing,
          summary: { ...twoInvoiceListing.summary, failed_email_count: 1 },
          invoices: [
            {
              ...invoice,
              credit_notes: invoice.credit_notes.map((credit) => ({
                ...credit,
                last_email_status: 'queued'
              }))
            },
            { ...secondInvoice, last_email_status: 'failed' }
          ]
        }
      });
    return route.fulfill({ status: 503, json: {} });
  });
  return writes;
}

const documentPalettes = {
  mineral: {
    panel: 'rgb(255, 255, 255)',
    selected: 'rgb(237, 243, 250)',
    text: 'rgb(23, 43, 80)',
    success: 'rgb(35, 99, 66)',
    warning: 'rgb(128, 84, 17)',
    danger: 'rgb(165, 45, 62)'
  },
  night: {
    panel: 'rgb(20, 35, 56)',
    selected: 'rgb(36, 61, 83)',
    text: 'rgb(241, 245, 252)',
    success: 'rgb(161, 231, 177)',
    warning: 'rgb(255, 218, 133)',
    danger: 'rgb(255, 181, 188)'
  },
  graphite: {
    panel: 'rgb(37, 41, 47)',
    selected: 'rgb(56, 67, 79)',
    text: 'rgb(243, 244, 246)',
    success: 'rgb(167, 223, 188)',
    warning: 'rgb(245, 212, 148)',
    danger: 'rgb(255, 188, 201)'
  }
} as const;

for (const language of ['fr-CA', 'en'] as const)
  for (const width of [390, 1536]) {
    test(`invoice composition keeps document selection and amounts accessible in ${language} at ${width}px`, async ({
      page
    }, testInfo) => {
      await prepareAdminDesignReview(page);
      await documentStyleFixtures(page, language, 'mineral');
      const writes = await blockAdminReviewWrites(page);
      await page.setViewportSize({
        width,
        height: width === 1536 ? 864 : 1000
      });
      await page.goto('/admin/fundraiser/invoices');
      const summary = page.getByRole('region', {
        name: language === 'en' ? 'Invoice summary' : 'Résumé des factures',
        exact: true
      });
      const detail = page.getByRole('region', {
        name: language === 'en' ? 'Invoice details' : 'Détail de la facture',
        exact: true
      });
      const selections = page.locator('[data-og7="invoice-selection"]');
      await expect(selections).toHaveCount(2);
      await expect(summary.getByRole('article')).toHaveCount(5);
      await expect(detail).toContainText('INV-SYNTHETIC');
      await expect(detail).toContainText('CAD');
      await expect(
        detail.getByText(language === 'en' ? 'Tax' : 'Taxes', { exact: true })
      ).toBeVisible();
      await captureAdminDesign(page, testInfo, `invoices-${width}`);
      if (width === 1536) {
        for (const metric of await summary.getByRole('article').all())
          await expect(metric).toBeInViewport({ ratio: 1 });
        await expect(selections.first()).toBeInViewport({ ratio: 1 });
        await captureAdminDesign(page, testInfo, 'invoices-detail-1536', true);
      }
      await selections.last().focus();
      await page.keyboard.press('Enter');
      await expect(detail).toContainText('INV-SYNTHETIC-B');
      await expect(
        detail.getByText('TPS / TVQ', { exact: true })
      ).toBeVisible();
      const trail = detail.locator('[data-og7="invoice-trail"]');
      await expect(trail).toHaveAccessibleName(
        language === 'en'
          ? 'Related invoice records'
          : 'Pièces liées à la facture'
      );
      const payment = secondInvoice.contribution_id;
      const dossier = '/admin/fundraiser/sponsors?sponsorshipId=' + payment;
      expect(
        await trail
          .getByRole('link')
          .evaluateAll((links) =>
            links.map((link) => link.getAttribute('href'))
          )
      ).toEqual([
        '/admin/fundraiser/contributions?contributionId=' + payment,
        dossier + '&tab=publication#dossier-agreement',
        dossier + '&tab=publication#dossier-publication',
        dossier + '&tab=audit#dossier-audit'
      ]);
      await expect(selections.last()).toHaveAttribute('aria-pressed', 'true');
      await expect(selections.last()).toBeFocused();
      if (language === 'en') {
        await page.evaluate(() => {
          document.documentElement.style.fontSize = '200%';
        });
        await expectAdminPageFits(page);
        const recipient = detail.getByLabel('Recipient', { exact: true });
        await recipient.scrollIntoViewIfNeeded();
        await recipient.focus();
        await expect(recipient).toBeInViewport({ ratio: 1 });
        await expect(recipient).toHaveValue('other@example.test');
      }
      expect(writes).toEqual([]);
    });
  }

for (const { language, width, link } of [
  { language: 'fr-CA', width: 1536, link: 0 },
  { language: 'en', width: 390, link: 1 },
  { language: 'fr-CA', width: 390, link: 2 },
  { language: 'en', width: 1536, link: 3 }
]) {
  test(`invoice register restores filters and selection on browser return in ${language} at ${width}px`, async ({
    page
  }, testInfo) => {
    await prepareAdminDesignReview(page);
    const writes = await documentStyleFixtures(page, language, 'mineral');
    await page.setViewportSize({ width, height: width === 390 ? 1000 : 864 });
    await page.goto('/admin/fundraiser/invoices');
    const english = language === 'en';
    const search = page.getByRole('searchbox', {
      name: english ? 'Search invoices' : 'Rechercher une facture'
    });
    const filter = page.getByRole('combobox', {
      name: english ? 'Filter invoices' : 'Filtrer les factures'
    });
    const rows = page.locator('[data-og7="invoice-selection"]');
    const trail = page.locator('[data-og7="invoice-trail"]');
    const summary = page.getByRole('region', {
      name: english ? 'Invoice summary' : 'Résumé des factures',
      exact: true
    });
    await expect(rows).toHaveCount(2);
    const totals = await summary.innerText();
    await filter.selectOption('credit');
    await search.fill('cn-synthetic');
    await expect(rows).toHaveCount(1);
    await expect(rows).toHaveAttribute('aria-pressed', 'true');
    await filter.selectOption('failed');
    await expect(rows).toHaveCount(0);
    await expect(trail).toHaveCount(0);
    await expect(
      page.getByText(
        english
          ? 'No invoices match these criteria.'
          : 'Aucune facture ne correspond à ces critères.'
      )
    ).toBeVisible();
    await search.fill('OG7-SYNTHETIC-B');
    await expect(rows).toHaveCount(1);
    await expect(rows).toHaveAttribute('aria-pressed', 'false');
    await expect(trail).toHaveCount(0);
    const query = 'synthetique B';
    await search.fill(query);
    await rows.press('Enter');
    await expect(rows).toHaveAttribute('aria-pressed', 'true');
    expect(await summary.innerText()).toBe(totals);
    await captureAdminDesign(
      page,
      testInfo,
      `invoices-filtered-${width}`,
      true
    );
    await trail.getByRole('link').nth(link).click();
    await expect(page).toHaveURL(
      link === 0 ? /\/contributions\?/ : /\/sponsors\?/
    );
    await expect(trail).toHaveCount(0);
    expect(
      await page.evaluate(
        (term) =>
          [location.href, history.state, sessionStorage, localStorage].some(
            (value) => JSON.stringify(value)?.includes(term)
          ),
        query
      )
    ).toBe(false);
    await page.goBack();
    await expect(search).toHaveValue(query);
    await expect(filter).toHaveValue('failed');
    await expect(rows).toHaveCount(1);
    await expect(rows).toHaveAttribute('aria-pressed', 'true');
    await expect(rows).toBeFocused();
    await expect(
      page.getByRole('heading', {
        name: secondInvoice.invoice_number,
        exact: true
      })
    ).toBeVisible();
    await page
      .getByRole('button', {
        name: english ? 'Reset' : 'Réinitialiser',
        exact: true
      })
      .click();
    await expect(search).toBeFocused();
    await expect(rows).toHaveCount(2);
    await expect(rows.last()).toHaveAttribute('aria-pressed', 'true');
    await expectAdminPageFits(page);
    expect(writes).toEqual([]);
  });
}

for (const outcome of ['missing', 'reassigned', 'forbidden'] as const) {
  test(`invoice register does not substitute a document on return when ${outcome}`, async ({
    page
  }) => {
    const writes = await documentStyleFixtures(page, 'en', 'mineral');
    await page.goto('/admin/fundraiser/invoices');
    const rows = page.locator('[data-og7="invoice-selection"]');
    await expect(rows).toHaveCount(2);
    await rows.last().click();
    const trail = page.locator('[data-og7="invoice-trail"]');
    await trail.getByRole('link').first().click();
    await expect(page).toHaveURL(/\/contributions\?/);
    await expect(trail).toHaveCount(0);
    await page.route('**/api/**/sponsorship-invoices*', (route) => {
      if (outcome === 'forbidden')
        return route.fulfill({ status: 403, json: {} });
      const invoices =
        outcome === 'missing'
          ? [invoice]
          : [
              invoice,
              { ...secondInvoice, contribution_id: invoice.contribution_id }
            ];
      return route.fulfill({ json: { ...twoInvoiceListing, invoices } });
    });
    await page.goBack();
    if (outcome === 'forbidden') {
      await expect(
        page.getByText(/your account can no longer view this data/i)
      ).toBeVisible();
      await expect(rows).toHaveCount(0);
    } else {
      await expect(
        page.locator('[data-og7="invoice-unavailable"]')
      ).toBeVisible();
      await expect(rows.first()).toHaveAttribute('aria-pressed', 'false');
      await expect(rows.last()).toHaveAttribute('aria-pressed', 'false');
    }
    await expect(trail).toHaveCount(0);
    await expect(page.locator('openg7-admin-document-delivery')).toHaveCount(0);
    expect(writes).toEqual([]);
  });
}

for (const theme of ['mineral', 'night', 'graphite'] as const) {
  for (const { language, width } of [
    { language: 'fr-CA', width: 390 },
    { language: 'en', width: 1280 }
  ]) {
    test(`invoice and credit-note surfaces keep delivery states readable with ${theme} in ${language} at ${width}px`, async ({
      page
    }) => {
      const palette = documentPalettes[theme];
      const english = language === 'en';
      await page.setViewportSize({ width, height: 950 });
      const writes = await documentStyleFixtures(page, language, theme);
      await page.goto('/admin/fundraiser/invoices');
      const summary = page.getByRole('region', {
        name: english ? 'Invoice summary' : 'Résumé des factures',
        exact: true
      });
      const detail = page.getByRole('region', {
        name: english ? 'Invoice details' : 'Détail de la facture',
        exact: true
      });
      const selections = page.locator('[data-og7="invoice-selection"]');
      await expect(selections).toHaveCount(2);
      await expect(summary.getByRole('article')).toHaveCount(5);
      await expect(detail).toHaveCSS('background-color', palette.panel);
      await expect(summary).toHaveCSS('background-color', palette.panel);
      await expect(selections.first()).toHaveCSS(
        'background-color',
        palette.selected
      );
      await expect(selections.first()).toHaveCSS('color', palette.text);
      const invoiceEmail = selections
        .first()
        .locator('openg7-admin-document-email-status span');
      const otherInvoiceEmail = selections
        .last()
        .locator('openg7-admin-document-email-status span');
      const creditNote = page.locator('[data-og7="credit-note"]');
      const creditEmail = creditNote.locator(
        'openg7-admin-document-email-status span'
      );
      await expect(invoiceEmail).toHaveText(
        english ? 'Email · Sent' : 'Courriel · Envoye'
      );
      await expect(otherInvoiceEmail).toHaveText(
        english ? 'Email · Failed' : 'Courriel · Echec'
      );
      await expect(creditEmail).toHaveText(
        english ? 'Email · Queued' : 'Courriel · En file'
      );
      await expect(invoiceEmail).toHaveCSS('color', palette.success);
      await expect(otherInvoiceEmail).toHaveCSS('color', palette.danger);
      await expect(creditEmail).toHaveCSS('color', palette.warning);
      await expect(detail).toContainText('INV-SYNTHETIC');
      await expect(creditNote).toContainText('CN-SYNTHETIC');

      const recipient = page.getByLabel(
        english ? 'Recipient' : 'Destinataire',
        {
          exact: true
        }
      );
      await expect(recipient).toHaveValue('original@example.test');
      await expect(recipient).toHaveCSS('background-color', palette.panel);
      await expect(recipient).toHaveCSS('color', palette.text);
      const bounds = await recipient.boundingBox();
      expect(bounds).not.toBeNull();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);

      const resend = detail.getByRole('button', {
        name: english ? 'Resend' : 'Renvoyer',
        exact: true
      });
      await resend.focus();
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog');
      await expect(dialog).toContainText('INV-SYNTHETIC');
      await dialog
        .getByRole('button', {
          name: english ? 'Cancel' : 'Annuler',
          exact: true
        })
        .last()
        .click();
      await expect(resend).toBeFocused();
      expect(writes).toEqual([]);
    });
  }
}

test('invoice identities, summary and delivery controls fit resized viewports with accessible document selection', async ({
  page
}) => {
  await documentStyleFixtures(page, 'fr-CA', 'mineral');
  await page.goto('/admin/fundraiser/invoices');
  const summary = page.getByRole('region', {
    name: 'Résumé des factures',
    exact: true
  });
  const board = page.getByRole('region', {
    name: 'Registre des factures',
    exact: true
  });
  const identity = page.getByRole('region', {
    name: 'Identification de la facture',
    exact: true
  });
  const selected = page.locator('[data-og7="invoice-selection"]').first();
  await expect(selected).toHaveAttribute('aria-pressed', 'true');
  for (const width of [
    390, 619, 620, 621, 859, 860, 861, 1079, 1080, 1081, 1536
  ]) {
    await page.setViewportSize({ width, height: 950 });
    await expect(summary.getByRole('article')).toHaveCount(5);
    await expect(selected).toHaveAttribute('aria-pressed', 'true');
    for (const surface of [board, identity, selected]) {
      const bounds = (await surface.boundingBox())!;
      expect(bounds.x).toBeGreaterThanOrEqual(-1);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(width + 1);
    }
    await expect(selected).toContainText('INV-SYNTHETIC');
    const recipient = page.getByLabel('Destinataire', { exact: true });
    expect((await recipient.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1
      )
    ).toBe(true);
  }
});
