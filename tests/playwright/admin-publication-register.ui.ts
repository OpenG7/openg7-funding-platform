import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import type { PublicationDelivery } from '@openg7/funding-core';

import { expect, test } from './support/test.js';
import { fixtures } from './admin-publication-panels.fixtures.js';

const path = '/admin/fundraiser/publications';
const id = (i: number) =>
  '10000000-0000-4000-8000-' + String(i).padStart(12, '0');
const sponsor = (i: number) => ({
  id: id(i),
  name: 'Atelier Québec ' + i,
  version: '1',
  reviewStatus: 'approved' as const,
  presentationApproved: true
});
const delivery: PublicationDelivery = {
  id: id(1),
  feedId: 'openg7:facebook',
  kind: 'sponsorship',
  batchId: id(42),
  message: 'Merci à nos partenaires',
  scheduledAt: '2026-12-05T11:00:00Z',
  mediaId: null,
  mediaUrl: null,
  mediaAlt: null,
  accountId: 'COMPTE-31',
  mode: 'live',
  autoManaged: false,
  sponsors: [sponsor(11), sponsor(12)],
  version: 1,
  status: 'published',
  attempts: 1,
  nextAttemptAt: null,
  externalPostId: 'POST-7',
  externalPostUrl: 'https://example.invalid/social/7',
  errorCode: null,
  approvedAt: '2026-12-04T11:00:00Z',
  publishedAt: '2026-12-05T11:20:00Z'
};
const rows = [
  delivery,
  {
    ...delivery,
    id: id(2),
    feedId: 'openg20:linkedin' as const,
    accountId: 'COMPTE-32',
    status: 'uncertain' as const,
    publishedAt: null,
    errorCode: 'UNKNOWN_RESULT'
  },
  {
    ...delivery,
    id: id(3),
    mode: 'mock' as const,
    externalPostUrl: 'https://example.invalid/simulation'
  }
];
const hook = (page: Page, name: string) => page.locator(`[data-og7="${name}"]`);
const entry = (page: Page, i: number) =>
  page.locator(`[data-og7="register-entry"][data-og7-id="${id(i)}"]`);

async function registerFixture(page: Page) {
  const mutations = await fixtures(page);
  const state = {
    reads: 0,
    status: 200,
    deliveries: rows,
    proofReads: [] as string[],
    proofStatus: 200,
    mismatch: false
  };
  const productionReads: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (/\/admin\/publication-(drafts|batches|slots)$/.test(url.pathname))
      productionReads.push(url.pathname);
  });
  await page.route('**/api/admin/publication-automation', (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    state.reads++;
    return route.fulfill({
      status: state.status,
      json:
        state.status === 200
          ? { deliveries: state.deliveries }
          : { code: 'PRIVATE_FIXTURE_DETAIL' }
    });
  });
  await page.route('**/api/admin/sponsorships/progress**', (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    const contributionId = new URL(route.request().url()).searchParams.get(
      'sponsorshipId'
    )!;
    state.proofReads.push(contributionId);
    const proof = {
      id: id(31),
      deliveryId: contributionId === id(11) ? id(1) : id(2),
      obligationId: id(21),
      channel: 'facebook',
      target: 'openg7',
      provenance: 'provider_verified'
    };
    return route.fulfill({
      status: state.proofStatus,
      json: {
        status: 'ok',
        dossier: {
          contributionId: state.mismatch ? id(99) : contributionId,
          commitment: {
            obligations: [
              {
                id: id(21),
                channel: proof.channel,
                target: proof.target,
                state: 'fulfilled',
                fulfilmentEvidenceId: proof.id
              }
            ]
          },
          fulfilmentEvidence: [proof],
          qualifiedFulfilmentEvidenceIds: [proof.id]
        }
      }
    });
  });
  return { state, mutations, productionReads };
}

