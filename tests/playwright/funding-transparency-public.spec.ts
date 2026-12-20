import { AxeBuilder } from '@axe-core/playwright';
import type { Download, Page } from '@playwright/test';

import { expect, sampledFrames, test } from './support/test.js';

const report = {
  data_source: 'database',
  total_received: 2135,
  total_fees: 62.5,
  total_net: 2072.5,
  total_refunded: 10,
  total_payouts: 50,
  current_available_estimate: 2062.5,
  contributions_count: 12,
  currency: 'CAD',
  monthly_summary: [
    {
      month: '2026-09',
      total_received: 135,
      total_fees: 2.5,
      total_net: 132.5,
      total_refunded: 10,
      total_payouts: 0,
      contributions_count: 2,
      currency: 'CAD'
    },
    {
      month: '2026-08',
      total_received: 2000,
      total_fees: 60,
      total_net: 1940,
      total_refunded: 0,
      total_payouts: 50,
      contributions_count: 10,
      currency: 'CAD'
    }
  ],
  latest_public_allocations: [
    {
      project_name: 'Passerelle de services ouverts',
      public_description: 'Une interface publique pour relier les services.',
      expected_outcome: 'Suivre les demandes en ligne.',
      progress_status: 'in_progress',
      proof_url: 'https://openg7.org/preuve-passerelle',
      proof_source: 'Démonstration publique',
      proof_published_at: '2026-09-11T12:00:00.000Z',
      amount_allocated: 125,
      currency: 'CAD',
      status: 'published',
      published_at: '2026-09-10T12:00:00.000Z'
    }
  ],
  public_builders: [],
  last_updated_at: '2026-09-18T10:00:00.000Z',
  notes_admin: 'private-notes-must-never-be-exported'
};
const emptyReport = {
  ...report,
  total_received: 0,
  total_fees: 0,
  total_net: 0,
  total_refunded: 0,
  total_payouts: 0,
  current_available_estimate: 0,
  contributions_count: 0,
  monthly_summary: [],
  latest_public_allocations: []
};
const path = '/fonds-des-batisseurs/transparence';
const hook = (page: Page, name: string) => page.locator(`[data-og7="${name}"]`);

async function contents(download: Download) {
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-09-19T12:00:00.000Z') });
  await page.route('**/api/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname.endsWith('/public/fund-transparency'))
      await route.fulfill({ json: report });
    else if (pathname.endsWith('/public/funding-config'))
      await route.fulfill({ json: { business_sponsorship_enabled: false } });
    else await route.fulfill({ status: 503, json: {} });
  });
});

test('Continuum recovers without a reload and removes an elapsed announcement', async ({
  page
}) => {
  const carousel = hook(page, 'publication-continuum');
  await page.goto(path);
  const retry = carousel.getByRole('button', { name: 'Réessayer' });
  await expect(retry).toBeVisible();
  await page.route('**/api/public/publication-schedule', (route) =>
    route.fulfill({
      json: {
        available: true,
        entries: [
          {
            feed: 'openg7:linkedin',
            startsAt: '2026-09-19T12:01:00Z',
            kind: 'campaign',
            flow: 'planned',
            simulated: true
          }
        ]
      }
    })
  );
  await retry.click();
  await expect(carousel).toContainText('Simulation');
  await expect(carousel).toContainText('LinkedIn');
  await page.clock.fastForward(90000);
  await expect(carousel).toContainText('Aucune publication annoncée');
  await expect(hook(page, 'continuum-entry')).toHaveCount(0);
});

