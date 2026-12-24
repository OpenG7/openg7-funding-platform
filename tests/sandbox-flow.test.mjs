import assert from 'node:assert/strict';
import test from 'node:test';
import { sandboxFlowEnabled } from '../dist/apps/funding-api/src/sandbox-flow-config.js';
import { sandboxFlowSource } from '../dist/apps/funding-api/src/sandbox-flow-capability.js';
import { createAdminEngineRoomHttpHandler } from '../dist/apps/funding-api/src/admin-engine-room.http.js';
import { canUseSandboxPreparation } from '../dist/apps/funding-api/src/http-composition/admin-sponsorship-preparation-composition.js';

test('guided simulation reads the paid stub amount and current moderation together for the selected order only', async () => {
  const id = '30000000-0000-4000-8000-000000000010';
  const source = { amountMinor: 1000, reviewCurrent: false };
  const db = {
    query: async (sql, values) => {
      assert.deepEqual(values, [id]);
      assert.match(sql, /c.id=\$1::uuid/);
      assert.match(sql, /c.status='paid'/);
      assert.match(sql, /cs_test_stub_/);
      assert.match(sql, /public_display_consent IS TRUE/);
      assert.match(sql, /c.amount_cents/);
      assert.match(sql, /mc.subject_id=c.id/);
      return { rows: [source] };
    }
  };
  assert.deepEqual(await sandboxFlowSource(db, id), source);
  assert.equal(await sandboxFlowSource(null, id), null);
  assert.equal(
    await sandboxFlowSource({ query: async () => ({ rows: [] }) }, id),
    null
  );
});

test('sandbox preparation requires server isolation and the simulation owner or token session', () => {
  const context = {
    sandboxFlowEnabled: true,
    isProduction: false,
    resolveAdminAuthorization: () => ({ source: 'session' })
  };
  const allowed = (patch) =>
    canUseSandboxPreparation({ ...context, ...patch }, {});
  assert.equal(allowed({}), true);
  assert.equal(allowed({ isProduction: true }), false);
  assert.equal(allowed({ sandboxFlowEnabled: false }), false);
  assert.equal(allowed({ resolveAdminAuthorization: () => null }), false);
  assert.equal(
    allowed({ resolveAdminAuthorization: () => ({ source: 'token' }) }),
    false
  );
  for (const role of ['reader', 'operator', 'owner']) {
    assert.equal(
      allowed({ adminIdentity: { identity: () => ({ role }) } }),
      role === 'owner'
    );
  }
});

const environment = () => ({
  FUNDING_SANDBOX_FLOW_ENABLED: 'true',
  NODE_ENV: 'test',
  OPENG7_E2E_ISOLATED: '1',
  COMPOSE_PROJECT_NAME: 'og7-acceptance-aabb-ccdd',
  DATABASE_URL: 'postgres://acceptance:synthetic@postgres:5432/acceptance',
  STRIPE_API_HOST: 'stripe-stub',
  STRIPE_API_PORT: '4242',
  STRIPE_API_PROTOCOL: 'http',
  STRIPE_SECRET_KEY: 'sk_test_synthetic',
  STRIPE_SIMULATED_CHECKOUT_ENABLED: 'true',
  SOCIAL_PUBLICATION_MODE: 'mock',
  SOCIAL_PUBLICATION_MOCK_URL: 'http://stripe-stub:4242/__test__/social',
  SMTP_HOST: 'stripe-stub',
  SMTP_PORT: '1025',
  FUNDING_CONTRIBUTION_SMS_MODE: 'mock',
  FUNDING_CONTRIBUTION_SMS_MOCK_URL: 'http://stripe-stub:4242/__test__/sms',
  PREFLIGHT_URL: 'http://127.0.0.1:3400',
  PREFLIGHT_TOKEN_URL: 'http://127.0.0.1:3401/token',
  PREFLIGHT_WORKSHOP_ENABLED: 'true'
});

test('full scenario launch flag is private, explicit and fails closed outside the disposable providers and DB', () => {
  assert.equal(sandboxFlowEnabled({}), false);
  assert.equal(
    sandboxFlowEnabled({ FUNDING_SANDBOX_FLOW_ENABLED: 'false' }),
    false
  );
  assert.equal(sandboxFlowEnabled(environment()), true);
  for (const key of Object.keys(environment()).filter(
    (name) => name !== 'FUNDING_SANDBOX_FLOW_ENABLED'
  )) {
    const env = environment();
    delete env[key];
    assert.throws(
      () => sandboxFlowEnabled(env),
      /SANDBOX_FLOW_ISOLATION_REQUIRED/,
      key
    );
  }
  for (const change of [
    { FUNDING_SANDBOX_FLOW_ENABLED: '1' },
    { NODE_ENV: 'production' },
    { FUNDING_PLATFORM_ENV: 'production' },
    { COMPOSE_PROJECT_NAME: 'openg7-production' },
    {
      DATABASE_URL: 'postgres://acceptance:synthetic@postgres:5432/production'
    },
    {
      DATABASE_URL:
        'postgres://acceptance:synthetic@remote.example.test/acceptance'
    },
    { STRIPE_SECRET_KEY: 'sk_live_synthetic' },
    { SOCIAL_PUBLICATION_MODE: 'live' },
    { SMTP_HOST: 'smtp.example.test' },
    { PREFLIGHT_URL: 'https://external.example.test' }
  ])
    assert.throws(
      () => sandboxFlowEnabled({ ...environment(), ...change }),
      /SANDBOX_FLOW_ISOLATION_REQUIRED/
    );
});

test('sandbox capability is absent by default, authenticates before reads, allows GET only and hides raw failures', async () => {
  let allowed = false,
    fail = false;
  const calls = [];
  const ports = {
    publicBaseOrigin: 'https://example.test',
    ensureAdminAccess: () => {
      calls.push('auth');
      return allowed;
    },
    read: async () => {
      throw new Error('Unexpected engine read');
    },
    writeJson: (_req, response, status, body, headers) =>
      Object.assign(response, { status, body, headers })
  };
  const request = { url: '/api/admin/engine-room/sandbox-flow', method: 'GET' };
  assert.equal(
    await createAdminEngineRoomHttpHandler(ports)(request, {}),
    false
  );
  assert.deepEqual(calls, []);
  const handler = createAdminEngineRoomHttpHandler({
    ...ports,
    sandboxFlow: async () => {
      calls.push('capability');
      if (fail) throw new Error('private-canary');
      return { enabled: true, canRun: false };
    }
  });
  assert.equal(await handler(request, {}), true);
  assert.deepEqual(calls, ['auth']);
  allowed = true;
  const response = {};
  await handler(request, response);
  assert.equal(response.status, 200);
  assert.equal(response.body.canRun, false);
  assert.equal(response.headers['Cache-Control'], 'private, no-store');
  for (const invalid of [
    { ...request, method: 'POST' },
    { ...request, url: request.url + '?enable=true' }
  ]) {
    calls.length = 0;
    await handler(invalid, {});
    assert.deepEqual(calls, ['auth']);
  }
  fail = true;
  await handler(request, response);
  assert.equal(response.status, 503);
  assert.doesNotMatch(JSON.stringify(response), /private-canary/);
});
