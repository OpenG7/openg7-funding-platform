import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  access,
  mkdir,
  mkdtemp,
  open,
  readFile,
  rm,
  stat,
  unlink,
  writeFile
} from 'node:fs/promises';
import { networkInterfaces, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

import {
  sandboxRuntimeHost,
  startSandboxPreflightRuntime
} from '../scripts/lib/sandbox-preflight-runtime.mjs';

async function fixture(
  t,
  { dockerHost, explicitContext, preflightCohere } = {}
) {
  const temporary = await mkdtemp(join(tmpdir(), 'og7-sandbox-runtime-test-'));
  const envFile = join(temporary, 'empty.env');
  await writeFile(envFile, '');
  const project = 'og7-acceptance-' + randomUUID();
  const privateAddress = Object.values(networkInterfaces())
    .flat()
    .find(
      (address) => address?.family === 'IPv4' && !address.internal
    )?.address;
  const host = ['win32', 'darwin'].includes(process.platform)
    ? '127.0.0.1'
    : privateAddress;
  const contextEndpoint =
    process.platform === 'win32'
      ? 'npipe:////./pipe/docker_engine'
      : 'unix:///var/run/docker.sock';
  const input = {
    root: resolve('.'),
    project,
    temporary,
    envFile,
    context: 'synthetic-local',
    expectedEndpoint:
      dockerHost && !explicitContext ? dockerHost : contextEndpoint,
    preflightCohere,
    env: {
      COMPOSE_PROJECT_NAME: project,
      ...(dockerHost ? { DOCKER_HOST: dockerHost } : {}),
      ...(explicitContext ? { DOCKER_CONTEXT: 'synthetic-local' } : {})
    }
  };
  const calls = [];
  const state = {
    running: true,
    foreign: false,
    release: null,
    gate: null,
    expectedStopFailure: false
  };
  const run = async (args, cwd, timeout, env) => {
    assert.equal(cwd, input.root);
    assert.equal(env, input.env);
    const selectedHost = !input.env.DOCKER_CONTEXT && input.env.DOCKER_HOST;
    assert.equal(args[0], selectedHost ? '--host' : '--context');
    assert.equal(args[1], selectedHost || input.context);
    calls.push(args);
    if (args.includes('context')) return JSON.stringify(contextEndpoint);
    if (args.includes('network')) return privateAddress;
    if (args.includes('--quiet')) return 'a'.repeat(64);
    if (args.includes('inspect'))
      return ['preflight-api', 'preflight-worker']
        .map((service) =>
          JSON.stringify({
            'com.docker.compose.project': state.foreign
              ? 'openg7-preflight'
              : project,
            'org.openg7.admin-sandbox': 'true',
            'com.docker.compose.service': service
          })
        )
        .join('\n');
    if (args.includes('ps'))
      return JSON.stringify(
        ['preflight-api', 'preflight-worker'].map((Service) => ({
          Service,
          State: state.running ? 'running' : 'exited',
          Health: state.running ? 'healthy' : ''
        }))
      );
    assert.ok(args.includes('up'));
    assert.equal(args[args.indexOf('--project-name') + 1], project);
    assert.deepEqual(args.slice(-2), ['preflight-api', 'preflight-worker']);
    for (const flag of ['--no-build', '--no-deps', '--no-recreate'])
      assert.ok(args.includes(flag));
    assert.equal(args[args.indexOf('--pull') + 1], 'never');
    await state.gate;
    state.running = true;
    return '';
  };
  let agent;
  t.after(async () => {
    state.release?.();
    try {
      await agent?.stop();
    } catch (error) {
      if (!state.expectedStopFailure) throw error;
    } finally {
      assert.ok(
        temporary.startsWith(join(tmpdir(), 'og7-sandbox-runtime-test-'))
      );
      await rm(temporary, { recursive: true, force: true });
    }
  });
  const start = async () => {
    agent = await startSandboxPreflightRuntime(input, run);
    const url = new URL(agent.environment.SANDBOX_PREFLIGHT_RUNTIME_URL);
    url.hostname = host;
    url.pathname = '/runtime';
    const headers = {
      authorization:
        'Bearer ' + agent.environment.SANDBOX_PREFLIGHT_RUNTIME_TOKEN,
      'content-type': 'application/json'
    };
    return { agent, url, headers };
  };
  return { input, run, calls, state, start };
}

test('the Preflight runtime retains the explicit Cohere Compose overlay', async (t) => {
  const { input, calls, start } = await fixture(t, { preflightCohere: true });
  const { url, headers } = await start();
  await fetch(url, { headers });
  const observed = calls.find(
    (args) => args.includes('compose') && args.includes('ps')
  );
  assert.ok(observed);
  assert.ok(
    observed.includes(
      join(input.root, 'docker-compose.sandbox-preflight-cohere.yml')
    )
  );
});

test('sandbox agent authenticates its own token, refuses browser origins and arbitrary targets, and holds a single lock', async (t) => {
  const { input, run, calls, start } = await fixture(t);
  const { agent, url, headers } = await start();
  assert.equal((await fetch(url)).status, 401);
  assert.equal(
    (await fetch(url, { headers: { ...headers, origin: 'http://localhost' } }))
      .status,
    403
  );
  const response = await fetch(url, { headers });
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  const { observedAt, ...status } = await response.json();
  assert.ok(Number.isFinite(Date.parse(observedAt)));
  assert.deepEqual(status, {
    environment: 'development',
    target: 'preflight',
    state: 'running',
    operation: null
  });
  const body = {
    requestId: randomUUID(),
    actor: 'synthetic-owner',
    environment: 'development',
    target: 'funding-connector',
    confirmation: 'START_PREFLIGHT'
  };
  assert.equal(
    (await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) }))
      .status,
    409
  );
  assert.equal(
    (
      await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...body,
          target: 'preflight',
          project: 'openg7-preflight'
        })
      })
    ).status,
    400
  );
  await assert.rejects(startSandboxPreflightRuntime(input, run), /EEXIST/);
  assert.equal((await fetch(url, { headers })).status, 200);
  assert.equal(
    calls.some((args) => args.includes('up')),
    false
  );
  assert.match(
    agent.environment.SANDBOX_PREFLIGHT_RUNTIME_TOKEN,
    /^[A-Za-z0-9_-]{43}$/
  );
  const secretFile = join(input.temporary, 'preflight-runtime', 'agent.env');
  assert.ok(
    (await readFile(secretFile, 'utf8')).includes(
      agent.environment.SANDBOX_PREFLIGHT_RUNTIME_TOKEN
    )
  );
  if (process.platform !== 'win32')
    assert.equal((await stat(secretFile)).mode & 0o777, 0o600);
});