export function registerPublicationRegisterTests() {
  test('publication register keeps the selected destination visible when the refreshed window changes', async ({
    page
  }) => {
    const { state, mutations } = await registerFixture(page);
    await page.goto(path);
    const register = hook(page, 'publications-page');
    const destination = register.getByRole('combobox').first();
    await destination.selectOption('openg20:linkedin');
    await expect(entry(page, 2)).toBeVisible();
    state.deliveries = [delivery];
    await hook(page, 'register-refresh').click();
    await expect(register).toContainText(
      'Aucune diffusion ne correspond aux filtres'
    );
    await expect(destination).toHaveValue('openg20:linkedin');
    await destination.selectOption('');
    await expect(entry(page, 1)).toBeVisible();
    expect(state.reads).toBe(2);
    expect(mutations).toEqual([]);
  });

  test('publication register bounds a full window, resets pagination on search and handles expiry', async ({
    page
  }) => {
    const { state, mutations } = await registerFixture(page);
    state.deliveries = Array.from({ length: 200 }, (_, index) => ({
      ...delivery,
      id: id(1000 + index),
      message: 'Diffusion ' + index
    }));
    await page.goto(path);
    const register = hook(page, 'publications-page');
    await expect(register).toContainText('limité à 200 diffusions');
    await expect(hook(page, 'register-entry')).toHaveCount(12);
    await register
      .getByRole('button', { name: 'Suivant', exact: true })
      .click();
    await expect(entry(page, 1012)).toBeVisible();
    await register.getByRole('searchbox').fill('Diffusion 199');
    await expect(entry(page, 1199)).toBeVisible();
    await expect(hook(page, 'register-entry')).toHaveCount(1);
    expect(state.reads).toBe(1);
    state.status = 401;
    await hook(page, 'register-refresh').click();
    await expect(page).toHaveURL(/\/admin\/login\?/);
    expect(new URL(page.url()).searchParams.get('returnUrl')).toBe(path);
    await expect(register).toHaveCount(0);
    expect(mutations).toEqual([]);
  });
  for (const [language, width] of [
    ['fr-CA', 1536],
    ['en', 390]
  ] as const) {
    test(`publication register separates the result from exact evidence in ${language} at ${width}px`, async ({
      page
    }, info) => {
      const { state, mutations, productionReads } = await registerFixture(page);
      await page.addInitScript(
        (lang) => localStorage.setItem('openg7.language', lang),
        language
      );
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      const register = hook(page, 'publications-page');
      await expect(register.locator('h1')).toHaveText(
        language === 'en' ? 'Publication register' : 'Registre des publications'
      );
      await expect(hook(page, 'register-entry')).toHaveCount(3);
      expect(state.reads).toBe(1);
      expect(productionReads).toEqual([]);
      const search = register.getByRole('searchbox');
      await search.fill('quebec');
      await expect(hook(page, 'register-entry')).toHaveCount(3);
      await search.fill('compte-32');
      await expect(hook(page, 'register-entry')).toHaveCount(1);
      await search.fill('');
      const filters = register.getByRole('combobox');
      await filters.nth(0).selectOption('openg20:linkedin');
      await filters.nth(1).selectOption('incidents');
      await expect(hook(page, 'register-entry')).toHaveCount(1);
      await entry(page, 2).getByRole('button').press('Enter');
      await expect(hook(page, 'register-incident')).toBeVisible();
      await expect(hook(page, 'register-proof')).toHaveCount(0);
      await expect(register.locator('a[target="_blank"]')).toHaveCount(0);
      await filters.nth(0).selectOption('');
      await filters.nth(1).selectOption('published');
      await filters.nth(2).selectOption('mock');
      await entry(page, 3).getByRole('button').press('Enter');
      await expect(register.locator('a[target="_blank"]')).toHaveCount(0);
      await expect(hook(page, 'register-proof')).toHaveCount(0);
      await filters.nth(2).selectOption('live');
      await entry(page, 1).getByRole('button').press('Enter');
      await expect(register.locator('a[target="_blank"]')).toHaveAttribute(
        'href',
        delivery.externalPostUrl!
      );
      await expect(hook(page, 'register-engine')).toHaveAttribute(
        'href',
        '/admin/fundraiser/engine-room?deliveryId=' + id(1)
      );
      await expect(hook(page, 'register-dossier').first()).toHaveAttribute(
        'href',
        '/admin/fundraiser/sponsors?sponsorshipId=' +
          id(11) +
          '&tab=publication&deliveryId=' +
          id(1)
      );
      expect(state.proofReads).toEqual([]);
      await hook(page, 'register-proof').first().press('Enter');
      await expect(hook(page, 'campaign-proof-delivery')).toHaveText(id(1));
      await expect(hook(page, 'campaign-proof-obligation')).toHaveText(id(21));
      await expect(register).not.toContainText('admin.');
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-og7="publications-page"]')
            .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
            .analyze()
        ).violations
      ).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth
        )
      ).toBeLessThanOrEqual(1);
      await register.screenshot({
        path: info.outputPath('register-' + width + '.png')
      });
      await hook(page, 'register-proof').nth(1).click();
      await expect(register).toContainText(
        language === 'en' ? 'No qualified evidence' : 'Aucune preuve qualifiée'
      );
      await expect(hook(page, 'campaign-proof-delivery')).toHaveCount(0);
      expect(state.proofReads).toEqual([id(11), id(12)]);
      expect(state.reads).toBe(1);
      expect(productionReads).toEqual([]);
      await hook(page, 'register-production').click();
      await expect(page).toHaveURL(path + '?view=production');
      await expect(hook(page, 'publication-space')).toHaveCount(3);
      await expect(hook(page, 'register-filters')).toHaveCount(0);
      await hook(page, 'production-register').click();
      await expect(page).toHaveURL(path);
      await expect(hook(page, 'register-entry')).toHaveCount(3);
      expect(mutations).toEqual([]);
    });
  }
  test('publication register clears private results on unavailable or forbidden reads', async ({
    page
  }) => {
    const { state, mutations } = await registerFixture(page);
    await page.goto(path);
    await entry(page, 1).getByRole('button').click();
    state.mismatch = true;
    await hook(page, 'register-proof').first().click();
    await expect(
      hook(page, 'publications-page').getByRole('alert')
    ).toBeVisible();
    await expect(hook(page, 'campaign-proof-reference')).toHaveCount(0);
    state.status = 503;
    await hook(page, 'register-refresh').click();
    await expect(hook(page, 'register-entry')).toHaveCount(0);
    await expect(
      hook(page, 'publications-page').getByRole('alert')
    ).toBeVisible();
    await expect(page.locator('body')).not.toContainText(
      'PRIVATE_FIXTURE_DETAIL'
    );
    state.status = 200;
    state.deliveries = [];
    await hook(page, 'register-refresh').click();
    await expect(hook(page, 'publications-page')).toContainText(
      'Aucune diffusion enregistrée'
    );
    state.status = 403;
    await hook(page, 'register-refresh').click();
    await expect(hook(page, 'publications-page')).toHaveCount(0);
    await expect(page.getByRole('main').getByRole('alert')).toBeVisible();
    expect(mutations).toEqual([]);
  });
}
