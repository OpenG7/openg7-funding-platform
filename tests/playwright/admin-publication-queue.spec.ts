import { AxeBuilder } from '@axe-core/playwright';

import { expect, test } from './support/test.js';
import { expectAdminFontsReady } from './support/admin-fonts.js';
import {
  batch,
  batches,
  draft,
  fixtures,
  preparationFixtures,
  openSpace,
  slot
} from './admin-publication-panels.fixtures.js';
import { registerDraftPanelTests } from './admin-publication-drafts-panel.ui.js';
import { registerSlotPanelTests } from './admin-publication-slots-panel.ui.js';
import { registerBatchPanelTests } from './admin-publication-batches-panel.ui.js';

registerDraftPanelTests();
registerSlotPanelTests();
registerBatchPanelTests();

for (const language of ['fr-CA', 'en'] as const) {
  test(`publication register reads closed batches locally and clears on failure in ${language}`, async ({
    page
  }, info) => {
    const scheduled = '2030-06-01T12:00:00Z';
    const updated = '2030-06-03T17:00:00Z';
    const mutations = await fixtures(page, [
      batch('next', '2030-06-10T12:00:00Z'),
      batch('waiting', null, 'open'),
      {
        ...batch('LOT-042', scheduled, 'published'),
        notes: 'synthetic-private-field',
        channel: 'linkedin'
      },
      { ...batch('LOT-043', scheduled, 'cancelled'), updatedAt: updated },
      { ...batch('LOT-041', scheduled, 'published'), publishedAt: null }
    ]);
    const reads: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.includes('/api/admin/publication-'))
        reads.push(request.url());
    });
    await page.addInitScript(
      (locale) => localStorage.setItem('openg7.language', locale),
      language
    );
    await page.setViewportSize({ width: 390, height: 1000 });
    await page.goto('/admin/fundraiser/publications');
    const selector = '[data-og7="publication-register"]';
    const register = page.locator(selector);
    const records = register.locator('[data-og7="publication-record"]');
    const toggle = register.locator('summary');
    await expect(toggle).toContainText('3');
    await expect(records).toHaveCount(0);
    await toggle.press('Enter');
    await expect(records).toHaveCount(3);
    await expect(records.first()).toHaveAttribute('data-og7-id', 'LOT-043');
    await expect(records.first().locator('time')).toHaveAttribute(
      'datetime',
      updated
    );
    await expect(
      records.filter({ hasText: 'LOT-041' }).locator('time')
    ).toHaveCount(0);
    await expect(
      records.filter({ hasText: 'LOT-042' }).locator('time')
    ).toHaveAttribute('datetime', '2030-06-01T14:00:00Z');
    await expect(register).not.toContainText('synthetic-private-field');
    await expect(register.locator('button,a')).toHaveCount(0);
    await expect(register).toContainText(
      language === 'en' ? '5 loaded batches' : '5 lots chargés'
    );
    await expectAdminFontsReady(page);
    const count = reads.length;
    for (const width of [390, 1536]) {
      await page.setViewportSize({ width, height: 1000 });
      await register.evaluate((element) =>
        element.scrollIntoView({ block: 'center', behavior: 'instant' })
      );
      await page.screenshot({ path: info.outputPath(`register-${width}.png`) });
      expect(
        (await new AxeBuilder({ page }).include(selector).analyze()).violations
      ).toEqual([]);
    }
    const status = register.getByRole('combobox');
    const search = register.getByRole('searchbox');
    await search.fill(' LINKEDIN ');
    await expect(records).toHaveCount(1);
    await status.selectOption('cancelled');
    await expect(records).toHaveCount(0);
    await expect(register.getByRole('status')).toContainText('0');
    await search.fill('lot-043');
    await expect(records).toHaveCount(1);
    await status.selectOption('published');
    await search.clear();
    await expect(records).toHaveCount(2);
    await toggle.press('Enter');
    await expect(records).toHaveCount(0);
    await toggle.press('Enter');
    await expect(status).toHaveValue('published');
    await expect(records).toHaveCount(2);
    await expect(
      page.locator('[data-og7="publication-queue-card"]')
    ).toHaveCount(2);
    expect(reads).toHaveLength(count);
    await page.route('**/api/admin/publication-batches', (route) =>
      route.fulfill({ status: 503, json: {} })
    );
    await page
      .locator('[data-og7="publication-header-actions"] button')
      .click();
    await expect(register).toHaveCount(0);
    await expect(
      page.locator('[data-og7="publication-header-actions"] button')
    ).toBeEnabled();
    await expect(page.locator('body')).not.toContainText('LOT-043');
    expect(mutations).toEqual([]);
  });
}

const publicationPalettes = {
  mineral: {
    panel: 'rgb(255, 255, 255)',
    background: 'rgb(245, 247, 251)',
    text: 'rgb(23, 43, 80)'
  },
  night: {
    panel: 'rgb(20, 35, 56)',
    background: 'rgb(11, 23, 39)',
    text: 'rgb(241, 245, 252)'
  },
  graphite: {
    panel: 'rgb(37, 41, 47)',
    background: 'rgb(25, 27, 31)',
    text: 'rgb(243, 244, 246)'
  }
} as const;