test('sandbox runtime starts only its owned services, drains before teardown and reconciles a replay after restart', async (t) => {
  const { input, calls, state, start } = await fixture(t);
  state.running = false;
  state.gate = new Promise((resolve) => (state.release = resolve));
  const { agent, url, headers } = await start();
  const body = {
    requestId: randomUUID(),
    actor: 'synthetic-owner',
    environment: 'development',
    target: 'preflight',
    confirmation: 'START_PREFLIGHT'
  };
  assert.equal(
    (await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) }))
      .status,
    202
  );
  const journal = JSON.parse(
    await readFile(
      join(input.temporary, 'preflight-runtime', 'journal.json'),
      'utf8'
    )
  );
  assert.equal(journal.operations[0].state, 'starting');
  let closed = false;
  const stopping = agent.stop().then(() => (closed = true));
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(closed, false);
  state.release();
  await stopping;
  const restarted = await start();
  assert.notEqual(restarted.headers.authorization, headers.authorization);
  assert.equal((await fetch(restarted.url, { headers })).status, 401);
  const replay = await fetch(restarted.url, {
    method: 'POST',
    headers: restarted.headers,
    body: JSON.stringify(body)
  });
  assert.equal((await replay.json()).operation.state, 'succeeded');
  assert.equal(calls.filter((args) => args.includes('up')).length, 1);
});

test('foreign or missing sandbox ownership blocks observations and starts without any mutation', async (t) => {
  const { state, calls, start } = await fixture(t);
  const { url, headers } = await start();
  state.foreign = true;
  assert.equal((await (await fetch(url, { headers })).json()).state, 'unknown');
  const body = {
    requestId: randomUUID(),
    actor: 'synthetic-owner',
    environment: 'development',
    target: 'preflight',
    confirmation: 'START_PREFLIGHT'
  };
  assert.equal(
    (await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) }))
      .status,
    409
  );
  assert.equal(
    calls.some((args) => args.includes('up')),
    false
  );
});

