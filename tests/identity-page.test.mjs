import assert from 'node:assert/strict';
import test from 'node:test';

import { renderIdentityPage } from './identity/identity-page.mjs';
import { startIdentityProvider } from './identity/oidc-provider.mjs';

function authorize(provider, origin) {
  const url = new URL('/authorize', provider.issuer);
  url.search = new URLSearchParams({
    client_id: provider.clientId,
    redirect_uri: `${origin}/api/admin/auth/callback`,
    code_challenge_method: 'S256',
    code_challenge: 'synthetic-challenge',
    state: 'synthetic-state',
    nonce: 'synthetic-nonce'
  });
  return url;
}

test('identity presentation escapes dynamic content and supports a single unknown identity', () => {
  const page = renderIdentityPage('"<ticket>', ['<unexpected>']);
  assert.match(page, /value="&quot;&lt;ticket&gt;"/);
  assert.match(page, /value="&lt;unexpected&gt;"/);
  assert.doesNotMatch(page, /<unexpected>/);
  assert.match(page, /generic.svg/);
  assert.equal((page.match(/type="radio"/g) ?? []).length, 1);
  assert.doesNotMatch(page, /<script|https?:\/\//);
});

test('illustrated provider serves local assets and preserves validation, callback state and single-use tickets', async (t) => {
  const origin = 'http://127.0.0.1:4199';
  const provider = await startIdentityProvider(origin);
  t.after(() => provider.stop());
  const url = authorize(provider, origin);
  const response = await fetch(url);
  assert.equal(response.status, 200);
  assert.match(
    response.headers.get('content-security-policy'),
    /form-action 'self'/
  );
  assert.match(
    response.headers.get('content-security-policy'),
    /font-src 'self'/
  );
  const html = await response.text();
  assert.equal((html.match(/type="radio"/g) ?? []).length, 6);
  assert.match(html, /action="\/approve" method="post"/);
  assert.doesNotMatch(html, /value="admin"|<select/);
  for (const asset of [
    'owner.webp',
    'admin.webp',
    'operator.webp',
    'viewer.webp',
    'generic.svg',
    'identity.css',
    'admin-login-nordic-960.webp',
    'admin-login-nordic-1920.webp',
    'inter-latin-variable.woff2',
    'sora-latin-variable.woff2'
  ]) {
    const resource = await fetch(`${provider.issuer}/assets/identity/${asset}`);
    assert.equal(resource.status, 200);
    assert.equal(resource.headers.get('x-content-type-options'), 'nosniff');
    if (asset.endsWith('.woff2')) {
      assert.equal(resource.headers.get('content-type'), 'font/woff2');
    }
    assert.ok((await resource.arrayBuffer()).byteLength > 0);
  }
  for (const path of [
    '/assets/identity/missing.webp',
    '/assets/identity/oidc-provider.mjs',
    '/assets/identity/%2e%2e%2foidc-provider.mjs'
  ])
    assert.equal((await fetch(provider.issuer + path)).status, 404);
  const ticket = html.match(/name="ticket" value="([^"]+)"/)[1];
  const submit = () =>
    fetch(`${provider.issuer}/approve`, {
      method: 'POST',
      redirect: 'manual',
      body: new URLSearchParams({ ticket, subject: 'reader' })
    });
  const approved = await submit();
  assert.equal(approved.status, 303);
  const callback = new URL(approved.headers.get('location'));
  assert.equal(callback.origin, origin);
  assert.equal(callback.pathname, '/api/admin/auth/callback');
  assert.equal(callback.searchParams.get('state'), 'synthetic-state');
  assert.ok(callback.searchParams.get('code'));
  assert.equal((await submit()).status, 400);
  url.searchParams.set('redirect_uri', 'https://invalid.example.test/callback');
  assert.equal((await fetch(url)).status, 400);
});
