import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  healthyWorkspace,
  sandboxStartupDiagnostic,
  reserveWorkspacePorts,
  prepareWorkspaceStorage,
  workspaceProject,
  workspaceSources,
  workspaceVolumes
} from '../scripts/lib/sandbox-workspace.mjs';

test('startup reports only failed requested services and scopes the Cohere hint to its worker', () => {
  const compose = ['compose', '--project-name', 'og7-acceptance-a1b2'];
  const readDocker = (args) => {
    assert.deepEqual(args.slice(0, -1), [
      ...compose,
      'ps',
      '--all',
      '--format'
    ]);
    assert.equal(
      args.at(-1),
      '{{.Service}}|{{.State}}|{{.Health}}|{{.ExitCode}}'
    );
    return [
      'preflight-worker|exited||1',
      'preflight-api|running|healthy|0',
      'api|running|unhealthy|0',
      'unrelated|exited||12'
    ].join('\r\n');
  };
  const services = ['api', 'preflight-api', 'preflight-worker'];
  const message = sandboxStartupDiagnostic(readDocker, compose, services, true);
  assert.match(message, /preflight-worker \(exit 1\), api \(unhealthy\)/);
  assert.match(message, /COHERE_API_KEY_FILE.*yarn 6 --preflight-mock/);
  assert.doesNotMatch(message, /preflight-api|unrelated/);
  assert.doesNotMatch(
    sandboxStartupDiagnostic(readDocker, compose, services, false),
    /Cohere|--preflight-mock/
  );
  assert.doesNotMatch(
    sandboxStartupDiagnostic(readDocker, compose, ['api'], true),
    /Cohere|--preflight-mock/
  );
});

test('missing status or a failed Docker inspection leaves the original startup error intact', () => {
  for (const read of [
    () => '',
    () => 'preflight-worker|exited||private-canary',
    () => {
      throw new Error('private-canary');
    }
  ]) {
    assert.equal(
      sandboxStartupDiagnostic(read, [], ['preflight-worker'], true),
      ''
    );
  }
});

test('occupied saved ports are rejected before storage preparation and only conflicts are reassigned', async (t) => {
  const original = await reserveWorkspacePorts();
  const saved = [...original.ports];
  await original.release();
  const occupied = createServer();
  await new Promise((done, fail) =>
    occupied.once('error', fail).listen(saved[2], '127.0.0.1', done)
  );
  t.after(() => new Promise((done) => occupied.close(done)));
  await assert.rejects(reserveWorkspacePorts(saved), /--reassign-ports/);
  const next = await reserveWorkspacePorts(saved, true);
  t.after(next.release);
  assert.notEqual(next.ports[2], saved[2]);
  for (const i of [0, 1, 3]) assert.equal(next.ports[i], saved[i]);
});

test('a workspace is stable and specific to Funding, Preflight and the Docker daemon', () => {
  const scope = ['/funding', 'unix:///docker.sock', '/preflight'];
  const name = workspaceProject(...scope);
  assert.equal(workspaceProject(...scope), name);
  for (const i of [0, 1, 2])
    assert.notEqual(
      workspaceProject(...scope.map((v, j) => (i === j ? v + '2' : v))),
      name
    );
  assert.notEqual(workspaceProject(...scope, true), name);
  assert.equal(
    workspaceProject(...scope, true),
    workspaceProject(...scope, true)
  );
  assert.throws(
    () => workspaceProject('/funding', 'unix:///docker.sock', undefined, true),
    /requires Preflight/
  );
});

test('an uncommitted web edit or untracked source invalidates only the web build', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'og7-workspace-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const dir = join(root, 'apps/funding-web/src');
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'main.ts'), 'first');
  const first = workspaceSources(root);
  await writeFile(join(dir, 'main.ts'), 'modified');
  const modified = workspaceSources(root);
  assert.notEqual(modified.builds.web, first.builds.web);
  assert.equal(modified.builds.api, first.builds.api);
  await writeFile(join(dir, 'new.ts'), 'new');
  assert.notEqual(workspaceSources(root).fingerprint, modified.fingerprint);
});

test('Cohere settings and key rotation invalidate reuse without rebuilding images', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'og7-runtime-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const keyFile = join(root, 'fixture.key');
  const other = join(root, 'other.key');
  await writeFile(keyFile, 'synthetic');
  await writeFile(other, 'synthetic');
  const sources = (overrides = {}) =>
    workspaceSources(root, root, { keyFile, ...overrides });
  const first = sources();
  assert.deepEqual(sources(), first);
  for (const change of [
    { model: 'another' },
    { keyFile: other },
    { inputPricePerMillion: 0 },
    { outputPricePerMillion: 1 }
  ]) {
    const changed = sources(change);
    assert.notEqual(changed.fingerprint, first.fingerprint);
    assert.deepEqual(changed.builds, first.builds);
  }
  await writeFile(keyFile, 'synthetic-rotation');
  assert.notEqual(sources().fingerprint, first.fingerprint);
  assert.ok(!JSON.stringify(first).includes(keyFile));
});

test('only exact volumes owned by this Compose project can be opened or reset', () => {
  const project = workspaceProject('/root', 'unix:///d');
  const name = project + '_funding-db';
  const docker = (labels) => (args) =>
    args[1] === 'ls' ? name + '\nother_funding-db' : JSON.stringify(labels);
  const labels = {
    'com.docker.compose.project': project,
    'com.docker.compose.volume': 'funding-db',
    'org.openg7.admin-sandbox': 'true'
  };
  assert.deepEqual(workspaceVolumes(project, true, docker(labels)), [name]);
  for (const key of Object.keys(labels))
    assert.throws(() =>
      workspaceVolumes(project, false, docker({ ...labels, [key]: 'other' }))
    );
});

test('incomplete services and invalid or unowned ports cannot be reused', async () => {
  assert.equal(
    await healthyWorkspace('project', 50000, false, () => ''),
    false
  );
  assert.equal(
    await healthyWorkspace('project', '50000', true, () => assert.fail()),
    false
  );
  assert.equal(
    await healthyWorkspace(
      'project',
      50000,
      false,
      () => 'true|web-oidc|running|Up (healthy)|127.0.0.1:50001->8080/tcp'
    ),
    false
  );
});

test('reset removes only inspected and detached volumes, and ordinary resume refuses partial storage', async () => {
  const project = workspaceProject('/checkout', 'unix:///d');
  const name = project + '_funding-db';
  const calls = [];
  let attached = true;
  const options = {
    project,
    initialized: true,
    preflight: true,
    readDocker(args) {
      if (args[1] === 'ls') return name;
      if (args[0] === 'ps') return attached ? 'associated-container' : '';
      return JSON.stringify({
        'com.docker.compose.project': project,
        'com.docker.compose.volume': 'funding-db',
        'org.openg7.admin-sandbox': 'true'
      });
    },
    run: async (...args) => calls.push(args)
  };
  await assert.rejects(
    prepareWorkspaceStorage(options),
    /storage is incomplete/
  );
  await assert.rejects(
    prepareWorkspaceStorage({ ...options, reset: true }),
    /still in use/
  );
  assert.deepEqual(calls, []);
  attached = false;
  await prepareWorkspaceStorage({ ...options, reset: true });
  assert.deepEqual(calls, [['docker', ['volume', 'rm', name]]]);
});
