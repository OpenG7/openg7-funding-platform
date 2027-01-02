import type { Locator, Page } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import type { AdminDashboardResponse } from '@openg7/funding-core';

import { cockpitFixtures } from './support/cockpit-fixtures.js';
import { setupFixture } from './support/setup-fixtures.js';
import { expect, test } from './support/test.js';

async function fixtures(page: Page) {
  await page.addInitScript(() => {
    sessionStorage.setItem(
      'openg7-admin-session-token',
      'openg7-admin-session.cockpit-fixture'
    );
    sessionStorage.setItem(
      'openg7-admin-session-expires-at',
      '2099-01-01T00:00:00Z'
    );
  });
  const data = cockpitFixtures();
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.startsWith('/api/admin/cockpit/')) {
      const block = path.split('/').pop() as keyof typeof data;
      await route.fulfill({ json: data[block] });
    } else if (path.endsWith('/dashboard'))
      await route.fulfill({ json: { data_available: false } });
    else await route.fulfill({ status: 503, json: {} });
  });
  return data;
}
const metrics = (page: Page) =>
  page.locator('[data-og7="cockpit-finance-details"]');
const activity = (page: Page) =>
  page.locator('[data-og7="cockpit-activity-feed"]');
const systems = (page: Page) => page.locator('[data-og7="cockpit-systems"]');

async function openDiagnostics(page: Page): Promise<void> {
  await page.locator('[data-og7="dashboard-supervision"] > summary').click();
}

async function renderedDashboardFixtures(
  page: Page,
  operations: Partial<
    Pick<
      AdminDashboardResponse,
      'sponsorship_review' | 'feed_publication' | 'last_updated_at'
    >
  > = {}
) {
  const data = await fixtures(page);
  // Empty synthetic operations render the dashboard's own layout surfaces.
  const dashboard: AdminDashboardResponse = {
    data_source: 'database',
    data_available: true,
    totals: {
      total_received: 0,
      total_refunded: 0,
      total_disputed: 0,
      current_available_estimate: 0,
      currency: 'CAD',
      contributions_count: 0,
      paid_contributions_count: 0
    },
    sponsorship_review: { total: 0, pending: 0, approved: 0, rejected: 0 },
    feed_publication: { planned: 0, drafted: 0, published: 0, active: 0 },
    stripe_events: { failed: 0, processing: 0, last_failed_at: null },
    recent_contributions: [],
    last_updated_at: data.metrics.generatedAt,
    ...operations
  };
  await page.route('**/api/admin/dashboard?view=overview', (route) =>
    route.fulfill({ json: dashboard })
  );
  return data;
}

async function gridColumns(element: Locator): Promise<number> {
  return element.evaluate(
    (node) => getComputedStyle(node).gridTemplateColumns.split(' ').length
  );
}

const cockpitPalettes = {
  mineral: {
    panel: 'rgb(255, 255, 255)',
    border: 'rgb(216, 224, 236)',
    accent: 'rgb(54, 93, 136)'
  },
  night: {
    panel: 'rgb(16, 44, 64)',
    border: 'rgb(50, 101, 121)',
    accent: 'rgb(104, 216, 227)'
  },
  graphite: {
    panel: 'rgb(37, 41, 47)',
    border: 'rgb(86, 97, 110)',
    accent: 'rgb(176, 210, 235)'
  }
} as const;

for (const theme of ['mineral', 'night', 'graphite'] as const) {
  for (const { language, width } of [
    { language: 'fr-CA', width: 390 },
    { language: 'en', width: 1536 }
  ] as const) {
    test(`cockpit CSS keeps ${theme} panels and rendered trends readable in ${language} at ${width}px`, async ({
      page
    }, testInfo) => {
      await page.setViewportSize({ width, height: 950 });
      await page.addInitScript(
        ({ theme, language }) => {
          localStorage.setItem('openg7.language', language);
          localStorage.setItem(
            'openg7.pilotage.appearance.v1',
            JSON.stringify({ theme, system: false, density: 'comfortable' })
          );
        },
        { theme, language }
      );
      await renderedDashboardFixtures(page);
      await page.goto('/admin/fundraiser');
      await page.locator('[data-og7="metrics-toggle"]').click();
      await expect(metrics(page).getByRole('article')).toHaveCount(4);
      await expect(page.locator('html')).toHaveAttribute('lang', language);
      await expect(page.locator('html')).toHaveAttribute(
        'data-og7-pilot-theme',
        theme
      );
      if (theme === 'night') {
        await page
          .getByRole('dialog')
          .screenshot({ path: testInfo.outputPath('fund-report-night.png') });
      }
      await page.getByRole('tab', { name: /^(Activité|Activity)$/ }).click();
      for (const panel of [activity(page)]) {
        await expect(panel).toHaveCSS(
          'background-color',
          cockpitPalettes[theme].panel
        );
        await expect(panel).toHaveCSS(
          'border-top-color',
          cockpitPalettes[theme].border
        );
        await expect(panel).toHaveCSS('border-top-width', '1px');
        await expect(panel).toHaveCSS('border-radius', '14px');
        await expect(panel).toHaveCSS('padding', '20px');
      }
      await page
        .getByRole('tab', { name: /^(Opérations|Operations)$/ })
        .click();
      const summaryPanel = page
        .getByRole('region', {
          name:
            language === 'en' ? 'Operations summary' : 'Synthèse des opérations'
        })
        .getByRole('article')
        .first();
      await expect(summaryPanel).toHaveCSS(
        'background-color',
        cockpitPalettes[theme].panel
      );
      await expect(summaryPanel).toHaveCSS('border-radius', '14px');
      await expect(
        summaryPanel.locator('dl').filter({ hasText: /Approuvées|Approved/ })
      ).toHaveCSS('display', 'grid');
      await expect(summaryPanel.getByRole('definition')).toHaveCount(4);
      await page
        .getByRole('tab', { name: /^(Indicateurs|Indicators)$/ })
        .click();
      const metricGrid = page
        .locator('[data-og7="cockpit-metric"][data-og7-id="sponsorships"]')
        .locator('..');
      await expect
        .poll(() => gridColumns(metricGrid))
        .toBe(width === 390 ? 1 : 2);
      await expect(metricGrid).toHaveCSS('gap', '16px');
      const chart = metricGrid
        .locator('[data-og7-id="sponsorships"]')
        .locator('[data-og7="cockpit-trend-chart"]')
        .first();
      await expect(chart).toBeVisible();
      await expect(chart).toHaveCSS('height', '40px');
      await expect(chart).toHaveCSS('display', 'block');
      await expect(chart).toHaveCSS('overflow', 'visible');
      await expect(chart.locator('polyline').last()).toHaveCSS(
        'stroke',
        cockpitPalettes[theme].accent
      );
      await page.keyboard.press('Escape');
      await openDiagnostics(page);
      const connection = systems(page).locator(
        '[data-og7="stripe-check"][data-og7-id="connection"]'
      );
      await expect(connection).toHaveCSS('display', 'flex');
      await expect(connection).toHaveCSS('flex-direction', 'column');
      await expect(connection).toHaveCSS('gap', '6.4px');
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1
        )
      ).toBe(true);
    });
  }
}

