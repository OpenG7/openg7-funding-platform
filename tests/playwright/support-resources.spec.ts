import { expect, test } from './support/test.js';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) =>
    route.fulfill({ status: 503, json: {} })
  );
});

for (const prefix of ['', '/en']) {
  const english = prefix === '/en';
  const locale = english ? 'en' : 'fr-CA';

  test(`public resources filter locally and open the current policy section in ${locale}`, async ({
    page
  }) => {
    const adminRequests: string[] = [];
    page.on('request', (request) => {
      const path = new URL(request.url()).pathname;
      if (path.startsWith('/api/admin/')) adminRequests.push(path);
    });
    await page.goto(prefix + '/support', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#followup-recovery-email')).toBeEditable();
    const index = page.locator('[data-og7="resource-index"]');
    const links = index.getByRole('link');
    await page
      .locator('[data-og7="support-resources-shortcut"]')
      .press('Enter');
    await expect(page.locator('#resources-title')).toBeFocused();
    const toggle = index.locator('summary');
    await expect(links).toHaveCount(0);
    await toggle.press('Enter');
    await expect(links).toHaveCount(8);
    await expect(index).not.toContainText('funding.resources');
    expect(
      await links.evaluateAll((items) =>
        items.map((el) => el.getAttribute('href'))
      )
    ).toEqual(
      [
        '/support#contribution-help',
        '/support#sponsorship-help',
        '/fonds-des-batisseurs/a-propos',
        '/fonds-des-batisseurs/transparence',
        '/politique-utilisation-remboursement',
        '/politique-utilisation-remboursement#privacy',
        '/politique-utilisation-remboursement#sponsorships',
        '/support#contact-help'
      ].map((path) => prefix + path)
    );
    const search = index.getByRole('searchbox');
    await toggle.press('Enter');
    await expect(links).toHaveCount(0);
    await search.fill('No-such-document-fixture');
    await expect(links).toHaveCount(0);
    await index.getByRole('button').click();
    await expect(search).toBeFocused();
    await expect(search).toHaveValue('');
    await expect(toggle).toBeVisible();
    await search.fill(english ? 'PRIVACY' : 'confidentialite');
    await expect(links).toHaveCount(1);
    await expect(page).toHaveURL(prefix + '/support#resources');
    await links.first().press('Enter');
    await expect(page).toHaveURL(
      prefix + '/politique-utilisation-remboursement#privacy'
    );
    await expect(page.locator('#privacy')).toBeInViewport();
    await expect(page.locator('[data-og7="admin-layout"]')).toHaveCount(0);
    expect(adminRequests).toEqual([]);
  });

  test(`public resources move keyboard focus into each support section in ${locale}`, async ({
    page
  }) => {
    await page.goto(prefix + '/support', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#followup-recovery-email')).toBeEditable();
    const index = page.locator('[data-og7="resource-index"]');
    await index.locator('summary').press('Enter');
    for (const [id, fragment, target] of [
      ['contribution', 'contribution-help', 'reference-lookup-input'],
      ['followup', 'sponsorship-help', 'sponsorship-help-title'],
      ['contact', 'contact-help', 'contact-help']
    ] as const) {
      await index.locator(`[data-og7-id="${id}"]`).press('Enter');
      await expect(page).toHaveURL(prefix + '/support#' + fragment);
      await expect(page.locator('#' + target)).toBeFocused();
      await page.keyboard.press('Tab');
      // WebKit can skip links when tabbing. The first FAQ follows the contact links.
      const next =
        id === 'contact'
          ? '#contact-help a[href^="mailto:"]:focus, [data-og7="support-faq"] details:first-of-type > summary:focus'
          : '#' + fragment + ' :focus';
      await expect(page.locator(next)).toHaveCount(1);
    }
  });
}

test.describe('public resources without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  for (const prefix of ['', '/en']) {
    test(`native disclosure links to the approved policy ${prefix || 'fr-CA'}`, async ({
      page
    }) => {
      await page.goto(prefix + '/support#resources');
      const index = page.locator('[data-og7="resource-index"]');
      await expect(index.locator('input')).toBeHidden();
      await index.locator('summary').press('Enter');
      await expect(index.getByRole('link')).toHaveCount(8);
      const link = index.locator('[data-og7-id="sponsorships"]');
      await expect(link).toHaveAttribute(
        'href',
        prefix + '/politique-utilisation-remboursement#sponsorships'
      );
      await expect(link).toBeVisible();
      await link.press('Enter');
      await expect(page).toHaveURL(
        prefix + '/politique-utilisation-remboursement#sponsorships'
      );
      await expect(page.locator('#sponsorships')).toBeInViewport();
    });
  }
});