for (const locale of [
  {
    prefix: '',
    heading: 'Bâtisseurs',
    registry: 'Voir le registre',
    refunds: 'Remboursements',
    month: '135,00',
    progress: 'En cours',
    contribute: 'Soutenir OpenG7'
  },
  {
    prefix: '/en',
    heading: 'Builders',
    registry: 'View registry',
    refunds: 'Refunds',
    month: '135.00',
    progress: 'In progress',
    contribute: 'Support OpenG7'
  }
]) {
  test(`monthly goal, published evidence, keyboard and navigation ${locale.prefix || 'fr'}`, async ({
    page
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(locale.prefix + path);
    await expect(page.locator('#transparency-title')).toContainText(
      locale.heading
    );
    await expect(hook(page, 'transparency-json')).toBeEnabled();
    await expect(page.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '50'
    );
    await expect(hook(page, 'monthly-received')).toContainText(locale.month);
    await expect(hook(page, 'transparency-campaign')).toContainText(
      /270[,.]00/
    );
    await expect(hook(page, 'transparency-totals')).toContainText(
      /2[\s,]?135[,.]00/
    );
    await expect(hook(page, 'published-allocations')).toContainText(
      locale.progress
    );
    await expect(hook(page, 'published-allocations')).toContainText(
      report.latest_public_allocations[0].public_description
    );
    await expect(hook(page, 'published-allocations')).toContainText(
      report.latest_public_allocations[0].expected_outcome
    );
    await expect(
      hook(page, 'published-allocations').getByRole('link').last()
    ).toHaveAttribute(
      'href',
      locale.prefix + '/fonds-des-batisseurs/realisations'
    );
    await expect(
      page.getByRole('link', { name: /Démonstration publique/ })
    ).toHaveAttribute('href', 'https://openg7.org/preuve-passerelle');
    const registry = page.getByRole('button', {
      name: locale.registry,
      exact: true
    });
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab');
      if (await registry.evaluate((el) => el === document.activeElement)) break;
    }
    await expect(registry).toBeFocused();
    await page.keyboard.press('Enter');
    const publicRegistry = page.locator('#public-registry');
    await expect(publicRegistry).toBeFocused();
    // The keyboard destination must have arrived before the following mouse click.
    const arrival = await publicRegistry.evaluate((element) => {
      const target = element.getBoundingClientRect().top + window.scrollY;
      const maximum =
        document.documentElement.scrollHeight - window.innerHeight;
      return { actual: window.scrollY, expected: Math.min(target, maximum) };
    });
    expect(Math.abs(arrival.actual - arrival.expected)).toBeLessThanOrEqual(1);
    const refunds = publicRegistry.getByRole('button', {
      name: locale.refunds,
      exact: true
    });
    await refunds.click();
    await expect(refunds).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody')).toContainText(/10[,.]00/);
    const support = page
      .locator('#support')
      .getByRole('link', { name: locale.contribute, exact: true });
    await expect(support).toHaveAttribute(
      'href',
      locale.prefix + '/fonds-des-batisseurs#support'
    );
    await expect(
      page.locator('a[href="' + locale.prefix + '/ecosystem#platforms"]')
    ).toHaveCount(1);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth
      )
    ).toBe(true);
    await expect(page.locator('main')).not.toContainText(
      /funding\.transparencyPage\.|private-notes/
    );
    expect(errors).toEqual([]);
    await page.screenshot({
      path: test.info().outputPath('transparency.png'),
      fullPage: true
    });
    await support.click();
    await expect(page).toHaveURL(
      new RegExp(locale.prefix + '/fonds-des-batisseurs#support$')
    );
    await expect(page.locator('#support')).toBeVisible();
    // The home page consumes the same monthly contribution and campaign goal.
    await expect(hook(page, 'home-funding-progress')).toContainText(/50\s*%/);
  });
}