test('the financial detail panel reflows to its own width', async ({
  page
}) => {
  await renderedDashboardFixtures(page);
  await page.setViewportSize({ width: 1536, height: 900 });
  await page.goto('/admin/fundraiser');
  await page.locator('[data-og7="metrics-toggle"]').click();
  const panel = page.getByRole('dialog');
  const grid = panel
    .locator('[data-og7="cockpit-metric"][data-og7-id="sponsorships"]')
    .locator('..');
  for (const width of [480, 800, 1200]) {
    await panel.evaluate(
      (node, width) => (node.style.width = width + 'px'),
      width
    );
    await expect.poll(() => gridColumns(grid)).toBe(width === 480 ? 1 : 2);
  }
});
test('system cards keep readable widths, reduced motion and visible keyboard focus', async ({
  page
}) => {
  await fixtures(page);
  await page.route('**/api/admin/setup-status', (route) =>
    route.fulfill({ json: setupFixture() })
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/admin/fundraiser/setup');
  const cards = page.locator('[data-og7="setup-system"]');
  await expect(cards).toHaveCount(5);
  const grid = cards.first().locator('..');
  for (const width of [390, 540, 541, 1250, 1251, 1536]) {
    await test.step(`${width}px viewport`, async () => {
      await page.setViewportSize({ width, height: 1000 });
      const available = (await grid.boundingBox())!.width;
      for (const card of await cards.all()) {
        const box = (await card.boundingBox())!;
        expect(box.width).toBeGreaterThanOrEqual(Math.min(320, available) - 1);
        expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
      }
      // The global reduced-motion rule caps transitions at 0.01ms with !important.
      const durationMs = await cards.first().evaluate((node) =>
        Math.max(
          ...getComputedStyle(node)
            .transitionDuration.split(',')
            .map(
              (duration) =>
                Number.parseFloat(duration) *
                (duration.trim().endsWith('ms') ? 1 : 1000)
            )
        )
      );
      expect(durationMs).toBeLessThanOrEqual(0.01);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1
        )
      ).toBe(true);
    });
  }
  // Choose the real system card by its existing hook, without a style class.
  const target = page.locator(
    '[data-og7="setup-system"][data-og7-id="database"]'
  );
  await target.focus();
  await expect(target).toHaveCSS('outline-width', '3px');
  await expect(target).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Enter');
  await expect(page.locator('#setup-database')).toBeFocused();
  await expect(page.locator('#setup-database details')).toHaveAttribute(
    'open',
    ''
  );
});

