import { expect, test } from './support/test.js';
import {
  controllerJourneysFixtures,
  controllerPath
} from './support/controller-journeys.fixtures.js';
import { premiumFixtures } from './support/admin-premium-fixtures.js';

const base = '/admin/fundraiser';
const menu = 'openg7-admin-nav nav';
const headings = {
  'fr-CA': [
    'Intelligence',
    'Registres et opérations',
    'Sécurité et gouvernance'
  ],
  en: ['Intelligence', 'Records and operations', 'Security and governance']
};

for (const role of ['reader', 'operator', 'owner'] as const) {
  for (const language of ['fr-CA', 'en'] as const) {
    test(`navigation exposes the three work areas to ${role} in ${language}`, async ({
      page
    }) => {
      const state = await controllerJourneysFixtures(page, role, language, {
        hardware: 'native'
      });
      await page.goto(controllerPath('identity'));
      const nav = page.locator(menu);
      await expect(nav.getByRole('heading')).toHaveText(headings[language]);
      const owner = role === 'owner';
      const destinations = [
        ['', '/assistant', '/engine-room', '/pilotage', '/transparency'],
        [
          '/sponsors',
          ...(owner ? ['/sponsors/quality'] : []),
          '/contributions',
          '/invoices',
          '/expenses',
          '/publications',
          '/email-queue'
        ],
        owner ? ['/audit', '/access', '/setup'] : ['/audit']
      ];
      for (const [i, paths] of destinations.entries()) {
        const links = nav.getByRole('region').nth(i).getByRole('link');
        await expect(links).toHaveCount(paths.length);
        expect(
          await links.evaluateAll((items) =>
            items.map((item) => item.getAttribute('href'))
          )
        ).toEqual(paths.map((path) => base + path));
      }
      await expect(nav.locator('[aria-current="page"]')).toHaveAttribute(
        'href',
        base + '/sponsors'
      );
      await expect(
        page.locator('openg7-admin-nav a[href$="/access"]')
      ).toHaveCount(owner ? 1 : 0);
      await expect(nav).not.toContainText('admin.');
      expect(state.commands).toEqual([]);
    });
  }
}

test('a published workspace address keeps one active link and its exact return context', async ({
  page
}) => {
  const { writes } = await premiumFixtures(page, 'fr-CA');
  const back = base + '/attention?page=2&priority=urgent';
  const shell = page.locator('openg7-admin-nav');
  const active = shell.locator('[aria-current="page"]');
  for (const [path, entry] of [
    ['publications/drafts', 'publications'],
    ['publications/calendar', 'publications'],
    ['publications/destinations/openg7:facebook', 'publications'],
    ['sponsors/quality', 'sponsors/quality'],
    ['access', 'access']
  ]) {
    await page.goto(
      base + '/' + path + '?returnTo=' + encodeURIComponent(back)
    );
    await expect(active).toHaveAttribute('href', base + '/' + entry);
    await expect(
      shell.locator('[data-og7="return-to-attention"]')
    ).toHaveAttribute('href', back);
  }
  expect(writes).toEqual([]);
});

test('mobile navigation preserves owner access and focus with enlarged text', async ({
  page
}) => {
  const { writes } = await premiumFixtures(page, 'fr-CA');
  await page.setViewportSize({ width: 401, height: 820 });
  await page.goto(base);
  const nav = page.locator(menu);
  const toggle = page.locator('[aria-controls="admin-navigation-content"]');
  await toggle.click();
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '125%';
  });
  const access = nav.locator('a[href$="/access"]');
  await access.focus();
  await expect(access).toBeFocused();
  expect(
    await nav.evaluate((node) => node.scrollWidth - node.clientWidth)
  ).toBeLessThanOrEqual(1);
  await page.keyboard.press('Escape');
  await expect(nav).toBeHidden();
  await expect(toggle).toBeFocused();
  expect(writes).toEqual([]);
});