for (const language of ['fr-CA', 'en'] as const)
  for (const viewport of [
    { width: 390, height: 1000 },
    // A 1920x1080 display at 125% supplies 1536x864 CSS pixels.
    { width: 1536, height: 864 }
  ]) {
    test(`publication composition prioritizes the next batch in ${language} at ${viewport.width}px`, async ({
      page
    }, testInfo) => {
      await page.clock.setFixedTime(new Date('2030-06-01T12:00:00Z'));
      const mutations = await fixtures(page, batches, [
        {
          ...draft,
          sponsor_company_name: 'NordVale Énergie',
          title: 'NordVale Énergie · Reconnaissance de commandite'
        }
      ]);
      const automationRequests: string[] = [];
      page.on('request', (request) => {
        if (
          /^\/api\/admin\/publication-automation(?:\/|$)/.test(
            new URL(request.url()).pathname
          )
        )
          automationRequests.push(request.method() + ' ' + request.url());
      });
      await page.addInitScript((language) => {
        localStorage.setItem('openg7.language', language);
        localStorage.setItem(
          'openg7.pilotage.appearance.v1',
          JSON.stringify({ theme: 'mineral', system: false })
        );
      }, language);
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/admin/fundraiser/publications');
      const main = page.locator('[data-og7="publications-page"]');
      const queue = main.locator('[data-og7="publication-queue"]');
      const cards = queue.locator('[data-og7="publication-queue-card"]');
      const scrolling = queue.locator('#publication-queue-viewport');
      const spaces = main.locator('[data-og7="publication-space"]');
      await expect(main).toHaveAttribute('data-og7-view', 'overview');
      await expect(page.locator('html')).toHaveAttribute('lang', language);
      await expect(cards).toHaveCount(6);
      await expect(cards.first()).toContainText('NordVale Énergie');
      await expect(spaces).toHaveCount(3);
      await expectAdminFontsReady(page);

      async function expectPageFits() {
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1
          )
        ).toBe(true);
        const queueBox = (await queue.boundingBox())!;
        expect(queueBox.x).toBeGreaterThanOrEqual(-1);
        expect(queueBox.x + queueBox.width).toBeLessThanOrEqual(
          viewport.width + 1
        );
      }

      await test.step('the queue precedes the three spaces and the first batch is visible before any scroll', async () => {
        await expectPageFits();
        expect(await page.evaluate(() => scrollY)).toBe(0);
        expect(await scrolling.evaluate((element) => element.scrollLeft)).toBe(
          0
        );
        expect(
          await queue.evaluate((element) =>
            Boolean(
              element.compareDocumentPosition(
                document.querySelector('[data-og7="publication-space"]')!
              ) & Node.DOCUMENT_POSITION_FOLLOWING
            )
          )
        ).toBe(true);
        const queueBox = (await queue.boundingBox())!;
        const navigationBox = (await spaces
          .first()
          .locator('..')
          .boundingBox())!;
        if (viewport.width === 1536) {
          expect(navigationBox.x).toBeGreaterThanOrEqual(
            queueBox.x + queueBox.width - 1
          );
          expect(navigationBox.y).toBeCloseTo(queueBox.y, 0);
        } else {
          expect(navigationBox.y).toBeGreaterThanOrEqual(
            queueBox.y + queueBox.height - 1
          );
        }
        await page.screenshot({
          path: testInfo.outputPath(
            `publications-composition-${viewport.width}.png`
          ),
          animations: 'disabled'
        });
        await expect(queue.getByRole('heading', { level: 2 })).toBeInViewport({
          ratio: 1
        });
        if (viewport.width === 1536) {
          await expect(cards.first()).toBeInViewport({ ratio: 1 });
          await expect(cards.first().getByRole('button')).toBeInViewport({
            ratio: 1
          });
          for (const link of await spaces.all())
            await expect(link).toBeInViewport({ ratio: 1 });
          await page.screenshot({
            path: testInfo.outputPath('publications-composition-1536-full.png'),
            animations: 'disabled',
            fullPage: true
          });
        }
      });

      await test.step('each workspace link has its translated title, exact destination and visible keyboard focus', async () => {
        for (const [space, title] of [
          [
            'drafts',
            language === 'en' ? 'Writing and review' : 'Rédaction et validation'
          ],
          [
            'batches',
            language === 'en' ? 'Publication batches' : 'Lots de publication'
          ],
          [
            'calendar',
            language === 'en' ? 'Editorial calendar' : 'Calendrier éditorial'
          ]
        ] as const) {
          const link = main.locator(
            `[data-og7="publication-space"][data-og7-id="${space}"]`
          );
          await expect(link).toHaveAttribute(
            'href',
            '/admin/fundraiser/publications/' + space
          );
          await expect(link).toContainText(title);
          await page.keyboard.press('Tab');
          await link.focus();
          await expect(link).toBeFocused();
          await expect(link).toBeInViewport({ ratio: 1 });
          await expect(link).toHaveCSS('outline-style', 'solid');
          expect(
            await link.evaluate((element) =>
              Number.parseFloat(getComputedStyle(element).outlineWidth)
            )
          ).toBeGreaterThan(0);
        }
      });

      await test.step('calendar details open and close by keyboard with restored focus', async () => {
        const batchesLink = main.locator(
          '[data-og7="publication-space"][data-og7-id="batches"]'
        );
        await batchesLink.focus();
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(/\/publications\/batches$/);
        await expect(main.locator('h1')).toBeFocused();
        await page.locator('#publication-day-2030-06-03').click();
        const opener = page.locator(
          '[data-og7="calendar-agenda-entry"][data-og7-id="first"]'
        );
        await opener.focus();
        await page.keyboard.press('Enter');
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        await expect(dialog).toHaveAccessibleName(/\S+/);
        const selectedBatch = dialog.locator('[data-og7="publication-batch"]');
        await expect(selectedBatch).toHaveCount(1);
        await expect(selectedBatch).toHaveAttribute('data-og7-id', 'first');
        await expect(selectedBatch).toContainText('LinkedIn');
        if (viewport.width === 1536)
          await page.screenshot({
            path: testInfo.outputPath('publications-calendar-detail-1536.png'),
            animations: 'disabled'
          });
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(opener).toBeFocused();
        await expect(opener).toBeInViewport({ ratio: 1 });
      });

      if (viewport.width === 1536)
        await test.step('the desktop writing and editorial calendar pages have read-only review captures', async () => {
          await openSpace(page, 'drafts');
          await expect(
            page.locator('#attention-object-draft-first')
          ).toBeVisible();
          await expectAdminFontsReady(page);
          await expect(page.getByRole('dialog')).toBeHidden();
          await page.screenshot({
            path: testInfo.outputPath('publications-drafts-1536.png'),
            animations: 'disabled',
            fullPage: true
          });
          await openSpace(page, 'calendar');
          const calendar = page.locator('[data-og7="publication-calendar"]');
          await expect(calendar.locator('[data-og7-date]')).toHaveCount(42);
          await expectAdminFontsReady(page);
          await expect(page.getByRole('dialog')).toBeHidden();
          await page.screenshot({
            path: testInfo.outputPath('publications-calendar-1536.png'),
            animations: 'disabled',
            fullPage: true
          });
        });

      if (language === 'en' && viewport.width === 390)
        await test.step('200% mobile text retains local queue scrolling and readable workspace access', async () => {
          await openSpace(page, 'overview');
          await page.evaluate(() => {
            document.documentElement.style.fontSize = '200%';
          });
          await expect(page.locator('html')).toHaveCSS('font-size', '32px');
          await expectPageFits();
          await expect(scrolling).toHaveCSS('overflow-x', 'auto');
          const link = spaces.first();
          await link.focus();
          await expect(link).toBeFocused();
          await expect(link).toBeInViewport({ ratio: 1 });
          await page.screenshot({
            path: testInfo.outputPath(
              'publications-composition-390-text-200.png'
            ),
            animations: 'disabled',
            fullPage: true
          });
        });
      if (language === 'en' && viewport.width === 1536)
        await test.step('200% desktop text moves workspace access below the queue without horizontal page scrolling', async () => {
          await openSpace(page, 'overview');
          await page.evaluate(() => {
            document.documentElement.style.fontSize = '200%';
          });
          await expect(page.locator('html')).toHaveCSS('font-size', '32px');
          await expectPageFits();
          const queueBox = (await queue.boundingBox())!;
          const navigationBox = (await spaces
            .first()
            .locator('..')
            .boundingBox())!;
          expect(navigationBox.y).toBeGreaterThanOrEqual(
            queueBox.y + queueBox.height - 1
          );
        });
      expect(mutations).toEqual([]);
      expect(automationRequests).toEqual([]);
    });
  }

