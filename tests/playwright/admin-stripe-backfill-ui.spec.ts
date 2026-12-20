import type { Page } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import type { AdminStripeBackfillRun } from '@openg7/funding-core';

import { test, expect } from './support/test.js';

async function setup(page: Page, role = 'owner', authMode = 'oidc') {
  if (authMode === 'token') {
    await page.addInitScript(() => {
      sessionStorage.setItem(
        'openg7-admin-session-token',
        'openg7-admin-session.synthetic-owner'
      );
      sessionStorage.setItem(
        'openg7-admin-session-expires-at',
        '2099-01-01T00:00:00Z'
      );
    });
  }
  const scope = { from: '2026-09-01', to: '2026-09-27', limit: 100 };
  const state = {
    current: null as AdminStripeBackfillRun | null,
    posts: [] as Record<string, unknown>[],
    actor: 'owner',
    sessionReads: 0,
    contributionReads: 0,
    receiptReads: 0,
    previewGate: null as Promise<void> | null,
    failExecute: false,
    signedIn: true,
    executeStatus: 200,
    previewStatus: 200,
    previewCode: 'INVALID_SCOPE',
    previewExpiresAt: '2099-01-01T00:00:00Z',
    mode: 'test' as 'test' | 'live'
  };
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path.endsWith('/auth/config'))
      return route.fulfill({ json: { mode: authMode } });
    if (path.endsWith('/auth/current')) {
      state.sessionReads++;
      return route.fulfill(
        state.signedIn && authMode === 'oidc'
          ? {
              json: {
                id: state.actor,
                sessionId: state.actor + '-session',
                displayName: 'Synthetic owner',
                role,
                expiresAt: '2099-01-01T00:00:00Z'
              }
            }
          : { status: 401, json: {} }
      );
    }
    if (path.endsWith('/contributions')) {
      state.contributionReads++;
      return route.fulfill({
        json: {
          data_source: 'database',
          contributions: [],
          summary: {
            total_count: 0,
            paid_count: 0,
            sponsorship_count: 0,
            total_received: 0,
            currency: 'cad'
          }
        }
      });
    }
    if (path.endsWith('/stripe-backfill')) {
      if (request.method() === 'POST') {
        const input = request.postDataJSON();
        state.posts.push(input);
        if (input.action === 'preview') {
          if (state.previewGate) await state.previewGate;
          if (state.previewStatus !== 200)
            return route.fulfill({
              status: state.previewStatus,
              json: { code: state.previewCode }
            });
          state.current = {
            id:
              '10000000-0000-4000-8000-' +
              String(
                804 +
                  state.posts.filter((post) => post.action === 'preview').length
              ).padStart(12, '0'),
            status: 'preview',
            mode: state.mode,
            accountId: 'acct_synthetic',
            projectId: 'openg7',
            scope: input.scope ?? scope,
            expiresAt: state.previewExpiresAt,
            counts: {
              scanned: 1,
              matched: 1,
              payments: 1,
              refunds: 0,
              disputes: 0,
              missingFees: 0
            }
          };
        } else {
          if (state.executeStatus !== 200) {
            if (state.executeStatus === 401) state.signedIn = false;
            return route.fulfill({
              status: state.executeStatus,
              json: { code: 'REFUSED' }
            });
          }
          state.current = { ...state.current!, status: 'completed' };
          if (state.failExecute) return route.abort('failed');
        }
      } else state.receiptReads++;
      return route.fulfill({ json: { run: state.current } });
    }
    return route.fulfill({ status: 503, json: {} });
  });
  await page.goto('/admin/fundraiser/contributions');
  return state;
}

async function previewFromRefresh(page: Page) {
  await page.locator('[data-og7="contributions-refresh"]').click();
  await page.locator('[data-og7="contributions-refresh-stripe"]').click();
}

