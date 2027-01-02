import { AxeBuilder } from '@axe-core/playwright';
import type { Page, TestInfo } from '@playwright/test';

import { expect, test } from './support/test.js';
import {
  captureAdminDesign,
  expectAdminPageFits
} from './support/admin-design-review.js';
import { premiumFixtures } from './support/admin-premium-fixtures.js';
import {
  adminThemes,
  setAppearanceInOtherTab
} from './support/admin-appearance.js';

const home = '/admin/fundraiser';
const image = '/assets/fund-territory.webp';
test.describe.configure({ mode: 'parallel' });
async function expectReducedMotion(page: Page) {
  const duration = await control(page, 'site')
    .first()
    .evaluate((el) => getComputedStyle(el).transitionDuration);
  // The shared OS override uses 0.01 ms so transition completion still fires.
  expect(
    duration.split(',').every((value) => Number.parseFloat(value) <= 0.00001)
  ).toBe(true);
}
const control = (page: Page, name: string) =>
  page.locator('[data-og7="fund-map-' + name + '"]');
const sites = (page: Page) =>
  control(page, 'site').evaluateAll((links) =>
    links.map((link) => link.getAttribute('data-og7-id'))
  );

async function queue(page: Page, coverage: 'complete' | 'partial') {
  await page.route('**/api/admin/attention**', (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    return route.fulfill({
      json: {
        available: true,
        coverage,
        missingSources: coverage === 'complete' ? [] : ['invoices'],
        generatedAt: '2026-12-30T12:00:00Z',
        timezone: 'America/Toronto',
        total: 4,
        filteredTotal: 0,
        todayTotal: 0,
        counts: { urgent: 0, today: 0, this_week: 4, informational: 0 },
        typeCounts: {},
        navigationCounts: { invoices: 9, sponsors: 6, decisions: 2 },
        actionCounts: {
          sponsorship_needs_review: 2,
          invoice_missing: 1,
          publication_ready: 1
        },
        page: 1,
        pageSize: 25,
        items: []
      }
    });
  });
}