for (const theme of ['mineral', 'night', 'graphite'] as const)
  for (const { language, width } of [
    { language: 'fr-CA', width: 390 },
    { language: 'en', width: 1280 }
  ]) {
    test(`publication spaces, queue and calendar remain readable with ${theme} in ${language} at ${width}px`, async ({
      page
    }) => {
      await page.clock.setFixedTime(new Date('2030-06-01T12:00:00Z'));
      const mutations = await fixtures(page);
      await page.addInitScript(
        ({ theme, language }) => {
          localStorage.setItem('openg7.language', language);
          localStorage.setItem(
            'openg7.pilotage.appearance.v1',
            JSON.stringify({ theme, system: false })
          );
        },
        { theme, language }
      );
      await page.setViewportSize({ width, height: 1000 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/admin/fundraiser/publications');
      const palette = publicationPalettes[theme];
      const spaces = page.locator('[data-og7="publication-space"]');
      await expect(spaces).toHaveCount(3);
      await expect(spaces.first()).toHaveCSS('background-color', palette.panel);
      await expect(spaces.first()).toHaveCSS('color', palette.text);
      const queue = page.locator('[data-og7="publication-queue"]');
      await expect(queue).toHaveCSS('background-color', palette.panel);
      const cards = queue.locator('[data-og7="publication-queue-card"]');
      await expect(cards).toHaveCount(6);
      await expect(cards.nth(1)).toHaveCSS(
        'background-color',
        palette.background
      );
      const scrolling = page.locator('#publication-queue-viewport');
      await expect(scrolling).toHaveCSS('overflow-x', 'auto');
      await expect(scrolling).toHaveCSS('scroll-behavior', 'auto');
      await scrolling.focus();
      await page.keyboard.press('End');
      await expect(cards.last()).toBeInViewport();

      await openSpace(page, 'batches');
      const calendar = page.locator('[data-og7="publication-calendar"]');
      const day = calendar.locator('[data-og7-date="2030-06-03"]');
      await expect(day).toHaveCSS('background-color', palette.background);
      await expect(page.locator('#publication-day-2030-06-03')).toHaveCSS(
        'color',
        palette.text
      );
      await page.locator('#publication-day-2030-06-03').click();
      const opener = page.locator(
        '[data-og7="calendar-agenda-entry"][data-og7-id="first"]'
      );
      await opener.focus();
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(dialog.locator('[data-og7="publication-batch"]')).toHaveCSS(
        'background-color',
        palette.panel
      );
      await page.keyboard.press('Escape');
      await expect(dialog).not.toBeVisible();
      await expect(opener).toBeFocused();
      expect(mutations).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1
        )
      ).toBe(true);
    });
  }

test('publication navigation, horizontal queue, desktop rail and calendar retain their responsive boundaries', async ({
  page
}) => {
  await page.clock.setFixedTime(new Date('2030-06-01T12:00:00Z'));
  const mutations = await fixtures(page);
  await page.goto('/admin/fundraiser/publications');
  const main = page.locator('[data-og7="publications-page"]');
  const spaces = main
    .locator('[data-og7="publication-space"]')
    .first()
    .locator('..');
  const queue = main.locator('[data-og7="publication-queue"]');
  for (const width of [
    599, 600, 601, 699, 700, 701, 899, 900, 901, 1199, 1200, 1201, 1536
  ]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect(main.locator(':scope > header')).toHaveCSS(
      'flex-direction',
      width <= 900 ? 'column' : 'row'
    );
    const rootFontSize = await page
      .locator('html')
      .evaluate((element) =>
        Number.parseFloat(getComputedStyle(element).fontSize)
      );
    const contentWidth = (await main.boundingBox())!.width;
    const contentRem = contentWidth / rootFontSize;
    const rail = contentRem >= 60;
    await expect
      .poll(() =>
        spaces.evaluate(
          (element) =>
            getComputedStyle(element).gridTemplateColumns.split(' ').length
        )
      )
      .toBe(rail || contentRem < 44 ? 1 : 3);
    const queueBox = (await queue.boundingBox())!;
    const navigationBox = (await spaces.boundingBox())!;
    if (rail) {
      expect(navigationBox.x).toBeGreaterThanOrEqual(
        queueBox.x + queueBox.width - 1
      );
      expect(navigationBox.y).toBeCloseTo(queueBox.y, 0);
    } else {
      expect(navigationBox.y).toBeGreaterThanOrEqual(
        queueBox.y + queueBox.height - 1
      );
    }
    const scrolling = queue.locator('#publication-queue-viewport');
    await expect(scrolling).toHaveCSS('overflow-x', 'auto');
    await scrolling.evaluate((element) => element.scrollTo({ left: 0 }));
    await expect(
      queue.getByRole('button', { name: 'Voir les lots précédents' })
    ).toBeDisabled();
    await expect(
      queue.getByRole('button', { name: 'Voir les lots suivants' })
    ).toBeEnabled();
    expect(
      await scrolling.evaluate(
        (element) => element.scrollWidth > element.clientWidth
      )
    ).toBe(true);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1
      )
    ).toBe(true);
  }
  await openSpace(page, 'batches');
  const calendar = page.locator('[data-og7="publication-calendar"]');
  const day = calendar.locator('[data-og7-date="2030-06-03"]');
  const entry = day.locator('[data-og7="calendar-entry"]').first();
  for (const width of [699, 700, 701]) {
    await page.setViewportSize({ width, height: 1000 });
    const date = day.locator('#publication-day-2030-06-03');
    await expect(date).toBeVisible();
    expect((await date.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    if (width <= 700) await expect(entry).toBeHidden();
    else await expect(entry).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1
      )
    ).toBe(true);
  }
  expect(mutations).toEqual([]);
});

