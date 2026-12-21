import type {
  AdminBackupsResponse,
  AdminDatabaseBackup
} from '@openg7/funding-core';
import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';

import { expect, test } from './support/test.js';
import { setupFixture } from './support/setup-fixtures.js';
import { cockpitFixtures } from './support/cockpit-fixtures.js';
import {
  blockAdminReviewWrites,
  captureAdminDesign,
  expectAdminPageFits,
  prepareAdminDesignReview
} from './support/admin-design-review.js';

async function recoveryFixture(page: Page, language: 'fr-CA' | 'en') {
  await page.addInitScript((locale) => {
    localStorage.setItem('openg7.language', locale);
    sessionStorage.setItem(
      'openg7-admin-session-token',
      'openg7-admin-session.backup-fixture'
    );
    sessionStorage.setItem(
      'openg7-admin-session-expires-at',
      '2099-01-01T00:00:00Z'
    );
  }, language);
  const cockpit = cockpitFixtures();
  const state = {
    posts: [] as { requestId: string; confirmation: string }[],
    receiptReads: [] as string[],
    loseResponse: true,
    job: null as AdminDatabaseBackup | null,
    cockpitStatus: 200,
    cockpitGate: null as Promise<void> | null,
    postGate: null as Promise<void> | null
  };
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/setup-status'))
      return route.fulfill({ json: setupFixture() });
    if (url.pathname.endsWith('/cockpit/systems')) {
      await state.cockpitGate;
      return route.fulfill({
        status: state.cockpitStatus,
        json: state.cockpitStatus === 200 ? cockpit.systems : {}
      });
    }
    if (url.pathname.endsWith('/cockpit/activity'))
      return route.fulfill({ json: cockpit.activity });
    if (!url.pathname.endsWith('/backups'))
      return route.fulfill({ status: 503, json: {} });
    if (route.request().method() === 'POST') {
      const input = route.request().postDataJSON();
      state.posts.push(input);
      await state.postGate;
      if (state.loseResponse) return route.abort('failed');
      state.job = {
        requestId: input.requestId,
        source: 'manual',
        status: 'queued',
        createdAt: new Date().toISOString(),
        startedAt: null,
        finishedAt: null,
        bytes: null,
        sha256: null,
        retainUntil: null
      };
      return route.fulfill({ json: state.job });
    }
    const requestId = url.searchParams.get('requestId');
    if (requestId) state.receiptReads.push(requestId);
    return route.fulfill({
      json: {
        scope: 'database',
        schedule: 'daily',
        retentionDays: 30,
        checkedAt: new Date().toISOString(),
        lastWorkerAt: new Date().toISOString(),
        workerState: 'ready',
        jobs: state.job ? [state.job] : [],
        ...(requestId ? { request: state.job } : {})
      } satisfies AdminBackupsResponse
    });
  });
  return state;
}