for (const theme of ['mineral', 'night', 'graphite'] as const) {
  test(`Stripe recovery CSS preserves ${theme} surfaces and responsive scope without executing`, async ({
    page
  }) => {
    await page.addInitScript((theme) => {
      localStorage.setItem('openg7.language', 'fr-CA');
      localStorage.setItem(
        'openg7.pilotage.appearance.v1',
        JSON.stringify({ theme, system: false, density: 'comfortable' })
      );
    }, theme);
    await page.setViewportSize({ width: 390, height: 1000 });
    const state = await setup(page);
    state.current = {
      id: '10000000-0000-4000-8000-000000000805',
      status: 'preview',
      mode: 'test',
      accountId: 'acct_synthetic',
      projectId: 'openg7',
      scope: { from: '2026-09-01', to: '2026-09-27', limit: 100 },
      expiresAt: '2099-01-01T00:00:00Z',
      counts: {
        scanned: 1,
        matched: 1,
        payments: 1,
        refunds: 0,
        disputes: 0,
        missingFees: 0
      }
    };
    const panel = page.locator('[data-og7="stripe-backfill"]');
    const refresh = panel.locator('[data-og7="stripe-backfill-refresh"]');
    await expect(refresh).toBeEnabled();
    await refresh.click();
    const result = panel.locator('[data-og7="stripe-backfill-result"]');
    const fields = panel.getByRole('spinbutton').locator('..').locator('..');
    const metrics = result.locator('dl');
    for (const english of [false, true]) {
      await test.step(
        english ? 'English desktop' : 'French mobile',
        async () => {
          if (english) {
            await page.setViewportSize({ width: 1440, height: 1000 });
            await page
              .getByRole('button', {
                name: 'Switch administration language to English'
              })
              .click();
          }
          await expect(page.locator('html')).toHaveAttribute(
            'data-og7-pilot-theme',
            theme
          );
          await expect(panel).toHaveCSS(
            'background-color',
            {
              mineral: 'rgb(255, 255, 255)',
              night: 'rgb(20, 35, 56)',
              graphite: 'rgb(37, 41, 47)'
            }[theme]
          );
          await expect(panel).toHaveCSS('padding', english ? '20px' : '16px');
          await expect(fields).toHaveCSS('display', 'grid');
          await expect(metrics).toHaveCSS('gap', '8px');
          await expect(result.locator('dd').first()).toHaveCSS(
            'font-variant-numeric',
            'tabular-nums'
          );
          await expect(panel.getByRole('spinbutton')).toHaveCSS(
            'min-height',
            '44px'
          );
          const execute = panel.locator('[data-og7="stripe-backfill-execute"]');
          await execute.focus();
          await page.keyboard.press('Enter');
          await expect(page.getByRole('dialog')).toContainText(
            'acct_synthetic'
          );
          await page.keyboard.press('Escape');
          await expect(execute).toBeFocused();
          expect(state.posts).toEqual([]);
        }
      );
    }
    if (theme === 'mineral') {
      for (const width of [540, 541, 1100, 1101]) {
        await test.step(`Stripe recovery CSS boundary ${width}px`, async () => {
          await page.setViewportSize({ width, height: 1000 });
          for (const [grid, columns] of [
            [fields, width <= 540 ? 1 : width <= 1100 ? 2 : 4],
            [metrics, width <= 540 ? 2 : width <= 1100 ? 3 : 5]
          ] as const) {
            await expect
              .poll(() =>
                grid.evaluate(
                  (node) =>
                    getComputedStyle(node).gridTemplateColumns.split(' ').length
                )
              )
              .toBe(columns);
          }
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth + 1
            )
          ).toBe(true);
        });
      }
    }
  });
}

