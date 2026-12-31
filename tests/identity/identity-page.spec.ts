import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';

import { expect, test } from '../playwright/support/test.js';

import { startIdentityProvider } from './oidc-provider.mjs';

async function identityFixture() {
  const callbackServer = createServer((_request, response) => {
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end('<h1>Simulation callback</h1>');
  });
  callbackServer.listen(0, '127.0.0.1');
  await once(callbackServer, 'listening');
  const origin = `http://127.0.0.1:${(callbackServer.address() as AddressInfo).port}`;
  const provider = await startIdentityProvider(origin);
  const verifier = 'synthetic-proof-key-for-the-illustrated-identity-page';
  const authorize = new URL('/authorize', provider.issuer);
  authorize.search = new URLSearchParams({
    client_id: provider.clientId,
    redirect_uri: `${origin}/api/admin/auth/callback`,
    code_challenge_method: 'S256',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    state: 'synthetic-state',
    nonce: 'synthetic-nonce'
  }).toString();
  return {
    origin,
    provider,
    verifier,
    authorize,
    async stop() {
      await provider.stop();
      await new Promise<void>((resolve) => {
        callbackServer.close(() => resolve());
        callbackServer.closeAllConnections();
      });
    }
  };
}

async function expectContentFits(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true);
  const panel = page.getByRole('main');
  const panelBounds = (await panel.boundingBox())!;
  for (const text of await panel.locator('strong, p, h1, button').all()) {
    if (!(await text.isVisible())) continue;
    const bounds = (await text.boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(panelBounds.x);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(
      panelBounds.x + panelBounds.width + 1
    );
  }
}

for (const width of [320, 390, 768, 1440]) {
  test(`illustrated identity selection preserves OIDC and keyboard access at ${width}`, async ({
    page
  }, info) => {
    const fixture = await identityFixture();
    const { origin, provider, verifier, authorize } = fixture;
    try {
      await page.setViewportSize({ width, height: 1000 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      let approvals = 0;
      page.on('request', (request) => {
        if (request.url() === `${provider.issuer}/approve`) approvals++;
      });
      await page.goto(authorize.href);
      await expect(
        page.getByRole('heading', { name: 'Choisir votre identit\u00e9' })
      ).toBeVisible();
      await expect(
        page.locator('[data-og7="identity-simulation-badge"]')
      ).toHaveText(/Simulation locale/);
      await expect(page.getByRole('radio')).toHaveCount(3);
      await expect(page.locator('input[type="radio"]')).toHaveCount(6);
      await expect(
        page.getByRole('radio', { name: 'Propri\u00e9taire', exact: true })
      ).toBeChecked();
      const portraits = page.locator('[data-og7="identity-profiles"] img');
      await expect(portraits).toHaveCount(3);
      await expect
        .poll(() =>
          portraits.evaluateAll((images) =>
            images.every(
              (image) =>
                image instanceof HTMLImageElement &&
                image.complete &&
                image.naturalWidth > 0
            )
          )
        )
        .toBe(true);
      const landscape = page.locator('[data-og7="identity-landscape"] img');
      await expect
        .poll(() =>
          landscape.evaluate(
            (image: HTMLImageElement) =>
              image.complete && image.naturalWidth > 0
          )
        )
        .toBe(true);
      await expect(landscape).toHaveJSProperty(
        'currentSrc',
        `${provider.issuer}/assets/identity/admin-login-nordic-${width <= 768 ? 960 : 1920}.webp`
      );
      await page.evaluate(() => document.fonts.ready);
      expect(
        await page
          .getByRole('heading', { level: 1 })
          .evaluate((element) => getComputedStyle(element).fontFamily)
      ).toContain('Sora');
      await expectContentFits(page);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

      await page
        .getByRole('radio', { name: 'Propri\u00e9taire', exact: true })
        .focus();
      await page.keyboard.press('ArrowRight');
      await expect(
        page.getByRole('radio', { name: 'Op\u00e9rateur', exact: true })
      ).toBeChecked();
      expect(approvals).toBe(0);
      const scenarios = page.locator('[data-og7="identity-test-scenarios"]');
      const disclosure = scenarios.locator('summary');
      await disclosure.focus();
      await page.keyboard.press('Enter');
      await expect(scenarios).toHaveAttribute('open', '');
      await expect(page.getByRole('radio')).toHaveCount(6);
      await page
        .getByRole('radio', { name: 'Compte inconnu', exact: true })
        .check();
      expect(approvals).toBe(0);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      await disclosure.focus();
      await page.keyboard.press('Space');
      await expect(scenarios).not.toHaveAttribute('open');
      await expect(disclosure).toContainText(
        'Sc\u00e9nario s\u00e9lectionn\u00e9'
      );
      await expect(
        page.getByText('Sc\u00e9nario s\u00e9lectionn\u00e9', { exact: true })
      ).toBeVisible();
      await page
        .locator('[data-og7="sandbox-identity-card"]')
        .filter({ has: page.locator('input[value="reader"]') })
        .click();
      await expect(
        page.getByRole('radio', { name: 'Lecteur', exact: true })
      ).toBeChecked();
      await expect(
        page.getByText('Sc\u00e9nario s\u00e9lectionn\u00e9', { exact: true })
      ).toBeHidden();
      expect(approvals).toBe(0);
      await page.screenshot({
        path: info.outputPath(`identity-${width}.png`),
        fullPage: true
      });
      if (width === 320) {
        await page.evaluate(() => {
          document.documentElement.style.fontSize = '32px';
        });
        await expectContentFits(page);
        await page.screenshot({
          path: info.outputPath('identity-320-zoom.png'),
          fullPage: true
        });
        await page.evaluate(() => {
          document.documentElement.style.fontSize = '';
        });
      }
      await page
        .getByRole('button', { name: 'Continuer', exact: true })
        .focus();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/\/api\/admin\/auth\/callback\?/);
      expect(approvals).toBe(1);
      const callback = new URL(page.url());
      expect(callback.searchParams.get('state')).toBe('synthetic-state');
      const token = await page.request.post(`${provider.issuer}/token`, {
        form: {
          grant_type: 'authorization_code',
          code: callback.searchParams.get('code')!,
          redirect_uri: `${origin}/api/admin/auth/callback`,
          code_verifier: verifier,
          client_id: provider.clientId,
          client_secret: provider.clientSecret
        }
      });
      expect(token.status()).toBe(200);
      const claims = JSON.parse(
        Buffer.from(
          (await token.json()).id_token.split('.')[1],
          'base64url'
        ).toString()
      );
      expect(claims.sub).toBe('fixture-reader');
      expect(claims.nonce).toBe('synthetic-nonce');
      expect(claims.amr).toEqual(['pwd', 'mfa']);
    } finally {
      await fixture.stop();
    }
  });
}

test.describe('identity selection without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('profiles, test scenarios and explicit submission remain usable', async ({
    page
  }) => {
    const fixture = await identityFixture();
    try {
      await page.goto(fixture.authorize.href);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Choisir votre identit\u00e9'
      );
      await page
        .locator('[data-og7="identity-test-scenarios"] summary')
        .click();
      await page
        .getByRole('radio', { name: 'Sans double facteur', exact: true })
        .check();
      await expect(page).toHaveURL(fixture.authorize.href);
      await page.getByRole('radio', { name: 'Lecteur', exact: true }).check();
      await page
        .getByRole('button', { name: 'Continuer', exact: true })
        .click();
      await expect(page).toHaveURL(/\/api\/admin\/auth\/callback\?/);
    } finally {
      await fixture.stop();
    }
  });
});
