import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';

import { expect, test } from './support/test.js';
import {
  controllerJourneysFixtures,
  controllerPath
} from './support/controller-journeys.fixtures.js';
import { premiumFixtures } from './support/admin-premium-fixtures.js';
import {
  blockAdminReviewWrites,
  captureAdminDesign,
  prepareAdminDesignReview
} from './support/admin-design-review.js';
import { cockpitFixtures } from './support/cockpit-fixtures.js';
import {
  installAdminTokenSession,
  setupFixture
} from './support/setup-fixtures.js';

const base = '/admin/fundraiser';
const shortcuts = {
  audit: base + '/audit',
  integrations: base + '/setup?section=readiness',
  access: base + '/access',
  configuration: base + '/setup?section=env',
  health: base + '#systems'
};
const trigger = (page: Page) => page.locator('[data-og7="citadel-open"]');
const target = (page: Page, id: keyof typeof shortcuts) =>
  page.locator(`[data-og7="citadel-destination"][data-og7-id="${id}"]`);

async function openCitadel(page: Page) {
  const toggle = page.locator('[aria-controls="admin-navigation-content"]');
  await toggle.waitFor({ state: 'attached' });
  if (
    (await toggle.isVisible()) &&
    (await toggle.getAttribute('aria-expanded')) === 'false'
  )
    await toggle.click();
  await expect(trigger(page)).toBeVisible();
  await trigger(page).press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('[data-og7="citadel"]')).toBeVisible();
  return dialog;
}

for (const role of ['reader', 'operator', 'owner'] as const) {
  for (const [language, width] of [
    ['fr-CA', 390],
    ['en', 1536],
    ['fr-CA', 1536]
  ] as const) {
    test(`citadel only shows permitted destinations in both layouts for ${role} in ${language} at ${width}`, async ({
      page
    }, info) => {
      await prepareAdminDesignReview(page);
      const state = await controllerJourneysFixtures(page, role, language, {
        hardware: 'native'
      });
      const reads: string[] = [];
      page.on('request', (req) => {
        const path = new URL(req.url()).pathname;
        if (/\/(?:setup-status|audit-log|cockpit\/systems)$/.test(path))
          reads.push(path);
      });
      await page.setViewportSize({ width, height: 930 });
      await page.goto(controllerPath('identity'));
      await expect(
        page
          .getByText('Xbox fixture', { exact: true })
          .filter({ visible: true })
          .first()
      ).toBeVisible();
      const dialog = await openCitadel(page);
      const expected =
        role === 'owner'
          ? Object.values(shortcuts)
          : [shortcuts.audit, shortcuts.health];
      for (const layout of ['cards', 'list']) {
        const button = dialog.locator(`[data-og7="citadel-${layout}"]`);
        await button.press('Enter');
        await expect(button).toHaveAttribute('aria-pressed', 'true');
        const links = dialog.getByRole('link');
        expect(
          await links.evaluateAll((items) =>
            items.map((item) => item.getAttribute('href'))
          )
        ).toEqual(expected);
        await expect(dialog).not.toContainText('admin.');
        if (role === 'owner') {
          await captureAdminDesign(page, info, `citadel-${layout}-${width}`);
          const result = await new AxeBuilder({ page })
            .include('[data-og7="citadel"]')
            .analyze();
          expect(result.violations).toEqual([]);
        }
      }
      await page.keyboard.press('Escape');
      await expect(trigger(page)).toBeFocused();
      expect(reads).toEqual([]);
      expect(state.commands).toEqual([]);
    });
  }
}

test('citadel keeps token setup access separate from named accounts', async ({
  page
}) => {
  await installAdminTokenSession(
    page,
    'openg7-admin-session.citadel-fixture',
    'fr-CA'
  );
  await page.route('**/api/**', (route) =>
    route.fulfill({ status: 503, json: {} })
  );
  await page.goto(base);
  await openCitadel(page);
  await expect(target(page, 'access')).toHaveCount(0);
  await expect(target(page, 'configuration')).toHaveAttribute(
    'href',
    shortcuts.configuration
  );
  await expect(target(page, 'integrations')).toHaveAttribute(
    'href',
    shortcuts.integrations
  );
});

