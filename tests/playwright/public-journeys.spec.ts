import { AxeBuilder } from '@axe-core/playwright';

import {
  sponsorsResponse,
  sponsorProfile
} from '../fixtures/public-sponsors.mjs';

import { expect, test } from './support/test.js';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', async (r) => {
    const pathname = new URL(r.request().url()).pathname;
    if (pathname.endsWith('/funding-config'))
      await r.fulfill({
        json: {
          business_sponsorship_enabled: true,
          allowed_contribution_amounts: [5, 10, 25, 50]
        }
      });
    else if (pathname.endsWith('/builders'))
      await r.fulfill({
        json: {
          data_source: 'database',
          builders: [],
          last_updated_at: '2026-09-19T00:00:00Z',
          pagination: { page: 1, page_size: 12, total_count: 0 }
        }
      });
    else if (pathname.endsWith('/sponsorships'))
      await r.fulfill({ json: sponsorsResponse([sponsorProfile()], 1, 12) });
    else if (pathname.endsWith('/fund-transparency'))
      await r.fulfill({
        json: {
          data_source: 'database',
          total_received: 0,
          total_fees: 0,
          total_net: 0,
          total_refunded: 0,
          total_payouts: 0,
          current_available_estimate: 0,
          contributions_count: 0,
          currency: 'CAD',
          monthly_summary: [],
          latest_public_allocations: [],
          public_builders: [],
          last_updated_at: '2026-09-19T00:00:00Z'
        }
      });
    else if (pathname.endsWith('/sponsorship-batches/availability'))
      await r.fulfill({
        json: { data_source: 'empty', availability: [], slots: [] }
      });
    else if (
      pathname.endsWith('/reference-recovery') ||
      pathname.endsWith('/sponsorship-followup/recover')
    )
      await r.fulfill({ json: { accepted: true } });
    else await r.fulfill({ status: 503, json: {} });
  });
});

test('ecosystem history restores the reading position after leaving a bookmark', async ({
  page
}) => {
  await page.goto('/ecosystem#platforms', { waitUntil: 'domcontentloaded' });
  const title = page.locator('#platforms-title');
  await expect(title).toBeFocused();
  const support = page.locator('footer a[href="/support"]');
  await support.click();
  await expect(page.locator('#support-title')).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL('/ecosystem#platforms');
  await expect(support).toBeInViewport();
  await expect(title).not.toBeFocused();
});

