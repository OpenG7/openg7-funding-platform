import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { startIdentityProvider } from './oidc-provider.mjs';

for (const width of [390, 768, 1440]) {
  test(`illustrated identity selection preserves OIDC and keyboard access at ${width}`, async ({
    page
  }, info) => {
    const callbackServer = createServer((_request, response) => {
      response.setHeader('Content-Type', 'text/html; charset=utf-8');
      response.end('<h1>Retour simulé</h1>');
    });
    callbackServer.listen(0, '127.0.0.1');
    await once(callbackServer, 'listening');
    const origin = `http://127.0.0.1:${(callbackServer.address() as AddressInfo).port}`;
    const provider = await startIdentityProvider(origin);
    const verifier = 'synthetic-proof-key-for-the-illustrated-identity-page';
    try {
      await page.setViewportSize({ width, height: 1000 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const authorize = new URL('/authorize', provider.issuer);
      authorize.search = new URLSearchParams({
        client_id: provider.clientId,
        redirect_uri: `${origin}/api/admin/auth/callback`,
        code_challenge_method: 'S256',
        code_challenge: createHash('sha256')
          .update(verifier)
          .digest('base64url'),
        state: 'synthetic-state',
        nonce: 'synthetic-nonce'
      }).toString();
      let approvals = 0;
      page.on('request', (request) => {
        if (request.url() === `${provider.issuer}/approve`) approvals++;
      });
      await page.goto(authorize.href);
      await expect(
        page.getByRole('heading', { name: 'Identité simulée' })
      ).toBeVisible();
      await expect(page.getByRole('radio')).toHaveCount(6);
      await expect(page.locator('input[value="owner"]')).toBeChecked();
      await expect(page.locator('img')).toHaveCount(6);
      await expect
        .poll(() =>
          page
            .locator('img')
            .evaluateAll((images) =>
              images.every(
                (image) =>
                  image instanceof HTMLImageElement &&
                  image.complete &&
                  image.naturalWidth > 0
              )
            )
        )
        .toBe(true);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      ).toBe(true);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      await page.locator('input[value="owner"]').focus();
      await page.keyboard.press('ArrowRight');
      await expect(page.locator('input[value="operator"]')).toBeChecked();
      expect(approvals).toBe(0);
      await page.locator('input[value="owner"]').check();
      await expect(page.locator('input[value="owner"]')).toBeChecked();
      await page
        .locator('[data-og7="sandbox-identity-card"]')
        .filter({ has: page.locator('input[value="reader"]') })
        .click();
      await expect(page.locator('input[value="reader"]')).toBeChecked();
      expect(approvals).toBe(0);
      await page.screenshot({
        path: info.outputPath(`identity-${width}.png`),
        fullPage: true
      });
      await page
        .getByRole('button', { name: 'Accéder à la raffinerie' })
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
      await provider.stop();
      await new Promise<void>((resolve) => {
        callbackServer.close(() => resolve());
        callbackServer.closeAllConnections();
      });
    }
  });
}