for (const width of [390, 1536]) {
  test(`citadel owner opens setup and health without repeating the system read in fr-CA at ${width}`, async ({
    page
  }, info) => {
    await prepareAdminDesignReview(page);
    const { writes } = await premiumFixtures(page, 'fr-CA');
    await page.setViewportSize({ width, height: 1000 });
    let checks = 0;
    const data = cockpitFixtures();
    await page.route('**/api/admin/setup-status', (route) =>
      route.fulfill({ json: setupFixture() })
    );
    await page.route('**/api/admin/cockpit/systems', (route) => {
      checks++;
      return route.fulfill({ json: data.systems });
    });
    await page.goto(base);
    const panel = page.locator('[data-og7="dashboard-supervision"]');
    await expect(panel.locator('[data-og7="systems-source"]')).toHaveCount(0);
    expect(checks).toBe(0);
    await expect(panel).toHaveJSProperty('open', false);
    await openCitadel(page);
    await target(page, 'health').click();
    await expect(page).toHaveURL(shortcuts.health);
    await expect(panel).toHaveJSProperty('open', true);
    await expect(panel.locator(':scope > summary')).toBeFocused();
    await expect(panel.locator(':scope > summary')).toContainText(
      'Supervision technique'
    );
    await expect(
      panel.locator('[data-og7="systems-source"] time')
    ).toHaveAttribute('datetime', data.systems.generatedAt);
    await expect(panel.locator('#cockpit-systems-title')).toHaveText(
      'Contrôles des services'
    );
    const storage = panel.locator('[data-og7-id="storage"]');
    expect(
      await storage.locator('time').evaluateAll((dates) =>
        dates.map((date) => {
          const range = document.createRange();
          range.selectNodeContents(date);
          return range.getClientRects().length;
        })
      )
    ).toEqual([1, 1]);
    await expect(panel.locator(':scope > summary')).toBeInViewport({
      ratio: 1
    });
    expect(checks).toBe(1);
    await captureAdminDesign(page, info, `health-${width}`);
    await expect(panel.locator(':scope > summary')).toBeInViewport({
      ratio: 1
    });
    await panel.locator(':scope > summary').press('Enter');
    await expect(page).toHaveURL(base);
    await openCitadel(page);
    await target(page, 'integrations').click();
    await expect(page).toHaveURL(shortcuts.integrations);
    await expect(page.locator('#setup-readiness')).toBeFocused();
    const integrationLinks = page.locator('[data-og7="integration-links"]');
    await expect(integrationLinks).toHaveJSProperty('open', true);
    await expect(page.locator('[data-og7="setup-system"]')).toHaveCount(5);
    await expect(integrationLinks.locator('a')).toHaveAttribute(
      'href',
      base + '/publications/automation'
    );
    await captureAdminDesign(page, info, `integrations-${width}`);
    await integrationLinks.locator('[data-og7-id="identity"]').press('Enter');
    await expect(page.locator('#setup-identity')).toBeFocused();
    await openCitadel(page);
    await target(page, 'configuration').click();
    await expect(page).toHaveURL(shortcuts.configuration);
    await expect(page.locator('#setup-env')).toBeFocused();
    await expect(page.locator('#setup-env details')).toHaveJSProperty(
      'open',
      true
    );
    expect(checks).toBe(2);
    expect(writes).toEqual([]);
  });
}

test('citadel health deep link keeps observations readable without owner setup links', async ({
  page
}) => {
  await controllerJourneysFixtures(page, 'reader', 'en', {
    hardware: 'native'
  });
  const data = cockpitFixtures();
  await page.route('**/api/admin/cockpit/systems', (route) =>
    route.fulfill({ json: data.systems })
  );
  const writes = await blockAdminReviewWrites(page);
  await page.goto(shortcuts.health);
  const panel = page.locator('[data-og7="dashboard-supervision"]');
  await expect(panel).toHaveJSProperty('open', true);
  await expect(panel.locator('[data-og7-id="storage"]')).toBeVisible();
  await expect(panel.locator('a[href*="/setup"]')).toHaveCount(0);
  await expect(panel.locator('a[href*="email-queue"]')).toBeVisible();
  expect(writes).toEqual([]);
});

test('citadel exposes OIDC and marks missing service observations as unknown', async ({
  page
}) => {
  const { writes } = await premiumFixtures(page, 'en');
  await page.route('**/api/admin/setup-status', (route) =>
    route.fulfill({ json: setupFixture() })
  );
  await page.route('**/api/admin/cockpit/systems', (route) =>
    route.fulfill({ json: { generatedAt: 'invalid', systems: [] } })
  );
  await page.goto(shortcuts.health);
  await expect(page.locator('[data-og7="cockpit-systems"]')).toContainText(
    'Service health is unknown'
  );
  await expect(page.locator('[data-og7="systems-source"]')).toHaveCount(0);
  await page.goto(shortcuts.integrations);
  const panel = page.locator('#setup-readiness');
  await expect(panel).toContainText('Service health is unknown');
  await expect(panel).not.toContainText('0 / 0');
  await panel.locator('[data-og7-id="identity"]').click();
  await expect(page.locator('#setup-identity')).toBeFocused();
  expect(writes).toEqual([]);
});