for (const locale of ['fr', 'en']) {
  for (const width of [390, 1280]) {
    test(`Stripe recovery preview, cancellation, confirmation and refresh in ${locale} at ${width}px`, async ({
      page
    }) => {
      await page.setViewportSize({ width, height: 1000 });
      const state = await setup(page);
      if (locale === 'en')
        await page
          .getByRole('button', {
            name: 'Switch administration language to English'
          })
          .click();
      const preview = page.locator('[data-og7="stripe-backfill-preview"]');
      const execute = page.locator('[data-og7="stripe-backfill-execute"]');
      const result = page.locator('[data-og7="stripe-backfill-result"]');
      await expect(execute).toHaveCount(0);
      await preview.click();
      await expect(result).toContainText('acct_synthetic');
      await expect(result).toContainText(
        locale === 'en' ? 'Test mode' : 'Mode test'
      );
      expect(state.posts).toHaveLength(1);
      const toggle = page.locator('[data-og7="stripe-backfill-toggle"]');
      await toggle.focus();
      await page.keyboard.press('Enter');
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(preview).toBeHidden();
      await expect(result).toBeVisible();
      await page.keyboard.press('Enter');
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(preview).toBeVisible();
      expect(state.posts).toHaveLength(1);
      await toggle.click();
      await expect(preview).toBeHidden();
      const prepared = structuredClone(state.current);
      const contributionReads = state.contributionReads;
      const receiptReads = state.receiptReads;
      await page.locator('[data-og7="contributions-refresh"]').click();
      await page.locator('[data-og7="contributions-refresh-stripe"]').click();
      await expect(result).toBeFocused();
      await expect(preview).toBeVisible();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      expect(state.current?.id).not.toBe(prepared?.id);
      expect(state.current?.scope).toEqual(prepared?.scope);
      expect(state.posts).toEqual([
        { action: 'preview', scope: prepared!.scope },
        { action: 'preview', scope: prepared!.scope }
      ]);
      expect(state.contributionReads).toBe(contributionReads);
      expect(state.receiptReads).toBe(receiptReads);
      const accessibility = await new AxeBuilder({ page })
        .include('[data-og7="stripe-backfill"]')
        .analyze();
      expect(accessibility.violations).toEqual([]);
      await execute.click();
      await expect(page.locator('dialog[open]')).toContainText('openg7');
      await page.keyboard.press('Escape');
      await expect(execute).toBeFocused();
      expect(state.posts).toHaveLength(2);
      await page
        .locator('[data-og7="stripe-backfill"] input[type=number]')
        .fill('50');
      await expect(result).toHaveCount(0);
      await preview.click();
      await expect
        .poll(
          () => state.posts.filter((post) => post.action === 'preview').length
        )
        .toBe(3);
      await expect(execute).toBeEnabled();
      const latestPreviewId = state.current!.id;
      await execute.click();
      const accept = page.locator('[data-og7="confirm-action"]');
      await accept.focus();
      await page.keyboard.press('Enter');
      await expect(result).toContainText(
        locale === 'en' ? 'Sync completed' : 'Synchronisation terminée'
      );
      expect(state.posts.filter((post) => post.action === 'execute')).toEqual([
        {
          action: 'execute',
          id: latestPreviewId,
          confirmation: 'test:' + latestPreviewId
        }
      ]);
      await expect.poll(() => state.contributionReads).toBeGreaterThan(1);
      await expect(execute).toHaveCount(0);
      await page.locator('[data-og7="stripe-backfill-refresh"]').click();
      expect(
        state.posts.filter((post) => post.action === 'execute')
      ).toHaveLength(1);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1
        )
      ).toBe(true);
    });
  }
}

test('Stripe recovery reconciles a lost response without sending another mutation', async ({
  page
}) => {
  const state = await setup(page);
  state.failExecute = true;
  await page.locator('[data-og7="stripe-backfill-preview"]').click();
  await page.locator('[data-og7="stripe-backfill-execute"]').click();
  await page.locator('[data-og7="confirm-action"]').click();
  await expect(
    page.locator('[data-og7="stripe-backfill-error"]')
  ).toContainText('La réponse n’a pas été reçue');
  await expect(
    page.locator('[data-og7="stripe-backfill-preview"]')
  ).toBeDisabled();
  const uncertainRun = structuredClone(state.current);
  const contributionReads = state.contributionReads;
  const receiptReads = state.receiptReads;
  await page.locator('[data-og7="contributions-refresh"]').click();
  await expect(
    page.locator('[data-og7="contributions-refresh-stripe"]')
  ).toBeEnabled();
  await page.locator('[data-og7="contributions-refresh-stripe"]').click();
  await expect(
    page.locator('[data-og7="stripe-backfill-result"]')
  ).toContainText('Synchronisation terminée');
  await expect(
    page.locator('[data-og7="stripe-backfill-preview"]')
  ).toBeEnabled();
  expect(state.current).toEqual(uncertainRun);
  await expect.poll(() => state.contributionReads).toBe(contributionReads + 1);
  expect(state.receiptReads).toBe(receiptReads + 1);
  expect(state.posts.map((post) => post.action)).toEqual([
    'preview',
    'execute'
  ]);
  await page.locator('[data-og7="stripe-backfill-refresh"]').click();
  await expect(
    page.locator('[data-og7="stripe-backfill-result"]')
  ).toContainText('Synchronisation terminée');
  expect(state.posts.filter((post) => post.action === 'execute')).toHaveLength(
    1
  );
  expect(state.posts.filter((post) => post.action === 'preview')).toHaveLength(
    1
  );
});