for (const prefix of ['', '/en']) {
  test(`allocation references and declared delivery stay consistent with published progress ${prefix || 'fr'}`, async ({
    page
  }, info) => {
    const rows = [
      {
        ...report.latest_public_allocations[0],
        project_name: 'Prévision synthétique',
        amount_allocated: 0,
        progress_status: 'planned',
        proof_url: null,
        proof_source: null,
        proof_published_at: null
      },
      {
        ...report.latest_public_allocations[0],
        project_name: 'Livraison déclarée sans référence admissible',
        progress_status: 'delivered',
        proof_url:
          'https://synthetic-user@simulation.example.test/private-proof',
        proof_source: 'REFERENCE-TO-OMIT',
        proof_published_at: '2026-09-12T12:00:00.000Z'
      },
      {
        ...report.latest_public_allocations[0],
        project_name: 'Livraison déclarée documentée',
        progress_status: 'delivered'
      }
    ];
    await page.route('**/public/fund-transparency', (route) =>
      route.fulfill({ json: { ...report, latest_public_allocations: rows } })
    );
    await page.goto(prefix + path);
    const panel = hook(page, 'published-allocations');
    const allocations = hook(page, 'transparency-allocation');
    await expect(allocations).toHaveCount(3);
    await expect(allocations.nth(0)).toContainText(/0[,.]00/);
    await expect(allocations.nth(0)).toContainText(
      prefix ? 'Planned allocation' : 'Affectation prévue'
    );
    await expect(allocations.nth(1)).toContainText(
      prefix ? 'Declared delivery' : 'Livraison déclarée'
    );
    await expect(allocations.nth(1)).toContainText(
      prefix ? /reference/i : /référence/i
    );
    await expect(hook(page, 'transparency-allocation-no-proof')).toHaveCount(2);
    await expect(hook(page, 'transparency-allocation-proof')).toHaveCount(1);
    await expect(hook(page, 'transparency-allocation-proof')).toHaveAttribute(
      'href',
      report.latest_public_allocations[0].proof_url
    );
    await expect(hook(page, 'transparency-allocation-proof')).toHaveAttribute(
      'rel',
      'noopener noreferrer'
    );
    await expect(panel).not.toContainText('REFERENCE-TO-OMIT');
    await expect(panel.locator('a[href*="synthetic-user"]')).toHaveCount(0);
    await expect(hook(page, 'transparency-totals')).toContainText(
      /2[\s,]?135[,.]00/
    );
    const accessibility = await new AxeBuilder({ page })
      .include('[data-og7="published-allocations"]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();
    expect(accessibility.violations.map((item) => item.id)).toEqual([]);
    await panel.screenshot({
      path: info.outputPath(
        'transparent-progress-' + (prefix ? 'en' : 'fr') + '.png'
      )
    });
    await hook(page, 'transparency-allocations-progress').focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(prefix + '/fonds-des-batisseurs/realisations');
    await expect(hook(page, 'progress-allocation')).toHaveCount(3);
    await expect(hook(page, 'progress-no-proof')).toHaveCount(2);
    await expect(hook(page, 'progress-proof')).toHaveCount(1);
  });
}

for (const source of ['database', 'stripe_direct', 'empty']) {
  test(`allocation availability follows the public registry rather than financial source ${source}`, async ({
    page
  }) => {
    await page.route('**/public/fund-transparency', (route) =>
      route.fulfill({ json: { ...emptyReport, data_source: source } })
    );
    await page.goto(path);
    await expect(
      hook(
        page,
        source === 'database'
          ? 'transparency-allocations-empty'
          : 'transparency-allocations-unavailable'
      )
    ).toBeVisible();
    await expect(
      hook(
        page,
        source === 'database'
          ? 'transparency-allocations-unavailable'
          : 'transparency-allocations-empty'
      )
    ).toHaveCount(0);
    await expect(hook(page, 'transparency-allocation')).toHaveCount(0);
    if (source === 'stripe_direct')
      await expect(hook(page, 'transparency-json')).toBeEnabled();
  });
}

test('exports selected month with currency and timestamps, without cumulative totals or private fields', async ({
  page
}) => {
  await page.goto(path);
  await expect(hook(page, 'transparency-json')).toBeEnabled();
  await hook(page, 'transparency-period').selectOption('2026-09');
  await page
    .locator('#public-registry')
    .getByRole('button', { name: 'Frais', exact: true })
    .click();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.locator('tbody')).toContainText('2,50');
  await expect(hook(page, 'published-allocations')).toContainText(
    report.latest_public_allocations[0].project_name
  );
  const jsonEvent = page.waitForEvent('download');
  await hook(page, 'transparency-report-json').click();
  const jsonDownload = await jsonEvent;
  expect(jsonDownload.suggestedFilename()).toBe(
    'openg7-transparence-fonds-batisseurs-2026-09.json'
  );
  const json = JSON.parse(await contents(jsonDownload));
  expect(json).toMatchObject({
    scope: 'month',
    period: '2026-09',
    currency: 'CAD',
    data_source: 'database',
    last_updated_at: report.last_updated_at
  });
  expect(json.total_received).toBeUndefined();
  expect(json.monthly_summary).toHaveLength(1);
  expect(json.monthly_summary[0].total_received).toBe(135);
  expect(JSON.stringify(json)).not.toContain('private-notes');
  const csvEvent = page.waitForEvent('download');
  await hook(page, 'transparency-csv').click();
  const csv = await contents(await csvEvent);
  expect(csv).toContain(
    'month,currency,total_received,total_fees,total_net,total_refunded'
  );
  expect(csv).toContain('2026-09,CAD,135,2.5,132.5,10');
  expect(csv).not.toContain('2026-08');
  await hook(page, 'transparency-period').selectOption('all');
  const allEvent = page.waitForEvent('download');
  await hook(page, 'transparency-json').click();
  const all = JSON.parse(await contents(await allEvent));
  expect(all.total_received).toBe(2135);
  expect(all.monthly_summary).toHaveLength(2);
});

