import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import {
  createPreflightRepairHttpHandler,
  repairPreparationConfiguration
} from '../dist/apps/funding-api/src/preflight/repair-http.js';

const sourceRevision = 'a'.repeat(40);
const config = {
  connection: { enabled: true, tenantId: 'synthetic' },
  sourceRevision,
  consoleUrl: 'https://preflight.example/#repairs'
};
test('repair preparation is disabled by default and requires an existing server connection and Git revision', () => {
  assert.equal(
    repairPreparationConfiguration({}, { enabled: false }, null),
    null
  );
  for (const env of [
    { PREFLIGHT_REPAIR_ENABLED: 'yes' },
    { PREFLIGHT_REPAIR_ENABLED: 'true' }
  ])
    assert.throws(() =>
      repairPreparationConfiguration(env, { enabled: false }, null)
    );
  const value = repairPreparationConfiguration(
    {
      PREFLIGHT_REPAIR_ENABLED: 'true',
      PREFLIGHT_REPAIR_SOURCE_REVISION: sourceRevision
    },
    config.connection,
    'https://preflight.example/'
  );
  assert.equal(value.consoleUrl, 'https://preflight.example/#repairs');
});
test('Funding owner prepares only server-observed evidence; it never authorizes execution and reconciles without resubmission', async (t) => {
  const calls = [];
  const audit = [];
  let auditAvailable = true;
  const id = randomUUID();
  const client = {
    listProposals: async () => ({}),
    observeRepair: async (input) => {
      calls.push(input);
      return { id, state: 'awaiting_authorization' };
    },
    repairObservationReceipt: async () => ({
      id,
      state: 'awaiting_authorization'
    })
  };
  const handler = createPreflightRepairHttpHandler(
    {
      publicBaseOrigin: 'https://funding.example',
      ensureAdminAccess: (req, res) => {
        if (!req.headers['x-test-role']) {
          res.writeHead(401);
          res.end();
          return false;
        }
        return true;
      },
      isOwner: (req) => req.headers['x-test-role'] === 'owner',
      readBody: async (req) => {
        let body = '';
        for await (const chunk of req) body += chunk;
        return body;
      },
      writeJson: (_req, res, status, data) => {
        res.writeHead(status, { 'content-type': 'application/json' });
        res.end(JSON.stringify(data));
      },
      readStatus: async () => ({
        blockers: ['not_configured'],
        enabled: false,
        canChange: false
      }),
      audit: async (_req, requestId, result) => {
        audit.push({ requestId, result });
        return auditAvailable;
      }
    },
    config,
    client
  );
  const server = createServer((req, res) => {
    void handler(req, res);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const base = `http://127.0.0.1:${server.address().port}/api/admin/engine-room/preflight-repair`;
  const requestId = randomUUID();
  const request = (
    role,
    body,
    origin = 'https://funding.example',
    query = ''
  ) =>
    fetch(base + query, {
      method: body ? 'POST' : 'GET',
      headers: {
        ...(role ? { 'x-test-role': role } : {}),
        origin,
        'content-type': 'application/json'
      },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
  assert.equal((await request(null)).status, 401);
  assert.equal((await (await request('reader')).json()).canPrepare, false);
  const body = { requestId, confirmation: 'PREPARE_REPAIR_DIAGNOSIS' };
  assert.equal((await request('reader', body)).status, 403);
  assert.equal(
    (await request('owner', body, 'https://other.example')).status,
    403
  );
  assert.equal(
    (await request('owner', { ...body, command: 'shell' })).status,
    400
  );
  auditAvailable = false;
  assert.equal((await request('owner', body)).status, 503);
  assert.equal(calls.length, 0);
  auditAvailable = true;
  const response = await request('owner', body);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    schemaVersion: '1.0',
    caseId: id,
    state: 'awaiting_authorization',
    consoleUrl: config.consoleUrl
  });
  assert.deepEqual(calls, [
    {
      schemaVersion: '1.0',
      requestId,
      application: 'funding-platform',
      module: 'configuration',
      codes: ['not_configured'],
      sourceRevision
    }
  ]);
  assert.equal(
    (await request('owner', null, undefined, '?requestId=' + requestId)).status,
    200
  );
  assert.equal(calls.length, 1);
  assert.equal(
    audit.some((item) => item.result === 'prepared'),
    true
  );
});