for (const browserTimezone of ['America/Toronto', 'Pacific/Honolulu']) {
  test.describe(`publication dates in browser ${browserTimezone}`, () => {
    test.use({ timezoneId: browserTimezone });

    test('slot notes preserve the instant and new slots use their selected timezone', async ({
      page
    }) => {
      await fixtures(page);
      const writes: Record<string, unknown>[] = [];
      await page.route(
        '**/api/admin/publication-slots/update',
        async (route) => {
          writes.push(route.request().postDataJSON());
          return route.fulfill({ json: { updated: true, slot } });
        }
      );
      await page.goto('/admin/fundraiser/publications/calendar');
      await page
        .locator('[data-og7="calendar-entry"][data-og7-id="slot-first"]')
        .click();
      const drawer = page.getByRole('dialog', { name: 'Détail du créneau' });
      await expect(
        drawer.getByLabel('Date et heure', { exact: true })
      ).toHaveValue('2030-06-03T16:00');
      await drawer
        .getByLabel('Notes', { exact: true })
        .fill('Note sans changement horaire');
      await drawer
        .getByRole('button', { name: 'Mettre a jour', exact: true })
        .click();
      await expect.poll(() => writes.length).toBe(1);
      expect(writes[0].startsAt).toBe(slot.startsAt);
      await expect(
        drawer.getByRole('button', { name: 'Fermer', exact: true })
      ).toBeEnabled();
      await drawer.getByRole('button', { name: 'Fermer', exact: true }).click();
      await page
        .getByRole('button', { name: 'Nouveau créneau', exact: true })
        .click();
      const form = page.locator('#new-slot-form');
      await form
        .getByLabel('Date et heure', { exact: true })
        .fill('2030-06-03T15:45');
      await form.getByLabel('Fuseau', { exact: true }).fill('Europe/Paris');
      await page.route('**/api/admin/publication-slots', async (route) => {
        if (route.request().method() === 'POST') {
          writes.push(route.request().postDataJSON());
          return route.fulfill({ json: { updated: true, slot } });
        }
        return route.fulfill({ json: { slots: [slot] } });
      });
      await form
        .getByRole('button', { name: 'Creer un creneau', exact: true })
        .click();
      await expect.poll(() => writes.length).toBe(2);
      expect(writes[1].startsAt).toBe('2030-06-03T13:45:00.000Z');
      expect(writes[1].timezone).toBe('Europe/Paris');
    });

    test('draft notes preserve the instant and date edits use Toronto', async ({
      page
    }) => {
      await fixtures(page);
      const writes: Record<string, unknown>[] = [];
      await page.route(
        '**/api/admin/publication-drafts/update',
        async (route) => {
          writes.push(route.request().postDataJSON());
          return route.fulfill({ json: { updated: true } });
        }
      );
      await page.goto('/admin/fundraiser/publications/drafts');
      const card = page.locator('#attention-object-draft-first');
      await card.getByRole('button', { name: 'Ouvrir', exact: true }).click();
      await card
        .getByText('Date, lien et note interne', { exact: true })
        .click();
      await expect(
        card.getByLabel('Planification', { exact: true })
      ).toHaveValue('2030-06-03T10:00');
      await card.getByLabel('Note revue', { exact: true }).fill('Note seule');
      await card
        .getByRole('button', { name: 'Enregistrer', exact: true })
        .click();
      await expect.poll(() => writes.length).toBe(1);
      expect(writes[0].scheduledAt).toBe(draft.scheduled_at);
      await expect(
        card.getByRole('button', { name: 'Enregistrer', exact: true })
      ).toBeEnabled();
      await card
        .getByLabel('Planification', { exact: true })
        .fill('2030-06-03T11:00');
      await card
        .getByRole('button', { name: 'Enregistrer', exact: true })
        .click();
      await expect.poll(() => writes.length).toBe(2);
      expect(writes[1].scheduledAt).toBe('2030-06-03T15:00:00.000Z');
    });
  });
}

test('publication preparation includes eligible sponsors beyond the first API page', async ({
  page
}) => {
  const { reads, mutations } = await preparationFixtures(page);
  await page.goto('/admin/fundraiser/publications/drafts');
  await expect(page.locator('#attention-object-draft-first')).toBeVisible();
  expect(reads).toHaveLength(0);
  await page
    .getByRole('button', { name: 'Préparer une publication', exact: true })
    .click();
  const eligible = page.getByRole('region', { name: 'Commandites pretes' });
  await expect(
    eligible.getByText('Commandite 26', { exact: true })
  ).toBeVisible();
  await expect(eligible.getByRole('article')).toHaveCount(23);
  for (const name of ['Commandite 23', 'Commandite 24', 'Commandite 25'])
    await expect(eligible.getByText(name, { exact: true })).toHaveCount(0);
  expect(reads.map((query) => query.get('page'))).toEqual(['1', '2']);
  expect(
    reads.every(
      (query) =>
        query.get('view') === 'candidates' && query.get('pageSize') === '25'
    )
  ).toBe(true);
  expect(mutations).toEqual([]);
});

test('a later sponsorship page failure is reported and a retry loads the complete preparation list', async ({
  page
}) => {
  const f = await preparationFixtures(page);
  f.failSecondPage(true);
  await page.goto('/admin/fundraiser/publications/drafts');
  await page
    .getByRole('button', { name: 'Préparer une publication', exact: true })
    .click();
  await expect(page.getByRole('alert')).toContainText('Impossible de charger');
  const eligible = page.getByRole('region', { name: 'Commandites pretes' });
  await expect(
    eligible.getByText('Commandite 01', { exact: true })
  ).toHaveCount(0);
  f.failSecondPage(false);
  await page.getByRole('button', { name: 'Actualiser', exact: true }).click();
  await expect(
    eligible.getByText('Commandite 26', { exact: true })
  ).toBeVisible();
  await expect(eligible.getByRole('article')).toHaveCount(23);
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(f.reads.map((query) => query.get('page'))).toEqual([
    '1',
    '2',
    '1',
    '2'
  ]);
  expect(f.mutations).toEqual([]);
});

test('orders active batches across channels and shows capacity, members and the slot timezone', async ({
  page
}) => {
  await fixtures(page);
  await page.goto('/admin/fundraiser/publications');
  const queue = page.locator('[data-og7="publication-queue"]');
  const cards = queue.locator('[data-og7="publication-queue-card"]');
  await expect(cards).toHaveCount(6);
  expect(
    await cards.evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('data-og7-id'))
    )
  ).toEqual(['first', 'second', 'third', 'fourth', 'invalid-date', 'undated']);
  await expect(cards.first()).toContainText('Prochain lot');
  await expect(cards.first()).toContainText('OpenG20');
  await expect(cards.first()).toContainText('3 / 5 commandites');
  await expect(cards.first()).toContainText('Atelier Boréal');
  await expect(cards.first()).toContainText('+ 2 à consulter dans le détail');
  await expect(cards.first()).toContainText('Europe/Paris');
  await expect(cards.first().locator('time')).toHaveText(/16[\s\S]*00/);
  await expect(cards.last()).toContainText('Date à définir');
  await expect(queue.getByRole('status')).toHaveText(
    '4 lot(s) planifié(s) · 2 à planifier'
  );
  // Draft filters live in their own workspace and do not change the overview.
  await openSpace(page, 'drafts');
  await page.getByRole('searchbox').fill('Unrelated draft search');
  await openSpace(page, 'overview');
  await expect(cards).toHaveCount(6);
});