test('loading and first-load failure show unknown amounts and allow a successful retry', async ({
  page
}) => {
  await page.route('**/public/fund-transparency', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 700));
    await route.fulfill({ status: 502, json: {} });
  });
  await page.goto(path);
  await expect(hook(page, 'transparency-totals').locator('strong')).toHaveText([
    '—',
    '—',
    '—',
    '—'
  ]);
  await expect(hook(page, 'transparency-json')).toBeDisabled();
  await expect(hook(page, 'transparency-status')).toContainText(
    'Impossible de charger'
  );
  await expect(hook(page, 'snapshot-date')).toHaveText('—');
  await page.route('**/public/fund-transparency', (route) =>
    route.fulfill({ json: report })
  );
  await hook(page, 'transparency-refresh').click();
  await expect(hook(page, 'transparency-json')).toBeEnabled();
  await expect(page.getByRole('progressbar')).toHaveAttribute(
    'aria-valuenow',
    '50'
  );
});

test('one public load feeds all panels and partial allocations keep zero, evidence and privacy distinct', async ({
  page
}) => {
  let requests = 0;
  await page.route('**/public/fund-transparency', (route) => {
    requests++;
    return route.fulfill({
      json: {
        ...report,
        latest_public_allocations: [
          {
            project_name: 'Allocation prévue sans dépense confirmée',
            amount_allocated: 0,
            currency: 'CAD',
            status: 'published',
            progress_status: 'planned',
            public_description: null,
            expected_outcome: null,
            published_at: null,
            proof_url: null,
            proof_source: null,
            proof_published_at: null,
            notes_admin: 'private-allocation-note'
          },
          {
            ...report.latest_public_allocations[0],
            proof_source: null,
            proof_published_at: null
          }
        ]
      }
    });
  });
  await page.goto(path);
  await expect(hook(page, 'transparency-json')).toBeEnabled();
  const allocations = hook(page, 'published-allocations');
  await expect(allocations).toContainText('Allocation prévue sans dépense');
  await expect(allocations).toContainText('0,00');
  await expect(allocations).toContainText('CAD');
  await expect(allocations).toContainText('Prévu');
  await expect(allocations).toContainText(
    'Un montant affecté ne constitue pas une preuve de dépense ni de livraison.'
  );
  await expect(
    allocations.getByRole('link', { name: /Consulter la référence publique/ })
  ).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(allocations.getByRole('link')).toHaveCount(2);
  await expect(allocations).not.toContainText(/private|Invalid Date|null/);
  await expect(hook(page, 'transparency-method')).toContainText(/Stripe/);
  const period = hook(page, 'transparency-period');
  await period.scrollIntoViewIfNeeded();
  const originalY = await period.evaluate(
    (element) => element.getBoundingClientRect().y
  );
  await period.selectOption('2026-08');
  await expect(page).toHaveURL(/\?period=2026-08#public-registry$/);
  await sampledFrames(page);
  expect(
    await period.evaluate(
      (element, before) => Math.abs(element.getBoundingClientRect().y - before),
      originalY
    )
  ).toBeLessThanOrEqual(1);
  const refunds = page
    .locator('#public-registry')
    .getByRole('button', { name: 'Remboursements', exact: true });
  await refunds.click();
  await expect(refunds).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(
    /\?period=2026-08&type=refunds#public-registry$/
  );
  await sampledFrames(page);
  expect(
    await period.evaluate(
      (element, before) => Math.abs(element.getBoundingClientRect().y - before),
      originalY
    )
  ).toBeLessThanOrEqual(1);
  await expect(page.locator('tbody')).toContainText('Aucun');
  await expect(hook(page, 'transparency-reports')).toContainText('2026-08');
  await expect(allocations).toContainText('Allocation prévue sans dépense');
  expect(requests).toBe(1);
});

test('periodic refresh keeps a stale snapshot visible and disables exports until recovery', async ({
  page
}) => {
  let requests = 0;
  await page.route('**/public/fund-transparency', (route) => {
    requests++;
    return requests === 2
      ? route.fulfill({ status: 502, json: {} })
      : route.fulfill({ json: report });
  });
  await page.goto(path);
  await expect(hook(page, 'transparency-json')).toBeEnabled();
  const snapshot = await hook(page, 'snapshot-date').textContent();
  const checked = await hook(page, 'checked-date').textContent();
  await page.clock.fastForward(60_000);
  await expect(hook(page, 'transparency-status')).toContainText(
    'Actualisation impossible'
  );
  await expect(hook(page, 'transparency-totals')).toContainText(
    /2[\s,]?135,00/
  );
  await expect(hook(page, 'snapshot-date')).toHaveText(snapshot!);
  await expect(hook(page, 'checked-date')).toHaveText(checked!);
  await expect(hook(page, 'transparency-csv')).toBeDisabled();
  await expect(hook(page, 'transparency-report-json')).toBeDisabled();
  await expect(hook(page, 'published-allocations')).toContainText(
    report.latest_public_allocations[0].public_description
  );
  await hook(page, 'transparency-refresh').click();
  await expect(hook(page, 'transparency-json')).toBeEnabled();
  expect(requests).toBe(3);
  await expect(hook(page, 'checked-date')).not.toHaveText(checked!);
});

test('a timeout can be retried and navigation stops polling', async ({
  page
}) => {
  let release: () => void = () => {};
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/public/fund-transparency', async (route) => {
    await pending;
    await route.fulfill({ json: report }).catch(() => {});
  });
  // The request must arm its timer before the simulated time can advance.
  const requestStarted = page.waitForRequest('**/public/fund-transparency');
  await page.goto(path);
  await requestStarted;
  await page.clock.fastForward(15_001);
  await expect(hook(page, 'transparency-status')).toContainText(
    'Impossible de charger'
  );
  release();
  await page.unroute('**/public/fund-transparency');
  await hook(page, 'transparency-refresh').click();
  await expect(hook(page, 'transparency-json')).toBeEnabled();
  await page.locator('footer a[href="/fonds-des-batisseurs/a-propos"]').click();
  await expect(page).toHaveURL(/\/fonds-des-batisseurs\/a-propos$/);
  await expect(hook(page, 'transparency-status')).toHaveCount(0);
  let requests = 0;
  page.on('request', (request) => {
    if (request.url().endsWith('/public/fund-transparency')) requests++;
  });
  await page.clock.fastForward(120_000);
  expect(requests).toBe(0);
});