test('refresh keeps Stripe preparation and an active confirmation guarded', async ({
  page
}) => {
  const state = await setup(page);
  const refresh = page.locator('[data-og7="contributions-refresh"]');
  const stripe = page.locator('[data-og7="contributions-refresh-stripe"]');
  const choices = page
    .locator('[data-og7="contributions-refresh-choices"]')
    .getByRole('dialog');
  const preview = page.locator('[data-og7="stripe-backfill-preview"]');
  await expect(preview).toBeEnabled();
  let release!: () => void;
  state.previewGate = new Promise<void>((resolve) => {
    release = resolve;
  });
  try {
    await preview.click();
    await expect.poll(() => state.posts.length).toBe(1);
    await expect(preview).toBeDisabled();
    const contributionReads = state.contributionReads;
    const receiptReads = state.receiptReads;
    await refresh.click();
    await expect(choices).toBeVisible();
    await expect(stripe).toBeDisabled();
    await stripe.dispatchEvent('click');
    await expect(choices).toBeVisible();
    expect(state.posts.map((post) => post.action)).toEqual(['preview']);
    expect(state.contributionReads).toBe(contributionReads);
    expect(state.receiptReads).toBe(receiptReads);
    await page.keyboard.press('Escape');
    await expect(choices).toBeHidden();
    await expect(refresh).toBeFocused();
  } finally {
    state.previewGate = null;
    release();
  }
  const execute = page.locator('[data-og7="stripe-backfill-execute"]');
  await expect(execute).toBeEnabled();
  await execute.click();
  await expect(page.locator('[data-og7="confirm-action"]')).toBeVisible();
  await refresh.dispatchEvent('click');
  await expect(choices).toBeVisible();
  await expect(stripe).toBeDisabled();
  await page.locator('[data-og7="contributions-refresh-cancel"]').click();
  await expect(choices).toBeHidden();
  await expect(page.locator('[data-og7="confirm-action"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  expect(state.posts.map((post) => post.action)).toEqual(['preview']);
});

test('refresh previews the custom scope once and confirms only its newest preview', async ({
  page
}) => {
  await page.clock.install({ time: new Date('2026-09-29T12:00:00Z') });
  const state = await setup(page);
  const refresh = page.locator('[data-og7="contributions-refresh"]');
  const choices = page
    .locator('[data-og7="contributions-refresh-choices"]')
    .getByRole('dialog');
  const panel = page.locator('[data-og7="stripe-backfill"]');
  const dates = panel.locator('input[type=date]');
  const limit = panel.locator('input[type=number]');
  const preview = page.locator('[data-og7="stripe-backfill-preview"]');
  const execute = page.locator('[data-og7="stripe-backfill-execute"]');
  const result = page.locator('[data-og7="stripe-backfill-result"]');
  await expect(preview).toBeEnabled();
  const scope = { from: '2026-09-24', to: '2026-09-27', limit: 37 };
  await dates.nth(0).fill(scope.from);
  await dates.nth(1).fill(scope.to);
  await limit.fill(String(scope.limit));
  await preview.click();
  await expect(execute).toBeEnabled();
  const firstPreviewId = state.current!.id;
  const receiptReads = state.receiptReads;
  const contributionReads = state.contributionReads;
  let release!: () => void;
  state.previewGate = new Promise<void>((resolve) => {
    release = resolve;
  });
  try {
    await refresh.click();
    await expect(choices).toBeVisible();
    const shortcut = page.locator('[data-og7="contributions-refresh-stripe"]');
    await expect(shortcut).toContainText(scope.from);
    await expect(shortcut).toContainText(scope.to);
    await expect(shortcut).toContainText(String(scope.limit));
    await page
      .locator('[data-og7="contributions-refresh-stripe"]')
      .evaluate((button: HTMLButtonElement) => {
        button.click();
        button.click();
      });
    await expect.poll(() => state.posts.length).toBe(2);
    await expect(preview).toBeDisabled();
    await expect(execute).toHaveCount(0);
    await refresh.click();
    await expect(choices).toBeVisible();
    await expect(
      page.locator('[data-og7="contributions-refresh-stripe"]')
    ).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(choices).toBeHidden();
    await expect(refresh).toBeFocused();
    expect(state.posts).toEqual([
      { action: 'preview', scope },
      { action: 'preview', scope }
    ]);
  } finally {
    state.previewGate = null;
    release();
  }
  await expect(result).toBeFocused();
  await expect(execute).toBeEnabled();
  const newestPreviewId = state.current!.id;
  expect(newestPreviewId).not.toBe(firstPreviewId);
  expect(state.current!.scope).toEqual(scope);
  expect(state.receiptReads).toBe(receiptReads);
  expect(state.contributionReads).toBe(contributionReads);
  await expect(dates.nth(0)).toHaveValue(scope.from);
  await expect(dates.nth(1)).toHaveValue(scope.to);
  await expect(limit).toHaveValue(String(scope.limit));
  await execute.click();
  expect(state.posts.filter((post) => post.action === 'execute')).toEqual([]);
  await page.locator('[data-og7="confirm-action"]').click();
  await expect(result).toContainText('Synchronisation terminée');
  expect(state.posts.filter((post) => post.action === 'execute')).toEqual([
    {
      action: 'execute',
      id: newestPreviewId,
      confirmation: 'test:' + newestPreviewId
    }
  ]);
});

test('a preview failure from refresh stays retryable without automatic execution', async ({
  page
}) => {
  const state = await setup(page);
  const preview = page.locator('[data-og7="stripe-backfill-preview"]');
  await expect(preview).toBeEnabled();
  state.previewStatus = 503;
  state.previewCode = 'BACKFILL_UNAVAILABLE';
  await previewFromRefresh(page);
  await expect(
    page.locator('[data-og7="stripe-backfill-error"]')
  ).toBeVisible();
  await expect(preview).toBeEnabled();
  await expect(
    page.locator('[data-og7="stripe-backfill-execute"]')
  ).toHaveCount(0);
  expect(state.posts.map((post) => post.action)).toEqual(['preview']);
  const scope = state.posts[0]!.scope;
  state.previewStatus = 200;
  await previewFromRefresh(page);
  await expect(
    page.locator('[data-og7="stripe-backfill-result"]')
  ).toBeFocused();
  await expect(
    page.locator('[data-og7="stripe-backfill-execute"]')
  ).toBeEnabled();
  expect(state.posts).toEqual([
    { action: 'preview', scope },
    { action: 'preview', scope }
  ]);
});

test('refresh opens invalid scope fields without posting a preview', async ({
  page
}) => {
  await page.clock.install({ time: new Date('2026-09-29T12:00:00Z') });
  const state = await setup(page);
  const panel = page.locator('[data-og7="stripe-backfill"]');
  const dates = panel.locator('input[type=date]');
  const limit = panel.locator('input[type=number]');
  const preview = page.locator('[data-og7="stripe-backfill-preview"]');
  await expect(preview).toBeEnabled();
  await dates.nth(0).fill('2026-08-01');
  const receiptReads = state.receiptReads;
  await previewFromRefresh(page);
  await expect(
    page.locator('[data-og7="stripe-backfill-heading"]')
  ).toBeFocused();
  await expect(
    page.locator('[data-og7="stripe-backfill-date-error"]')
  ).toBeVisible();
  await expect(preview).toBeDisabled();
  expect(state.posts).toEqual([]);
  await dates.nth(0).fill('2026-09-29');
  await limit.fill('0');
  await previewFromRefresh(page);
  await expect(page.locator('#stripe-backfill-limit-error')).toBeVisible();
  await expect(limit).toHaveValue('0');
  await expect(preview).toBeDisabled();
  expect(state.posts).toEqual([]);
  expect(state.receiptReads).toBe(receiptReads);
});

test('refresh reconciles a running receipt and returns after its terminal response without a preview', async ({
  page
}) => {
  const state = await setup(page);
  const preview = page.locator('[data-og7="stripe-backfill-preview"]');
  await preview.click();
  await expect(
    page.locator('[data-og7="stripe-backfill-execute"]')
  ).toBeEnabled();
  state.current = { ...state.current!, status: 'running' };
  await page.locator('[data-og7="stripe-backfill-refresh"]').click();
  const result = page.locator('[data-og7="stripe-backfill-result"]');
  await expect(result).toContainText('Synchronisation en cours');
  await expect(preview).toBeDisabled();
  const contributionReads = state.contributionReads;
  let receiptReads = state.receiptReads;
  await previewFromRefresh(page);
  await expect.poll(() => state.receiptReads).toBe(receiptReads + 1);
  await expect(result).toContainText('Synchronisation en cours');
  await expect(preview).toBeDisabled();
  expect(state.posts.map((post) => post.action)).toEqual(['preview']);
  expect(state.contributionReads).toBe(contributionReads);
  state.current = { ...state.current!, status: 'completed' };
  receiptReads = state.receiptReads;
  await previewFromRefresh(page);
  await expect.poll(() => state.receiptReads).toBe(receiptReads + 1);
  await expect(result).toContainText('Synchronisation terminée');
  await expect(preview).toBeEnabled();
  await expect.poll(() => state.contributionReads).toBe(contributionReads + 1);
  expect(state.posts.map((post) => post.action)).toEqual(['preview']);
});

for (const locale of ['fr', 'en']) {
  test(`Stripe recovery validates inclusive dates and limits before any request in ${locale}`, async ({
    page
  }) => {
    await page.clock.install({ time: new Date('2026-09-29T12:00:00Z') });
    const state = await setup(page);
    if (locale === 'en')
      await page
        .getByRole('button', {
          name: 'Switch administration language to English'
        })
        .click();
    const panel = page.locator('[data-og7="stripe-backfill"]');
    const dates = panel.locator('input[type=date]');
    const limit = panel.locator('input[type=number]');
    const preview = page.locator('[data-og7="stripe-backfill-preview"]');
    const dateError = page.locator('[data-og7="stripe-backfill-date-error"]');
    await expect(preview).toBeEnabled();
    await dates.nth(0).fill('2026-08-29');
    await expect(dateError).toContainText(
      locale === 'en' ? 'up to 31 days' : '31 jours maximum'
    );
    await expect(dates.nth(0)).toHaveAttribute('aria-invalid', 'true');
    await expect(dates.nth(1)).toHaveAttribute(
      'aria-describedby',
      /stripe-backfill-date-error/
    );
    await expect(preview).toBeDisabled();
    await panel.locator('form').dispatchEvent('submit');
    expect(state.posts).toHaveLength(0);
    await dates.nth(0).fill('2026-09-29');
    await dates.nth(1).fill('2026-09-28');
    await expect(dateError).toContainText(
      locale === 'en' ? 'on or after' : 'égale ou postérieure'
    );
    await dates.nth(1).fill('2026-09-30');
    await expect(dateError).toContainText(
      locale === 'en' ? 'beyond today' : 'dépasser aujourd’hui'
    );
    await dates.nth(1).fill('');
    await expect(dateError).toContainText(
      locale === 'en' ? 'valid start date' : 'date de début'
    );
    await panel
      .locator('[data-og7="stripe-backfill-period"][data-og7-id="31"]')
      .click();
    await expect(dates.nth(0)).toHaveValue('2026-08-30');
    await expect(dates.nth(1)).toHaveValue('2026-09-29');
    await expect(dateError).toHaveCount(0);
    for (const invalid of ['0', '101', '1.5', '']) {
      await limit.fill(invalid);
      await expect(limit).toHaveAttribute('aria-invalid', 'true');
      await expect(preview).toBeDisabled();
      await panel.locator('form').dispatchEvent('submit');
      expect(state.posts).toHaveLength(0);
    }
    await limit.fill('100');
    await preview.click();
    await expect(
      page.locator('[data-og7="stripe-backfill-result"]')
    ).toBeVisible();
    expect(state.posts[0]).toEqual({
      action: 'preview',
      scope: { from: '2026-08-30', to: '2026-09-29', limit: 100 }
    });
    await panel
      .locator('[data-og7="stripe-backfill-period"][data-og7-id="7"]')
      .click();
    await expect(dates.nth(0)).toHaveValue('2026-09-23');
    await expect(
      page.locator('[data-og7="stripe-backfill-result"]')
    ).toHaveCount(0);
    expect(state.posts).toHaveLength(1);
  });

  test(`Stripe recovery expires automatically and can renew its preview in ${locale}`, async ({
    page
  }) => {
    await page.clock.install({ time: new Date('2026-09-29T12:00:00Z') });
    const state = await setup(page);
    state.previewExpiresAt = '2026-09-29T12:10:00Z';
    if (locale === 'en')
      await page
        .getByRole('button', {
          name: 'Switch administration language to English'
        })
        .click();
    await page.locator('[data-og7="stripe-backfill-preview"]').click();
    const execute = page.locator('[data-og7="stripe-backfill-execute"]');
    await expect(execute).toBeEnabled();
    await page.locator('[data-og7="stripe-backfill-toggle"]').click();
    // Cross the expiry without replaying ten minutes of controller animation frames.
    await page.clock.fastForward(600001);
    await expect(execute).toBeDisabled();
    const result = page.locator('[data-og7="stripe-backfill-result"]');
    await expect(result).toContainText(
      locale === 'en' ? 'This preview expired' : 'Cet aperçu a expiré'
    );
    expect(state.posts).toHaveLength(1);
    state.previewExpiresAt = '2026-09-29T12:20:01Z';
    await page.locator('[data-og7="stripe-backfill-renew"]').click();
    await expect(execute).toBeEnabled();
    await expect(result).toBeFocused();
    expect(state.posts).toHaveLength(2);
    expect(state.posts.every((post) => post.action === 'preview')).toBe(true);
  });

  test(`Stripe recovery explains an empty preview in ${locale}`, async ({
    page
  }) => {
    const state = await setup(page);
    if (locale === 'en')
      await page
        .getByRole('button', {
          name: 'Switch administration language to English'
        })
        .click();
    await page.locator('[data-og7="stripe-backfill-preview"]').click();
    await expect(
      page.locator('[data-og7="stripe-backfill-execute"]')
    ).toBeEnabled();
    state.current = {
      ...state.current!,
      counts: {
        scanned: 0,
        matched: 0,
        payments: 0,
        refunds: 0,
        disputes: 0,
        missingFees: 0
      }
    };
    await page.locator('[data-og7="stripe-backfill-refresh"]').click();
    await expect(
      page.locator('[data-og7="stripe-backfill-empty"]')
    ).toContainText(
      locale === 'en' ? 'No data to sync' : 'Aucune donnée à synchroniser'
    );
    await expect(
      page.locator('[data-og7="stripe-backfill-execute"]')
    ).toBeDisabled();
    expect(state.posts).toHaveLength(1);
  });
}

test('Stripe recovery does not execute a preview that expired while confirmation was open', async ({
  page
}) => {
  await page.clock.install({ time: new Date('2026-09-29T12:00:00Z') });
  const state = await setup(page);
  state.previewExpiresAt = '2026-09-29T12:10:00Z';
  await page.locator('[data-og7="stripe-backfill-preview"]').click();
  await page.locator('[data-og7="stripe-backfill-execute"]').click();
  await expect(page.locator('dialog[open]')).toBeVisible();
  // Due expiry timers still run; unrelated animation frames need no full replay.
  await page.clock.fastForward(600001);
  await page.locator('[data-og7="confirm-action"]').click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(
    page.locator('[data-og7="stripe-backfill-execute"]')
  ).toBeDisabled();
  await expect(
    page.locator('[data-og7="stripe-backfill-result"]')
  ).toBeFocused();
  expect(state.posts).toHaveLength(1);
});

test('Stripe live mode is explicit and validation and expiration remain visible', async ({
  page
}) => {
  const state = await setup(page);
  state.previewStatus = 400;
  await page.locator('[data-og7="stripe-backfill-preview"]').click();
  await expect(
    page.locator('[data-og7="stripe-backfill-error"]')
  ).toContainText('Vérifiez les dates');
  state.previewStatus = 200;
  state.mode = 'live';
  await page.locator('[data-og7="stripe-backfill-preview"]').click();
  await expect(
    page.locator('[data-og7="stripe-backfill-result"]')
  ).toContainText('données financières réelles');
  state.current = { ...state.current!, expiresAt: '2000-01-01T00:00:00Z' };
  await page.locator('[data-og7="stripe-backfill-refresh"]').click();
  await expect(
    page.locator('[data-og7="stripe-backfill-execute"]')
  ).toBeDisabled();
  await expect(
    page.locator('[data-og7="stripe-backfill-result"]')
  ).toContainText('Cet aperçu a expiré');
});

for (const authMode of ['oidc', 'token']) {
  for (const locale of ['fr', 'en']) {
    test(`Stripe recovery distinguishes an origin refusal from owner permissions in ${locale} with ${authMode}`, async ({
      page
    }) => {
      const state = await setup(page, 'owner', authMode);
      if (locale === 'en')
        await page
          .getByRole('button', {
            name: 'Switch administration language to English'
          })
          .click();
      state.previewStatus = 403;
      state.previewCode = 'ORIGIN_FORBIDDEN';
      const preview = page.locator('[data-og7="stripe-backfill-preview"]');
      const error = page.locator('[data-og7="stripe-backfill-error"]');
      const ownerMessage =
        locale === 'en' ? 'Only the owner' : 'réservée au propriétaire';
      await preview.click();
      await expect(error).toContainText(
        locale === 'en' ? 'address used to open' : 'L’adresse utilisée'
      );
      await expect(error).not.toContainText(ownerMessage);
      await expect(page).toHaveURL(/\/admin\/fundraiser\/contributions/);
      expect(state.posts).toHaveLength(1);
      state.previewCode = 'FORBIDDEN';
      await preview.click();
      await expect(error).toContainText(ownerMessage);
      state.previewStatus = 200;
      await preview.click();
      await expect(
        page.locator('[data-og7="stripe-backfill-result"]')
      ).toContainText('acct_synthetic');
      expect(state.posts.every((post) => post.action === 'preview')).toBe(true);
    });
  }
}

for (const role of ['reader', 'operator']) {
  test(`Stripe recovery offers no mutations to ${role}`, async ({ page }) => {
    const state = await setup(page, role);
    await expect(page.locator('[data-og7="stripe-backfill"]')).toContainText(
      'réservée au propriétaire'
    );
    await expect(
      page.locator('[data-og7="stripe-backfill-preview"]')
    ).toHaveCount(0);
    expect(state.posts).toHaveLength(0);
  });
}

test('Stripe recovery clears its private preview when the session expires', async ({
  page
}) => {
  const state = await setup(page);
  await page.locator('[data-og7="stripe-backfill-preview"]').click();
  state.executeStatus = 401;
  await page.locator('[data-og7="stripe-backfill-execute"]').click();
  await page.locator('[data-og7="confirm-action"]').click();
  await expect(page.locator('[data-og7="stripe-backfill-result"]')).toHaveCount(
    0
  );
  await expect(page).toHaveURL(/\/admin\/login/);
});

test('contributions preserve the preview for a return link and replace it on an owner switch', async ({
  page
}) => {
  const state = await setup(page);
  const preview = page.locator('[data-og7="stripe-backfill-preview"]');
  const execute = page.locator('[data-og7="stripe-backfill-execute"]');
  await expect(preview).toBeEnabled();
  expect(state.sessionReads).toBe(1);
  await preview.click();
  await expect(execute).toBeEnabled();
  const receipts = state.receiptReads;
  const contributions = state.contributionReads;
  const navigate = async (value: string) =>
    page.evaluate((value) => {
      history.pushState({}, '', location.pathname + '?returnTo=' + value);
      dispatchEvent(new PopStateEvent('popstate'));
    }, value);
  await navigate('first');
  await expect.poll(() => state.sessionReads).toBe(2);
  await expect(execute).toBeEnabled();
  expect(state.contributionReads).toBe(contributions);
  expect(state.receiptReads).toBe(receipts);
  state.actor = 'next-owner';
  state.current = null;
  await navigate('second');
  await expect.poll(() => state.receiptReads).toBe(receipts + 1);
  await expect(preview).toBeEnabled();
  await expect(execute).toHaveCount(0);
  expect(state.contributionReads).toBe(contributions + 1);
  expect(state.sessionReads).toBe(3);
  expect(state.posts.map((post) => post.action)).toEqual(['preview']);
});