for (const language of ['fr-CA', 'en']) {
  for (const width of [390, 1280]) {
    test(`sponsorship trend explains a zero baseline and keeps daily values accessible in ${language} at ${width}px`, async ({
      page
    }, testInfo) => {
      const data = await fixtures(page);
      await page.setViewportSize({ width, height: 900 });
      const series = Array.from({ length: 30 }, (_, index) => ({
        day: `2026-09-${String(index + 1).padStart(2, '0')}`,
        value: [21, 27, 28].includes(index) ? 1 : 0
      }));
      await page.route('**/api/admin/cockpit/metrics', (route) =>
        route.fulfill({
          json: {
            ...data.metrics,
            sponsorshipCount: 3,
            sponsorshipTrend: { current: 3, previous: 0, percent: null, series }
          }
        })
      );
      await page.goto('/admin/fundraiser');
      if (language === 'en') {
        await page
          .getByRole('button', {
            name: 'Switch administration language to English'
          })
          .click();
      }
      await page.locator('[data-og7="metrics-toggle"]').press('Enter');
      const card = page.locator(
        '[data-og7="cockpit-metric"][data-og7-id="sponsorships"]'
      );
      await expect(card.getByRole('definition')).toHaveCount(0);
      await expect(card).not.toContainText('%');
      const chart = card.locator('[data-og7="cockpit-trend-chart"]');
      await expect(chart).toBeVisible();
      await expect(chart).toHaveCSS('height', '40px');
      await expect(card.getByRole('table')).toBeHidden();
      await card.screenshot({
        path: testInfo.outputPath('sponsorship-card.png')
      });

      const disclosure = card.locator('summary');
      await expect(disclosure).toHaveAccessibleName(
        language === 'en' ? 'Daily breakdown' : 'Détail par jour'
      );
      await disclosure.focus();
      await page.keyboard.press('Enter');
      await expect(card.getByRole('definition')).toHaveText(['3', '0']);
      await expect(
        card.getByText(
          language === 'en'
            ? /The previous period is zero/
            : /La période précédente est à zéro/
        )
      ).toBeVisible();
      await expect(card.getByRole('table')).toBeVisible();
      await expect(card.getByRole('row')).toHaveCount(31);
      await expect(
        card.getByRole('row').nth(1).locator('time')
      ).toHaveAttribute('datetime', '2026-09-30');
      await expect(card.getByRole('row').nth(2).getByRole('cell')).toHaveText(
        '1'
      );
      await page.keyboard.press('Tab');
      const region = card.getByRole('region');
      await expect(region).toBeFocused();
      await expect(region).toHaveCSS('max-height', '192px');
      await expect(region).toHaveCSS('overflow', 'auto');
      const header = region.getByRole('columnheader').first();
      await expect(header).toHaveCSS('position', 'sticky');
      await expect(header).toHaveCSS('top', '0px');
      await page.keyboard.press('End');
      await expect
        .poll(() => region.evaluate((element) => element.scrollTop))
        .toBeGreaterThan(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      ).toBe(true);
      await card.screenshot({
        path: testInfo.outputPath('sponsorship-card-expanded.png')
      });
      const accessibility = await new AxeBuilder({ page })
        .include('[data-og7="cockpit-metric"][data-og7-id="sponsorships"]')
        .analyze();
      expect(accessibility.violations).toEqual([]);
      await page.keyboard.press('Shift+Tab');
      await expect(disclosure).toBeFocused();
      await page.keyboard.press('Space');
      await expect(card.getByRole('table')).toBeHidden();
    });
  }
}

test('trend distinguishes empty periods, missing daily values and unavailable comparisons', async ({
  page
}) => {
  const data = await fixtures(page);
  let trend = {
    current: 0 as number | null,
    previous: 0 as number | null,
    percent: null as number | null,
    series: [
      { day: '2026-09-29', value: 0 as number | null },
      { day: '2026-09-30', value: 0 as number | null }
    ]
  };
  await page.route('**/api/admin/cockpit/metrics', (route) =>
    route.fulfill({
      json: { ...data.metrics, sponsorshipCount: 0, sponsorshipTrend: trend }
    })
  );
  await page.goto('/admin/fundraiser');
  await page.locator('[data-og7="metrics-toggle"]').click();
  const card = page.locator(
    '[data-og7="cockpit-metric"][data-og7-id="sponsorships"]'
  );
  await card.locator('summary').click();
  await expect(card).toContainText(
    'Les deux périodes affichent un total de zéro.'
  );
  await expect(card.locator('[data-og7="cockpit-trend-chart"]')).toBeVisible();
  await expect(card.getByRole('definition')).toHaveText(['0', '0']);

  trend = {
    ...trend,
    current: null,
    series: [
      { day: '2026-09-29', value: 0 },
      { day: '2026-09-30', value: null }
    ]
  };
  await page
    .getByRole('region', { name: 'Ressources financières' })
    .getByRole('button', { name: 'Actualiser', exact: true })
    .click();
  await expect(card).toContainText('Comparaison indisponible');
  await expect(card).not.toContainText('Totaux à zéro');
  await expect(card.getByRole('definition')).toHaveText([
    'Non disponible',
    '0'
  ]);
  await expect(card.locator('[data-og7="cockpit-trend-chart"]')).toHaveCount(0);
  await expect(
    card.getByText(/ne permettent pas de tracer la courbe/)
  ).toBeVisible();
  await expect(card.getByRole('row').nth(1).getByRole('cell')).toHaveText(
    'Non disponible'
  );
  await expect(card.getByRole('row').nth(2).getByRole('cell')).toHaveText('0');

  trend = { ...trend, series: [] };
  await page
    .getByRole('region', { name: 'Ressources financières' })
    .getByRole('button', { name: 'Actualiser', exact: true })
    .click();
  await expect(card.locator('summary')).toBeVisible();
  await expect(card.getByRole('table')).toHaveCount(0);
  await expect(card.getByRole('definition')).toHaveText([
    'Non disponible',
    '0'
  ]);
  await expect(card).toContainText('ne permettent pas de tracer la courbe');
});

test('trend shows server comparisons for increases, decreases and unchanged periods', async ({
  page
}) => {
  const data = await fixtures(page);
  let percent = 100;
  await page.route('**/api/admin/cockpit/metrics', (route) =>
    route.fulfill({
      json: {
        ...data.metrics,
        sponsorshipTrend: {
          current: percent === 100 ? 6 : percent === -50 ? 1 : 3,
          previous: percent === -50 ? 2 : 3,
          percent,
          series: [
            { day: '2026-09-29', value: 0 },
            { day: '2026-09-30', value: 1 }
          ]
        }
      }
    })
  );
  await page.goto('/admin/fundraiser');
  await page.locator('[data-og7="metrics-toggle"]').click();
  const card = page.locator(
    '[data-og7="cockpit-metric"][data-og7-id="sponsorships"]'
  );
  await expect(card.getByText(/\+100\s*%/)).toBeVisible();
  percent = -50;
  await page
    .getByRole('region', { name: 'Ressources financières' })
    .getByRole('button', { name: 'Actualiser', exact: true })
    .click();
  await expect(card.getByText(/-50\s*%/)).toBeVisible();
  percent = 0;
  await page
    .getByRole('region', { name: 'Ressources financières' })
    .getByRole('button', { name: 'Actualiser', exact: true })
    .click();
  await expect(card.locator('[data-direction="flat"]')).toHaveText(
    /^\s*↔\s*\+?0\s*%\s*$/
  );
  await expect(card).not.toContainText('Totaux à zéro');
});