for (const theme of adminThemes) {
  test(
    'French fund map and equivalent mobile list in ' + theme,
    async ({ page }, info) => {
      const { writes } = await premiumFixtures(page, 'fr-CA', undefined, theme);
      await queue(page, 'complete');
      const images: string[] = [];
      page.on('request', (request) => {
        if (request.url().endsWith(image)) images.push(request.url());
      });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const map = page.locator('[data-og7="fund-map"]');
      let list: Awaited<ReturnType<typeof sites>> | undefined;
      for (const width of [390, 1536]) {
        await page.goto('about:blank');
        await page.setViewportSize({
          width,
          height: width === 390 ? 910 : 1030
        });
        await page.goto(home);
        await expect(page.locator('html')).toHaveAttribute(
          'data-og7-pilot-theme',
          theme
        );
        await expect(
          control(page, width === 390 ? 'list' : 'view')
        ).toHaveAttribute('aria-pressed', 'true');
        await expect(control(page, 'site')).toHaveCount(6);
        await expect(control(page, 'count')).toHaveText([
          /9$/,
          /6$/,
          /2$/,
          /1$/
        ]);
        await expect(map).not.toContainText('admin.');
        if (width === 390) {
          expect(images).toHaveLength(0);
          list = await sites(page);
        } else {
          expect(await sites(page)).toEqual(list);
          await expect.poll(() => images.length).toBe(1);
          await page.evaluate(async (src) => {
            const asset = new Image();
            asset.src = src;
            await asset.decode();
          }, image);
          await expectReducedMotion(page);
        }
        await control(page, 'site')
          .last()
          .evaluate((el) =>
            el.scrollIntoView({
              block: 'center',
              inline: 'nearest',
              behavior: 'instant'
            })
          );
        await expect(control(page, 'site').last()).toBeInViewport({ ratio: 1 });
        await captureAdminDesign(page, info, 'map-' + theme + '-' + width);
        const scan = await new AxeBuilder({ page })
          .include('[data-og7="fund-map"]')
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze();
        expect(scan.violations).toEqual([]);
      }
      for (const [key, path] of [
        ['publications', 'publications'],
        ['pilotage', 'pilotage'],
        ['engineRoom', 'engine-room'],
        ['sponsors', 'sponsors'],
        ['invoices', 'invoices'],
        ['contributions', 'contributions']
      ]) {
        await control(page, 'site')
          .and(page.locator('[data-og7-id="' + key + '"]'))
          .press('Enter');
        await expect(control(page, 'open')).toHaveAttribute(
          'href',
          home + '/' + path
        );
        const detail = control(page, 'detail');
        if (key === 'engineRoom') {
          await expect(
            detail.getByRole('link', { name: 'Préparation Preflight' })
          ).toHaveAttribute('href', home + '/preflight');
          await expect(
            detail.getByRole('link', { name: 'Calendrier éditorial' })
          ).toHaveAttribute('href', home + '/publications/programme');
        }
        if (key === 'publications') {
          await expect(
            detail.getByRole('link', { name: 'Voir les prestations' })
          ).toHaveAttribute('href', home + '/campaigns');
        }
      }
      await expect(control(page, 'open')).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(control(page, 'site').first()).toBeFocused();
      await control(page, 'site').first().press('Enter');
      await control(page, 'list').press('Enter');
      await expect(control(page, 'site').first()).toHaveAttribute(
        'aria-expanded',
        'true'
      );
      expect(await sites(page)).toEqual(list);
      await expect(control(page, 'plus')).toHaveCount(0);
      await expect(control(page, 'list')).toBeFocused();
      await control(page, 'list').press('Tab');
      await expect(control(page, 'site').first()).toBeFocused();
      await control(page, 'open').press('Enter');
      await expect(page).toHaveURL(/\/admin\/fundraiser\/contributions$/);
      expect(writes).toEqual([]);
    }
  );
}

test('English keyboard navigation, bounded zoom and fallback without artwork or complete counts', async ({
  page
}) => {
  const { writes } = await premiumFixtures(page, 'en');
  await queue(page, 'partial');
  await page.route('**' + image, (route) => route.abort());
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto(home);
  await expect(control(page, 'source')).toContainText(/unavailable/i);
  await expect(control(page, 'count')).toHaveCount(0);
  const list = await sites(page);
  await control(page, 'view').press('Enter');
  const viewport = control(page, 'viewport');
  const reset = control(page, 'reset');
  await expectAdminPageFits(page);
  await expect(control(page, 'minus')).toBeDisabled();
  for (let i = 0; i < 4; i++) await control(page, 'plus').press('Enter');
  await expect(control(page, 'plus')).toBeDisabled();
  await expect(reset).toHaveText('200 %');
  await control(page, 'minus').press('Enter');
  await expect(reset).toHaveText('175 %');
  await reset.press('Enter');
  await expect(reset).toHaveText('100 %');
  await viewport.focus();
  const left = () => viewport.evaluate((el) => el.scrollLeft);
  await expect.poll(left).toBe(0);
  await page.keyboard.press('ArrowRight');
  await expect.poll(left).toBeGreaterThan(0);
  await page.emulateMedia({ forcedColors: 'active' });
  for (const link of await control(page, 'site').all()) {
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
    await expect(link).toBeInViewport({ ratio: 0.95 });
  }
  expect(await sites(page)).toEqual(list);
  await expectAdminPageFits(page);
  await control(page, 'list').press('Enter');
  await expect(control(page, 'plus')).toHaveCount(0);
  expect(writes).toEqual([]);
});

