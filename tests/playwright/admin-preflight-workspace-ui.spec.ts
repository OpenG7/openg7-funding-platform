import type { Page } from '@playwright/test';
import type {
  PreflightRehearsalResponse,
  PreflightRehearsalRun
} from '@openg7/funding-core';

import { expect, test } from './support/test.js';
import { prepareAdminDesignReview } from './support/admin-design-review.js';
import {
  engineDeliveryId,
  engineRoomFixture,
  engineSponsorId
} from './support/engine-room.js';

const base = '/admin/fundraiser/preflight';
const api = '/api/admin/preflight/rehearsals';
const runId = '00000000-0000-4000-8000-000000000001';
const missionId = '00000000-0000-4000-8000-000000000002';
const sourceId = '00000000-0000-4000-8000-000000000003';
const at = '2026-11-04T14:00:00.000Z';

function ongoingRun(): PreflightRehearsalRun {
  return {
    id: runId,
    scenario: 'standard',
    synthetic: true,
    title: 'Synthetic workspace recipe',
    createdAt: at,
    updatedAt: at,
    source: {
      application: 'funding-platform',
      subjectType: 'sponsorship-commitment',
      subjectId: sourceId,
      version: 1,
      synthetic: true
    },
    missionId,
    missionStatus: 'running',
    delivery: 'acknowledged',
    submittedAt: at,
    lastCheckedAt: at,
    receivedAt: null,
    steps: [
      { key: 'created', state: 'confirmed', at },
      { key: 'submitted', state: 'confirmed', at },
      { key: 'processing', state: 'active', at },
      { key: 'prepared', state: 'pending', at: null },
      { key: 'returned', state: 'pending', at: null },
      { key: 'review', state: 'pending', at: null }
    ],
    tasks: [],
    proposals: [],
    output: null,
    error: null,
    expectedSimulation: true,
    observedSimulated: null,
    terminal: false,
    authority: 'source_application',
    businessDecisionExecuted: false
  };
}

async function fixtures(page: Page) {
  await prepareAdminDesignReview(page);
  await page.addInitScript(() =>
    localStorage.setItem('openg7.language', 'fr-CA')
  );
  const current = ongoingRun();
  const state = {
    configurationReads: 0,
    streamAttempts: 0,
    observationReads: 0,
    writes: [] as string[]
  };
  const response = (): PreflightRehearsalResponse => ({
    enabled: true,
    canLaunch: true,
    consoleUrl: 'https://preflight.example.test/',
    run: current,
    runs: [current]
  });
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() !== 'GET') {
      state.writes.push(request.method() + ' ' + url.pathname);
      return route.fulfill({ status: 405, json: {} });
    }
    if (url.pathname === '/api/admin/auth/config')
      return route.fulfill({ json: { mode: 'oidc' } });
    if (url.pathname === '/api/admin/auth/current')
      return route.fulfill({
        json: {
          id: 'synthetic-workspace-operator',
          sessionId: 'synthetic-workspace-session',
          displayName: 'Synthetic operator',
          role: 'operator',
          expiresAt: '2099-01-01T00:00:00Z'
        }
      });
    if (url.pathname === api) {
      state.configurationReads++;
      return route.fulfill({ json: response() });
    }
    if (url.pathname === api + '/' + runId) {
      // Exercise the polling fallback without counting SSE negotiations as snapshots.
      if (request.headers()['accept'] === 'text/event-stream') {
        state.streamAttempts++;
        return route.fulfill({ status: 503 });
      }
      state.observationReads++;
      return route.fulfill({ json: response() });
    }
    if (url.pathname === '/api/admin/preflight/inbox')
      return route.fulfill({
        json: {
          state: 'ready',
          consoleUrl: 'https://preflight.example.test/',
          items: [],
          total: 0,
          page: 1,
          pageSize: 20,
          authority: 'source_application',
          businessDecisionExecuted: false
        }
      });
    // The desk is intentionally unavailable in these isolated navigation fixtures.
    // No inferred business counts or delivery facts are supplied by the test.
    return route.fulfill({
      status: 503,
      json: { error: 'Synthetic desk unavailable.' }
    });
  });
  return state;
}