test('cockpit separates currencies, missing fees and net from available balance', async ({
  page
}) => {
  await fixtures(page);
  await page.goto('/admin/fundraiser');
  await page.locator('[data-og7="metrics-toggle"]').click();
  await expect(
    metrics(page).getByRole('article', { name: 'Net des encaissements' })
  ).toContainText(/276\s?420/);
  await expect(
    metrics(page).getByRole('article', { name: 'Publications prévues' })
  ).toContainText('12');
  await metrics(page).getByLabel('Devise des montants').selectOption('USD');
  await expect(
    metrics(page).getByRole('article', { name: 'Net des encaissements' })
  ).toContainText('Non disponible');
  await expect(
    metrics(page).getByText(/Frais non confirmés pour 1/)
  ).toBeVisible();
  await expect(
    metrics(page).getByRole('article', { name: 'Montants encaissés' })
  ).toContainText('100');
  await metrics(page)
    .getByText('Comprendre les montants et leur couverture')
    .click();
  const periods = metrics(page).getByText(/2026-08-17/);
  await expect(periods).toBeVisible();
  await expect(periods).toContainText('2026-09-15');
  await expect(periods).toContainText('2026-07-18');
  await expect(periods).toContainText('2026-08-16');
  await expect(periods).toContainText('America/Toronto');
  await expect(
    metrics(page).getByText(/Ce net n’est pas un solde disponible/)
  ).toBeVisible();
  await page.getByRole('tab', { name: /^(Activité|Activity)$/ }).click();
  await expect(
    activity(page).getByRole('link', { name: /FAC-COCKPIT/ })
  ).toHaveAttribute('href', /invoices\?contributionId=11111111/);
  await page.keyboard.press('Escape');
  await openDiagnostics(page);
  await expect(systems(page).locator('[data-og7-id="email"]')).toContainText(
    'SMTP'
  );
  await expect(systems(page).locator('[data-og7-id="stripe"]')).toContainText(
    'Aucune activité récente'
  );
  await expect(
    systems(page).locator('[data-og7-id="connection"]')
  ).toContainText('Opérationnel');
});

test('cockpit presents a failed Stripe connection separately from successful webhook activity', async ({
  page
}) => {
  const data = await fixtures(page);
  data.systems = {
    ...data.systems,
    systems: data.systems.systems.map((system) =>
      system.id === 'stripe'
        ? {
            ...system,
            state: 'operational',
            evidence: 'recent_webhook',
            observedAt: data.systems.generatedAt,
            connection: {
              ...system.connection!,
              state: 'unavailable',
              evidence: 'check_failed',
              observedAt: null
            }
          }
        : system
    )
  };
  await page.goto('/admin/fundraiser');
  await openDiagnostics(page);
  const stripe = systems(page).locator('[data-og7-id="stripe"]');
  await expect(stripe.locator('[data-og7-id="connection"]')).toContainText(
    'Indisponible'
  );
  await expect(stripe.locator('[data-og7-id="webhooks"]')).toContainText(
    'Activité récente'
  );
  await expect(stripe.locator('[data-og7-id="webhooks"]')).toContainText(
    'Dernier webhook de paiement traité'
  );
});