for (const prefix of ['', '/en']) {
  for (const fragment of ['platforms', 'connections']) {
    test(`ecosystem bookmark #${fragment} reaches its heading in ${prefix || 'fr'}`, async ({
      page
    }) => {
      await page.goto(prefix + '/ecosystem#' + fragment, {
        waitUntil: 'domcontentloaded'
      });
      const filter = page.locator('[data-og7="atlas-filter"]');
      await expect(filter).toBeEnabled();
      const heading = page
        .locator('#' + fragment)
        .getByRole('heading', { level: 2 })
        .first();
      await expect(heading).toBeFocused();
      await expect(heading).toBeInViewport({ ratio: 1 });
      if (fragment === 'platforms') {
        await page.keyboard.press('Tab');
        await expect(filter).toBeFocused();
      }
    });
  }

  test(`ecosystem shortcuts preserve a filter when opening a separate tab in ${prefix || 'fr'}`, async ({
    page
  }) => {
    const path = prefix + '/ecosystem';
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    const filter = page.locator('[data-og7="atlas-filter"]');
    await expect(filter).toBeEnabled();
    const [family] = await filter.selectOption({ index: 1 });
    const platforms = page.locator(`a[href="${path}#platforms"]`).first();
    await platforms.focus();
    await platforms.evaluate((link) => {
      link.addEventListener('click', (event) => event.preventDefault(), {
        once: true
      });
      link.dispatchEvent(
        new MouseEvent('click', {
          bubbles: true,
          cancelable: true,
          ctrlKey: true
        })
      );
    });
    await expect(filter).toHaveValue(family);
    await expect(platforms).toBeFocused();
    await expect(page).toHaveURL(path);
    await platforms.press('Enter');
    await expect(filter).toHaveValue('');
    await expect(page.locator('#platforms-title')).toBeFocused();
    await page.locator(`a[href="${path}#connections"]`).first().press('Enter');
    await expect(page).toHaveURL(path + '#connections');
    await expect(page.locator('#connections h2')).toBeFocused();
    await expect(page.locator('#connections h2')).toBeInViewport({ ratio: 1 });
  });

  test(`support prioritizes contributor help and preserves recovery ${prefix || 'fr'}`, async ({
    page
  }) => {
    await page.goto(`${prefix}/support`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#followup-recovery-email')).toBeEditable();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const heroLink = page.getByRole('link', {
      name: prefix ? 'Find my contribution' : 'Retrouver ma contribution',
      exact: true
    });
    await heroLink.click();
    await expect(page.locator('#reference-lookup-input')).toBeFocused();
    await expect(page.locator('[data-og7="support-help"]')).toBeVisible();
    expect(
      await page
        .locator('[data-og7="support-help"]')
        .evaluate((node) =>
          Boolean(
            node.compareDocumentPosition(
              document.querySelector('#technical-participation')!
            ) & Node.DOCUMENT_POSITION_FOLLOWING
          )
        )
    ).toBe(true);
    await expect(
      page.locator('[data-og7="sponsorship-help"] a')
    ).toHaveAttribute(
      'href',
      `${prefix}/fonds-des-batisseurs/suivi-commandite`
    );
    await expect(
      page.locator('[data-og7="contact-help"] a').first()
    ).toHaveAttribute('href', 'mailto:contact@openg7.org');
    const recovery = page.locator('[data-og7="reference-recovery"]');
    const recoveryToggle = recovery.locator('summary');
    await recoveryToggle.scrollIntoViewIfNeeded();
    // The anchor navigation above can still be scrolling after focus changes.
    // Wait for the target position before exercising the native pointer click.
    let previousY: number | undefined;
    await expect
      .poll(async () => {
        const y = (await recoveryToggle.boundingBox())?.y;
        const stable = y !== undefined && y === previousY;
        previousY = y;
        return stable;
      })
      .toBe(true);
    await recoveryToggle.click();
    await expect(recovery).toHaveAttribute('open', '');
    await page
      .locator('#reference-recovery-email')
      .fill('fixture@example.invalid');
    await page.locator('#reference-recovery-email').press('Enter');
    await expect(page.locator('#reference-recovery-status')).toContainText(
      prefix ? 'If a contribution matches' : 'Si une contribution correspond'
    );
    expect(errors).toEqual([]);
  });
  test(`business intent and pending payment remain safe ${prefix || 'fr'}`, async ({
    page
  }) => {
    let checkouts = 0;
    await page.route('**/checkout-sessions', (r) => {
      checkouts++;
      return r.fulfill({ status: 500, json: {} });
    });
    await page.goto(`${prefix}/commanditaires`);
    await page.locator('[data-og7="sponsors-become"]').click();
    await expect(page).toHaveURL(/intent=sponsorship#support/);
    await expect(
      page.getByRole('radio', {
        name: prefix ? /Business sponsorship/ : /Commandite d'entreprise/
      })
    ).toBeChecked();
    await page
      .getByRole('button', {
        name: prefix
          ? 'Changer la langue du site vers le français'
          : 'Switch site language to English'
      })
      .click();
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === `${prefix ? '' : '/en'}/fonds-des-batisseurs` &&
        url.search === '?intent=sponsorship' &&
        url.hash === '#support'
    );
    await expect(
      page.getByRole('radio', {
        name: prefix ? /Commandite d'entreprise/ : /Business sponsorship/
      })
    ).toBeChecked();
    expect(checkouts).toBe(0);
    await page.goto(`${prefix}/fonds-des-batisseurs?checkout=success`);
    await expect(
      page.getByText(prefix ? 'Payment received' : 'Paiement reçu', {
        exact: true
      })
    ).toHaveCount(0);
  });
  test(`language switches preserve a pending sponsorship checkout ${prefix || 'fr'}`, async ({
    page
  }) => {
    const reference = 'OG7-SYNTHETIC-LANGUAGE';
    const token = 'SyntheticLanguageFollowupToken0000001';
    const context = {
      checkout: 'success',
      intent: 'sponsorship',
      contributionType: 'sponsorship_interest',
      reference,
      session_id: 'cs_test_synthetic_language',
      followup_token: token
    };
    const lookups: string[] = [];
    let checkouts = 0;
    await page.route('**/reference-lookup', (route) => {
      lookups.push(route.request().postDataJSON().reference);
      return route.fulfill({
        json: {
          found: true,
          paymentStatus: 'pending',
          contributionType: 'sponsorship_interest'
        }
      });
    });
    await page.route('**/checkout-sessions', (route) => {
      checkouts++;
      return route.fulfill({ status: 500, json: {} });
    });
    await page.goto(
      `${prefix}/fonds-des-batisseurs?${new URLSearchParams({
        ...context,
        token: 'unrelated-private-token',
        email: 'synthetic@example.invalid'
      })}#support`
    );
    await expect(page.locator('#checkout-sponsor-title')).toBeVisible();
    await expect.poll(() => lookups.length).toBeGreaterThanOrEqual(1);

    for (const targetPrefix of [prefix ? '' : '/en', prefix]) {
      await page
        .getByRole('button', {
          name: targetPrefix
            ? 'Switch site language to English'
            : 'Changer la langue du site vers le français'
        })
        .click();
      await expect(page).toHaveURL(
        (url) =>
          url.pathname === `${targetPrefix}/fonds-des-batisseurs` &&
          url.hash === '#support' &&
          Object.entries(context).every(
            ([key, value]) => url.searchParams.get(key) === value
          ) &&
          !url.searchParams.has('token') &&
          !url.searchParams.has('email')
      );
      await expect(page.locator('#checkout-sponsor-title')).toHaveText(
        targetPrefix
          ? 'Your payment is being confirmed.'
          : 'Votre paiement est en cours de confirmation.'
      );
      await expect(
        page.getByRole('link', {
          name: targetPrefix
            ? 'Complete sponsorship follow-up'
            : 'Compléter le suivi commanditaire'
        })
      ).toHaveAttribute(
        'href',
        `${targetPrefix}/fonds-des-batisseurs/suivi-commandite?token=${token}`
      );
      await expect(
        page.getByRole('radio', {
          name: targetPrefix
            ? /Business sponsorship/
            : /Commandite d'entreprise/
        })
      ).toBeChecked();
      await expect(
        page.getByText(targetPrefix ? 'Payment received' : 'Paiement reçu', {
          exact: true
        })
      ).toHaveCount(0);
    }
    await expect.poll(() => lookups.length).toBeGreaterThanOrEqual(3);
    expect(lookups.every((value) => value === reference)).toBe(true);
    const closeNotice = page.getByRole('button', {
      name: prefix
        ? 'Close payment confirmation'
        : 'Fermer la confirmation de paiement'
    });
    await closeNotice.scrollIntoViewIfNeeded();
    // Language navigation restores #support with smooth scrolling. Let the
    // close button stop moving before sending its native pointer click.
    let previousCloseY: number | undefined;
    await expect
      .poll(async () => {
        const y = (await closeNotice.boundingBox())?.y;
        const stable = y !== undefined && y === previousCloseY;
        previousCloseY = y;
        return stable;
      })
      .toBe(true);
    await closeNotice.click();
    await expect(page).toHaveURL(
      (url) => url.search === '?intent=sponsorship' && url.hash === '#support'
    );
    await page
      .getByRole('button', {
        name: prefix
          ? 'Changer la langue du site vers le français'
          : 'Switch site language to English'
      })
      .click();
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === `${prefix ? '' : '/en'}/fonds-des-batisseurs` &&
        url.search === '?intent=sponsorship' &&
        url.hash === '#support'
    );
    await expect(page.locator('#checkout-sponsor-title')).toHaveCount(0);
    expect(checkouts).toBe(0);
  });
  test(`language switches keep anchors without forwarding private context ${prefix || 'fr'}`, async ({
    page
  }) => {
    // Background audio can keep WebKit's load event pending after the page is
    // hydrated. This journey waits for its support UI and language interaction.
    await page.goto(
      `${prefix}/support?checkout=success&reference=OG7-SYNTHETIC&followup_token=unrelated-checkout-token&token=unrelated-private-token#technical-participation`,
      { waitUntil: 'domcontentloaded' }
    );
    await expect(page.locator('#followup-recovery-email')).toBeEditable();
    await expect(page.locator('#support-title')).toHaveText(
      prefix
        ? 'Help with your contribution'
        : 'De l’aide pour votre contribution'
    );
    await page
      .getByRole('button', {
        name: prefix
          ? 'Changer la langue du site vers le français'
          : 'Switch site language to English'
      })
      .click();
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === `${prefix ? '' : '/en'}/support` &&
        url.search === '' &&
        url.hash === '#technical-participation'
    );
    await expect(page.locator('#support-title')).toHaveText(
      prefix
        ? 'De l’aide pour votre contribution'
        : 'Help with your contribution'
    );
    await expect(page.locator('#technical-participation')).toBeVisible();
  });
  for (const route of ['/batisseurs', '/support']) {
    test(`accessible names, contrast and reflow ${prefix}${route}`, async ({
      page
    }, info) => {
      await page.goto(`${prefix}${route}`, {
        waitUntil: route === '/support' ? 'domcontentloaded' : 'load'
      });
      if (route === '/batisseurs')
        await expect(page.locator('[data-og7="builders-empty"]')).toBeVisible();
      else {
        await expect(page.locator('#followup-recovery-email')).toBeEditable();
        await expect(page.locator('#reference-lookup-input')).toBeVisible();
      }
      await page
        .locator(
          route === '/support'
            ? '[data-og7="support-help"]'
            : '[data-og7="builders-directory"]'
        )
        .screenshot({ path: info.outputPath('content.png'), scale: 'css' });
      const scan = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      await info.attach('accessibility', {
        body: JSON.stringify(scan),
        contentType: 'application/json'
      });
      expect(
        scan.violations.map((v) => ({
          id: v.id,
          targets: v.nodes.map((n) => n.target)
        }))
      ).toEqual([]);
      await page.setViewportSize({ width: 320, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth
        )
      ).toBeLessThanOrEqual(1);
      await page.setViewportSize({ width: 800, height: 900 });
      await page.addStyleTag({
        content: 'html { font-size: 200% !important; }'
      });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth
        )
      ).toBeLessThanOrEqual(1);
      await page.screenshot({
        path: info.outputPath('reflow.png'),
        fullPage: false,
        scale: 'css'
      });
    });
  }
}
