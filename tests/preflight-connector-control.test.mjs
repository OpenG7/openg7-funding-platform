import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import test from 'node:test';
import {
  loadPreflightConfig,
  assertPreflightProducerActivation
} from '../dist/apps/funding-api/src/preflight/config.js';
import { producerSettingsFromEnv } from '../dist/apps/funding-api/src/preflight/source.js';
import { createConnectorControlHttpHandler } from '../dist/apps/funding-api/src/preflight/activation-http.js';
import { createPreflightConnectorWorker } from '../dist/apps/funding-api/src/preflight/worker.js';

const requestId = '11111111-1111-4111-8111-111111111111';
const input = {
  requestId,
  target: 'synthetic-tenant',
  expectedVersion: 0,
  enabled: true,
  confirmation: 'ACTIVATE_PREFLIGHT_CONNECTOR'
};
const env = {
  PREFLIGHT_CONTROL_ENABLED: 'true',
  PREFLIGHT_TENANT_ID: 'synthetic-tenant',
  PREFLIGHT_URL: 'https://preflight.example',
  PREFLIGHT_TOKEN_URL: 'https://identity.example/token',
  PREFLIGHT_CLIENT_ID: 'synthetic-client',
  PREFLIGHT_CLIENT_SECRET: 'synthetic-secret',
  NODE_ENV: 'test'
};

test('durable connector reads a protected secret file without enabling processing', (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'funding-connector-secret-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'client-secret');
  writeFileSync(path, 'synthetic-protected-secret\n', { mode: 0o600 });
  const fileEnv = {
    ...env,
    PREFLIGHT_CLIENT_SECRET: '',
    PREFLIGHT_CLIENT_SECRET_FILE: path
  };
  const config = loadPreflightConfig(fileEnv);
  assert.equal(config.clientSecret, 'synthetic-protected-secret');
  assert.equal(config.administrativeControl, true);
  assert.equal(config.initiallyEnabled, false);
  assert.equal(
    loadPreflightConfig({ ...fileEnv, PREFLIGHT_ENABLED: 'true' })
      .initiallyEnabled,
    true
  );
  assert.deepEqual(
    loadPreflightConfig({
      PREFLIGHT_CLIENT_SECRET_FILE: join(directory, 'missing')
    }),
    { enabled: false }
  );
  assert.throws(
    () =>
      loadPreflightConfig({
        ...fileEnv,
        PREFLIGHT_CLIENT_SECRET: 'synthetic-inline-secret'
      }),
    { message: 'preflight_client_secret_ambiguous' }
  );
  for (const value of ['', 'synthetic\nsecond-line', 'x'.repeat(4097)]) {
    writeFileSync(path, value);
    assert.throws(() => loadPreflightConfig(fileEnv), {
      message: 'preflight_client_secret_file_invalid'
    });
  }
  assert.throws(
    () =>
      loadPreflightConfig({
        ...fileEnv,
        PREFLIGHT_CLIENT_SECRET_FILE: join(directory, 'missing')
      }),
    { message: 'preflight_client_secret_file_invalid' }
  );
});

test('turbine permission provisions a paused connector and editorial work shares its control', () => {
  assert.deepEqual(loadPreflightConfig({}), { enabled: false });
  const config = loadPreflightConfig(env);
  assert.equal(config.administrativeControl, true);
  assert.equal(config.initiallyEnabled, false);
  assert.equal(producerSettingsFromEnv(env).initiallyEnabled, false);
  assert.equal(
    loadPreflightConfig({ ...env, PREFLIGHT_ENABLED: 'true' }).initiallyEnabled,
    true
  );
  assert.throws(() =>
    loadPreflightConfig({ ...env, PREFLIGHT_CLIENT_SECRET: '' })
  );
  assert.throws(() =>
    loadPreflightConfig({ ...env, PREFLIGHT_CONTROL_ENABLED: 'yes' })
  );
  assert.doesNotThrow(() =>
    assertPreflightProducerActivation({
      ...env,
      PREFLIGHT_WORKSHOP_ENABLED: 'true'
    })
  );
  const editorial = loadPreflightConfig({
    ...env,
    PREFLIGHT_WORKSHOP_ENABLED: 'true'
  });
  assert.equal(editorial.editorialConnector, true);
  assert.equal(editorial.initiallyEnabled, false);
  assert.equal(
    producerSettingsFromEnv({ ...env, PREFLIGHT_WORKSHOP_ENABLED: 'true' })
      .editorialConnector,
    true
  );
});