test('a failed metrics source leaves activity and system status usable', async ({
  page
}) => {
  await fixtures(page);
  await page.route('**/api/admin/cockpit/metrics', (route) =>
    route.fulfill({ status: 503, json: {} })
  );
  await page.goto('/admin/fundraiser');
  await page.locator('[data-og7="metrics-toggle"]').click();
  await expect(metrics(page).getByRole('alert')).toContainText('indisponible');
  await page.getByRole('tab', { name: /^(Activité|Activity)$/ }).click();
  await expect(
    activity(page).getByRole('link', { name: /FAC-COCKPIT/ })
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await openDiagnostics(page);
  await expect(systems(page).locator('[data-og7-id="database"]')).toContainText(
    'Opérationnel'
  );
  await expect(metrics(page).locator('article')).toHaveCount(0);
});

test('block retry retains a labelled snapshot and forbidden access removes it', async ({
  page
}) => {
  const data = await fixtures(page);
  await page.goto('/admin/fundraiser');
  await page.locator('[data-og7="metrics-toggle"]').click();
  await expect(metrics(page).getByRole('article')).toHaveCount(4);
  await page.route('**/api/admin/cockpit/metrics', (route) =>
    route.fulfill({ status: 503, json: {} })
  );
  await page
    .getByRole('region', { name: 'Ressources financières' })
    .getByRole('button', { name: 'Actualiser', exact: true })
    .click();
  await expect(
    metrics(page).getByText(/Dernière lecture conservée/)
  ).toBeVisible();
  await expect(metrics(page).getByRole('article')).toHaveCount(4);
  await page.route('**/api/admin/cockpit/metrics', (route) =>
    route.fulfill({ status: 403, json: {} })
  );
  await page
    .getByRole('region', { name: 'Ressources financières' })
    .getByRole('button', { name: 'Actualiser', exact: true })
    .click();
  await expect(metrics(page).getByRole('alert')).toContainText('Accès refusé');
  await expect(metrics(page).locator('article')).toHaveCount(0);
  await page.route('**/api/admin/cockpit/metrics', (route) =>
    route.fulfill({ json: data.metrics })
  );
  await page
    .getByRole('region', { name: 'Ressources financières' })
    .getByRole('button', { name: 'Actualiser', exact: true })
    .click();
  await expect(metrics(page).getByRole('article')).toHaveCount(4);
});

test('system retry keeps failed observations unknown until a successful response', async ({
  page
}) => {
  const data = await fixtures(page);
  await page.goto('/admin/fundraiser');
  await openDiagnostics(page);
  const database = systems(page).locator('[data-og7-id="database"]');
  const refresh = systems(page).getByRole('button', { name: 'Actualiser' });
  await expect(database).toContainText('Opérationnel');
  await page.route('**/api/admin/cockpit/systems', (route) =>
    route.fulfill({ status: 503, json: {} })
  );
  await refresh.click();
  await expect(database).toContainText('Inconnu');
  let releaseResponse!: () => void;
  const pendingResponse = new Promise<void>((resolve) => {
    releaseResponse = resolve;
  });
  await page.route('**/api/admin/cockpit/systems', async (route) => {
    await pendingResponse;
    await route.fulfill({ json: data.systems });
  });
  try {
    await refresh.click();
    await expect(refresh).toBeDisabled();
    await expect(database).toContainText('Inconnu');
    await expect(database).not.toContainText('Opérationnel');
    await expect(systems(page)).toContainText('Dernière lecture conservée');
  } finally {
    releaseResponse();
  }
  await expect(database).toContainText('Opérationnel');
  await expect(systems(page)).not.toContainText('Dernière lecture conservée');
});

test('expired system observations lose their operational indication without a reload', async ({
  page
}) => {
  await page.clock.install();
  await fixtures(page);
  await page.goto('/admin/fundraiser');
  await openDiagnostics(page);
  const database = systems(page).locator('[data-og7-id="database"]');
  await expect(database).toContainText('Opérationnel');
  await page.clock.fastForward(90_000);
  await expect(database).toContainText('Inconnu');
  await expect(database).toContainText('Observation périmée');
});

test('missing data and an empty activity are explicit without fabricated zero financial totals', async ({
  page
}) => {
  const data = await fixtures(page);
  await page.route('**/api/admin/cockpit/metrics', (route) =>
    route.fulfill({ json: { ...data.metrics, available: false } })
  );
  await page.route('**/api/admin/cockpit/activity', (route) =>
    route.fulfill({
      json: {
        ...data.activity,
        items: [],
        missingSources: ['sponsorship_invoices'],
        todayCounts: { ...data.activity.todayCounts, invoice: null }
      }
    })
  );
  await page.goto('/admin/fundraiser');
  await page.locator('[data-og7="metrics-toggle"]').click();
  await expect(metrics(page).getByRole('alert')).toContainText('indisponibles');
  await expect(metrics(page).locator('article')).toHaveCount(0);
  await page.getByRole('tab', { name: /^(Activité|Activity)$/ }).click();
  await expect(
    activity(page).getByText(
      'Aucun événement disponible dans les sources consultées.'
    )
  ).toBeVisible();
  await expect(activity(page).getByText(/Activité partielle/)).toBeVisible();
});

test('new cockpit endpoints respect session expiration', async ({ page }) => {
  await fixtures(page);
  await page.route('**/api/admin/cockpit/activity', (route) =>
    route.fulfill({ status: 401, json: {} })
  );
  await page.goto('/admin/fundraiser');
  await expect(page).toHaveURL(/\/admin\/login/);
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem('openg7-admin-session-token')
    )
  ).toBeNull();
});

test('a late metrics response cannot replace a newer global refresh', async ({
  page
}) => {
  const data = await fixtures(page);
  let release: (() => void) | undefined;
  let calls = 0;
  await page.route('**/api/admin/cockpit/metrics', async (route) => {
    const index = ++calls;
    if (index === 1)
      await new Promise<void>((resolve) => {
        release = resolve;
      });
    await route.fulfill({
      json: { ...data.metrics, sponsorshipCount: index === 1 ? 999 : 48 }
    });
  });
  await page.goto('/admin/fundraiser', { waitUntil: 'domcontentloaded' });
  await expect.poll(() => calls).toBe(1);
  await page.locator('[data-og7="dashboard-refresh"]').click();
  await page.locator('[data-og7="metrics-toggle"]').click();
  await expect(
    metrics(page).getByRole('article', { name: 'Commandites', exact: true })
  ).toContainText('48');
  release?.();
  await expect.poll(() => calls).toBe(2);
  await expect(metrics(page).getByText('999', { exact: true })).toHaveCount(0);
});

test('English cockpit supports keyboard currency selection and mobile width', async ({
  page
}, testInfo) => {
  await fixtures(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/admin/fundraiser');
  await page
    .getByRole('button', { name: 'Switch administration language to English' })
    .click();
  await page.locator('[data-og7="metrics-toggle"]').press('Enter');
  const currency = metrics(page).getByLabel('Amount currency');
  await expect(currency.locator('option[value="USD"]')).toHaveCount(1);
  await currency.focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(currency).toHaveValue('USD');
  await expect(
    metrics(page).getByRole('article', { name: 'Net receipts' })
  ).toContainText('Not available');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath('cockpit-en-mobile.png'),
    fullPage: true
  });
});

test('missing service evidence clears portfolio totals without hiding financial resources', async ({
  page
}) => {
  const data = await fixtures(page);
  let available = true;
  await page.route('**/api/admin/cockpit/obligations', (route) =>
    route.fulfill({
      json: available
        ? data.obligations
        : {
            generatedAt: data.obligations.generatedAt,
            available: false,
            totals: null,
            excludedDossiers: null
          }
    })
  );
  await page.goto('/admin/fundraiser');
  await page.locator('[data-og7="metrics-toggle"]').click();
  const services = page.locator('[data-og7="cockpit-obligations"]');
  await expect(services.getByRole('definition')).toHaveText(['24', '12']);
  await services.locator('summary').click();
  await expect(services.getByText(/Sans échéance connue/)).toContainText('2');
  await expect(services.getByText(/Dossiers exclus/)).toContainText('1');
  await expect(services.getByRole('link')).toHaveAttribute(
    'href',
    '/admin/fundraiser/campaigns'
  );
  available = false;
  await services
    .getByRole('button', { name: 'Actualiser les prestations' })
    .click();
  await expect(services.getByRole('alert')).toBeVisible();
  await expect(services.getByRole('definition')).toHaveCount(0);
  await expect(
    metrics(page).getByRole('article', { name: 'Montants encaissés' })
  ).toBeVisible();
});