test('the conveyor opens real workspaces, keeps the selected unit and separates deliveries from publications', async ({
  page
}, info) => {
  const { writes } = await premiumFixtures(page, 'fr-CA');
  await queue(page, 'complete');
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.goto(home);
  await control(page, 'list').click();
  const unit = (id: string) =>
    control(page, 'site').and(page.locator('[data-og7-id="' + id + '"]'));
  const engine = unit('engineRoom');
  const detail = control(page, 'detail');
  await expect(
    page.getByRole('heading', { name: 'Chaîne de transformation' })
  ).toBeVisible();
  await unit('invoices').press('Enter');
  await expect(
    detail.getByText('Factures manquantes à traiter').locator('+ dd')
  ).toContainText('1');
  await expect(
    detail.getByText('Avoirs manquants à traiter').locator('+ dd')
  ).toContainText('Non disponible');
  await engine.press('Space');
  await expect(engine).toBeFocused();
  for (const [name, stage] of [
    ['Preflight', 'preflight'],
    ['Calendrier IA', 'calendar'],
    ['Individuelles', 'publications'],
    ['Regroupements', 'groups']
  ]) {
    await expect(
      detail.getByRole('link', { name, exact: true })
    ).toHaveAttribute('href', home + '/engine-room?engine=' + stage);
  }
  await expect(
    detail.getByRole('link', { name: /Simulation/ })
  ).toHaveAttribute('href', home + '/engine-room?simulation=1');
  await captureAdminDesign(page, info, 'chaine-turbines-1280');
  const accessibility = await new AxeBuilder({ page })
    .include('[data-og7="fund-map-detail"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(accessibility.violations).toEqual([]);
  await engine.press('Space');
  await expect(engine).toHaveAttribute('aria-expanded', 'false');
  await unit('publications').press('Enter');
  await expect(
    detail.getByText('Fiches de commandite publiées').locator('+ dd')
  ).toHaveText('0');
  await expect(
    detail.getByText('Réalisées avec preuve', { exact: true })
  ).toBeVisible();
  await expect(detail.getByText(/autorisation humaine/)).toBeVisible();
  await control(page, 'view').click();
  await expect(unit('publications')).toHaveAttribute('aria-pressed', 'true');
  await control(page, 'list').click();
  await expect(unit('publications')).toHaveAttribute('aria-expanded', 'true');
  await control(page, 'open').press('Escape');
  await expect(unit('publications')).toBeFocused();
  await expect(detail).toHaveCount(0);
  expect(writes).toEqual([]);
});

test('the list distinguishes a pending read, a failure and a partial queue', async ({
  page
}) => {
  const { gate, writes } = await premiumFixtures(page, 'en');
  let release!: () => void;
  gate.next = new Promise<void>((resolve) => (release = resolve));
  await queue(page, 'partial');
  await page.setViewportSize({ width: 390, height: 810 });
  await page.goto(home);
  const first = control(page, 'site').first();
  await expect(first).toContainText(/loading/i);
  await expect(first).toContainText(/not available/i);
  release();
  await expect(first.getByText('1', { exact: true })).toBeVisible();
  await page.route('**/api/admin/dashboard?view=overview', (route) =>
    route.fulfill({ status: 503, json: {} })
  );
  await page.locator('[data-og7="dashboard-refresh"]').click();
  await expect(first.getByText('1', { exact: true })).toBeVisible();
  await expect(first).toContainText(/stale/i);
  await expect(first).toContainText(/unavailable/i);
  const invoice = control(page, 'site').and(
    page.locator('[data-og7-id="invoices"]')
  );
  await expect(invoice).toContainText(/not available/i);
  await expect(control(page, 'count')).toHaveCount(0);
  expect(writes).toEqual([]);
});

async function verifySystemPalette(
  page: Page,
  info: TestInfo,
  language: string,
  width: number
) {
  const root = page.locator('html');
  await page.locator('[data-og7="pilot-theme-kingdom"]').check();
  await expect(root).toHaveAttribute('data-og7-pilot-theme', 'kingdom');
  await page
    .locator('[data-og7="pilot-theme-kingdom"]')
    .evaluate((el) =>
      el
        .closest('fieldset')
        ?.scrollIntoView({ block: 'end', behavior: 'instant' })
    );
  await expect(page.locator('[data-og7="pilot-theme-kingdom"]')).toBeInViewport(
    { ratio: 1 }
  );
  await captureAdminDesign(page, info, 'palettes-' + width);
  const system = page.locator('[data-og7="pilot-theme-system"]');
  await system.check();
  const hint = page.locator('[data-og7="pilot-theme-restore"]');
  await expect(hint).toContainText(
    language === 'en' ? 'The Kingdom' : 'Le Royaume'
  );
  await hint.evaluate((el) =>
    el.scrollIntoView({ block: 'center', behavior: 'instant' })
  );
  await captureAdminDesign(page, info, 'restore-' + width);
  await expect(root).toHaveAttribute('data-og7-pilot-theme', 'mineral');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(root).toHaveAttribute('data-og7-pilot-theme', 'night');
  await system.uncheck();
  await expect(hint).toHaveCount(0);
  await expect(root).toHaveAttribute('data-og7-pilot-theme', 'kingdom');
}

for (const [language, width] of [
  ['fr-CA', 390],
  ['fr-CA', 1536],
  ['en', 390],
  ['en', 1536]
] as const) {
  test(
    'appearance persists reduced motion and the manual palette in ' +
      language +
      ' at ' +
      width,
    async ({ page }, info) => {
      const { writes } = await premiumFixtures(page, language);
      await page.setViewportSize({
        width,
        height: width === 390 ? 910 : 1030
      });
      await page.emulateMedia({
        reducedMotion: 'no-preference',
        colorScheme: 'light'
      });
      await page.goto(home);
      const menu = page.locator('[aria-controls="admin-navigation-content"]');
      await menu.waitFor({ state: 'attached' });
      if (
        (await menu.isVisible()) &&
        (await menu.getAttribute('aria-expanded')) === 'false'
      )
        await menu.press('Enter');
      await page.locator('[data-og7="profile-open"]').press('Enter');
      await page
        .locator('[data-og7="personal-view"][data-og7-id="preferences"]')
        .press('Enter');
      const root = page.locator('html');
      const motion = page.locator('[data-og7="pilot-reduce-motion"]');
      await expect(
        page.locator('[data-og7="pilot-density-compact"]')
      ).toBeInViewport();
      await expect(motion).toBeInViewport();
      await motion.check();
      await expect(root).toHaveAttribute('data-og7-reduce-motion', '');
      await captureAdminDesign(page, info, 'themes-' + width);
      await verifySystemPalette(page, info, language, width);
      await root.evaluate((el) => (el.style.fontSize = '200%'));
      const compact = page.locator('[data-og7="pilot-density-compact"]');
      await compact.check();
      await expect(compact).toBeChecked();
      await expect(compact).toBeInViewport();
      expect(
        await page
          .getByRole('dialog')
          .evaluate((el) => el.scrollWidth - el.clientWidth)
      ).toBeLessThanOrEqual(1);
      await page.reload();
      await control(page, 'view').press('Enter');
      await expect(root).toHaveAttribute('data-og7-reduce-motion', '');
      await expect(root).toHaveAttribute('data-og7-pilot-theme', 'kingdom');
      await expectReducedMotion(page);
      await setAppearanceInOtherTab(page, {
        theme: 'samara',
        reduceMotion: false
      });
      await expect(root).toHaveAttribute('data-og7-pilot-theme', 'samara');
      await expect(root).not.toHaveAttribute('data-og7-reduce-motion', '');
      await expect(control(page, 'view')).toHaveAttribute(
        'aria-pressed',
        'true'
      );
      await control(page, 'list').press('Enter');
      await expect(control(page, 'list')).toBeFocused();
      expect(writes).toEqual([]);
    }
  );
}
