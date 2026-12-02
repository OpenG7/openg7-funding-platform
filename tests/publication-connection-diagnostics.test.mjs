import assert from 'node:assert/strict';
import test from 'node:test';

import {
  PUBLICATION_CONNECTION_FAILURE_CODES,
  isPublicationConnectionFailureCode
} from '../dist/packages/funding-core/src/index.js';
import { connectionFailureCode } from '../dist/apps/funding-api/src/publication-automation/connection-diagnostic.js';
import {
  DeliveryFailure,
  checkConnection
} from '../dist/apps/funding-api/src/publication-automation/provider.js';
import {
  PublicationAutomationError,
  feedConfig
} from '../dist/apps/funding-api/src/publication-automation/policy.js';
import { PublicationAutomationService } from '../dist/apps/funding-api/src/publication-automation/service.js';

test('connection diagnostics classify only typed safe failures and never parse private messages', () => {
  for (const code of PUBLICATION_CONNECTION_FAILURE_CODES) {
    assert.equal(
      connectionFailureCode(new PublicationAutomationError(code)),
      code
    );
    assert.equal(isPublicationConnectionFailureCode(code), true);
  }
  for (const status of [408, 500, 502, 503, 599]) {
    assert.equal(
      connectionFailureCode(
        new DeliveryFailure(`PROVIDER_HTTP_${status}`, 'retry')
      ),
      'PROVIDER_UNAVAILABLE'
    );
  }
  for (const status of [400, 404, 409, 422]) {
    assert.equal(
      connectionFailureCode(
        new DeliveryFailure(`PROVIDER_HTTP_${status}`, 'rejected')
      ),
      'PROVIDER_REJECTED'
    );
  }
  for (const error of [
    null,
    'PROVIDER_HTTP_401',
    { code: 'PROVIDER_HTTP_401' },
    new Error('PROVIDER_HTTP_401 synthetic-private-value'),
    new DeliveryFailure('synthetic-private-value', 'rejected')
  ]) {
    assert.equal(connectionFailureCode(error), 'CHECK_FAILED');
  }
  assert.equal(
    isPublicationConnectionFailureCode('synthetic-private-value'),
    false
  );
});

test('incomplete provider responses do not establish a foreign account or missing role', async (t) => {
  const config = feedConfig('openg20:facebook', {
    SOCIAL_PUBLICATION_MODE: 'live',
    SOCIAL_PUBLICATION_OPENG20_FACEBOOK_ACCOUNT_ID: 'synthetic-page',
    SOCIAL_PUBLICATION_OPENG20_FACEBOOK_ACCESS_TOKEN: 'synthetic-token'
  }).config;
  for (const [channel, body] of [
    ['facebook', {}],
    ['facebook', { id: null }],
    ['facebook', { id: 7 }],
    ['linkedin', {}],
    ['linkedin', { elements: null }]
  ]) {
    t.mock.method(globalThis, 'fetch', async () => Response.json(body));
    await assert.rejects(checkConnection(config, channel, 'synthetic-page'), {
      code: 'PROVIDER_INVALID_RESPONSE'
    });
    t.mock.restoreAll();
  }
  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('synthetic-non-json-private-body')
  );
  await assert.rejects(checkConnection(config, 'facebook', 'synthetic-page'), {
    code: 'PROVIDER_INVALID_RESPONSE'
  });
});

test('a saved failure applies only to the matching credentials and a failed recorded state', async () => {
  const env = {
    SOCIAL_PUBLICATION_MODE: 'live',
    SOCIAL_PUBLICATION_OPENG20_FACEBOOK_ACCOUNT_ID: 'synthetic-page',
    SOCIAL_PUBLICATION_OPENG20_FACEBOOK_ACCESS_TOKEN: 'synthetic-token'
  };
  const row = {
    id: 'openg20:facebook',
    connection: 'error',
    checkedAt: new Date('2026-01-01T12:00:00Z'),
    account_fingerprint: feedConfig('openg20:facebook', env).fingerprint,
    connection_failure_code: 'ACCOUNT_MISMATCH'
  };
  const pool = { query: async () => ({ rows: [row] }) };
  const service = new PublicationAutomationService(pool, {}, env);
  assert.equal(
    (await service.feeds())[0].connectionFailureCode,
    'ACCOUNT_MISMATCH'
  );
  row.connection_failure_code = 'synthetic-private-value';
  assert.equal((await service.feeds())[0].connectionFailureCode, null);
  row.connection_failure_code = 'ACCOUNT_MISMATCH';
  row.connection = 'ready';
  assert.equal((await service.feeds())[0].connectionFailureCode, null);
  row.connection = 'expired';
  row.connection_failure_code = 'TOKEN_EXPIRED';
  env.SOCIAL_PUBLICATION_OPENG20_FACEBOOK_EXPIRES_AT = '2020-01-01T00:00:00Z';
  assert.equal(
    (await service.feeds())[0].connectionFailureCode,
    'TOKEN_EXPIRED'
  );
  env.SOCIAL_PUBLICATION_OPENG20_FACEBOOK_EXPIRES_AT = '2099-01-01T00:00:00Z';
  assert.equal((await service.feeds())[0].connectionFailureCode, null);
  delete env.SOCIAL_PUBLICATION_OPENG20_FACEBOOK_EXPIRES_AT;
  row.connection = 'error';
  row.connection_failure_code = 'ACCOUNT_MISMATCH';
  env.SOCIAL_PUBLICATION_OPENG20_FACEBOOK_ACCESS_TOKEN =
    'synthetic-changed-token';
  const updated = (await service.feeds())[0];
  assert.equal(updated.connection, 'unchecked');
  assert.equal(updated.connectionFailureCode, null);
});