test('map indicators share currency, evidence and freshness with the detail panel', async ({
  page
}) => {
  const data = await fixtures(page);
  const now = new Date('2026-09-30T12:00:00Z');
  await page.clock.install({ time: now });
  await page.route('**/api/admin/cockpit/metrics', (route) =>
    route.fulfill({ json: { ...data.metrics, generatedAt: now.toISOString() } })
  );
  await page.route('**/api/admin/cockpit/obligations', (route) =>
    route.fulfill({
      json: {
        ...data.obligations,
        generatedAt: now.toISOString(),
        totals: { ...data.obligations.totals, undated: 0 }
      }
    })
  );
  await page.goto('/admin/fundraiser');
  const indicators = page.locator('[data-og7="cockpit-metrics"]');
  const finance = indicators.locator('[data-og7-id="finance"]');
  const proof = indicators.locator('[data-og7-id="proof"]');
  await expect(proof.locator('strong')).toHaveText('0');
  await expect(
    indicators.locator('[data-og7-id="pilotage"] strong')
  ).toHaveText('Non disponible');
  await expect(proof.locator('small')).toHaveCount(0);
  await page.clock.fastForward(330_000);
  await expect(proof).toContainText('Lecture périmée');
  await finance.press('Enter');
  const report = page.getByRole('dialog');
  await report.getByLabel('Devise des montants').selectOption('USD');
  await page.keyboard.press('Escape');
  await expect(finance).toBeFocused();
  await expect(finance).toContainText('USD');
  await expect(finance.locator('strong')).toContainText('100');
  await proof.press('Enter');
  const services = report.locator('[data-og7="cockpit-obligations"]');
  await expect(services.getByRole('heading')).toBeInViewport();
  await page.route('**/api/admin/cockpit/obligations', (route) =>
    route.fulfill({ status: 403, json: {} })
  );
  await services.getByRole('button').click();
  await expect(services.getByRole('alert')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(proof.locator('strong')).toHaveText('Non disponible');
  await expect(proof.locator('small')).toHaveCount(0);
  const recent = page.locator('[data-og7="cockpit-activity"]');
  await recent.press('Enter');
  await expect(activity(page).getByRole('heading').first()).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(recent).toBeFocused();
});

test('tabs refresh only their own sources and source details recover a failed read independently', async ({
  page
}, testInfo) => {
  const data = await renderedDashboardFixtures(page);
  const calls = new Map<string, number>();
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname.split('/').pop()!;
    if (['metrics', 'obligations', 'activity', 'dashboard'].includes(path))
      calls.set(path, (calls.get(path) ?? 0) + 1);
  });
  await page.setViewportSize({ width: 1536, height: 950 });
  await page.goto('/admin/fundraiser');
  await page.locator('[data-og7="metrics-toggle"]').press('Enter');
  const dialog = page.getByRole('dialog');
  const refresh = dialog.getByRole('button', { name: 'Actualiser l’onglet' });
  await expect(refresh).toBeEnabled();
  const freshness = dialog.locator('[data-og7="report-freshness"]');
  await expect(freshness).toContainText('À jour');
  await expect(
    dialog.getByRole('tabpanel').locator('openg7-fund-report-card')
  ).toHaveCount(4);
  await expect(dialog.locator('[data-og7="dashboard-secondary"]')).toBeHidden();
  await expect(
    dialog.getByRole('link', { name: 'Ouvrir les turbines' })
  ).toHaveAttribute(
    'href',
    '/admin/fundraiser/engine-room?engine=publications'
  );
  await dialog.screenshot({
    path: testInfo.outputPath('fund-report-desktop.png')
  });
  await page.route('**/api/admin/cockpit/obligations', (route) =>
    route.fulfill({ status: 503, json: {} })
  );
  await refresh.click();
  const services = dialog.locator('[data-og7="cockpit-obligations"]');
  await expect(services.getByRole('alert')).toBeVisible();
  await expect(freshness).toContainText('Lecture périmée');
  await expect(freshness).not.toContainText('À jour');
  await expect(
    dialog.getByRole('article', { name: 'Montants encaissés' })
  ).toBeVisible();
  expect(Object.fromEntries(calls)).toEqual({
    metrics: 2,
    obligations: 2,
    activity: 1,
    dashboard: 1
  });
  const indicators = dialog.getByRole('tab', { name: 'Indicateurs' });
  await indicators.press('ArrowRight');
  await expect(dialog.getByRole('tab', { name: 'Opérations' })).toBeFocused();
  await expect(dialog.getByRole('tabpanel')).toHaveAccessibleName('Opérations');
  await expect(
    dialog.locator('[data-og7="operation-distribution"]')
  ).toHaveCount(0);
  await expect(
    dialog.getByText('Aucun dossier à passer en revue.')
  ).toBeVisible();
  await refresh.click();
  await expect.poll(() => calls.get('dashboard')).toBe(2);
  await dialog.getByRole('tab', { name: 'Opérations' }).press('End');
  await expect(dialog.getByRole('tab', { name: 'Activité' })).toBeFocused();
  await refresh.click();
  await expect.poll(() => calls.get('activity')).toBe(2);
  await dialog.getByRole('tab', { name: 'Activité' }).press('Home');
  await expect(indicators).toBeFocused();
  expect(Object.fromEntries(calls)).toEqual({
    metrics: 2,
    obligations: 2,
    activity: 2,
    dashboard: 2
  });
  const sources = dialog.getByRole('button', {
    name: 'Sources de données · 4 sources'
  });
  await sources.click();
  const reads = dialog.locator('[data-og7="report-sources"]');
  await expect(reads.getByRole('heading')).toBeFocused();
  await expect(reads.getByRole('listitem')).toHaveCount(4);
  await expect(reads.locator('[data-og7-id="obligations"]')).toContainText(
    'Lecture périmée'
  );
  await page.route('**/api/admin/cockpit/obligations', (route) =>
    route.fulfill({
      json: {
        ...data.obligations,
        generatedAt: new Date().toISOString(),
        totals: { qualified: 0, open: 0, overdue: 0, undated: 0 }
      }
    })
  );
  await reads
    .locator('[data-og7-id="obligations"]')
    .getByRole('button')
    .click();
  await sources.press('Escape');
  await expect(sources).toBeFocused();
  await expect(services.getByRole('definition')).toHaveText(['0', '0']);
  await expect(services.getByRole('progressbar')).toHaveCount(0);
  await expect(freshness).toContainText('À jour');
  expect(calls.get('metrics')).toBe(2);
  expect(calls.get('obligations')).toBe(3);
});

