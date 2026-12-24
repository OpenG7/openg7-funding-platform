import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import {
  mkdtemp,
  readdir,
  readFile,
  rm,
  utimes,
  writeFile
} from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { claimSandboxSession } from '../scripts/lib/sandbox-session.mjs';

const endpoint = 'npipe:////./pipe/docker_engine';
const project = (n) =>
  `og7-acceptance-10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

async function launcher(t, root) {
  const code = `
    import { claimSandboxSession } from ${JSON.stringify(new URL('../scripts/lib/sandbox-session.mjs', import.meta.url).href)};
    import { listenForSandboxStop } from ${JSON.stringify(new URL('../scripts/lib/admin-sandbox.mjs', import.meta.url).href)};
    let lease, detach;
    const stop = () => { lease.release(); detach(); process.disconnect(); };
    lease = await claimSandboxSession({ root: process.argv[1], endpoint: ${JSON.stringify(endpoint)}, project: ${JSON.stringify(project(1))}, onStop: stop, recover: async () => { throw Error('Unexpected recovery'); }, report() {} });
    detach = listenForSandboxStop(process.stdin, stop);
    process.send('ready');
  `;
  const child = spawn(
    process.execPath,
    ['--input-type=module', '-e', code, root],
    { stdio: ['pipe', 'pipe', 'pipe', 'ipc'], windowsHide: true }
  );
  t.after(() => {
    if (child.exitCode === null && child.signalCode === null)
      child.kill('SIGKILL');
  });
  const exited = once(child, 'exit');
  assert.deepEqual(await once(child, 'message'), ['ready', undefined]);
  return { child, exited };
}

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'og7-session-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const options = {
    root,
    endpoint,
    project: project(1),
    onStop() {},
    recover: async () => assert.fail('Unexpected recovery'),
    report() {},
    timeoutMs: 2000,
    intervalMs: 10
  };
  const statePath = async (persistent = false) => {
    const directory = join(
      root,
      persistent ? '.local' : 'test-results',
      'admin-sandbox',
      'sessions'
    );
    return join(
      directory,
      (await readdir(directory)).find((name) => name.endsWith('.json'))
    );
  };
  return { root, options, statePath };
}

test('a second launcher requests its predecessor cleanup and claims the session only after release', async (t) => {
  const { options, statePath } = await fixture(t);
  let stopped = 0;
  const first = await claimSandboxSession({
    ...options,
    onStop: () => {
      stopped++;
      first.release();
    }
  });
  const path = await statePath();
  const second = await claimSandboxSession({ ...options, project: project(2) });
  try {
    assert.equal(stopped, 1);
    assert.equal(JSON.parse(await readFile(path, 'utf8')).project, project(2));
  } finally {
    second.release();
  }
  await assert.rejects(readFile(path), { code: 'ENOENT' });
});

test('an unresponsive live launcher is never forcibly stopped and its record remains', async (t) => {
  const { options, statePath } = await fixture(t);
  const first = await claimSandboxSession(options);
  try {
    await assert.rejects(
      claimSandboxSession({ ...options, project: project(2), timeoutMs: 100 }),
      /did not finish cleanup/
    );
    assert.equal(
      JSON.parse(await readFile(await statePath(), 'utf8')).project,
      project(1)
    );
  } finally {
    first.release();
  }
});

test('a concurrent launch waits for readiness and reuses the owner without requesting a stop', async (t) => {
  const { options, statePath } = await fixture(t);
  const first = await claimSandboxSession({
    ...options,
    fingerprint: 'same',
    onStop: () => assert.fail('Unexpected stop')
  });
  try {
    const next = claimSandboxSession({
      ...options,
      fingerprint: 'same',
      reuse: (port) => port === 50123
    });
    setTimeout(() => first.ready(50123), 35);
    assert.deepEqual(await next, { reused: true, port: 50123 });
    assert.equal(
      JSON.parse(await readFile(await statePath(true), 'utf8')).port,
      50123
    );
  } finally {
    first.release();
  }
});

test(
  'an unrelated loopback listener cannot block a first Linux sandbox launch',
  { skip: process.platform !== 'linux' },
  async (t) => {
    const { root, options } = await fixture(t);
    // Reserve the legacy TCP lock port before there is any sandbox owner.
    const key = createHash('sha256')
      .update(`${root}\0${endpoint}`)
      .digest('hex');
    const port = 49152 + (Number.parseInt(key.slice(0, 8), 16) % 16384);
    const listener = createServer();
    try {
      listener.listen(port, '127.0.0.1');
      await once(listener, 'listening');
      t.after(() => listener.close());
    } catch (error) {
      if (error.code !== 'EADDRINUSE') throw error;
    }
    const lease = await claimSandboxSession(options);
    lease.release();
  }
);

test('changed sources or a failed health check hand ownership back to a new launcher', async (t) => {
  for (const fingerprint of ['old', 'new']) {
    const { options } = await fixture(t);
    let stopped = false;
    const first = await claimSandboxSession({
      ...options,
      fingerprint: 'old',
      onStop: () => {
        stopped = true;
        first.release();
      }
    });
    first.ready(50123);
    const next = await claimSandboxSession({
      ...options,
      fingerprint,
      reuse: () => false
    });
    assert.equal(stopped, true);
    next.release();
  }
});

test('a dead launcher recovers only its recorded project before registering the replacement', async (t) => {
  const { options, statePath } = await fixture(t);
  const first = await claimSandboxSession(options);
  first.release({ preserve: true });
  const recovered = [];
  const second = await claimSandboxSession({
    ...options,
    project: project(2),
    isRunning: () => false,
    recover: async (previous) => {
      recovered.push(previous);
      assert.equal(
        JSON.parse(await readFile(await statePath(), 'utf8')).project,
        project(1)
      );
    }
  });
  second.release();
  assert.deepEqual(recovered, [project(1)]);
});

test('an older registry record predating the current PID recovers the recorded project', async (t) => {
  const { options, statePath } = await fixture(t);
  const first = await claimSandboxSession(options);
  first.release({ preserve: true });
  const path = await statePath();
  const record = JSON.parse(await readFile(path, 'utf8'));
  await writeFile(path, JSON.stringify({ ...record, version: 1 }));
  await utimes(path, new Date('2000-01-01'), new Date('2000-01-01'));
  const recovered = [];
  const replacement = await claimSandboxSession({
    ...options,
    recover: async (project) => recovered.push(project)
  });
  replacement.release();
  assert.deepEqual(recovered, [options.project]);
});

test('failed orphan recovery preserves the original session and never registers a new sandbox', async (t) => {
  const { options, statePath } = await fixture(t);
  const first = await claimSandboxSession(options);
  first.release({ preserve: true });
  const path = await statePath();
  const previous = await readFile(path, 'utf8');
  await assert.rejects(
    claimSandboxSession({
      ...options,
      project: project(2),
      isRunning: () => false,
      recover: async () => {
        throw new Error('Synthetic cleanup failure');
      }
    }),
    /Synthetic cleanup failure/
  );
  assert.equal(await readFile(path, 'utf8'), previous);
});

test('malformed, cross-daemon and foreign project records cannot trigger replacement', async (t) => {
  for (const change of [
    { endpoint: 'tcp://external.example.test:2376' },
    { project: 'openg7-funding-platform' },
    { root: '/another/checkout' },
    { pid: -1 },
    { sessionId: 'not-a-session' }
  ]) {
    const { options, statePath } = await fixture(t);
    const first = await claimSandboxSession(options);
    first.release({ preserve: true });
    const path = await statePath();
    const original = JSON.parse(await readFile(path, 'utf8'));
    await writeFile(path, JSON.stringify({ ...original, ...change }));
    await assert.rejects(
      claimSandboxSession({ ...options, project: project(2) }),
      /Invalid previous sandbox session/
    );
  }
});

test('stale stop requests cannot stop a replacement or another Docker context', async (t) => {
  const { options, statePath } = await fixture(t);
  let stopped = 0;
  const first = await claimSandboxSession({
    ...options,
    onStop: () => {
      stopped++;
    }
  });
  const path = await statePath();
  await writeFile(
    path.replace(/\.json$/, '.stop'),
    JSON.stringify({ sessionId: '20000000-0000-4000-8000-000000000001' })
  );
  const other = await claimSandboxSession({
    ...options,
    endpoint: 'unix:///var/run/another-docker.sock',
    project: project(2)
  });
  await new Promise((done) => setTimeout(done, 40));
  assert.equal(stopped, 0);
  other.release();
  first.release();
});

test('concurrent replacement requests cannot create overlapping registered launchers', async (t) => {
  const { options, statePath } = await fixture(t);
  const launch = async (n) => {
    let lease,
      stop = false;
    lease = await claimSandboxSession({
      ...options,
      project: project(n),
      onStop: () => {
        stop = true;
        lease?.release();
      }
    });
    if (stop) lease.release();
    return lease;
  };
  await launch(1);
  const [second, third] = await Promise.all([launch(2), launch(3)]);
  const current = JSON.parse(await readFile(await statePath(), 'utf8'));
  assert.ok([project(2), project(3)].includes(current.project));
  (current.project === project(2) ? second : third).release();
});

test(
  'EOF stops an actual launcher process and releases its session without a stop command',
  { timeout: 10000 },
  async (t) => {
    const { root, options } = await fixture(t);
    const { child, exited } = await launcher(t, root);
    child.stdin.end();
    const [code] = await exited;
    assert.equal(code, 0);
    const next = await claimSandboxSession({ ...options, project: project(2) });
    next.release();
  }
);

test(
  'a forcibly terminated launcher is detected and its recorded project is recovered on restart',
  { timeout: 10000 },
  async (t) => {
    const { root, options, statePath } = await fixture(t);
    const { child, exited } = await launcher(t, root);
    child.kill('SIGKILL');
    await exited;
    assert.equal(
      JSON.parse(await readFile(await statePath(), 'utf8')).pid,
      child.pid
    );
    const recovered = [];
    const next = await claimSandboxSession({
      ...options,
      project: project(2),
      // The OS has reassigned the previous PID to another process.
      isRunning: () => true,
      recover: async (previous) => recovered.push(previous)
    });
    next.release();
    assert.deepEqual(recovered, [project(1)]);
  }
);
