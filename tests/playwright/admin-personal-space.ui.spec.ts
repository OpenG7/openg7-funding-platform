import { readFileSync } from 'node:fs';

import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';

import { expect, test } from './support/test.js';
import {
  controllerJourneysFixtures,
  controllerPath
} from './support/controller-journeys.fixtures.js';
import {
  blockAdminReviewWrites,
  captureAdminDesign,
  prepareAdminDesignReview
} from './support/admin-design-review.js';
import { installAdminTokenSession } from './support/setup-fixtures.js';

const profile = (page: Page) => page.locator('[data-og7="profile-open"]');
const panel = (page: Page) => page.locator('[data-og7="personal-space"]');
const destination = (page: Page, id: string) =>
  panel(page).locator(`[data-og7="personal-view"][data-og7-id="${id}"]`);

async function openProfile(page: Page) {
  const menu = page.locator('[aria-controls="admin-navigation-content"]');
  await menu.waitFor({ state: 'attached' });
  if (
    (await menu.isVisible()) &&
    (await menu.getAttribute('aria-expanded')) === 'false'
  )
    await menu.press('Enter');
  await expect(profile(page)).toBeVisible();
  await profile(page).press('Enter');
  await expect(panel(page)).toHaveAttribute('data-og7-id', 'profile');
}

for (const [language, width, role] of [
  ['fr-CA', 390, 'reader'],
  ['fr-CA', 1536, 'owner'],
  ['en', 320, 'operator'],
  ['en', 1280, 'reader']
] as const) {
  test(`personal space keeps the current ${role} private in ${language} at ${width}`, async ({
    page
  }, info) => {
    await prepareAdminDesignReview(page);
    await controllerJourneysFixtures(page, role, language, {
      hardware: 'native'
    });
    const writes = await blockAdminReviewWrites(page);
    const reads: string[] = [];
    page.on('request', (r) => {
      if (new URL(r.url()).pathname.startsWith('/api/admin/access'))
        reads.push(r.method());
    });
    await page.setViewportSize({ width, height: 930 });
    await page.goto(controllerPath('identity'));
    await openProfile(page);
    await expect(panel(page)).toContainText('Synthetic controller');
    await expect(panel(page)).not.toContainText('controller-fixture');
    await captureAdminDesign(page, info, 'profile-' + width);
    for (const id of ['security', 'preferences', 'about', 'help']) {
      await destination(page, id).press('Enter');
      const current = panel(page);
      await expect(current).toHaveAttribute('data-og7-id', id);
      await expect(current).toBeFocused();
      await expect(current).not.toContainText(
        /admin\.|funding\.resources|controller-fixture/
      );
      const dialog = page.getByRole('dialog');
      await expect(
        current.locator('[data-og7="personal-back"]')
      ).toBeInViewport({ ratio: 1 });
      expect(
        await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)
      ).toBeLessThanOrEqual(1);
      await captureAdminDesign(page, info, id + '-' + width);
      if (width === 390 || width === 1280) {
        const scan = await new AxeBuilder({ page })
          .include('[data-og7="personal-space"]')
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze();
        expect(scan.violations).toEqual([]);
      }
      if (id === 'security') {
        await expect(current.locator('time')).toHaveAttribute(
          'datetime',
          '2099-01-01T00:00:00Z'
        );
        await expect(current.locator('input, a')).toHaveCount(0);
      }
      if (id === 'preferences') {
        await expect(current.getByRole('radio')).toHaveCount(8);
        await expect(
          current.locator('[data-og7="personal-reduced-motion"]')
        ).toBeVisible();
      }
      if (id === 'about') {
        const version = JSON.parse(
          readFileSync('apps/funding-web/package.json', 'utf8')
        ).version;
        const label = await current
          .locator('[data-og7="web-version"]')
          .innerText();
        expect(label.trim().split(/\s+/).at(-1)).toBe(version);
      }
      if (id === 'help') {
        const links = current.getByRole('link');
        await expect(links).toHaveCount(8);
        const prefix = language === 'en' ? '/en' : '';
        for (const link of await links.all()) {
          await expect(link).toHaveAttribute('target', '_blank');
          await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
          expect(await link.getAttribute('href')).toMatch(
            new RegExp(
              '^' +
                prefix +
                '/(support|fonds-des-batisseurs|politique-utilisation-remboursement)[^?]*$'
            )
          );
        }
        await current
          .getByRole('searchbox')
          .fill(language === 'en' ? 'privacy' : 'CONFIDENTIALITE');
        await expect(links).toHaveCount(1);
        await expect(links).toHaveAttribute(
          'href',
          prefix + '/politique-utilisation-remboursement#privacy'
        );
      }
      await current.locator('[data-og7="personal-back"]').press('Enter');
      await expect(destination(page, id)).toBeFocused();
    }
    await page.keyboard.press('Escape');
    await expect(profile(page)).toBeFocused();
    expect(reads).toEqual([]);
    expect(writes).toEqual([]);
  });
}