test('operations validate their denominator and the journal separates the Toronto day from its recent events', async ({
  page
}, testInfo) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'openg7.pilotage.appearance.v1',
      JSON.stringify({ theme: 'night', system: false, density: 'comfortable' })
    )
  );
  const data = await renderedDashboardFixtures(page, {
    last_updated_at: '2020-01-01T12:00:00Z',
    sponsorship_review: { total: 10, pending: 2, approved: 7, rejected: 1 },
    feed_publication: { active: 4, drafted: 1, planned: 2, published: 1 }
  });
  const observed = '2026-08-02T17:00:00Z';
  await page.route('**/api/admin/attention?**', (route) =>
    route.fulfill({
      json: {
        available: true,
        coverage: 'complete',
        missingSources: [],
        generatedAt: observed,
        items: [],
        counts: {},
        typeCounts: {},
        actionCounts: {},
        total: 0,
        todayTotal: 0,
        sponsorshipStages: {
          form: {
            waiting: 1,
            oldestDays: 2,
            unknownAge: 0,
            medianCompletedDays: 4,
            completedSamples: 7
          },
          review: {
            waiting: 1,
            oldestDays: null,
            unknownAge: 1,
            medianCompletedDays: null,
            completedSamples: 0
          }
        }
      }
    })
  );
  for (const [source, generatedAt] of [
    ['metrics', '2026-08-02T16:54:00Z'],
    ['obligations', '2026-08-02T16:59:00Z']
  ] as const) {
    await page.route('**/api/admin/cockpit/' + source, (route) =>
      route.fulfill({ json: { ...data[source], generatedAt } })
    );
  }
  await page.clock.install({ time: new Date(observed) });
  await page.setViewportSize({ width: 1440, height: 800 });
  const yesterday = '2026-08-01T12:00:00Z';
  await page.route('**/api/admin/cockpit/activity', (route) =>
    route.fulfill({
      json: {
        ...data.activity,
        generatedAt: observed,
        today: '2026-08-02',
        todayCounts: {
          payment: 0,
          invoice: 0,
          review: 0,
          publication: 0,
          information: 0,
          refund: 0
        },
        items: data.activity.items.map((item) => ({
          ...item,
          occurredAt: yesterday
        }))
      }
    })
  );
  await page.goto('/admin/fundraiser');
  await page.locator('[data-og7="metrics-toggle"]').press('Enter');
  const dialog = page.getByRole('dialog');
  const tab = (name: string) => dialog.getByRole('tab', { name, exact: true });
  const header = dialog.getByRole('heading', { name: /Indicateurs du fonds/ });
  const sources = dialog.getByRole('button', { name: /Sources de données/ });
  const top = (await header.boundingBox())!.y;
  const bottom = (await sources.boundingBox())!.y;
  await tab('Indicateurs').press('ArrowRight');
  const operations = dialog.getByRole('tabpanel', { name: 'Opérations' });
  await expect(operations.getByRole('definition')).toHaveText([
    '1',
    '1',
    '7',
    '1',
    '1',
    '2',
    '1'
  ]);
  await expect(
    operations.locator('[data-og7="operation-distribution"]')
  ).toHaveCount(1);
  const review = operations.getByRole('article').first();
  await expect(
    review.getByRole('link', { name: 'Fiches attendues du commanditaire' })
  ).toHaveAttribute(
    'href',
    '/admin/fundraiser/attention?type=awaiting_sponsor_form'
  );
  await expect(
    review.getByRole('link', { name: 'Revues à faire par l’administration' })
  ).toHaveAttribute(
    'href',
    '/admin/fundraiser/attention?type=sponsorship_needs_review'
  );
  await expect(review).toContainText('4 j (7 dossiers datés)');
  await expect(review).toContainText('Ancienneté inconnue pour 1');
  await expect(
    operations.getByText(/4 fiches avec un statut de publication actif/)
  ).toBeVisible();
  await expect(dialog.locator('[data-og7="report-freshness"]')).toContainText(
    'À jour'
  );
  await sources.click();
  const summaryTimes = dialog.locator(
    '[data-og7="report-sources"] [data-og7-id="dashboard"] time'
  );
  await expect(
    dialog.locator('[data-og7="report-sources"] [data-og7-id="metrics"]')
  ).toContainText('Lecture périmée');
  await expect(summaryTimes).toHaveCount(2);
  await expect(summaryTimes.first()).not.toHaveAttribute(
    'datetime',
    '2020-01-01T12:00:00Z'
  );
  await expect(summaryTimes.last()).toHaveAttribute(
    'datetime',
    '2020-01-01T12:00:00Z'
  );
  await dialog.screenshot({ path: testInfo.outputPath('sources.png') });
  await sources.press('Escape');
  await dialog.screenshot({ path: testInfo.outputPath('operations.png') });
  await page.route('**/api/admin/dashboard?view=overview', (route) =>
    route.fulfill({
      json: {
        data_available: true,
        last_updated_at: new Date().toISOString(),
        sponsorship_review: { total: 12, pending: 2, approved: 7, rejected: 1 },
        feed_publication: { active: 4, drafted: 1, planned: 2, published: 1 },
        stripe_events: { failed: 0, processing: 0, last_failed_at: null }
      }
    })
  );
  await dialog.getByRole('button', { name: 'Actualiser l’onglet' }).click();
  await expect(
    review.locator('[data-og7="operation-distribution"]')
  ).toHaveCount(0);
  expect(
    (
      await new AxeBuilder({ page })
        .include('openg7-fund-report')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze()
    ).violations
  ).toEqual([]);
  await tab('Opérations').press('ArrowRight');
  const journal = dialog.getByRole('tabpanel', { name: 'Activité' });
  await expect(journal.getByRole('definition')).toHaveText(Array(6).fill('0'));
  await expect.poll(() => gridColumns(journal.locator('dl'))).toBe(6);
  await expect(
    journal.getByText('Aucune activité enregistrée aujourd’hui.')
  ).toBeVisible();
  await expect(
    journal.getByRole('link', { name: /FAC-COCKPIT/ })
  ).toBeVisible();
  await expect(journal.locator('time').first()).toHaveAttribute(
    'datetime',
    yesterday
  );
  await expect(
    dialog.getByText(/Portefeuille du fonds.*America\/Toronto/)
  ).toBeVisible();
  await expect(dialog.getByText(/2026-08-02/)).toBeVisible();
  await dialog.screenshot({ path: testInfo.outputPath('activity.png') });
  expect(
    (
      await new AxeBuilder({ page })
        .include('openg7-fund-report')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze()
    ).violations
  ).toEqual([]);
  await page.clock.fastForward(13 * 60 * 60 * 1000);
  await expect(
    journal.getByText(
      'Aucune activité enregistrée pour la journée du 2026-08-02.'
    )
  ).toBeVisible();
  expect((await header.boundingBox())!.y).toBe(top);
  expect((await sources.boundingBox())!.y).toBe(bottom);
  await page.setViewportSize({ width: 800, height: 650 });
  await expect.poll(() => gridColumns(journal.locator('dl'))).toBe(3);
  await page.setViewportSize({ width: 390, height: 650 });
  await expect.poll(() => gridColumns(journal.locator('dl'))).toBe(2);
  await sources.click();
  const content = dialog.locator('[data-og7="report-content"]');
  const mobileBottom = (await sources.boundingBox())!.y;
  await content.evaluate((el) => (el.scrollTop = el.scrollHeight));
  expect(await content.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect((await sources.boundingBox())!.y).toBe(mobileBottom);
  await dialog.screenshot({ path: testInfo.outputPath('activity-mobile.png') });
  await sources.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-og7="metrics-toggle"]')).toBeFocused();
});