test('navigation during a public load cancels the page lifecycle and ignores its delayed response', async ({
  page
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  let requests = 0;
  let release: () => void = () => {};
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/public/fund-transparency', async (route) => {
    requests++;
    await pending;
    await route.fulfill({ json: report }).catch(() => {});
  });
  await page.goto(path);
  await expect.poll(() => requests).toBe(1);
  await expect(hook(page, 'transparency-json')).toBeDisabled();
  await page.locator('footer a[href="/fonds-des-batisseurs/a-propos"]').click();
  await expect(page).toHaveURL(/\/fonds-des-batisseurs\/a-propos$/);
  release();
  await page.clock.fastForward(120_000);
  await expect(hook(page, 'transparency-status')).toHaveCount(0);
  expect(requests).toBe(1);
  expect(errors).toEqual([]);
});

test('a delayed copy cannot announce success after the selected public view changes', async ({
  page
}) => {
  await page.goto('/en' + path + '?period=2026-09');
  await expect(hook(page, 'transparency-json')).toBeEnabled();
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: (text: string) =>
          new Promise<void>((resolve) => {
            document.documentElement.dataset['copiedLink'] = text;
            const complete = () => {
              resolve();
              document.removeEventListener('og7-complete-copy', complete);
            };
            document.addEventListener('og7-complete-copy', complete);
          })
      },
      configurable: true
    });
  });
  await page.getByRole('button', { name: 'Copy transparency link' }).click();
  await expect(page.locator('html')).toHaveAttribute(
    'data-copied-link',
    /period=2026-09$/
  );
  await hook(page, 'transparency-period').selectOption('2026-08');
  await expect(page).toHaveURL(/period=2026-08/);
  await page.evaluate(() =>
    document.dispatchEvent(new Event('og7-complete-copy'))
  );
  await expect(page.getByText('Link copied.', { exact: true })).toHaveCount(0);
  await expect(hook(page, 'transparency-reports')).toContainText('2026-08');
});