test('supports keyboard navigation, reduced motion and opening details without losing edits', async ({
  page
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const mutations = await fixtures(page);
  await page.goto('/admin/fundraiser/publications');
  const queue = page.locator('[data-og7="publication-queue"]');
  const viewport = page.locator('#publication-queue-viewport');
  const previous = queue.getByRole('button', {
    name: 'Voir les lots précédents'
  });
  const next = queue.getByRole('button', { name: 'Voir les lots suivants' });
  await expect(previous).toBeDisabled();
  await expect(next).toBeEnabled();
  await viewport.focus();
  await viewport.press('ArrowRight');
  await expect(previous).toBeEnabled();
  await viewport.press('End');
  await expect(next).toBeDisabled();
  await viewport.press('Home');
  await expect(previous).toBeDisabled();
  await next.click();
  await expect(previous).toBeEnabled();
  await previous.click();
  await expect(previous).toBeDisabled();
  await expect(viewport).toHaveCSS('scroll-behavior', 'auto');

  await openSpace(page, 'drafts');
  await page
    .locator('#attention-object-draft-first')
    .getByRole('button', { name: 'Ouvrir' })
    .click();
  const title = page
    .locator('#attention-object-draft-first')
    .getByLabel('Titre', { exact: true });
  await title.fill('Texte non enregistré à préserver');
  await openSpace(page, 'overview');
  await queue.getByRole('button', { name: 'Voir le lot 1 — LinkedIn' }).click();
  await expect(page.locator('#attention-object-first')).toBeFocused();
  await expect(page).toHaveURL(/\/publications\/batches$/);
  await openSpace(page, 'drafts');
  await expect(title).toHaveValue('Texte non enregistré à préserver');
  expect(mutations).toEqual([]);
});

test('fits mobile, scrolls to later batches and has accessible controls in both languages', async ({
  page
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fixtures(page);
  await page.goto('/admin/fundraiser/publications');
  const queue = page.locator('[data-og7="publication-queue"]');
  await expect(
    queue.getByRole('heading', { name: 'Les prochains lots' })
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true);
  const viewport = page.locator('#publication-queue-viewport');
  await viewport.scrollIntoViewIfNeeded();
  await viewport.evaluate((element) =>
    element.scrollTo({ left: element.scrollWidth })
  );
  await expect(
    queue.getByRole('button', { name: 'Voir les lots suivants' })
  ).toBeDisabled();
  await expect(
    queue.getByRole('button', { name: 'Voir le lot 6 — Facebook' })
  ).toBeInViewport();
  await viewport.evaluate((element) => element.scrollTo({ left: 0 }));
  const accessibility = await new AxeBuilder({ page })
    .include('[data-og7="publication-queue"]')
    .analyze();
  expect(accessibility.violations).toEqual([]);
  await queue.screenshot({
    path: testInfo.outputPath('publication-queue-mobile.png')
  });

  await page
    .getByRole('button', { name: 'Switch administration language to English' })
    .click();
  await expect(
    queue.getByRole('heading', { name: 'Upcoming batches' })
  ).toBeVisible();
  await expect(
    queue.getByRole('button', { name: 'View batch 1 — LinkedIn' })
  ).toBeVisible();
  await expect(queue).not.toContainText('admin.publicationQueue');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await queue.screenshot({
    path: testInfo.outputPath('publication-queue-desktop.png')
  });
});

test('announces loading then an empty queue when only completed batches remain', async ({
  page
}) => {
  await fixtures(
    page,
    batches.filter(
      (item) => item.status === 'published' || item.status === 'cancelled'
    )
  );
  let release!: () => void;
  const loaded = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/admin/publication-batches', async (route) => {
    await loaded;
    await route.fallback();
  });
  await page.goto('/admin/fundraiser/publications');
  const queue = page.locator('[data-og7="publication-queue"]');
  await expect(queue.getByRole('status')).toHaveText(
    'Chargement des prochains lots…'
  );
  release();
  await expect(queue.getByRole('status')).toContainText('Aucun lot à venir');
  await expect(
    queue.getByRole('button', { name: 'Voir les lots suivants' })
  ).toHaveCount(0);
  await expect(
    queue.locator('[data-og7="publication-queue-card"]')
  ).toHaveCount(0);
});

test('recovers from a failed load and updates navigation when data changes', async ({
  page
}) => {
  await fixtures(page);
  await page.route('**/api/admin/publication-batches', (route) =>
    route.fulfill({ status: 503, json: {} })
  );
  await page.goto('/admin/fundraiser/publications');
  const queue = page.locator('[data-og7="publication-queue"]');
  await expect(queue.getByRole('alert')).toContainText('indisponible');
  await page.unroute('**/api/admin/publication-batches');
  await queue.getByRole('button', { name: 'Réessayer' }).click();
  await expect(
    queue.locator('[data-og7="publication-queue-card"]')
  ).toHaveCount(6);
  await expect(
    queue.getByRole('button', { name: 'Voir les lots suivants' })
  ).toBeEnabled();
  await page.route('**/api/admin/publication-batches', (route) =>
    route.fulfill({ json: { batches: [batch('only', null, 'open')] } })
  );
  await page.getByRole('button', { name: 'Actualiser', exact: true }).click();
  await expect(
    queue.locator('[data-og7="publication-queue-card"]')
  ).toHaveCount(1);
  await expect(
    queue.getByRole('button', { name: 'Voir les lots suivants' })
  ).toBeDisabled();
  await expect(queue.getByText('Prochain lot', { exact: true })).toHaveCount(0);
});

test('opens on a compact hub with three distinct pages and keyboard links', async ({
  page
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 1050 });
  await fixtures(page);
  await page.goto('/admin/fundraiser/publications');
  const main = page.locator('[data-og7="publications-page"]');
  await expect(
    page.getByRole('heading', { name: 'Publications', exact: true })
  ).toBeVisible();
  await expect(main.locator('input, textarea, select')).toHaveCount(0);
  await expect(main.getByRole('tablist')).toHaveCount(0);
  await expect(main.locator('[data-og7="publication-space"]')).toHaveCount(3);
  await page.screenshot({
    path: testInfo.outputPath('publications-overview-desktop.png')
  });
  const writing = page.locator(
    '[data-og7="publication-space"][data-og7-id="drafts"]'
  );
  await writing.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/publications\/drafts$/);
  await expect(main.locator('h1')).toBeFocused();
  await expect(main.locator('h1')).toHaveText('R\u00e9daction et validation');
  await expect(main.locator('textarea')).toHaveCount(0);
  await expect(main.locator('[data-og7="publication-queue"]')).toHaveCount(0);
  await expect(
    main.locator(
      '[data-og7="publication-batch"], [data-og7="publication-slot"]'
    )
  ).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Préparer une publication', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Commandites pretes' })
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await openSpace(page, 'overview');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath('publications-overview-mobile.png'),
    fullPage: true
  });
});