test('a provisioned suspended relay heartbeats without reconciliation or network calls; missing setting fails closed', async () => {
  let heartbeat = 0;
  const calls = [];
  let fail = false;
  const worker = createPreflightConnectorWorker({
    settings: producerSettingsFromEnv(env),
    pool: {
      query: async (sql) => {
        calls.push(sql);
        if (sql.includes('INSERT INTO preflight_worker_heartbeats')) {
          heartbeat++;
          return { rows: [] };
        }
        if (sql.includes('SELECT enabled,version')) {
          if (fail) throw new Error('unavailable');
          return { rows: [{ enabled: false, version: 2 }] };
        }
        throw new Error('unexpected database operation');
      },
      connect: () => {
        throw new Error('must not reconcile');
      }
    },
    client: new Proxy(
      {},
      {
        get: () => () => {
          throw new Error('must not call provider');
        }
      }
    )
  });
  assert.deepEqual(await worker.tick(), { delivered: 0, polled: 0 });
  assert.equal(heartbeat, 1);
  fail = true;
  await assert.rejects(worker.tick(), /unavailable/);
  assert.equal(calls.length, 4);
});

test('connector HTTP requires session, owner, exact origin, JSON, confirmation, UUID and version', async (t) => {
  const writes = [];
  const handler = createConnectorControlHttpHandler({
    publicBaseOrigin: 'https://funding.example',
    ensureAdminAccess(req, res) {
      if (!['reader', 'owner'].includes(req.headers['x-test-role'])) {
        res.writeHead(401);
        res.end();
        return false;
      }
      return true;
    },
    isOwner: (req) => req.headers['x-test-role'] === 'owner',
    actor: () => 'synthetic-owner',
    readBody: async (req, max) => {
      let text = '';
      for await (const part of req) {
        text += part;
        if (text.length > max) throw new Error();
      }
      return text;
    },
    writeJson: (_req, res, status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    },
    control: {
      read: async () => ({
        enabled: false,
        version: 0,
        target: input.target,
        canChange: true,
        blockers: [],
        receipt: null
      }),
      change: async (value, actor) => {
        writes.push({ value, actor });
        return { requestId, enabled: true, version: 1 };
      }
    }
  });
  const server = createServer((req, res) => {
    void handler(req, res);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(
    () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      })
  );
  const address =
    'http://127.0.0.1:' +
    server.address().port +
    '/api/admin/engine-room/preflight-connector';
  const call = (role, value = input, headers = {}, query = '') =>
    fetch(address + query, {
      method: 'POST',
      headers: {
        'x-test-role': role,
        Origin: 'https://funding.example',
        'Content-Type': 'application/json',
        ...headers
      },
      body: JSON.stringify(value)
    });
  assert.equal((await call('expired')).status, 401);
  assert.equal((await call('reader')).status, 403);
  assert.equal(
    (await call('owner', input, { Origin: 'https://other.example' })).status,
    403
  );
  assert.equal(
    (await call('owner', input, { 'Content-Type': 'text/plain' })).status,
    415
  );
  for (const value of [
    null,
    [],
    { ...input, confirmation: 'true' },
    { ...input, enabled: 'true' },
    { ...input, expectedVersion: -1 },
    { ...input, expectedVersion: 2147483647 },
    { ...input, requestId: 'invalid' },
    { ...input, extra: true }
  ])
    assert.equal((await call('owner', value)).status, 400);
  assert.equal((await call('owner', input, {}, '?x=1')).status, 400);
  assert.equal(writes.length, 0);
  const response = await call('owner');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.equal((await response.json()).receipt.requestId, requestId);
  assert.equal(writes.length, 1);
  const read = await fetch(address, { headers: { 'x-test-role': 'reader' } });
  assert.equal((await read.json()).canChange, false);
  assert.equal(
    (
      await fetch(address + '?requestId=invalid', {
        headers: { 'x-test-role': 'owner' }
      })
    ).status,
    400
  );
  assert.equal(
    (
      await fetch(address, {
        method: 'DELETE',
        headers: { 'x-test-role': 'owner' }
      })
    ).status,
    405
  );
});