test.describe('undated channel icons', () => {
  test.use({ hasTouch: true });
  for (const language of ['fr-CA', 'en'] as const) {
    test(`undated channel icons expose the promised benefits in ${language}`, async ({
      page
    }) => {
      await page.addInitScript(
        (lang) => localStorage.setItem('openg7.language', lang),
        language
      );
      await page.setViewportSize({
        width: language === 'fr-CA' ? 390 : 1280,
        height: 900
      });
      const data = await fixtures(page);
      let showDetails = true;
      await page.route('**/api/admin/cockpit/obligations', (route) =>
        route.fulfill({
          json: {
            ...data.obligations,
            totals: { ...data.obligations.totals, undated: 5 },
            ...(showDetails
              ? {
                  undatedByBenefit: {
                    website_mention: 1,
                    facebook_batch: 1,
                    facebook_individual: 1,
                    linkedin_batch: 1,
                    linkedin_individual: 1
                  }
                }
              : {})
          }
        })
      );
      await page.goto('/admin/fundraiser');
      const channels = page.locator('[data-og7="undated-channels"]');
      const total = page.locator('[data-og7-id="proof"]');
      await expect(total.locator('strong')).toHaveText('5');
      await expect(channels.getByRole('button')).toHaveText(['1', '2', '2']);
      const facebook = channels.getByRole('button', { name: 'Facebook · 2' });
      await facebook.tap();
      await expect(facebook).toHaveAttribute('aria-expanded', 'true');
      await expect(channels.getByRole('listitem')).toHaveText(
        language === 'fr-CA'
          ? ['1 · Mention collective', '1 · Publication individuelle']
          : ['1 · Collective mention', '1 · Individual post']
      );
      const linkedin = channels.getByRole('button', { name: 'LinkedIn · 2' });
      await linkedin.press('Enter');
      await expect(facebook).toHaveAttribute('aria-expanded', 'false');
      await expect(linkedin).toHaveAttribute('aria-expanded', 'true');
      await linkedin.press('Space');
      await expect(channels.getByRole('listitem')).toHaveCount(0);
      await expect(page.getByRole('dialog')).toHaveCount(0);
      showDetails = false;
      await page.reload();
      await expect(total.locator('strong')).toHaveText('5');
      await expect(channels).toHaveCount(0);
    });
  }
});