for (const language of ['fr-CA', 'en'] as const) {
  for (const width of [390, 1536]) {
    test(`backups composition remains accessible in ${language} at ${width}px`, async ({
      page
    }, testInfo) => {
      await prepareAdminDesignReview(page);
      await page.setViewportSize({
        width,
        height: width === 1536 ? 864 : 1000
      });
      const state = await recoveryFixture(page, language);
      state.job = {
        requestId: '00000000-0000-4000-8000-000000000321',
        source: 'daily',
        status: 'succeeded',
        createdAt: '2026-09-15T12:00:00Z',
        startedAt: '2026-09-15T12:00:01Z',
        finishedAt: '2026-09-15T12:00:04Z',
        bytes: 4096,
        sha256: 'c'.repeat(64),
        retainUntil: '2026-10-15T12:00:04Z'
      };
      const writes = await blockAdminReviewWrites(page);
      await page.goto('/admin/fundraiser/setup?section=backups');
      const panel = page.locator('[data-og7="setup-backups"]');
      const row = panel.locator('[data-og7="backup-history-row"]');
      await expect(row).toHaveCount(1);
      await expect(
        panel.locator('[data-og7="backup-overview"] > div')
      ).toHaveCount(3);
      await expect(
        panel.locator('[data-og7="backup-service-state"]')
      ).toHaveAttribute('data-state', 'ready');
      await panel.evaluate((node) => node.scrollIntoView({ block: 'start' }));
      await captureAdminDesign(page, testInfo, `backups-${width}`);
      if (language === 'en') {
        const initialFontSize = await page.evaluate(() =>
          parseFloat(getComputedStyle(document.documentElement).fontSize)
        );
        await page.evaluate(
          () => (document.documentElement.style.fontSize = '200%')
        );
        await panel.evaluate((node) => node.scrollIntoView({ block: 'start' }));
        await expectAdminPageFits(page);
        if (width === 390) {
          const title = panel.getByRole('heading', { level: 2 });
          // Container queries can settle between protocol calls after zoom.
          // Compare the title and its available width in the same layout.
          await expect(async () => {
            const geometry = await title.evaluate((node) => {
              const panel = node.closest('[data-og7="setup-backups"]')!;
              const style = getComputedStyle(panel);
              const bounds = node.getBoundingClientRect();
              return {
                fontSize: parseFloat(
                  getComputedStyle(document.documentElement).fontSize
                ),
                contentWidth:
                  panel.clientWidth -
                  parseFloat(style.paddingLeft) -
                  parseFloat(style.paddingRight),
                titleWidth: bounds.width,
                lineCount:
                  bounds.height / parseFloat(getComputedStyle(node).lineHeight)
              };
            });
            expect(geometry.fontSize).toBe(initialFontSize * 2);
            expect(geometry.titleWidth).toBeGreaterThanOrEqual(
              geometry.contentWidth * 0.95
            );
            expect(geometry.lineCount).toBeLessThanOrEqual(3.1);
          }).toPass({ timeout: 7000 });
        }
        await captureAdminDesign(page, testInfo, `backups-text-200-${width}`);
      }
      const details = row.getByRole('button');
      expect((await details.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await details.focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('[data-og7="backup-evidence"]')).toContainText(
        'c'.repeat(64)
      );
      await expectAdminPageFits(page);
      await page.keyboard.press('Escape');
      await expect(details).toBeFocused();
      expect(state.posts).toEqual([]);
      expect(writes).toEqual([]);
    });
  }
}

for (const language of ['fr-CA', 'en'] as const) {
  test(`a missing backup receipt requires confirmation to retry the same UUID in ${language}`, async ({
    page
  }) => {
    const state = await recoveryFixture(page, language);
    await page.goto('/admin/fundraiser/setup?section=backups');
    const panel = page.locator('[data-og7="setup-backups"]');
    const request = panel.locator('[data-og7="backup-request"]');
    const confirm = page.locator('[data-og7="confirm-action"]');
    await expect(request).toBeEnabled();
    await request.click();
    await confirm.click();
    await expect(panel.locator('[data-og7="backup-uncertain"]')).toBeVisible();
    expect(state.posts).toHaveLength(1);
    const requestId = state.posts[0]!.requestId;
    expect(requestId).toMatch(
      /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
    );
    expect(state.posts[0]!.confirmation).toBe('BACKUP_DATABASE');
    expect(
      await page.evaluate(() => sessionStorage.getItem('openg7-backup-request'))
    ).toBe(requestId);

    await page.reload();
    const retry = panel.locator('[data-og7="backup-uncertain"] button');
    await expect(retry).toBeEnabled();
    await expect(request).toBeDisabled();
    expect(state.receiptReads).toEqual([requestId]);
    expect(state.posts).toHaveLength(1);
    await retry.click();
    await expect(confirm).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(confirm).toBeHidden();
    await expect(retry).toBeFocused();
    expect(state.posts).toHaveLength(1);
    expect(
      await page.evaluate(() => sessionStorage.getItem('openg7-backup-request'))
    ).toBe(requestId);

    state.loseResponse = false;
    await retry.click();
    await confirm.click();
    await expect(panel.locator('[data-og7="backup-receipt"]')).toHaveAttribute(
      'data-state',
      'queued'
    );
    await expect(panel.locator('[data-og7="backup-uncertain"]')).toHaveCount(0);
    await expect(request).toBeDisabled();
    expect(state.posts).toEqual([
      { requestId, confirmation: 'BACKUP_DATABASE' },
      { requestId, confirmation: 'BACKUP_DATABASE' }
    ]);
    expect(
      await page.evaluate(() => sessionStorage.getItem('openg7-backup-request'))
    ).toBeNull();
  });
}

for (const phase of ['confirmation', 'response'] as const) {
  test(`session expiration during backup ${phase} closes private UI and ignores a late result`, async ({
    page
  }) => {
    const state = await recoveryFixture(page, 'fr-CA');
    let releaseCockpit!: () => void;
    state.cockpitGate = new Promise<void>((resolve) => {
      releaseCockpit = resolve;
    });
    let releasePost!: () => void;
    state.postGate = new Promise<void>((resolve) => {
      releasePost = resolve;
    });
    state.loseResponse = false;
    const stamp = new Date().toISOString();
    state.job = {
      requestId: '00000000-0000-4000-8000-000000000123',
      source: 'daily',
      status: 'succeeded',
      createdAt: stamp,
      startedAt: stamp,
      finishedAt: stamp,
      bytes: 4096,
      sha256: 'd'.repeat(64),
      retainUntil: '2099-01-01T00:00:00Z'
    };
    await page.goto('/admin/fundraiser/setup?section=backups');
    const panel = page.locator('[data-og7="setup-backups"]');
    const request = panel.locator('[data-og7="backup-request"]');
    await expect(request).toBeEnabled();
    await panel.locator('[data-og7="backup-history-row"] button').click();
    await expect(page.locator('[data-og7="backup-evidence"]')).toContainText(
      'd'.repeat(64)
    );
    await page.keyboard.press('Escape');
    await request.click();
    const confirm = page.locator('[data-og7="confirm-action"]');
    await expect(confirm).toBeVisible();
    if (phase === 'response') {
      await confirm.click();
      await expect.poll(() => state.posts.length).toBe(1);
      await expect(request).toBeDisabled();
    }
    state.cockpitStatus = 401;
    releaseCockpit();
    await expect(page).toHaveURL(/\/admin\/login\?/);
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await expect(panel).toHaveCount(0);
    await expect(page.locator('[data-og7="backup-evidence"]')).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('d'.repeat(64));
    if (phase === 'response') {
      const lateResponse = page.waitForResponse(
        (response) =>
          response.url().endsWith('/api/admin/backups') &&
          response.request().method() === 'POST'
      );
      releasePost();
      expect((await lateResponse).status()).toBe(200);
      await expect(panel).toHaveCount(0);
      await expect(page.locator('[data-og7="backup-receipt"]')).toHaveCount(0);
    } else {
      releasePost();
      expect(state.posts).toHaveLength(0);
    }
    expect(
      await page.evaluate(() =>
        sessionStorage.getItem('openg7-admin-session-token')
      )
    ).toBeNull();
  });
}

for (const theme of ['night', 'mineral', 'graphite'] as const) {
  for (const language of ['fr-CA', 'en']) {
    test(`backup states and opaque status contrast in ${theme} with ${language}`, async ({
      page
    }) => {
      // Multiple Axe audits and service transitions share this test's budget.
      test.setTimeout(60_000);
      const en = language === 'en';
      await page.setViewportSize({ width: en ? 390 : 1440, height: 1050 });
      await page.addInitScript(
        ({ theme, language }) => {
          localStorage.setItem('openg7.language', language);
          localStorage.setItem(
            'openg7.pilotage.appearance.v1',
            JSON.stringify({ theme, system: false })
          );
          sessionStorage.setItem(
            'openg7-admin-session-token',
            'openg7-admin-session.backup-fixture'
          );
          sessionStorage.setItem(
            'openg7-admin-session-expires-at',
            '2099-01-01T00:00:00Z'
          );
        },
        { theme, language }
      );
      const cockpit = cockpitFixtures();
      const statuses = [
        'queued',
        'running',
        'succeeded',
        'failed',
        'unknown'
      ] as const;
      const stamp = new Date().toISOString();
      const jobs: AdminDatabaseBackup[] = statuses.map((status, index) => ({
        requestId: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
        source: 'manual',
        status,
        createdAt: stamp,
        startedAt: status === 'queued' ? null : stamp,
        finishedAt:
          status === 'succeeded' || status === 'failed' ? stamp : null,
        bytes: status === 'succeeded' ? 4096 : null,
        sha256: status === 'succeeded' ? 'a'.repeat(64) : null,
        retainUntil: status === 'succeeded' ? '2099-01-01T00:00:00Z' : null
      }));
      let workerState: AdminBackupsResponse['workerState'] = 'not_configured';
      let writes = 0;
      await page.route('**/api/**', async (route) => {
        const path = new URL(route.request().url()).pathname;
        if (route.request().method() !== 'GET') writes++;
        if (path.endsWith('/setup-status'))
          return route.fulfill({ json: setupFixture() });
        if (path.endsWith('/cockpit/systems'))
          return route.fulfill({ json: cockpit.systems });
        if (path.endsWith('/cockpit/activity'))
          return route.fulfill({ json: cockpit.activity });
        if (!path.endsWith('/backups'))
          return route.fulfill({ status: 503, json: {} });
        return route.fulfill({
          json: {
            scope: 'database',
            schedule: 'daily',
            retentionDays: 30,
            checkedAt: new Date().toISOString(),
            lastWorkerAt: workerState === 'ready' ? stamp : null,
            workerState,
            jobs
          } satisfies AdminBackupsResponse
        });
      });
      await page.goto('/admin/fundraiser/setup?section=backups');
      await expect(page.locator('html')).toHaveAttribute(
        'data-og7-pilot-theme',
        theme
      );
      const panel = page.locator('[data-og7="setup-backups"]');
      const service = panel.locator('[data-og7="backup-service-state"]');
      const request = panel.locator('[data-og7="backup-request"]');
      const overview = panel.locator('[data-og7="backup-overview"]');
      await expect(panel).toHaveCSS('display', 'grid');
      await expect(panel).toHaveCSS(
        'color',
        {
          night: 'rgb(241, 245, 252)',
          mineral: 'rgb(23, 43, 80)',
          graphite: 'rgb(243, 244, 246)'
        }[theme]!
      );
      await expect(overview).toHaveCSS('display', 'grid');
      await expect(overview.locator(':scope > div')).toHaveCount(3);
      const refresh = panel.getByRole('button', {
        name: en ? 'Check backups' : 'Vérifier les sauvegardes',
        exact: true
      });
      for (const state of ['not_configured', 'ready', 'unavailable'] as const) {
        workerState = state;
        await refresh.click();
        await expect(service).toHaveAttribute('data-state', state);
        await expect(request).toBeDisabled();
        const audit = await new AxeBuilder({ page })
          .include('[data-og7="backup-service-state"]')
          .withRules(['color-contrast'])
          .analyze();
        expect(audit.violations).toEqual([]);
        expect(audit.incomplete).toEqual([]);
      }
      const rows = panel.locator('[data-og7="backup-history-row"]');
      await expect(rows).toHaveCount(statuses.length);
      const badges = rows
        .locator(':scope > [data-state]')
        .filter({ hasText: /\S/ });
      await expect(badges).toHaveCount(statuses.length);
      for (let index = 0; index < statuses.length; index++) {
        await expect(badges.nth(index)).toHaveAttribute(
          'data-state',
          statuses[index]!
        );
        await expect(badges.nth(index)).toBeVisible();
      }
      const audit = await new AxeBuilder({ page })
        .include('[data-og7="backup-history-row"] > [data-state]')
        .withRules(['color-contrast'])
        .analyze();
      expect(audit.violations).toEqual([]);
      expect(audit.incomplete).toEqual([]);
      const details = rows
        .filter({ has: page.locator('[data-state="succeeded"]') })
        .getByRole('button');
      await details.focus();
      await page.keyboard.press('Enter');
      const evidence = page.locator('[data-og7="backup-evidence"]');
      await expect(evidence.locator('code').first()).toHaveCSS(
        'overflow-wrap',
        'anywhere'
      );
      await expect(evidence.locator('dd').first()).toHaveCSS(
        'font-variant-numeric',
        'tabular-nums'
      );
      await page.keyboard.press('Escape');
      await expect(details).toBeFocused();
      if (theme === 'mineral' && !en) {
        for (const width of [700, 701, 1100, 1101]) {
          await test.step(`backup history reflows at ${width}px`, async () => {
            await page.setViewportSize({ width, height: 1050 });
            await expectAdminPageFits(page);
            await expect(
              rows.first().locator(':scope > span').last()
            ).toBeVisible();
            const row = await rows.first().boundingBox();
            const control = await rows
              .first()
              .getByRole('button')
              .boundingBox();
            expect(control!.height).toBeGreaterThanOrEqual(44);
            expect(control!.x).toBeGreaterThanOrEqual(row!.x - 1);
            expect(control!.x + control!.width).toBeLessThanOrEqual(
              row!.x + row!.width + 1
            );
          });
        }
        await page.setViewportSize({ width: 1440, height: 1050 });
      }
      await expect(page.locator('body')).toHaveJSProperty(
        'scrollWidth',
        await page.evaluate(() => document.documentElement.clientWidth)
      );
      expect(writes).toBe(0);
    });
  }
}

for (const language of ['fr-CA', 'en']) {
  test(`backup setup confirms once, recovers a lost response and remains accessible in ${language}`, async ({
    page
  }) => {
    const en = language === 'en';
    await page.setViewportSize({ width: en ? 390 : 1440, height: 1000 });
    await page.addInitScript((locale) => {
      localStorage.setItem('openg7.language', locale);
      sessionStorage.setItem(
        'openg7-admin-session-token',
        'openg7-admin-session.backup-fixture'
      );
      sessionStorage.setItem(
        'openg7-admin-session-expires-at',
        '2099-01-01T00:00:00Z'
      );
    }, language);
    let workerState: AdminBackupsResponse['workerState'] = 'not_configured';
    let job: AdminDatabaseBackup | null = null;
    let calls = 0;
    let accessStatus = 200;
    await page.route('**/api/**', async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith('/setup-status'))
        return route.fulfill({ json: setupFixture() });
      if (!url.pathname.endsWith('/backups'))
        return route.fulfill({ status: 503, json: {} });
      if (accessStatus !== 200)
        return route.fulfill({ status: accessStatus, json: {} });
      if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON();
        expect(body.confirmation).toBe('BACKUP_DATABASE');
        calls++;
        job = {
          requestId: body.requestId,
          source: 'manual',
          status: 'queued',
          createdAt: new Date().toISOString(),
          startedAt: null,
          finishedAt: null,
          bytes: null,
          sha256: null,
          retainUntil: null
        };
        return route.abort('failed');
      }
      return route.fulfill({
        json: {
          scope: 'database',
          schedule: 'daily',
          retentionDays: 30,
          checkedAt: new Date().toISOString(),
          lastWorkerAt:
            workerState === 'ready' ? new Date().toISOString() : null,
          workerState,
          jobs: job ? [job] : [],
          ...(url.searchParams.has('requestId') ? { request: job } : {})
        } satisfies AdminBackupsResponse
      });
    });
    await page.goto('/admin/fundraiser/setup?section=backups');
    const panel = page.locator('[data-og7="setup-backups"]');
    const request = page.locator('[data-og7="backup-request"]');
    const refresh = panel.getByRole('button', {
      name: en ? 'Check backups' : 'Vérifier les sauvegardes',
      exact: true
    });
    await expect(panel).toContainText(
      en ? 'Configuration required' : 'À configurer'
    );
    await expect(request).toBeDisabled();
    expect(calls).toBe(0);
    workerState = 'ready';
    await refresh.click();
    await expect(request).toBeEnabled();
    await request.focus();
    await page.keyboard.press('Enter');
    const confirm = page.locator('[data-og7="confirm-action"]');
    await expect(confirm).toBeVisible();
    expect(calls).toBe(0);
    await page.keyboard.press('Escape');
    await expect(confirm).toBeHidden();
    await expect(request).toBeFocused();
    await request.click();
    await confirm.click();
    await expect(page.locator('[data-og7="backup-uncertain"]')).toBeVisible();
    await expect(request).toBeDisabled();
    expect(calls).toBe(1);
    await page.reload();
    await expect(page.locator('[data-og7="backup-receipt"]')).toContainText(
      en ? 'Request queued' : 'Demande en attente'
    );
    await expect(request).toBeDisabled();
    expect(calls).toBe(1);
    job = { ...job!, status: 'unknown' };
    await refresh.click();
    await expect(panel).toContainText(
      en ? 'operator verification required' : 'vérification opérateur requise'
    );
    await expect(request).toBeDisabled();
    job = {
      ...job!,
      status: 'succeeded',
      startedAt: new Date().toISOString(),
      finishedAt: new Date().toISOString(),
      bytes: 1234,
      sha256: 'a'.repeat(64),
      retainUntil: '2099-01-01T00:00:00Z'
    };
    await refresh.click();
    await expect(panel).toContainText(
      en ? 'Off-server copy verified' : 'Copie hors serveur vérifiée'
    );
    await panel.getByRole('button', { name: /^(Details|Détails) ·/ }).click();
    const evidence = page.locator('[data-og7="backup-evidence"]');
    await expect(evidence).toContainText('a'.repeat(64));
    await page.keyboard.press('Escape');
    await expect(page.locator('body')).toHaveJSProperty(
      'scrollWidth',
      await page.evaluate(() => document.documentElement.clientWidth)
    );
    expect(
      (
        await new AxeBuilder({ page })
          .include('[data-og7="setup-backups"]')
          .analyze()
      ).violations
    ).toEqual([]);
    await page.screenshot({
      path: `test-results/admin-layout/backup-${language}.png`,
      fullPage: true
    });
    accessStatus = 401;
    await refresh.click();
    await expect(page).toHaveURL(/\/admin\/login\?/);
    expect(new URL(page.url()).searchParams.get('sessionExpired')).toBe('1');
    await expect(page.getByRole('status')).toContainText(
      en ? 'session has expired' : 'session a expiré'
    );
    await expect(panel).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('a'.repeat(64));
    await expect(request).toHaveCount(0);
    expect(
      await page.evaluate(() =>
        sessionStorage.getItem('openg7-admin-session-token')
      )
    ).toBeNull();
    expect(calls).toBe(1);
  });
}