test('shows one editor at a time and preserves other unsaved drafts through a save and refresh', async ({
  page
}) => {
  const second = {
    ...draft,
    id: 'draft-second',
    sponsor_company_name: 'Atelier Rivage',
    status: 'draft' as const,
    batch_id: null,
    slot_id: null,
    scheduled_at: null
  };
  const records = [draft, second];
  await fixtures(page, batches, records);
  const writes: Record<string, unknown>[] = [];
  await page.route('**/api/admin/publication-drafts/update', async (route) => {
    const payload = route.request().postDataJSON();
    writes.push(payload);
    records[1] = { ...second, title: payload.title };
    await route.fulfill({ json: { updated: true, draft: records[1] } });
  });
  await page.goto('/admin/fundraiser/publications');
  await openSpace(page, 'drafts');
  const first = page.locator(
    '[data-og7="publication-draft"][data-og7-id="draft-first"]'
  );
  const other = page.locator(
    '[data-og7="publication-draft"][data-og7-id="draft-second"]'
  );
  await first.getByRole('button', { name: 'Ouvrir' }).click();
  await first
    .getByLabel('Titre', { exact: true })
    .fill('Texte encore en cours');
  await expect(first.getByText('Modifications non enregistrées')).toBeVisible();
  await expect(
    first.getByLabel('URL publique', { exact: true })
  ).not.toBeVisible();
  await other.getByRole('button', { name: 'Ouvrir' }).click();
  await expect(first.getByLabel('Titre', { exact: true })).toHaveCount(0);
  await other.getByLabel('Titre', { exact: true }).fill('Texte prêt');
  await other.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Brouillon enregistré.' })
  ).toBeVisible();
  expect(writes).toHaveLength(1);
  expect(writes[0]?.title).toBe('Texte prêt');
  await page.getByRole('button', { name: 'Actualiser', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Actualiser', exact: true })
  ).toBeEnabled();
  await first.getByRole('button', { name: 'Ouvrir' }).click();
  await expect(first.getByLabel('Titre', { exact: true })).toHaveValue(
    'Texte encore en cours'
  );
  await expect(first.getByText('Modifications non enregistrées')).toBeVisible();
  await first.getByRole('button', { name: 'Fermer' }).click();
  await expect(first.getByRole('button', { name: 'Ouvrir' })).toBeFocused();
});

test('reveals creation, history and secondary publication actions only on request', async ({
  page
}) => {
  const mutations = await fixtures(page);
  await page.goto('/admin/fundraiser/publications');
  await openSpace(page, 'batches');
  await expect(page.locator('#new-batch-form')).toHaveCount(0);
  await expect(
    page.locator('[data-og7="calendar-entry"][data-og7-id="published"]')
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Nouveau lot', exact: true }).click();
  await expect(
    page.locator('#new-batch-form').getByLabel('Canal')
  ).toBeVisible();
  await page.getByLabel('Inclure les éléments publiés et annulés').check();
  await expect(
    page.locator('[data-og7="calendar-entry"][data-og7-id="published"]')
  ).toBeVisible();
  const first = page.locator(
    '[data-og7="publication-batch"][data-og7-id="first"]'
  );
  await page
    .locator('[data-og7="calendar-entry"][data-og7-id="first"]')
    .click();
  await expect(
    first.getByRole('button', { name: 'Marquer comme publiée manuellement' })
  ).toHaveCount(0);
  await expect(
    first.getByRole('button', { name: 'Annuler le lot', exact: true })
  ).not.toBeVisible();
  await first.getByText('Autres actions', { exact: true }).click();
  await expect(
    first.getByRole('button', { name: 'Marquer comme publiée manuellement' })
  ).toHaveCount(0);
  await first
    .getByRole('button', { name: 'Annuler le lot', exact: true })
    .click();
  await expect(page.locator('[data-og7="confirm-action"]')).toBeVisible();
  expect(mutations).toEqual([]);
  await page.keyboard.press('Escape');
  await openSpace(page, 'calendar');
  await expect(page.locator('#new-slot-form')).toHaveCount(0);
  await page.getByRole('button', { name: 'Nouveau créneau' }).click();
  await expect(
    page.locator('#new-slot-form').getByLabel('Date et heure')
  ).toBeVisible();
});

test('keeps all workspaces accessible in French and English on mobile', async ({
  page
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fixtures(page);
  await page.goto('/admin/fundraiser/publications');
  for (const language of ['fr', 'en']) {
    if (language === 'en')
      await page
        .getByRole('button', {
          name: 'Switch administration language to English'
        })
        .click();
    for (const view of ['overview', 'drafts', 'batches', 'calendar'] as const) {
      await openSpace(page, view);
      if (view === 'drafts' && language === 'fr')
        await page
          .locator('[data-og7="publication-draft"]')
          .first()
          .getByRole('button', {
            name: language === 'fr' ? 'Ouvrir' : 'Open',
            exact: true
          })
          .click();
      const result = await new AxeBuilder({ page })
        .include('[data-og7="publications-page"]')
        .analyze();
      expect(result.violations).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth
        )
      ).toBe(true);
      await expect(
        page.locator('[data-og7="publications-page"]')
      ).not.toContainText('admin.publications.');
    }
  }
});

test('restores the page and unsaved content through browser back and forward without reloading data', async ({
  page
}) => {
  await fixtures(page);
  const reads: string[] = [];
  page.on('request', (request) => {
    if (
      request.url().includes('/api/admin/publication-') &&
      request.method() === 'GET'
    )
      reads.push(request.url());
  });
  await page.goto('/admin/fundraiser/publications/drafts');
  const draftCard = page.locator('#attention-object-draft-first');
  await draftCard.getByRole('button', { name: 'Ouvrir' }).click();
  await draftCard
    .getByLabel('Titre', { exact: true })
    .fill('Texte à conserver');
  await openSpace(page, 'calendar');
  await expect(page).toHaveURL(/\/publications\/calendar$/);
  await page.goBack();
  await expect(page.locator('h1')).toHaveText('Publications');
  await page.goBack();
  await expect(page).toHaveURL(/\/publications\/drafts$/);
  await expect(draftCard.getByLabel('Titre', { exact: true })).toHaveValue(
    'Texte à conserver'
  );
  await page.goForward();
  await page.goForward();
  await expect(page.locator('h1')).toHaveText('Calendrier éditorial');
  expect(reads).toHaveLength(3);
});

