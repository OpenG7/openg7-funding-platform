import type { Page } from '@playwright/test';

import { expect, test } from './support/test.js';

const emptyReport = {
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
  last_updated_at: '2026-10-16T12:00:00Z'
};

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname.endsWith('/funding-config'))
      await route.fulfill({ json: { business_sponsorship_enabled: false } });
    else if (pathname.endsWith('/fund-transparency'))
      await route.fulfill({ json: emptyReport });
    else if (pathname.endsWith('/sponsorship-charter'))
      await route.fulfill({
        json: {
          active: false,
          policyVersion: '1.0',
          fingerprint: null,
          text: null
        }
      });
    else await route.fulfill({ status: 503, json: {} });
  });
});

async function expectNoOverflow(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1
    )
  ).toBe(true);
}

const surfaces = [
  { path: '/fonds-des-batisseurs', title: 'builders-title' },
  { path: '/ecosystem', title: 'ecosystem-title' },
  { path: '/boutique', title: 'boutique-title' },
  { path: '/music', title: 'music-title' }
] as const;

for (const prefix of ['', '/en']) {
  for (const surface of surfaces) {
    test(`public styles preserve hero contrast and shared keyboard navigation ${surface.path} ${prefix || 'fr'}`, async ({
      page
    }) => {
      const errors: string[] = [];
      const mutations: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('request', (request) => {
        if (request.url().includes('/api/') && request.method() !== 'GET')
          mutations.push(request.method());
      });
      await page.goto(prefix + surface.path, {
        waitUntil: 'domcontentloaded'
      });
      await expect(page.locator(`#${surface.title}`)).toBeVisible();

      const hero = page.locator(`section[aria-labelledby="${surface.title}"]`);

      for (const width of [390, 1280]) {
        await test.step(`${width}px public palette and hero background`, async () => {
          await page.setViewportSize({ width, height: 900 });
          await expect(page.locator('main')).toHaveCSS(
            'background-color',
            'rgb(247, 245, 240)'
          );
          await expect(page.locator('main')).toHaveCSS(
            'color',
            'rgb(41, 51, 46)'
          );
          await expect(hero).toHaveCSS('position', 'relative');
          await expect(hero).toHaveCSS('overflow', 'hidden');
          if (surface.path === '/ecosystem') {
            await expect(hero).toHaveCSS('background-image', /radial-gradient/);
            await expect(hero.locator('[data-og7="atlas-family"]')).toHaveCount(
              6
            );
          } else {
            const art = hero.locator('[data-og7="editorial-art"]');
            await expect
              .poll(() =>
                art.evaluate((image: HTMLImageElement) => image.naturalWidth)
              )
              .toBeGreaterThan(0);
            await expect(art).toHaveAttribute(
              'srcset',
              /768\.webp\s+768w,\s+\S+1536\.webp\s+1536w/
            );
            const title = await hero
              .getByRole('heading', { level: 1 })
              .boundingBox();
            const image = await art.boundingBox();
            expect(
              width < 832
                ? title!.y + title!.height <= image!.y
                : title!.x + title!.width <= image!.x
            ).toBe(true);
          }
          await expectNoOverflow(page);
        });
      }

      const language = page.getByRole('button', {
        name: prefix
          ? 'Changer la langue du site vers le français'
          : 'Switch site language to English',
        exact: true
      });
      await page.keyboard.press('Tab');
      await language.focus();
      await expect(language).toHaveCSS('min-height', '44px');
      await expect(language).toHaveCSS(
        'background-color',
        'rgb(255, 255, 255)'
      );
      await expect(language).toHaveCSS('border-radius', '999px');
      await expect(language).toHaveCSS('outline-width', '3px');
      await expect(language).toHaveCSS('outline-color', 'rgb(47, 107, 80)');
      await page.keyboard.press('Enter');
      // Match the SPA URL without waiting for unrelated media to finish loading.
      await expect(page).toHaveURL((prefix ? '' : '/en') + surface.path);
      expect(mutations).toEqual([]);
      expect(errors).toEqual([]);
    });
  }

  test(`boutique grid and product cards preserve responsive boundaries ${prefix || 'fr'}`, async ({
    page
  }) => {
    await page.goto(prefix + '/boutique', {
      waitUntil: 'domcontentloaded'
    });
    const grid = page.locator('#featured-grid');
    const card = page.locator('[data-og7="boutique-product"]').first();
    await expect(card).toBeVisible();
    await expect(grid).toHaveCSS('gap', '24px');
    await expect(card).toHaveCSS('border-radius', '12px');
    await expect(card).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    for (const width of [519, 520, 521, 1159, 1160, 1161]) {
      await page.setViewportSize({ width, height: 900 });
      const expectedColumns = width <= 520 ? 1 : width <= 1160 ? 2 : 3;
      expect(
        await grid.evaluate(
          (element) =>
            getComputedStyle(element).gridTemplateColumns.split(' ').length
        )
      ).toBe(expectedColumns);
      await expectNoOverflow(page);
    }
    const filter = page
      .locator('[data-og7="boutique-universes"]')
      .getByRole('button', { name: 'Dragons', exact: true });
    await filter.focus();
    await page.keyboard.press('Space');
    await expect(filter).toHaveAttribute('aria-pressed', 'true');
    await expect(filter).toBeFocused();
    await expect(filter).toHaveCSS('outline-width', '3px');
    await expect(page.locator('[data-og7="boutique-product"]')).not.toHaveCount(
      0
    );
  });
}