test('unconfigured source and valid zero activity are different states', async ({
  page
}) => {
  await page.route('**/public/fund-transparency', (route) =>
    route.fulfill({ json: { ...emptyReport, data_source: 'empty' } })
  );
  await page.goto(path);
  await expect(hook(page, 'transparency-status')).toContainText(
    'Aucune source financière'
  );
  await expect(hook(page, 'transparency-totals').locator('strong')).toHaveText([
    '—',
    '—',
    '—',
    '—'
  ]);
  await expect(hook(page, 'transparency-json')).toBeDisabled();
  await expect(hook(page, 'transparency-csv')).toBeDisabled();
  await expect(hook(page, 'transparency-report-json')).toBeDisabled();
  await page.route('**/public/fund-transparency', (route) =>
    route.fulfill({ json: emptyReport })
  );
  await hook(page, 'transparency-refresh').click();
  await expect(hook(page, 'transparency-json')).toBeEnabled();
  await expect(
    hook(page, 'transparency-totals').locator('strong').first()
  ).toContainText('0,00');
  await expect(page.getByRole('progressbar')).toHaveAttribute(
    'aria-valuenow',
    '0'
  );
});

test('malformed data is unavailable and copying a link announces failure', async ({
  page
}) => {
  await page.route('**/public/fund-transparency', (route) =>
    route.fulfill({ json: {} })
  );
  await page.goto(path);
  await expect(hook(page, 'transparency-status')).toContainText(
    'Impossible de charger'
  );
  await expect(hook(page, 'transparency-json')).toBeDisabled();
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.reject(new Error('denied')) },
      configurable: true
    })
  );
  await page
    .getByRole('button', { name: 'Copier le lien de transparence' })
    .click();
  await expect(page.getByText(/Copie impossible/)).toBeVisible();
});

test('month rollover during an outage keeps new-month progress unknown until recovery', async ({
  page
}) => {
  await page.clock.setFixedTime(new Date('2026-09-30T23:59:59.000Z'));
  await page.goto(path);
  await expect(page.getByRole('progressbar')).toHaveAttribute(
    'aria-valuenow',
    '50'
  );
  await page.route('**/public/fund-transparency', (route) =>
    route.fulfill({ status: 502, json: {} })
  );
  await page.clock.setFixedTime(new Date('2026-10-01T00:00:01.000Z'));
  await hook(page, 'transparency-refresh').click();
  await expect(hook(page, 'transparency-status')).toContainText(
    'Actualisation impossible'
  );
  await expect(hook(page, 'monthly-received')).toHaveText('—');
  await expect(page.getByRole('progressbar')).not.toHaveAttribute(
    'aria-valuenow'
  );
  await page.route('**/public/fund-transparency', (route) =>
    route.fulfill({ json: report })
  );
  await hook(page, 'transparency-refresh').click();
  await expect(page.getByRole('progressbar')).toHaveAttribute(
    'aria-valuenow',
    '0'
  );
});

test('a successfully received cached report from last month cannot confirm a new-month zero', async ({
  page
}) => {
  await page.clock.setFixedTime(new Date('2026-10-01T00:00:01.000Z'));
  await page.route('**/public/fund-transparency', (route) =>
    route.fulfill({
      json: { ...report, generated_at: '2026-09-30T23:59:30.000Z' }
    })
  );
  await page.goto(path);
  await expect(hook(page, 'transparency-json')).toBeEnabled();
  await expect(hook(page, 'monthly-received')).toHaveText('—');
  await expect(page.getByRole('progressbar')).not.toHaveAttribute(
    'aria-valuenow'
  );
  await page.route('**/public/fund-transparency', (route) =>
    route.fulfill({
      json: { ...report, generated_at: '2026-10-01T00:00:00.000Z' }
    })
  );
  await hook(page, 'transparency-refresh').click();
  await expect(page.getByRole('progressbar')).toHaveAttribute(
    'aria-valuenow',
    '0'
  );
});