test('sandbox runtime rejects a different project, daemon or environment directory before listening', async (t) => {
  const { input, run } = await fixture(t);
  await assert.rejects(
    startSandboxPreflightRuntime(
      { ...input, project: 'openg7-preflight' },
      run
    ),
    /sandbox project/
  );
  await assert.rejects(
    startSandboxPreflightRuntime(
      { ...input, expectedEndpoint: 'unix:///other-daemon.sock' },
      run
    ),
    /CONTEXT_MISMATCH/
  );
  await assert.rejects(
    startSandboxPreflightRuntime(
      { ...input, envFile: join(input.root, '.env') },
      run
    ),
    /DIRECTORY/
  );
});

test('a failed journal flush still closes the server and releases its file lock', async (t) => {
  const { input, state, calls, start } = await fixture(t);
  const { agent, url, headers } = await start();
  const directory = join(input.temporary, 'preflight-runtime');
  await mkdir(join(directory, 'journal.json.tmp'));
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      requestId: randomUUID(),
      actor: 'synthetic-owner',
      environment: 'development',
      target: 'preflight',
      confirmation: 'START_PREFLIGHT'
    })
  });
  assert.equal(response.status, 503);
  state.expectedStopFailure = true;
  const stopping = agent.stop();
  assert.equal(stopping, agent.stop());
  await assert.rejects(
    stopping,
    (error) =>
      error instanceof AggregateError &&
      error.errors.some((cause) => cause.code === 'EISDIR')
  );
  await assert.rejects(access(join(directory, 'journal.json.lock')), {
    code: 'ENOENT'
  });
  const lock = await open(join(directory, 'journal.json.lock'), 'wx');
  await lock.close();
  await unlink(join(directory, 'journal.json.lock'));
  await access(join(directory, 'journal.json'));
  await assert.rejects(
    fetch(url, { headers, signal: AbortSignal.timeout(1000) })
  );
  assert.equal(
    calls.some((args) => args.includes('up')),
    false
  );
});

test('an explicit local DOCKER_HOST is retained for inspection and start instead of the default context', async (t) => {
  const { state, calls, start } = await fixture(t, {
    dockerHost: 'tcp://127.0.0.1:2375'
  });
  state.running = false;
  const { agent, url, headers } = await start();
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      requestId: randomUUID(),
      actor: 'synthetic-owner',
      environment: 'development',
      target: 'preflight',
      confirmation: 'START_PREFLIGHT'
    })
  });
  assert.equal(response.status, 202);
  await agent.stop();
  assert.ok(calls.some((args) => args.includes('up')));
  assert.ok(
    calls.every(
      (args) =>
        args[0] === '--host' &&
        args[1] === 'tcp://127.0.0.1:2375' &&
        !args.includes('--context')
    )
  );
});

test('an explicitly selected context continues to take precedence over DOCKER_HOST', async (t) => {
  const { calls, start } = await fixture(t, {
    dockerHost: 'tcp://127.0.0.1:2375',
    explicitContext: true
  });
  const { url, headers } = await start();
  assert.equal((await fetch(url, { headers })).status, 200);
  assert.ok(
    calls.every(
      (args) => args[0] === '--context' && args[1] === 'synthetic-local'
    )
  );
});

test('a remote DOCKER_HOST is rejected before contacting a daemon', async (t) => {
  const { input, run, calls } = await fixture(t);
  await assert.rejects(
    startSandboxPreflightRuntime(
      {
        ...input,
        expectedEndpoint: 'tcp://remote.example.test:2375',
        env: { ...input.env, DOCKER_HOST: 'tcp://remote.example.test:2375' }
      },
      run
    ),
    /local Docker daemon/
  );
  assert.equal(calls.length, 0);
});

test('runtime listens on loopback for Desktop and only an existing private host interface on Linux', () => {
  assert.equal(sandboxRuntimeHost('win32'), '127.0.0.1');
  assert.equal(sandboxRuntimeHost('darwin'), '127.0.0.1');
  assert.equal(
    sandboxRuntimeHost('linux', '172.17.0.1', {
      docker0: [{ address: '172.17.0.1', internal: false }]
    }),
    '172.17.0.1'
  );
  assert.throws(
    () => sandboxRuntimeHost('linux', '0.0.0.0', {}),
    /PRIVATE_INTERFACE/
  );
  assert.throws(
    () =>
      sandboxRuntimeHost('linux', '203.0.113.10', {
        public: [{ address: '203.0.113.10', internal: false }]
      }),
    /PRIVATE_INTERFACE/
  );
});