for (const prefix of ['', '/en']) {
  test(
    'atlas filters, keyboard selection and list view ' + (prefix || 'fr'),
    async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(prefix + '/ecosystem', { waitUntil: 'domcontentloaded' });
      const profiles = page.locator('[data-og7="atlas-profile"]:visible');
      const filter = page.locator('[data-og7="atlas-filter"]');
      const family = 'funding.ecosystemPage.families.health';
      await page
        .locator('[data-og7="atlas-family"][data-og7-id="' + family + '"]')
        .click();
      await expect(filter).toHaveValue(family);
      await expect(page.locator('#platforms-title')).toBeInViewport();
      await expect(page.locator('[data-og7="atlas-platform"]')).toHaveCount(4);
      await page.locator('[data-og7="atlas-platform"]').nth(1).press('Enter');
      await expect(profiles).toHaveCount(1);
      await expect(profiles).toContainText('Medical Referral Router');
      await page.setViewportSize({ width: 390, height: 844 });
      const overlaps = await page
        .locator('[data-og7="atlas-family"]')
        .evaluateAll((nodes) => {
          const boxes = nodes.map((node) => node.getBoundingClientRect());
          return boxes.some((box, i) =>
            boxes
              .slice(i + 1)
              .some(
                (other) =>
                  box.left < other.right &&
                  other.left < box.right &&
                  box.top < other.bottom &&
                  other.top < box.bottom
              )
          );
        });
      expect(overlaps).toBe(false);
      const picker = page.locator('[data-og7="atlas-picker"]');
      await expect(picker).toHaveValue('5');
      await picker.selectOption('6');
      await expect(profiles).toContainText('Clinical Workforce Exchange');
      await page.locator('[data-og7="atlas-view"]').click();
      await expect(profiles).toHaveCount(4);
      await filter.selectOption('');
      await expect(profiles).toHaveCount(13);
      await expect(profiles.getByRole('link')).toHaveCount(13);
      await expectNoOverflow(page);
    }
  );
}

test('mobile navigation and all profiles survive a blocked application bundle', async ({
  page
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/*.js', (route) => route.abort());
  await page.goto('/ecosystem');
  await expect(page.locator('#funding-navigation a').first()).toBeVisible();
  await expect(page.locator('[data-og7="editorial-menu"]')).toBeHidden();
  await expect(page.locator('[data-og7="atlas-profile"]:visible')).toHaveCount(
    13
  );
  await expect(page.locator('[data-og7="atlas-filter"]')).toBeHidden();
  await expectNoOverflow(page);
});
test('mobile support link closes the menu on the same page', async ({
  page
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/fonds-des-batisseurs');
  const menu = page.locator('[data-og7="editorial-menu"]');
  const music = page.locator('openg7-funding-header openg7-site-music');
  await expect(menu).toBeVisible();
  // The host still occupies space if the browser cannot play the audio.
  await expect(music).toBeVisible();
  // A click at the centre can still pass when only the edge is covered.
  await expect
    .poll(async () => {
      const [player, trigger] = await Promise.all([
        music.boundingBox(),
        menu.boundingBox()
      ]);
      return !!player && !!trigger && player.x + player.width <= trigger.x;
    })
    .toBe(true);
  await menu.click();
  await page.locator('#funding-navigation a[href$="#support"]').click();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#support')).toBeInViewport();
});
for (const motion of ['reduce', 'no-preference'] as const) {
  test(
    'selection shine respects motion preference ' + motion,
    async ({ page }) => {
      await page.emulateMedia({ reducedMotion: motion });
      await page.goto('/fonds-des-batisseurs');
      const amount = page
        .locator(
          '[data-og7="contribution-amount-presets"] button[aria-pressed=false]'
        )
        .first();
      const pulse = motion === 'reduce' ? 'none' : /choice-pulse/;
      await expect(amount).toHaveCSS('animation-name', pulse);
      if (motion === 'no-preference') {
        await expect(amount).toHaveCSS('animation-iteration-count', 'infinite');
      }
      await expect(
        page.locator(
          '[data-og7="contribution-choices"] label:has(input:disabled)'
        )
      ).toHaveCSS('animation-name', 'none');
      for (const group of [
        'public-visibility-options',
        'required-confirmations'
      ]) {
        const option = page.locator(`[data-og7="${group}"] label`).first();
        await expect(option).toHaveCSS('animation-name', pulse);
      }
      const id = await amount.innerText();
      const choice = page
        .getByRole('button', { name: id, exact: true })
        .first();
      await choice.click();
      await expect(choice).toHaveAttribute('aria-pressed', 'true');
      await expect(choice).toHaveCSS(
        'animation-name',
        motion === 'reduce' ? 'none' : /choice-shine/
      );
      await expect
        .poll(() => choice.evaluate((el) => el.getAnimations().length))
        .toBe(0);
    }
  );
}
