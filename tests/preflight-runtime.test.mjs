import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import {
  composeState,
  createPreflightRuntime
} from '../scripts/lib/preflight-runtime.mjs';
import {
  createPreflightRuntimeHttpHandler,
  runtimeAgentConfiguration
} from '../dist/apps/funding-api/src/preflight-runtime.http.js';
import { adminRoleAllows } from '../dist/apps/funding-api/src/admin-identity.js';

const requestId = '11111111-1111-4111-8111-111111111111';
const secondId = '22222222-2222-4222-8222-222222222222';
const healthy = JSON.stringify([
  { Service: 'preflight-web', State: 'running', Health: 'healthy' },
  { Service: 'preflight-worker', State: 'running', Health: 'healthy' }
]);
const stopped = JSON.stringify([
  { Service: 'preflight-web', State: 'exited', Health: '' }
]);
const services = ['preflight-web', 'preflight-worker'];

async function fixture(t, run) {
  const directory = await mkdtemp(join(tmpdir(), 'og7-preflight-runtime-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const config = {
    root: directory,
    context: 'local-test',
    project: 'synthetic-preflight',
    files: ['compose.yml'],
    envFile: '.env',
    profiles: [],
    services,
    environment: 'development',
    target: 'preflight',
    stateFile: join(directory, 'journal.json')
  };
  return { config, runtime: await createPreflightRuntime(config, run) };
}

test('health requires every selected service and every replica; empty health is unknown', () => {
  assert.equal(composeState(healthy, services), 'running');
  assert.equal(composeState(stopped, services), 'stopped');
  assert.equal(composeState('', services), 'stopped');
  assert.equal(
    composeState(healthy.replaceAll('healthy', ''), services),
    'unknown'
  );
  assert.equal(
    composeState(JSON.stringify(JSON.parse(healthy).slice(0, 1)), services),
    'unknown'
  );
  assert.equal(
    composeState(healthy.slice(1, -1).replace('},{', '}\n{'), services),
    'running'
  );
});

test('already healthy services produce a durable receipt without invoking up', async (t) => {
  const commands = [];
  const { runtime, config } = await fixture(t, async (args) => {
    commands.push(args);
    return healthy;
  });
  assert.equal(
    (await runtime.start(requestId, 'synthetic-owner')).operation.state,
    'succeeded'
  );
  assert.equal(
    (await runtime.start(requestId, 'synthetic-owner')).operation.requestId,
    requestId
  );
  assert.ok(commands.every((args) => args.includes('ps')));
  assert.equal(
    JSON.parse(await readFile(config.stateFile, 'utf8')).operations.length,
    1
  );
  await assert.rejects(
    runtime.start(requestId, 'other-owner'),
    /REQUEST_CONFLICT/
  );
});

test('concurrent starts are bounded, audited before execution, and never rebuild or recreate', async (t) => {
  let output = stopped;
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  let launches = 0;
  let stateFile;
  const { runtime, config } = await fixture(t, async (args) => {
    if (args.includes('ps')) return output;
    launches++;
    assert.equal(
      JSON.parse(await readFile(stateFile, 'utf8')).operations[0].state,
      'starting'
    );
    for (const flag of ['--no-build', '--no-deps', '--no-recreate', '--wait'])
      assert.ok(args.includes(flag));
    assert.equal(args[args.indexOf('--pull') + 1], 'never');
    await gate;
    output = healthy;
    return '';
  });
  stateFile = config.stateFile;
  const first = await runtime.start(requestId, 'synthetic-owner');
  assert.equal(first.operation.state, 'starting');
  await assert.rejects(
    runtime.start(secondId, 'synthetic-owner'),
    /OPERATION_PENDING/
  );
  await runtime.start(requestId, 'synthetic-owner');
  release();
  for (
    let i = 0;
    i < 30 && (await runtime.status()).operation.state === 'starting';
    i++
  )
    await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal((await runtime.status()).operation.state, 'succeeded');
  assert.equal(launches, 1);
});

test('unknown infrastructure refuses starts and an interrupted request is not replayed after restart', async (t) => {
  const { runtime } = await fixture(t, async () => {
    throw new Error('unreachable');
  });
  await assert.rejects(
    runtime.start(requestId, 'synthetic-owner'),
    /STATE_UNKNOWN/
  );
  let launches = 0;
  const other = await fixture(t, async (args) => {
    if (args.includes('ps')) return stopped;
    launches++;
    throw new Error('timeout');
  });
  await other.runtime.start(requestId, 'synthetic-owner');
  await new Promise((resolve) => setTimeout(resolve, 30));
  const restarted = await createPreflightRuntime(
    other.config,
    async () => stopped
  );
  assert.equal(
    (await restarted.start(requestId, 'synthetic-owner')).operation.state,
    'uncertain'
  );
  await assert.rejects(
    restarted.start(secondId, 'synthetic-owner'),
    /OPERATION_PENDING/
  );
  assert.equal(launches, 1);
  const reconciled = await createPreflightRuntime(
    other.config,
    async () => healthy
  );
  assert.equal((await reconciled.status()).operation.state, 'succeeded');
  await assert.rejects(
    createPreflightRuntime(
      { ...other.config, target: 'funding-connector' },
      async () => healthy
    ),
    /INVALID_RUNTIME_JOURNAL/
  );
});

const observation = {
  environment: 'development',
  target: 'preflight',
  state: 'stopped',
  observedAt: new Date().toISOString(),
  operation: null
};
const agentConfig = {
  url: new URL('http://127.0.0.1:4319/runtime'),
  token: 'a'.repeat(43)
};
const input = {
  requestId,
  confirmation: 'START_PREFLIGHT',
  environment: 'development',
  target: 'preflight'
};

function httpFixture(
  overrides = {},
  transport = async (_url, options) =>
    new Response(
      JSON.stringify({
        ...observation,
        operation:
          options.method === 'POST'
            ? {
                requestId,
                state: 'starting',
                startedAt: observation.observedAt,
                finishedAt: null
              }
            : null
      })
    )
) {
  const calls = [];
  const ports = {
    publicBaseOrigin: 'https://funding.test',
    isProduction: false,
    ensureAdminAccess: () => true,
    isOwner: () => true,
    actor: () => 'synthetic-owner',
    readBody: async () => JSON.stringify(input),
    audit: async () => true,
    writeJson: (_req, res, status, body) => {
      res.status = status;
      res.body = body;
    },
    ...overrides
  };
  const handler = createPreflightRuntimeHttpHandler(
    ports,
    agentConfig,
    async (...args) => {
      calls.push(args);
      return transport(...args);
    }
  );
  const invoke = async (method = 'GET', headers = {}, suffix = '') => {
    const res = { setHeader() {} };
    await handler(
      {
        method,
        url: '/api/admin/engine-room/preflight-runtime' + suffix,
        headers: {
          origin: 'https://funding.test',
          'content-type': 'application/json',
          ...headers
        }
      },
      res
    );
    return res;
  };
  return { invoke, calls };
}

test('a failed pre-start observation is distinguishable from an uncertain dispatch', async () => {
  for (const failure of ['GET', 'POST']) {
    const fixture = httpFixture({}, async (_, options) => {
      if (options.method === failure) throw new Error('Synthetic outage');
      return Response.json({ ...observation, operation: null });
    });
    const result = await fixture.invoke('POST');
    assert.equal(result.status, 503);
    assert.equal(
      result.body.code,
      failure === 'GET'
        ? 'PREFLIGHT_RUNTIME_CHECK_UNAVAILABLE'
        : 'PREFLIGHT_RUNTIME_UNAVAILABLE'
    );
    assert.equal(fixture.calls.length, failure === 'GET' ? 1 : 2);
  }
});

test('API requires an owner, a valid origin, JSON, explicit confirmation and an audit before invoking the agent', async () => {
  for (const [overrides, headers, expected] of [
    [{ isOwner: () => false }, {}, 403],
    [{}, { origin: 'https://attacker.test' }, 403],
    [{}, { origin: undefined }, 403],
    [{}, { 'content-type': 'text/plain' }, 415],
    [
      {
        readBody: async () => JSON.stringify({ ...input, confirmation: false })
      },
      {},
      400
    ],
    [
      {
        readBody: async () => JSON.stringify({ ...input, command: 'arbitrary' })
      },
      {},
      400
    ],
    [{ audit: async () => false }, {}, 503]
  ]) {
    const fixture = httpFixture(overrides);
    assert.equal((await fixture.invoke('POST', headers)).status, expected);
    assert.equal(fixture.calls.length, 0);
  }
  const denied = httpFixture({ ensureAdminAccess: () => false });
  await denied.invoke();
  assert.equal(denied.calls.length, 0);
  for (const role of ['reader', 'operator'])
    assert.equal(
      adminRoleAllows(role, 'POST', '/api/admin/engine-room/preflight-runtime'),
      false
    );
  assert.equal(
    adminRoleAllows(
      'owner',
      'POST',
      '/api/admin/engine-room/preflight-runtime'
    ),
    true
  );
});

test('API validates environment and target before starting; requests use one id and no redirects', async () => {
  const wrongEnvironment = httpFixture({ isProduction: true });
  assert.equal((await wrongEnvironment.invoke('POST')).status, 503);
  assert.equal(wrongEnvironment.calls.length, 1);
  const wrongTarget = httpFixture({
    readBody: async () =>
      JSON.stringify({ ...input, target: 'funding-connector' })
  });
  assert.equal((await wrongTarget.invoke('POST')).status, 409);
  assert.equal(wrongTarget.calls.length, 1);
  const fixture = httpFixture();
  assert.equal((await fixture.invoke('POST')).status, 202);
  assert.equal(fixture.calls.length, 2);
  const options = fixture.calls[1][1];
  assert.equal(options.redirect, 'error');
  assert.equal(JSON.parse(options.body).requestId, requestId);
  assert.equal(JSON.parse(options.body).actor, 'synthetic-owner');
  assert.equal((await fixture.invoke('GET', {}, '?requestId=bad')).status, 400);
});

test('agent configuration is disabled by default, requires a private token and HTTPS in production', () => {
  assert.equal(runtimeAgentConfiguration({}, false), null);
  for (const env of [
    { PREFLIGHT_RUNTIME_AGENT_URL: 'http://localhost:4319' },
    {
      PREFLIGHT_RUNTIME_AGENT_URL: 'https://user:password@agent.test',
      PREFLIGHT_RUNTIME_AGENT_TOKEN: 'a'.repeat(43)
    },
    {
      PREFLIGHT_RUNTIME_AGENT_URL: 'http://remote.test',
      PREFLIGHT_RUNTIME_AGENT_TOKEN: 'a'.repeat(43)
    }
  ])
    assert.throws(() => runtimeAgentConfiguration(env, false));
  const local = {
    PREFLIGHT_RUNTIME_AGENT_URL: 'http://127.0.0.1:4319',
    PREFLIGHT_RUNTIME_AGENT_TOKEN: 'a'.repeat(43)
  };
  assert.ok(runtimeAgentConfiguration(local, false));
  assert.throws(() => runtimeAgentConfiguration(local, true));
  assert.ok(
    runtimeAgentConfiguration(
      { ...local, PREFLIGHT_RUNTIME_AGENT_URL: 'https://private-agent.test' },
      true
    )
  );
});

test('API contains provider errors and rejects unexpected fields and receipts for another request', async () => {
  const leaked = httpFixture(
    {},
    async () =>
      new Response(
        JSON.stringify({ ...observation, token: 'synthetic-private-value' })
      )
  );
  const result = await leaked.invoke();
  assert.equal(result.status, 503);
  assert.ok(!JSON.stringify(result.body).includes('synthetic-private-value'));
  const failure = httpFixture({}, async () => {
    throw new Error('synthetic-private-value');
  });
  assert.equal((await failure.invoke()).status, 503);
  const mismatched = httpFixture(
    {},
    async (_url, options) =>
      new Response(
        JSON.stringify({
          ...observation,
          operation:
            options.method === 'POST'
              ? {
                  requestId: secondId,
                  state: 'starting',
                  startedAt: observation.observedAt,
                  finishedAt: null
                }
              : null
        })
      )
  );
  assert.equal((await mismatched.invoke('POST')).status, 503);
  const brokenAudit = httpFixture({
    audit: async () => {
      throw new Error('synthetic database failure');
    }
  });
  assert.equal((await brokenAudit.invoke('POST')).status, 503);
  assert.equal(brokenAudit.calls.length, 0);
});

test('real agent transport rejects unauthenticated browsers, arbitrary input and a second process before Docker', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'og7-runtime-http-'));
  const reservation = createServer();
  reservation.listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const port = reservation.address().port;
  await new Promise((resolve) => reservation.close(resolve));
  await writeFile(join(directory, '.env'), '');
  await writeFile(join(directory, 'compose.yml'), 'services: {}\n');
  const configuration = {
    environment: 'production',
    target: 'funding-connector',
    context: 'synthetic',
    root: directory,
    project: 'synthetic-preflight',
    envFile: '.env',
    files: ['compose.yml'],
    profiles: [],
    services: ['preflight-connector'],
    stateFile: join(directory, 'journal.json')
  };
  const path = join(directory, 'runtime.json');
  await writeFile(path, JSON.stringify(configuration));
  const token = 'synthetic-private-token-'.padEnd(43, 'x');
  const env = {
    SystemRoot: process.env.SystemRoot,
    PATH: directory,
    NODE_ENV: 'test',
    PREFLIGHT_RUNTIME_AGENT_TOKEN: token,
    PREFLIGHT_RUNTIME_AGENT_PORT: String(port)
  };
  const args = ['scripts/preflight-runtime-agent.mjs', '--config', path];
  const agent = spawn(process.execPath, args, {
    env,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe']
  });
  const exit = once(agent, 'exit');
  t.after(async () => {
    if (agent.exitCode === null) agent.kill();
    await exit;
    await rm(directory, { recursive: true, force: true });
  });
  await Promise.race([
    new Promise((resolve) =>
      agent.stdout.on('data', (chunk) => {
        if (chunk.toString().includes('ready')) resolve();
      })
    ),
    exit.then(() => {
      throw new Error('Agent startup failed');
    }),
    new Promise((_, reject) => {
      const timer = setTimeout(
        () => reject(new Error('Agent startup timeout')),
        10000
      );
      timer.unref();
    })
  ]);
  const url = `http://127.0.0.1:${port}/runtime`;
  assert.equal((await fetch(url)).status, 401);
  const headers = {
    Authorization: 'Bearer ' + token,
    'Content-Type': 'application/json'
  };
  assert.equal(
    (
      await fetch(url, {
        headers: { ...headers, Origin: 'https://funding.test' }
      })
    ).status,
    403
  );
  assert.equal((await fetch(url, { method: 'PUT', headers })).status, 405);
  assert.equal((await fetch(url + '?requestId=bad', { headers })).status, 400);
  assert.equal(
    (
      await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({ command: 'arbitrary' })
      })
    ).status,
    400
  );
  assert.equal(
    (
      await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({ ...input, actor: 'synthetic-owner' })
      })
    ).status,
    409
  );
  const duplicate = spawn(process.execPath, args, {
    env,
    windowsHide: true,
    stdio: 'ignore'
  });
  assert.notEqual((await once(duplicate, 'exit'))[0], 0);
  assert.equal(
    JSON.parse(await readFile(configuration.stateFile, 'utf8')).operations
      .length,
    0
  );
});