for (const language of ['fr-CA', 'en'] as const) {
  test(`personal views stay usable at 320px with 200% text in ${language}`, async ({
    page
  }) => {
    await controllerJourneysFixtures(page, 'reader', language, {
      hardware: 'native'
    });
    await page.setViewportSize({ width: 320, height: 710 });
    await page.goto(controllerPath('identity'));
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    await openProfile(page);
    const dialog = page.getByRole('dialog');
    for (const id of ['security', 'preferences', 'help', 'about']) {
      const trigger = destination(page, id);
      await trigger.click();
      const back = panel(page).locator('[data-og7="personal-back"]');
      await expect(back).toBeInViewport({ ratio: 1 });
      expect(
        await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)
      ).toBeLessThanOrEqual(1);
      await back.click();
      await expect(trigger).toBeFocused();
    }
  });
}

test('preferences reuse the shell appearance and language without leaving the current dossier', async ({
  page
}) => {
  await controllerJourneysFixtures(page, 'reader', 'fr-CA', {
    hardware: 'native'
  });
  await page.goto(controllerPath('identity'));
  const initial = page.url();
  await openProfile(page);
  await destination(page, 'preferences').click();
  const current = panel(page);
  await current.locator('[data-og7="pilot-theme-graphite"]').check();
  await current.locator('[data-og7="pilot-density-compact"]').check();
  const english = current.locator(
    '[data-og7="personal-language"][data-og7-id="en"]'
  );
  await english.press('Enter');
  await expect(page.getByRole('dialog')).toHaveAccessibleName('My preferences');
  await expect(english).toBeFocused();
  await expect(english).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('html')).toHaveAttribute(
    'data-og7-pilot-theme',
    'graphite'
  );
  await expect(page.locator('html')).toHaveAttribute(
    'data-og7-pilot-density',
    'compact'
  );
  await expect(page).toHaveURL(initial);
  await page.keyboard.press('Escape');
  await expect(profile(page)).toBeFocused();
  await page.locator('[data-og7="admin-shell-appearance"]').click();
  await expect(page.locator('[data-og7="pilot-theme-graphite"]')).toBeChecked();
  await expect(
    page.locator('[data-og7="pilot-density-compact"]')
  ).toBeChecked();
});

test('footer help opens the same index and hands keyboard control to the existing guide', async ({
  page
}) => {
  await controllerJourneysFixtures(page, 'operator', 'en', {
    hardware: 'native'
  });
  await page.goto('/admin/fundraiser/attention');
  const trigger = page.locator('[data-og7="help-open"]');
  await trigger.press('Enter');
  await expect(panel(page)).toHaveAttribute('data-og7-id', 'help');
  await panel(page).locator('[data-og7="personal-guide"]').press('Enter');
  await expect(panel(page)).toHaveCount(0);
  await expect(
    page.locator('[data-og7="admin-guidance-discovery-mode"]')
  ).toBeFocused();
});

test('token sessions show no assumed name, role, expiry or identity management', async ({
  page
}) => {
  await installAdminTokenSession(
    page,
    'openg7-admin-session.profile-fixture',
    'en'
  );
  await page.route('**/api/**', (route) =>
    route.fulfill({ status: 503, json: {} })
  );
  await page.goto('/admin/fundraiser');
  await openProfile(page);
  await expect(panel(page)).toContainText('Token session');
  await expect(panel(page)).not.toContainText(
    /owner|reader|operator|profile-fixture/i
  );
  await destination(page, 'security').click();
  await expect(panel(page)).toContainText('Expiry information is unavailable');
  await expect(panel(page).locator('time,input,a')).toHaveCount(0);
});

test('expiry removes personal details from an open profile without another action', async ({
  page
}) => {
  const time = new Date('2026-12-30T14:30:00Z');
  await page.clock.install({ time });
  await controllerJourneysFixtures(page, 'reader', 'en', {
    hardware: 'native'
  });
  await page.route('**/api/admin/auth/current', (route) =>
    route.fulfill({
      json: {
        id: 'temporary-reader',
        sessionId: 'temporary-session',
        displayName: 'Temporary fixture',
        role: 'reader',
        expiresAt: new Date(time.getTime() + 60000).toISOString()
      }
    })
  );
  await page.goto(controllerPath('identity'));
  await openProfile(page);
  await expect(panel(page)).toContainText('Temporary fixture');
  await page.clock.fastForward(61000);
  await expect(panel(page)).toHaveCount(0);
  await expect(
    page.getByText('Temporary fixture', { exact: false })
  ).toHaveCount(0);
});

test('failed logout keeps the current profile until a confirmed sign out', async ({
  page
}) => {
  await controllerJourneysFixtures(page, 'reader', 'en', {
    hardware: 'native'
  });
  let attempts = 0;
  // The login page checks the cookie again. Only the successful retry ends the session.
  await page.route('**/api/admin/auth/current', (route) =>
    attempts < 2 ? route.fallback() : route.fulfill({ status: 401, json: {} })
  );
  await page.route('**/api/admin/auth/logout', (route) =>
    route.fulfill({ status: ++attempts === 1 ? 503 : 204 })
  );
  await page.goto(controllerPath('identity'));
  await openProfile(page);
  await destination(page, 'security').click();
  const exit = panel(page).locator('[data-og7="personal-logout"]');
  await exit.click();
  await expect(panel(page).getByRole('alert')).toBeVisible();
  await expect(panel(page)).toContainText('Synthetic controller');
  expect(attempts).toBe(1);
  const signedOut = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/admin/auth/current' &&
      response.status() === 401
  );
  await exit.click();
  await signedOut;
  await expect(page).toHaveURL(/\/admin\/login/);
  await expect(page.locator('[data-og7="identity-sign-in"]')).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
  expect(attempts).toBe(2);
});