test('opens and refreshes each dedicated URL and rejects unknown publication pages', async ({
  page,
  request
}) => {
  await fixtures(page);
  for (const [space, title] of [
    ['drafts', 'Rédaction et validation'],
    ['batches', 'Lots de publication'],
    ['calendar', 'Calendrier éditorial']
  ]) {
    const response = await page.goto('/admin/fundraiser/publications/' + space);
    expect(response?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveText(title!);
    await page.reload();
    await expect(page.locator('h1')).toHaveText(title!);
    await expect(page.locator('[data-og7="publications-home"]')).toBeVisible();
    await expect(page.locator('[data-og7="publication-queue"]')).toHaveCount(0);
    await expect(
      page.locator('[data-og7="publications-page"]')
    ).not.toContainText('admin.publications.');
  }
  expect(
    (await request.get('/admin/fundraiser/publications/unknown')).status()
  ).toBe(404);
  expect(
    (
      await request.get('/admin/fundraiser/publications/drafts/unknown')
    ).status()
  ).toBe(404);
});

test('requires an admin session when opening a dedicated publication page', async ({
  page
}) => {
  await page.route('**/api/**', (route) =>
    route.fulfill({ status: 401, json: {} })
  );
  await page.goto('/admin/fundraiser/publications/calendar');
  await expect(page).toHaveURL(/\/admin\/login\?returnUrl=/);
  expect(new URL(page.url()).searchParams.get('returnUrl')).toBe(
    '/admin/fundraiser/publications/calendar'
  );
  await expect(page.locator('[data-og7="publications-page"]')).toHaveCount(0);
});

for (const status of [401, 403]) {
  test(`a ${status} draft mutation respects session validity without a retry or success`, async ({
    page
  }) => {
    const record = {
      ...draft,
      status: 'draft' as const,
      batch_id: null,
      slot_id: null,
      scheduled_at: null
    };
    await fixtures(page, batches, [record]);
    const writes: Record<string, unknown>[] = [];
    let reads = 0;
    await page.route('**/api/admin/publication-drafts**', (route) => {
      if (route.request().method() === 'GET') {
        reads++;
        return route.fulfill({ json: { drafts: [record] } });
      }
      writes.push(route.request().postDataJSON());
      return route.fulfill({ status, json: {} });
    });
    await page.goto('/admin/fundraiser/publications/drafts');
    const card = page.locator('#attention-object-draft-first');
    await card.getByRole('button', { name: 'Ouvrir', exact: true }).click();
    const title = card.getByLabel('Titre', { exact: true });
    await title.fill('Révision privée à conserver');
    const save = card.getByRole('button', {
      name: 'Enregistrer',
      exact: true
    });
    await save.click();
    if (status === 401) {
      await expect(page).toHaveURL(/\/admin\/login/);
      await expect(card).toHaveCount(0);
      expect(
        await page.evaluate(() =>
          sessionStorage.getItem('openg7-admin-session-token')
        )
      ).toBeNull();
    } else {
      await expect(page.getByRole('alert')).toContainText(
        'Impossible de charger'
      );
      await expect(title).toHaveValue('Révision privée à conserver');
      await expect(
        card.getByText('Modifications non enregistrées')
      ).toBeVisible();
      await expect(save).toBeEnabled();
    }
    await expect(
      page.getByText('Brouillon enregistré.', { exact: true })
    ).toHaveCount(0);
    expect(writes).toHaveLength(1);
    expect(writes[0]?.draftId).toBe(record.id);
    expect(writes[0]?.title).toBe('Révision privée à conserver');
    expect(reads).toBe(1);
  });
}

test('calendar places batches by Toronto date, navigates months and filters channels', async ({
  page
}, testInfo) => {
  await page.clock.setFixedTime(new Date('2030-06-01T12:00:00Z'));
  await page.setViewportSize({ width: 1600, height: 1200 });
  const mutations = await fixtures(page, [
    ...batches,
    batch('late-night', '2030-06-04T02:00:00Z')
  ]);
  await page.goto('/admin/fundraiser/publications/batches');
  const calendar = page.locator('[data-og7="publication-calendar"]');
  await expect(page.locator('[data-og7="calendar-month"]')).toHaveText(
    'juin 2030'
  );
  await expect(calendar.locator('[data-og7-date]')).toHaveCount(42);
  const monday = calendar.locator('[data-og7-date="2030-06-03"]');
  await expect(monday.locator('[data-og7="calendar-entry"]')).toHaveCount(2);
  await expect(monday.locator('[data-og7-id="first"]')).toContainText(
    /10\s*h\s*00/
  );
  await expect(monday.locator('[data-og7-id="late-night"]')).toContainText(
    /22\s*h\s*00/
  );
  await expect(calendar).toContainText('America/Toronto');
  await expect(
    calendar.locator('[data-og7="calendar-undated-entry"]')
  ).toHaveCount(2);
  await expect(page.locator('[data-og7="publication-batch"]')).toHaveCount(0);
  await page.screenshot({
    path: testInfo.outputPath('publication-calendar-desktop.png'),
    fullPage: true
  });

  await calendar.getByRole('button', { name: 'LinkedIn', exact: true }).click();
  await expect(calendar.locator('[data-og7="calendar-entry"]')).toHaveCount(1);
  await calendar
    .getByRole('button', { name: 'Tous les canaux', exact: true })
    .click();
  await calendar.getByRole('button', { name: 'Mois suivant' }).click();
  await expect(page.locator('[data-og7="calendar-month"]')).toHaveText(
    'juillet 2030'
  );
  await expect(calendar.getByRole('status')).toContainText(
    'Aucune publication'
  );
  await calendar.getByRole('button', { name: 'Mois précédent' }).click();
  await calendar.getByLabel('Choisir un mois').fill('2030-12');
  await calendar.getByRole('button', { name: 'Mois suivant' }).click();
  await expect(page.locator('[data-og7="calendar-month"]')).toHaveText(
    'janvier 2031'
  );
  await calendar.getByRole('button', { name: 'Aujourd’hui' }).click();
  await expect(page.locator('#publication-day-2030-06-01')).toHaveAttribute(
    'aria-current',
    'date'
  );
  expect(mutations).toEqual([]);
});

test('calendar expands busy days and opens a single detail drawer with restored focus', async ({
  page
}, testInfo) => {
  const extra = Array.from({ length: 4 }, (_, index) =>
    batch('extra-' + index, `2030-06-03T${15 + index}:00:00Z`)
  );
  const mutations = await fixtures(page, [...batches, ...extra]);
  await page.goto('/admin/fundraiser/publications/batches');
  const monday = page.locator('[data-og7-date="2030-06-03"]');
  await expect(monday.locator('[data-og7="calendar-entry"]')).toHaveCount(3);
  await monday.getByRole('button', { name: '+ 2 autres' }).click();
  await expect(page.locator('#publication-day-agenda')).toBeFocused();
  await expect(page.locator('[data-og7="calendar-agenda-entry"]')).toHaveCount(
    5
  );
  const opener = page.locator(
    '[data-og7="calendar-agenda-entry"][data-og7-id="extra-3"]'
  );
  await opener.click();
  const drawer = page.getByRole('dialog', { name: 'Détail du lot' });
  await expect(drawer).toBeVisible();
  await expect(drawer.locator('[data-og7-id="extra-3"]')).toBeVisible();
  await expect(page.locator('[data-og7="publication-batch"]')).toHaveCount(1);
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-og7="admin-drawer"][open]')
        .analyze()
    ).violations
  ).toEqual([]);
  await page.screenshot({
    path: testInfo.outputPath('publication-calendar-detail.png')
  });
  await page.keyboard.press('Escape');
  await expect(drawer).not.toBeVisible();
  await expect(opener).toBeFocused();
  expect(mutations).toEqual([]);
});

