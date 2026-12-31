import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { PilotCommand } from '@openg7/funding-core';
import type { Pool } from 'pg';
import {
  expect,
  type BrowserType,
  type Page,
  type Request
} from '@playwright/test';

/** Open the dossier's lazy moderation tool through its visible entry point. */
export async function openSponsorModeration(page: Page) {
  const toggle = page.locator(
    '[data-og7="dossier-tool-toggle"][data-og7-id="moderation"]'
  );
  await expect(toggle).toBeVisible();
  if ((await toggle.getAttribute('aria-expanded')) !== 'true')
    await toggle.click();
  const panel = page.locator(
    '[data-og7="dossier-tool-panel"][data-og7-id="moderation"]'
  );
  await expect(panel).toBeVisible();
  const actions = panel.locator('[data-og7="moderation-actions"]');
  await expect(actions).toHaveCount(1);
  await expect(actions).toBeVisible();
  return actions;
}

/** Expire the disposable OIDC session between confirmation and API authorization. */
export async function expectExpiredProgrammeCommand(
  page: Page,
  pool: Pool,
  commandUrl: string,
  expected: Pick<PilotCommand, 'action' | 'targetId'>
) {
  const current = await page.request.get('/api/admin/auth/current');
  expect(current.status()).toBe(200);
  const { sessionId } = await current.json();
  const returnUrl = new URL(page.url());
  const endpoint = new URL(commandUrl, returnUrl).href;
  const programme = page.locator('[data-og7="editorial-programme"]');
  const confirmation = programme.locator('[data-og7="programme-confirmation"]');

  // Expiring before the click lets activity polling redirect to login first.
  await page.route(
    endpoint,
    async (route) => {
      const request = route.request();
      expect(request.method()).toBe('POST');
      expect(request.postDataJSON()).toMatchObject(expected);
      const expired = await pool.query(
        `UPDATE admin_identity_sessions SET expires_at=now()-interval '1 second'
         WHERE id=$1 AND revoked_at IS NULL AND expires_at > now()`,
        [sessionId]
      );
      expect(expired.rowCount).toBe(1);
      await route.continue();
    },
    { times: 1 }
  );
  const [response] = await Promise.all([
    page.waitForResponse(
      (r) => r.url() === endpoint && r.request().method() === 'POST'
    ),
    confirmation
      .getByRole('button', { name: 'Confirmer l’enregistrement' })
      .click()
  ]);
  expect(response.status()).toBe(401);
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === '/admin/login' &&
      url.searchParams.get('returnUrl') ===
        returnUrl.pathname + returnUrl.search &&
      url.searchParams.get('sessionExpired') === '1'
  );
  await expect(page.getByRole('status')).toContainText(
    'expiré ou a été révoquée'
  );
  await expect(programme).toHaveCount(0);
  await expect(confirmation).toHaveCount(0);
}

/** Complete the fixture's OIDC sign-in in an existing browser context. */
export async function signInAdminIdentity(
  page: Page,
  path: string,
  role = 'owner'
) {
  const loginPath = '/admin/login?returnUrl=' + encodeURIComponent(path);
  const signIn = page.locator('[data-og7="identity-sign-in"]');
  let scriptNetworkChanged = false;
  const recordScriptFailure = (request: Request) => {
    if (
      request.method() === 'GET' &&
      request.resourceType() === 'script' &&
      request.failure()?.errorText === 'net::ERR_NETWORK_CHANGED' &&
      new URL(request.url()).origin === new URL(page.url()).origin
    )
      scriptNetworkChanged = true;
  };
  page.on('requestfailed', recordScriptFailure);
  try {
    const response = await page.goto(loginPath);
    try {
      // Lazy route imports can fail after the document's load event.
      await signIn.waitFor({ state: 'visible' });
    } catch (error) {
      const current = new URL(page.url());
      // Recover only one interrupted loopback login GET before authentication.
      if (
        !scriptNetworkChanged ||
        response?.status() !== 200 ||
        current.protocol !== 'http:' ||
        !['127.0.0.1', '[::1]', 'localhost'].includes(current.hostname) ||
        current.pathname !== '/admin/login'
      )
        throw error;
      await page.goto(loginPath);
      await signIn.waitFor({ state: 'visible' });
    }
  } finally {
    page.off('requestfailed', recordScriptFailure);
  }
  await signIn.click();
  const identity = page.locator(`input[name="subject"][value="${role}"]`);
  await identity.waitFor({ state: 'attached' });
  if (!(await identity.isVisible())) {
    await page.locator('[data-og7="identity-test-scenarios"] summary').click();
  }
  await identity.check();
  await page.getByRole('button', { name: 'Continuer' }).click();
}

/** Real OIDC login against the identity stack owned by the calling recipe. */
export async function openAdminIdentity(
  browser: BrowserType,
  origin: string,
  path: string,
  role = 'owner',
  language = 'fr-CA'
) {
  const context = await browser.launchPersistentContext(
    await mkdtemp(join(tmpdir(), 'og7-admin-journey-')),
    { baseURL: origin, viewport: { width: 1280, height: 1000 } }
  );
  try {
    await context.addInitScript(
      (locale) => localStorage.setItem('openg7.language', locale),
      language
    );
    const page = context.pages()[0]!;
    page.setDefaultTimeout(10000);
    await signInAdminIdentity(page, path, role);
    await expect(page).toHaveURL(origin + path);
    return { context, page };
  } catch (error) {
    await context.close();
    throw error;
  }
}