for (const language of ['fr-CA', 'en']) {
  for (const width of [390, 1440]) {
    const theme = language === 'fr-CA' && width === 1440 ? 'mineral' : 'night';
    test(`backup overview, guides and history remain truthful and accessible in ${language} at ${width}px with ${theme} palette`, async ({
      page
    }) => {
      const en = language === 'en';
      await page.setViewportSize({ width, height: 1050 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.clock.install();
      await page.addInitScript(
        ({ locale, palette }) => {
          localStorage.setItem('openg7.language', locale);
          localStorage.setItem(
            'openg7.pilotage.appearance.v1',
            JSON.stringify({ theme: palette, system: false })
          );
          sessionStorage.setItem(
            'openg7-admin-session-token',
            'openg7-admin-session.backup-fixture'
          );
          sessionStorage.setItem(
            'openg7-admin-session-expires-at',
            '2099-01-01T00:00:00Z'
          );
        },
        { locale: language, palette: theme }
      );
      const cockpit = cockpitFixtures();
      let writes = 0;
      let accessStatus = 200;
      const snapshot: { value: AdminBackupsResponse } = {
        value: {
          scope: 'database',
          schedule: 'daily',
          retentionDays: 30,
          checkedAt: new Date().toISOString(),
          lastWorkerAt: null,
          workerState: 'not_configured',
          jobs: []
        }
      };
      await page.route('**/api/**', async (route) => {
        const path = new URL(route.request().url()).pathname;
        if (route.request().method() !== 'GET') writes++;
        if (path.endsWith('/setup-status'))
          return route.fulfill({ json: setupFixture() });
        if (path.endsWith('/cockpit/systems'))
          return route.fulfill({ json: cockpit.systems });
        if (path.endsWith('/cockpit/activity'))
          return route.fulfill({ json: cockpit.activity });
        if (!path.endsWith('/backups'))
          return route.fulfill({ status: 503, json: {} });
        return route.fulfill({
          status: accessStatus,
          json: accessStatus === 200 ? snapshot.value : {}
        });
      });
      await page.goto('/admin/fundraiser/setup');
      const panel = page.locator('[data-og7="setup-backups"]');
      const request = panel.locator('[data-og7="backup-request"]');
      const refresh = panel.getByRole('button', {
        name: en ? 'Check backups' : 'Vérifier les sauvegardes',
        exact: true
      });
      await page.locator('[data-og7="setup-backups-nav"]').click();
      await expect(
        page.locator('[data-og7="setup-backups-nav"]')
      ).toHaveAttribute('aria-current', 'location');
      await expect(page.locator('#setup-backups')).toBeFocused();
      await expect(
        panel.locator('[data-og7="backup-service-state"]')
      ).toHaveText(en ? 'Configuration required' : 'À configurer');
      await expect(page.locator('html')).toHaveAttribute(
        'data-og7-pilot-theme',
        theme
      );
      if (theme === 'mineral') {
        const warning = panel.locator('[data-og7="backup-service-state"]');
        await expect(warning).toBeVisible();
        const audit = await new AxeBuilder({ page })
          .include('[data-og7="backup-service-state"]')
          .withRules(['color-contrast'])
          .analyze();
        expect(audit.violations).toEqual([]);
        expect(audit.incomplete).toEqual([]);
      }
      await expect(request).toBeDisabled();
      const bounds = await panel.boundingBox();
      const contentBounds = await page
        .locator('[data-og7="admin-setup"]')
        .boundingBox();
      expect(bounds!.width).toBeGreaterThan(contentBounds!.width * 0.97);
      await expect(panel.locator('[data-og7="backup-empty"]')).toBeVisible();
      await panel.screenshot({
        path: `test-results/admin-layout/backup-premium-${language}-${width}-activation.png`
      });
      const activation = panel.locator('[data-og7="backup-activation-open"]');
      await activation.click();
      const dialog = page.getByRole('dialog', {
        name: en
          ? 'Prepare your first backup'
          : 'Préparer votre première sauvegarde'
      });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole('listitem')).toHaveCount(3);
      await page.keyboard.press('Shift+Tab');
      await expect(
        dialog.getByRole('button', {
          name: en ? 'Close panel' : 'Fermer le panneau'
        })
      ).toBeFocused();
      expect(
        (await new AxeBuilder({ page }).include('dialog[open]').analyze())
          .violations
      ).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(activation).toBeFocused();
      expect(writes).toBe(0);

      const stamp = new Date().toISOString();
      const jobs: AdminDatabaseBackup[] = Array.from(
        { length: 6 },
        (_, index) => ({
          requestId: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
          source: index % 2 ? 'manual' : 'daily',
          status: index === 2 ? 'failed' : 'succeeded',
          createdAt: new Date(
            Date.now() - (index + 1) * 86400000
          ).toISOString(),
          startedAt: new Date(
            Date.now() - (index + 1) * 86400000 + 1000
          ).toISOString(),
          finishedAt: new Date(
            Date.now() - (index + 1) * 86400000 + 60000
          ).toISOString(),
          bytes: index === 2 ? null : 268435456,
          sha256: index === 2 ? null : String(index).repeat(64),
          retainUntil: index === 2 ? null : '2099-01-01T00:00:00Z'
        })
      );
      snapshot.value = {
        ...snapshot.value,
        workerState: 'ready',
        checkedAt: stamp,
        lastWorkerAt: stamp,
        jobs
      };
      await refresh.click();
      await expect(request).toBeEnabled();
      await expect(
        panel.locator('[data-og7="backup-history-row"]')
      ).toHaveCount(5);
      await expect(
        panel.locator('[data-og7="backup-overview"]')
      ).not.toContainText(en ? 'No verified copy' : 'Aucune copie vérifiée');
      await expect(
        panel.getByText(
          en ? 'Off-server copy verified' : 'Copie hors serveur vérifiée',
          { exact: true }
        )
      ).toHaveCount(4);
      await expect(
        panel.getByText(en ? 'Backup failed' : 'Sauvegarde échouée', {
          exact: true
        })
      ).toBeVisible();
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-og7="setup-backups"]')
            .analyze()
        ).violations
      ).toEqual([]);
      await expect(page.locator('body')).toHaveJSProperty(
        'scrollWidth',
        await page.evaluate(() => document.documentElement.clientWidth)
      );
      await panel.screenshot({
        path: `test-results/admin-layout/backup-premium-${language}-${width}-history.png`
      });
      await panel.locator('[data-og7="backup-history-toggle"]').click();
      await expect(
        panel.locator('[data-og7="backup-history-row"]')
      ).toHaveCount(6);
      const details = panel
        .locator('[data-og7="backup-history-row"]')
        .last()
        .getByRole('button');
      await details.click();
      const proof = page.getByRole('dialog', {
        name: en ? 'Off-server copy evidence' : 'Preuve de copie hors serveur'
      });
      await expect(proof).toContainText('5'.repeat(64));
      await expect(proof).toContainText('America/Toronto');
      expect(
        (await new AxeBuilder({ page }).include('dialog[open]').analyze())
          .violations
      ).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(details).toBeFocused();
      await panel.locator('[data-og7="backup-history-toggle"]').click();
      await expect(
        panel.locator('[data-og7="backup-history-row"]')
      ).toHaveCount(5);
      const recovery = panel.locator('[data-og7="backup-recovery"]');
      await recovery.click();
      const recoveryDialog = page.getByRole('dialog', {
        name: en ? 'Prepare a recovery' : 'Préparer une récupération'
      });
      await expect(recoveryDialog.getByRole('listitem')).toHaveCount(3);
      await expect(recoveryDialog.getByRole('link')).toHaveAttribute(
        'href',
        '/admin/fundraiser/audit'
      );
      await page.keyboard.press('Escape');
      await expect(recovery).toBeFocused();

      snapshot.value = {
        ...snapshot.value,
        checkedAt: new Date(Date.now() - 120000).toISOString()
      };
      await refresh.click();
      await expect(
        panel.locator('[data-og7="backup-service-state"]')
      ).toHaveText(en ? 'Observation expired' : 'Observation périmée');
      await expect(request).toBeDisabled();
      snapshot.value = {
        ...snapshot.value,
        checkedAt: new Date().toISOString(),
        jobs: [{ ...jobs[0], status: 'unknown' }, ...jobs.slice(1)]
      };
      await refresh.click();
      await expect(panel.locator('[data-og7="backup-receipt"]')).toContainText(
        en ? 'operator' : 'opérateur'
      );
      await expect(request).toBeDisabled();
      accessStatus = 503;
      await refresh.click();
      await expect(panel.locator('[data-og7="backup-error"]')).toHaveCount(1);
      await expect(
        panel.locator('[data-og7="backup-service-state"]')
      ).toHaveText(en ? 'Status needs checking' : 'Statut à vérifier');
      await expect(
        panel.locator('[data-og7="backup-history-row"]')
      ).toHaveCount(5);
      await expect(request).toBeDisabled();
      accessStatus = 200;
      await refresh.click();
      await panel
        .locator('[data-og7="backup-history-row"]')
        .last()
        .getByRole('button')
        .click();
      await expect(page.locator('[data-og7="backup-evidence"]')).toBeVisible();
      accessStatus = 403;
      await page.clock.fastForward(15000);
      await expect(page.locator('dialog[open]')).toHaveCount(0);
      await expect(
        panel.locator('[data-og7="backup-history-row"]')
      ).toHaveCount(0);
      await expect(page.locator('[data-og7="backup-evidence"]')).toHaveCount(0);
      await expect(request).toBeDisabled();
      accessStatus = 200;
      await page
        .locator('#setup-overview')
        .getByRole('button', {
          name: en ? 'Refresh' : 'Actualiser',
          exact: true
        })
        .click();
      await expect(
        panel.locator('[data-og7="backup-history-row"]')
      ).toHaveCount(5);
      await expect(refresh).toBeEnabled();
      await expect(request).toBeDisabled(); // An unknown operation is still active.
      expect(writes).toBe(0);
    });
  }
}