test('pending, complete and unspecified fees are distinct and included in exports', async ({
  page
}) => {
  await page.goto(path);
  await expect(hook(page, 'fee-quality')).toContainText('n’est pas précisée');
  await page.route('**/public/fund-transparency', (route) =>
    route.fulfill({ json: { ...report, pending_fee_count: 2 } })
  );
  await hook(page, 'transparency-refresh').click();
  await expect(hook(page, 'fee-quality')).toContainText('Net provisoire');
  await expect(hook(page, 'fee-quality')).toContainText('2 paiement(s)');
  const downloadEvent = page.waitForEvent('download');
  await hook(page, 'transparency-json').click();
  expect(
    JSON.parse(await contents(await downloadEvent)).pending_fee_count
  ).toBe(2);
  await page.route('**/public/fund-transparency', (route) =>
    route.fulfill({ json: { ...report, pending_fee_count: 0 } })
  );
  await hook(page, 'transparency-refresh').click();
  await expect(hook(page, 'fee-quality')).toContainText('tous les paiements');
});

test('shared period and type survive loading, changes, history and copying in the current language', async ({
  page
}) => {
  await page.goto('/en' + path + '?period=2026-09&type=refunds');
  await expect(hook(page, 'transparency-period')).toHaveValue('2026-09');
  const registry = page.locator('#public-registry');
  const refunds = registry.getByRole('button', {
    name: 'Refunds',
    exact: true
  });
  await expect(refunds).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.locator('tbody')).toContainText('10.00');
  const period = hook(page, 'transparency-period');
  await period.scrollIntoViewIfNeeded();
  await period.selectOption('2026-08');
  await expect(page).toHaveURL(/period=2026-08&type=refunds/);
  await expect(registry).toBeInViewport();
  await page.goBack();
  await expect(hook(page, 'transparency-period')).toHaveValue('2026-09');
  await page.goForward();
  await expect(hook(page, 'transparency-period')).toHaveValue('2026-08');
  await registry.getByRole('button', { name: 'Fees', exact: true }).click();
  await expect(page).toHaveURL(/period=2026-08&type=fees/);
  await page.reload();
  await expect(hook(page, 'transparency-period')).toHaveValue('2026-08');
  await expect(
    registry.getByRole('button', { name: 'Fees', exact: true })
  ).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text: string) => {
          document.documentElement.dataset['copiedLink'] = text;
        }
      },
      configurable: true
    })
  );
  await page.getByRole('button', { name: 'Copy transparency link' }).click();
  const copied = new URL(
    (await page.locator('html').getAttribute('data-copied-link')) ?? ''
  );
  expect(copied.pathname).toBe('/en' + path);
  expect(copied.searchParams.get('period')).toBe('2026-08');
  expect(copied.searchParams.get('type')).toBe('fees');
  await expect(page.getByText('Link copied.', { exact: true })).toBeVisible();
});

test('unavailable or invalid shared periods never silently export all history', async ({
  page
}) => {
  await page.goto(path + '?period=2024-01&type=refunds');
  await expect(hook(page, 'transparency-status')).toContainText(
    'Données reçues'
  );
  await expect(hook(page, 'transparency-period')).toHaveValue('2024-01');
  await expect(
    page.getByText(/Cette période n’est pas disponible/)
  ).toBeVisible();
  await expect(hook(page, 'transparency-json')).toBeDisabled();
  await expect(hook(page, 'transparency-csv')).toBeDisabled();
  await expect(hook(page, 'transparency-report-json')).toBeDisabled();
  await expect(hook(page, 'transparency-reports')).toContainText('2024-01');
  await page.goto(path + '?period=2026-13&type=unknown');
  await expect(hook(page, 'transparency-period')).toHaveValue('all');
  await expect(
    page
      .locator('#public-registry')
      .getByRole('button', { name: 'Tous', exact: true })
  ).toHaveAttribute('aria-pressed', 'true');
});

test.describe('SSR without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('renders meaningful content and unknown data without inventing a timestamp', async ({
    page
  }) => {
    await page.goto(path);
    await expect(page.locator('#transparency-title')).toContainText(
      'Bâtisseurs'
    );
    await expect(
      hook(page, 'transparency-totals').locator('strong')
    ).toHaveText(['—', '—', '—', '—']);
    await expect(hook(page, 'snapshot-date')).toHaveText('—');
    await expect(hook(page, 'transparency-json')).toBeDisabled();
    await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute(
      'href',
      /fonds-des-batisseurs\/transparence$/
    );
  });
});