test('calendar supports keyboard dates, mobile day agenda and English without overflow', async ({
  page
}, testInfo) => {
  await fixtures(page);
  await page.goto('/admin/fundraiser/publications/batches');
  await page.getByLabel('Choisir un mois').fill('2030-12');
  await page.locator('#publication-day-2030-12-31').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#publication-day-2031-01-01')).toBeFocused();
  await expect(page.locator('[data-og7="calendar-month"]')).toHaveText(
    'janvier 2031'
  );
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#publication-day-2030-12-25')).toBeFocused();
  await page.getByLabel('Choisir un mois').fill('2030-06');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#publication-day-2030-06-03').click();
  await expect(
    page.locator('[data-og7="calendar-agenda-entry"][data-og7-id="first"]')
  ).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath('publication-calendar-mobile.png'),
    fullPage: true
  });
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth
      )
    ).toBe(true);
  }
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-og7="publications-page"]')
        .analyze()
    ).violations
  ).toEqual([]);
  await page
    .getByRole('button', { name: 'Switch administration language to English' })
    .click();
  await expect(page.locator('[data-og7="calendar-month"]')).toHaveText(
    'June 2030'
  );
  await expect(
    page.getByRole('button', { name: 'Previous month' })
  ).toBeVisible();
  await expect(
    page.locator('[data-og7="publication-calendar"]')
  ).not.toContainText('admin.publicationCalendar.');
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-og7="publications-page"]')
        .analyze()
    ).violations
  ).toEqual([]);
});

test('editorial calendar opens slot assignments and calendar failures can be retried', async ({
  page
}) => {
  const mutations = await fixtures(page);
  await page.route('**/api/admin/publication-slots', (route) =>
    route.fulfill({ status: 503, json: {} })
  );
  await page.goto('/admin/fundraiser/publications/calendar');
  const calendar = page.locator('[data-og7="publication-calendar"]');
  await expect(calendar.getByRole('alert')).toContainText('indisponible');
  await page.unroute('**/api/admin/publication-slots');
  await calendar.getByRole('button', { name: 'Réessayer' }).click();
  await calendar
    .locator('[data-og7="calendar-entry"][data-og7-id="slot-first"]')
    .click();
  const drawer = page.getByRole('dialog', { name: 'Détail du créneau' });
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText('Europe/Paris');
  await expect(drawer).toContainText(/16\s*h\s*00/);
  await expect(
    drawer.getByRole('button', { name: 'Assigner le lot', exact: true })
  ).toBeDisabled();
  await drawer.getByRole('button', { name: 'Fermer', exact: true }).click();
  expect(mutations).toEqual([]);
});

test('calendar moves a batch only after a confirmed schedule and keeps failed changes retryable in the drawer', async ({
  page
}) => {
  const records = [batch('moving', '2030-06-03T14:00:00Z')];
  await fixtures(page, records);
  let attempts = 0;
  await page.route(
    '**/api/admin/publication-batches/schedule',
    async (route) => {
      attempts++;
      if (attempts === 1) return route.fulfill({ status: 503, json: {} });
      const payload = route.request().postDataJSON();
      records[0] = {
        ...records[0]!,
        scheduledAt: payload.scheduledAt,
        status: 'scheduled'
      };
      return route.fulfill({ json: { updated: true, batch: records[0] } });
    }
  );
  await page.goto('/admin/fundraiser/publications/batches');
  await page
    .locator('[data-og7="calendar-entry"][data-og7-id="moving"]')
    .click();
  const drawer = page.getByRole('dialog', { name: 'Détail du lot' });
  await drawer.locator('input[type="datetime-local"]').fill('2030-07-15T12:00');
  await drawer.getByRole('button', { name: 'Planifier', exact: true }).click();
  await expect(drawer.getByRole('alert')).toBeVisible();
  await expect(page.locator('[data-og7="calendar-month"]')).toHaveText(
    'juin 2030'
  );
  await expect(drawer.locator('input[type="datetime-local"]')).toHaveValue(
    '2030-07-15T12:00'
  );
  await drawer.getByRole('button', { name: 'Planifier', exact: true }).click();
  await expect(drawer.getByRole('alert')).toHaveCount(0);
  await expect(page.locator('[data-og7="calendar-month"]')).toHaveText(
    'juillet 2030'
  );
  await drawer.getByRole('button', { name: 'Fermer', exact: true }).click();
  await expect(
    page.locator('[data-og7-date="2030-07-15"] [data-og7-id="moving"]')
  ).toBeVisible();
  expect(attempts).toBe(2);
});

test('a refused publication read purges private edits, retries explicitly and expires only on 401', async ({
  page
}) => {
  const mutations = await fixtures(page);
  let status = 200;
  const reads: string[] = [];
  page.on('request', (request) => reads.push(new URL(request.url()).pathname));
  await page.route('**/api/admin/publication-drafts**', (route) =>
    status === 200 ? route.fallback() : route.fulfill({ status, json: {} })
  );
  await page.goto('/admin/fundraiser/publications/drafts');
  const card = page.locator('#attention-object-draft-first');
  await card.getByRole('button', { name: 'Ouvrir', exact: true }).click();
  await card
    .getByLabel('Titre', { exact: true })
    .fill('Synthetic private revision');
  expect(reads).not.toContain('/api/admin/sponsorships');
  expect(reads).not.toContain('/api/admin/social-publication-jobs');
  const refresh = page.getByRole('button', { name: 'Actualiser', exact: true });
  status = 403;
  await refresh.click();
  await expect(page.getByRole('alert')).toContainText(
    'Votre session ne permet pas'
  );
  await expect(card).toHaveCount(0);
  expect(
    await page.evaluate(
      () => !!sessionStorage.getItem('openg7-admin-session-token')
    )
  ).toBe(true);
  status = 200;
  await refresh.click();
  await card.getByRole('button', { name: 'Ouvrir', exact: true }).click();
  await expect(card.getByLabel('Titre', { exact: true })).toHaveValue(
    draft.title
  );
  status = 401;
  await refresh.click();
  await expect(page).toHaveURL(/\/admin\/login/);
  await expect(card).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem('openg7-admin-session-token')
    )
  ).toBeNull();
  expect(mutations).toEqual([]);
});

test('social jobs are read only when batches open and reused across navigation', async ({
  page
}) => {
  const mutations = await fixtures(page);
  let jobs = 0;
  await page.route('**/api/admin/social-publication-jobs', (route) => {
    jobs++;
    return route.fallback();
  });
  await page.goto('/admin/fundraiser/publications');
  await expect(
    page.locator('[data-og7="publication-queue-card"]').first()
  ).toBeVisible();
  expect(jobs).toBe(0);
  await openSpace(page, 'batches');
  await expect.poll(() => jobs).toBe(1);
  await openSpace(page, 'calendar');
  await openSpace(page, 'batches');
  await expect(page.locator('#publication-panel-batches')).toBeVisible();
  expect(jobs).toBe(1);
  expect(mutations).toEqual([]);
});