const tab = (page: Page, key: string) =>
  page.locator(`[data-og7="preflight-workspace-tab"][data-og7-id="${key}"]`);
const panel = (page: Page, key: string) =>
  page.locator(`[data-og7="preflight-workspace-panel"][data-og7-id="${key}"]`);
const recipe = (page: Page) => page.locator('[data-og7="preflight-rehearsal"]');
const room = '/admin/fundraiser/engine-room?engine=preflight';
const workspaceLink = (page: Page, view: string) =>
  page.locator(
    `[data-og7="engine-preflight-workspace"][data-og7-id="${view}"]`
  );

for (const width of [390, 1536]) {
  test(`Preflight turbine opens its four workspaces and restores the inspector at ${width}px`, async ({
    page
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await fixtures(page);
    const { writes } = await engineRoomFixture(page, 'cookie');
    await page.goto(room);
    await expect(workspaceLink(page, 'publication')).toHaveCount(0);
    await expect(workspaceLink(page, 'desk')).toBeVisible();
    const inspector = page.locator('[data-og7="engine-detail"]');
    expect(
      await inspector.evaluate((el) => el.scrollWidth - el.clientWidth)
    ).toBeLessThanOrEqual(1);
    await page.screenshot({ path: test.info().outputPath('turbine.png') });
    for (const view of ['desk', 'rehearsal', 'proposals', 'evidence']) {
      const link = workspaceLink(page, view);
      await expect(link).toHaveAttribute('href', base + '?view=' + view);
      const name = await link.innerText();
      await link.press('Enter');
      await expect(tab(page, view)).toHaveAttribute('aria-selected', 'true');
      await expect(tab(page, view)).toHaveText(name);
      await expect(panel(page, view)).toBeVisible();
      await page.locator('[data-og7="preflight-turbine"]').press('Enter');
      await expect(page).toHaveURL(room);
      await expect(inspector).toBeVisible();
      await expect(inspector.locator('header h2').first()).toBeFocused();
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-og7="engine-preflight"]')).toBeFocused();
    expect(writes).toEqual([]);
  });
}

test('Preflight turbine keeps the dossier on return, handles refusal and rejects ambiguous targets', async ({
  page
}) => {
  await fixtures(page);
  const { writes } = await engineRoomFixture(page, 'cookie');
  const scoped = room + '&sponsorshipId=' + engineSponsorId;
  await page.route('**/api/admin/sponsorships/progress?*', (route) =>
    route.fulfill({ status: 403, json: {} })
  );
  await page.goto(scoped);
  const workshop = workspaceLink(page, 'publication');
  await workshop.click();
  await expect(page).toHaveURL(
    base +
      '?view=publication&workshopSponsorshipId=' +
      engineSponsorId +
      '&publicationReturn=' +
      engineSponsorId
  );
  await expect(page.locator('[data-og7="publication-owner"]')).toHaveAttribute(
    'data-state',
    'forbidden'
  );
  await expect(page.locator('[data-og7="preflight-inbox"]')).toHaveCount(0);
  await page.locator('[data-og7="preflight-turbine"]').click();
  await expect(page).toHaveURL(scoped);
  await expect(workshop).toBeVisible();
  for (const url of [
    scoped + '&deliveryId=' + engineDeliveryId,
    scoped + '&sponsorshipId=' + engineDeliveryId,
    room + '&sponsorshipId=invalid'
  ]) {
    await page.goto(url);
    await expect(workspaceLink(page, 'desk')).toHaveAttribute(
      'href',
      base + '?view=desk'
    );
    await expect(workshop).toHaveCount(0);
  }
  expect(writes).toEqual([]);
});

test('Preflight remains accessible if the room observation is unavailable', async ({
  page
}) => {
  await fixtures(page);
  const { options, writes } = await engineRoomFixture(page, 'cookie');
  options.fail = true;
  await page.goto('/admin/fundraiser/engine-room');
  await expect(page.locator('[data-og7="engine-scene"]')).toHaveCount(0);
  await workspaceLink(page, 'evidence').click();
  await expect(recipe(page)).toHaveAttribute('data-mode', 'evidence');
  options.fail = false;
  await page.locator('[data-og7="preflight-turbine"]').click();
  await expect(page.locator('[data-og7="engine-preflight"]')).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  expect(writes).toEqual([]);
});

test('Preflight workspace restores its selected view and provides keyboard tab navigation', async ({
  page
}) => {
  const state = await fixtures(page);
  await page.goto(base);
  await expect(tab(page, 'desk')).toHaveAttribute('aria-selected', 'true');
  await expect(panel(page, 'desk')).toBeVisible();
  await tab(page, 'desk').focus();
  await page.keyboard.press('ArrowRight');
  await expect(tab(page, 'rehearsal')).toHaveAttribute('aria-selected', 'true');
  await expect(tab(page, 'rehearsal')).toBeFocused();
  await expect(recipe(page)).toHaveAttribute('data-mode', 'rehearsal');
  await page.keyboard.press('ArrowRight');
  await expect(tab(page, 'proposals')).toHaveAttribute('aria-selected', 'true');
  await expect(panel(page, 'proposals')).toBeVisible();
  await expect(recipe(page)).toHaveCount(0);
  await page.keyboard.press('End');
  await expect(tab(page, 'evidence')).toHaveAttribute('aria-selected', 'true');
  await expect(recipe(page)).toHaveAttribute('data-mode', 'evidence');
  expect(new URL(page.url()).searchParams.get('view')).toBe('evidence');
  await page.reload();
  await expect(tab(page, 'evidence')).toHaveAttribute('aria-selected', 'true');
  await expect(panel(page, 'evidence')).toBeVisible();
  await tab(page, 'evidence').focus();
  await page.keyboard.press('Home');
  await expect(tab(page, 'desk')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowLeft');
  await expect(tab(page, 'evidence')).toHaveAttribute('aria-selected', 'true');
  expect(state.writes).toEqual([]);
});

test('Preflight evidence preserves one observer across the two recipe views and stops outside them', async ({
  page
}) => {
  const state = await fixtures(page);
  await page.clock.install();
  await page.goto(base + '?view=rehearsal&rehearsalId=' + runId);
  await expect(recipe(page)).toHaveAttribute('data-following', 'true');
  await expect.poll(() => state.streamAttempts).toBe(1);
  expect(state.observationReads).toBe(1);
  await tab(page, 'evidence').click();
  await expect(recipe(page)).toHaveAttribute('data-mode', 'evidence');
  await expect(recipe(page)).toHaveCount(1);
  expect(state.observationReads).toBe(1);
  await page.clock.runFor(2100);
  await expect.poll(() => state.streamAttempts).toBe(2);
  expect(state.observationReads).toBe(2);
  await page.clock.runFor(2100);
  await expect.poll(() => state.observationReads).toBe(3);
  await tab(page, 'desk').click();
  await expect(recipe(page)).toHaveCount(0);
  await page.clock.runFor(10000);
  expect(state.observationReads).toBe(3);
  await tab(page, 'evidence').click();
  await expect(recipe(page)).toHaveAttribute('data-following', 'true');
  await expect.poll(() => state.observationReads).toBe(4);
  expect(new URL(page.url()).searchParams.get('rehearsalId')).toBe(runId);
  expect(state.writes).toEqual([]);
});

test('Preflight evidence is read-only even for an operator and survives reload with GET only', async ({
  page
}) => {
  const state = await fixtures(page);
  await page.goto(base + '?view=evidence&rehearsalId=' + runId);
  await expect(recipe(page)).toHaveAttribute('data-mode', 'evidence');
  await expect(
    page.locator('[data-og7="preflight-rehearsal-step"]')
  ).toHaveCount(6);
  await expect(
    page.locator('[data-og7="preflight-rehearsal-scenario"]')
  ).toHaveCount(0);
  await expect(
    page.locator('[data-og7="preflight-rehearsal-start"]')
  ).toHaveCount(0);
  await expect(
    page.locator('[data-og7="preflight-rehearsal-resume"]')
  ).toHaveCount(0);
  await expect(
    page.locator('[data-og7="preflight-rehearsal-run"]')
  ).toBeVisible();
  await page.reload();
  await expect(recipe(page)).toHaveAttribute('data-mode', 'evidence');
  await expect.poll(() => state.observationReads).toBe(2);
  expect(state.writes).toEqual([]);
});
