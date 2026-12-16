import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import {
  recoverSandboxSession,
  recoverStoppedSandboxes
} from '../scripts/lib/sandbox-recovery.mjs';
import { sandboxLabel } from '../scripts/lib/admin-sandbox.mjs';

const now = Date.parse('2030-06-20T12:00:00Z');
const old = '2030-06-01T12:00:00Z';
const project = (n) =>
  `og7-acceptance-10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const labels = (n) => ({
  'com.docker.compose.project': project(n),
  [sandboxLabel]: 'true'
});

function fixture(count = 1) {
  const records = { container: [], network: [] };
  for (let n = 1; n <= count; n++) {
    records.container.push({
      id: n.toString(16).padStart(64, '0'),
      labels: labels(n),
      created: old,
      status: 'exited',
      finished: old
    });
    records.network.push({
      id: (n + 100).toString(16).padStart(64, '0'),
      labels: labels(n),
      created: old,
      connected: 0
    });
  }
  const writes = [],
    reports = [],
    reads = [];
  const api = {
    records,
    writes,
    reports,
    reads,
    beforeRead: () => {},
    beforeWrite: () => {},
    readDocker(args) {
      reads.push(args);
      api.beforeRead(args);
      if (args[0] === 'inspect') {
        const kind = args[2];
        return args
          .slice(5)
          .map((id) =>
            JSON.stringify(records[kind].find((item) => item.id === id))
          )
          .join('\n');
      }
      const kind = args[0] === 'ps' ? 'container' : 'network';
      const filter = args.at(-1).slice('label='.length);
      const [key, value] = filter.split('=');
      return records[kind]
        .filter((item) => item.labels[key] === value)
        .map((item) => item.id)
        .join('\n');
    },
    async run(command, args) {
      writes.push([command, ...args]);
      api.beforeWrite(args);
      assert.equal(command, 'docker');
      assert.equal(args[1], 'rm');
      assert.ok(['container', 'network'].includes(args[0]));
      assert.ok(args.slice(2).every((id) => /^[a-f0-9]{64}$/.test(id)));
      records[args[0]] = records[args[0]].filter(
        (item) => !args.slice(2).includes(item.id)
      );
    },
    report(message) {
      reports.push(message);
    }
  };
  return api;
}

const recover = (f, options = {}) =>
  recoverStoppedSandboxes({
    ...f,
    endpoint: 'npipe:////./pipe/docker_engine',
    now,
    ...options
  });

function activeSession() {
  const f = fixture();
  f.records.container[0].status = 'running';
  f.records.network[0].connected = 1;
  const remove = f.run;
  f.run = async (command, args) => {
    if (args[1] === 'stop') {
      f.writes.push([command, ...args]);
      f.records.container[0].status = 'exited';
      f.records.network[0].connected = 0;
    } else await remove(command, args);
  };
  return f;
}

const recoverSession = (f, options = {}) =>
  recoverSandboxSession({
    ...f,
    project: project(1),
    endpoint: 'npipe:////./pipe/docker_engine',
    ...options
  });

test('a recorded orphan session stops and removes only its exact owned resources without removing volumes', async () => {
  const f = activeSession();
  const container = f.records.container[0].id;
  const network = f.records.network[0].id;
  await recoverSession(f);
  assert.deepEqual(f.writes, [
    ['docker', 'container', 'stop', '--time', '10', container],
    ['docker', 'container', 'rm', container],
    ['docker', 'network', 'rm', network]
  ]);
  assert.deepEqual(f.records, { container: [], network: [] });
  await recoverSession(f);
  assert.equal(f.writes.length, 3);
});

test('orphan recovery rejects foreign labels and remote daemons before stopping any container', async () => {
  const f = activeSession();
  f.records.network[0].labels = { ...labels(1), [sandboxLabel]: 'false' };
  await assert.rejects(recoverSession(f), /Refusing cleanup/);
  assert.deepEqual(f.writes, []);
  await assert.rejects(
    recoverSession(f, { endpoint: 'ssh://remote.example.test' }),
    /local Docker/
  );
  assert.deepEqual(f.writes, []);
});

test('orphan recovery refuses to remove resources when stopping fails or a network remains connected', async () => {
  for (const failure of ['stop', 'connection']) {
    const f = activeSession();
    f.run = async (command, args) => {
      f.writes.push([command, ...args]);
      assert.equal(args[1], 'stop');
      if (failure === 'stop') throw new Error('Synthetic stop failure');
      f.records.container[0].status = 'exited';
    };
    await assert.rejects(recoverSession(f));
    assert.equal(f.writes.length, 1);
    assert.equal(f.records.container.length, 1);
    assert.equal(f.records.network.length, 1);
  }
});

test('orphan recovery stops before network deletion if new resources appear after container removal', async () => {
  const f = activeSession();
  f.beforeWrite = (args) => {
    if (args[0] === 'container' && args[1] === 'rm')
      f.records.container.push({
        ...f.records.container[0],
        id: 'e'.repeat(64)
      });
  };
  await assert.rejects(recoverSession(f), /changed before network removal/);
  assert.equal(f.records.network.length, 1);
  assert.ok(!f.writes.some((args) => args[1] === 'network'));
});

test('recovery defaults to a preview of exactly labelled stopped projects without reading env or secrets', async () => {
  const f = fixture();
  const result = await recover(f);
  assert.deepEqual(result, { eligible: 1, removed: [] });
  assert.deepEqual(f.writes, []);
  assert.ok(f.reports.some((line) => line.includes('PREVIEW')));
  assert.ok(f.reports.some((line) => line.includes(project(1))));
  assert.ok(
    f.reads
      .filter((args) => args[0] === 'inspect')
      .every((args) => !args[4].includes('.Config.Env'))
  );
});

test('explicit recovery removes only frozen container and network IDs and confirms they are gone', async () => {
  const f = fixture();
  const containerId = f.records.container[0].id,
    networkId = f.records.network[0].id;
  assert.deepEqual(await recover(f, { apply: true }), {
    eligible: 1,
    removed: [project(1)]
  });
  assert.deepEqual(f.writes, [
    ['docker', 'container', 'rm', containerId],
    ['docker', 'network', 'rm', networkId]
  ]);
  assert.deepEqual(f.records, { container: [], network: [] });
});

test('an orphan network can be recovered without a container command', async () => {
  const f = fixture();
  f.records.container = [];
  await recover(f, { apply: true });
  assert.equal(f.writes.length, 1);
  assert.equal(f.writes[0][1], 'network');
});

test('a container-only interrupted stack is recoverable without network pruning', async () => {
  const f = fixture();
  f.records.network = [];
  await recover(f, { apply: true });
  assert.equal(f.writes.length, 1);
  assert.equal(f.writes[0][1], 'container');
});

test('recovery skips running, paused, restarting and unknown container states', async (t) => {
  for (const status of [
    'running',
    'paused',
    'restarting',
    'removing',
    'unknown'
  ])
    await t.test(status, async () => {
      const f = fixture();
      f.records.container[0].status = status;
      assert.equal((await recover(f, { apply: true })).eligible, 0);
      assert.deepEqual(f.writes, []);
    });
});

test('recent stops, exact seven-day boundary, invalid dates and recently recreated networks are preserved', async (t) => {
  for (const [kind, key, value] of [
    ['container', 'finished', '2030-06-20T11:00:00Z'],
    ['container', 'finished', '2030-06-13T12:00:00Z'],
    ['container', 'finished', '0001-01-01T00:00:00Z'],
    ['container', 'created', 'invalid'],
    ['network', 'created', '2030-06-20T11:00:00Z']
  ])
    await t.test(`${kind}.${key}: ${value}`, async () => {
      const f = fixture();
      f.records[kind][0][key] = value;
      assert.equal((await recover(f, { apply: true })).eligible, 0);
      assert.deepEqual(f.writes, []);
    });
});

test('foreign labels, unlabelled resources in the same project and connected networks prevent recovery', async (t) => {
  for (const change of [
    (f) => {
      f.records.container[0].labels[sandboxLabel] = 'false';
    },
    (f) => {
      f.records.network[0].labels[sandboxLabel] = 'false';
    },
    (f) => {
      f.records.network[0].connected = 1;
    },
    (f) => {
      for (const item of [...f.records.container, ...f.records.network])
        item.labels['com.docker.compose.project'] = 'production';
    }
  ])
    await t.test('foreign or active resource', async () => {
      const f = fixture();
      change(f);
      assert.equal((await recover(f, { apply: true })).eligible, 0);
      assert.deepEqual(f.writes, []);
    });
});

test('the current project is excluded even when every resource otherwise qualifies', async () => {
  const f = fixture();
  assert.equal(
    (await recover(f, { apply: true, excludeProject: project(1) })).eligible,
    0
  );
  assert.deepEqual(f.writes, []);
});

test('revalidation skips a project restarted or altered after the preview', async () => {
  const f = fixture();
  let projectReads = 0;
  f.beforeRead = (args) => {
    if (
      args[0] === 'ps' &&
      args.at(-1).includes('com.docker.compose.project=')
    ) {
      if (++projectReads === 2) f.records.container[0].status = 'running';
    }
  };
  const result = await recover(f, { apply: true });
  assert.equal(result.eligible, 1);
  assert.deepEqual(result.removed, []);
  assert.deepEqual(f.writes, []);
});

test('a newly attached network after container removal stops recovery without a network command', async () => {
  const f = fixture();
  f.beforeWrite = () => {
    f.records.network[0].connected = 1;
  };
  await assert.rejects(
    recover(f, { apply: true }),
    /incomplete.*Inspect --cleanup-only/
  );
  assert.equal(f.writes.length, 1);
});

test('an uncertain failure is reported once without continuing to another project or retrying', async () => {
  const f = fixture(2);
  f.beforeWrite = () => {
    throw new Error('Synthetic lost response');
  };
  await assert.rejects(recover(f, { apply: true }), /incomplete/);
  assert.equal(f.writes.length, 1);
  assert.equal(f.records.container.length, 2);
});

test('one invocation removes at most three projects', async () => {
  const f = fixture(4);
  const result = await recover(f, { apply: true });
  assert.equal(result.eligible, 4);
  assert.equal(result.removed.length, 3);
  assert.equal(f.writes.length, 6);
  assert.equal(f.records.container.length, 1);
});

test('remote Docker endpoints and malformed inspection responses fail before any mutation', async () => {
  const f = fixture();
  await assert.rejects(
    recover(f, { endpoint: 'tcp://remote.example.invalid:2375', apply: true }),
    /local Docker/
  );
  assert.deepEqual(f.reads, []);
  await assert.rejects(
    recover({ ...f, readDocker: () => 'not-a-resource-id' }, { apply: true }),
    /Invalid sandbox recovery resource/
  );
  assert.deepEqual(f.writes, []);
});

test('missing, malformed or mismatched inspect records never permit a deletion', async (t) => {
  for (const output of [
    '',
    'invalid-json',
    'null',
    JSON.stringify({ id: 'f'.repeat(64) })
  ])
    await t.test(output || 'empty', async () => {
      const f = fixture();
      const read = f.readDocker;
      f.readDocker = (args) => (args[0] === 'inspect' ? output : read(args));
      await assert.rejects(
        recover(f, { apply: true }),
        /sandbox recovery inspection/
      );
      assert.deepEqual(f.writes, []);
    });
});

test('launcher help describes recovery without Docker and rejects incompatible cleanup options', () => {
  const help = execFileSync(
    process.execPath,
    ['scripts/admin-sandbox.mjs', '--help'],
    { encoding: 'utf8' }
  );
  assert.match(help, /--cleanup-only/);
  assert.match(help, /--cleanup-stopped/);
  assert.throws(() =>
    execFileSync(
      process.execPath,
      ['scripts/admin-sandbox.mjs', '--verify', '--cleanup-only'],
      { stdio: 'pipe' }
    )
  );
  assert.throws(() =>
    execFileSync(
      process.execPath,
      ['scripts/admin-sandbox.mjs', '--cleanup-stopped', '--cleanup-stopped'],
      { stdio: 'pipe' }
    )
  );
});
