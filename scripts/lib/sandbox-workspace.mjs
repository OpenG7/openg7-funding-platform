import { createHash, randomUUID } from 'node:crypto';
import { globSync, lstatSync, readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { assertSandboxCleanupLabels } from './admin-sandbox.mjs';

const digest = (input) => createHash('sha256').update(input).digest('hex');

/** Keep the selected ports bound through storage preparation, including a reset. */
export async function reserveWorkspacePorts(saved, reassign = false) {
  if (
    saved !== undefined &&
    (!Array.isArray(saved) ||
      saved.length !== 4 ||
      new Set(saved).size !== 4 ||
      saved.some(
        (p) =>
          !Number.isInteger(p) ||
          p < 1024 ||
          p > 65535 ||
          [3333, 3334].includes(p)
      ))
  ) {
    throw new Error('Invalid saved sandbox ports.');
  }
  const servers = [];
  const ports = Array(4);
  const release = () =>
    Promise.all(
      servers
        .splice(0)
        .map((server) => new Promise((done) => server.close(done)))
    );
  const bind = async (port) => {
    const server = createServer((socket) => socket.destroy());
    await new Promise((done, fail) => {
      server.once('error', fail);
      server.listen(port, '127.0.0.1', done);
    });
    servers.push(server);
    return server.address().port;
  };
  try {
    for (const [i, port] of (saved ?? []).entries()) {
      try {
        ports[i] = await bind(port);
      } catch (error) {
        if (!['EADDRINUSE', 'EACCES'].includes(error.code)) throw error;
        if (!reassign)
          throw new Error(
            'Sandbox port ' +
              port +
              ' is unavailable. Free it or use --reassign-ports.'
          );
      }
    }
    for (let i = 0; i < ports.length; i++) ports[i] ??= await bind(0);
    return { ports, release };
  } catch (error) {
    await release();
    throw error;
  }
}

export function workspaceProject(
  root,
  endpoint,
  preflightRoot,
  preflightCohere = false
) {
  if (preflightCohere && !preflightRoot)
    throw new Error('The Cohere workspace requires Preflight.');
  const scope = [root, endpoint, preflightRoot];
  if (preflightCohere) scope.push('cohere');
  const id = digest(JSON.stringify(scope)).slice(0, 32);
  return (
    'og7-acceptance-' +
    [
      id.slice(0, 8),
      id.slice(8, 12),
      id.slice(12, 16),
      id.slice(16, 20),
      id.slice(20)
    ].join('-')
  );
}

// Hash the actual build and runtime inputs, including unstaged, ignored and
// newly created sources. A checkout does not have to be a Git worktree.
function sourceTree(root, patterns) {
  const hash = createHash('sha256');
  const names = globSync(patterns, {
    cwd: root,
    exclude: [
      '**/node_modules',
      '**/dist',
      '**/.angular',
      '**/.git',
      '**/.local',
      '**/test-results',
      '**/.env*'
    ]
  });
  for (const name of [...new Set(names)].sort()) {
    const path = join(root, name);
    const stat = lstatSync(path);
    // Let BuildKit resolve unusual contexts; never cache them by a link name.
    if (stat.isSymbolicLink()) return randomUUID();
    if (stat.isFile())
      hash.update(
        JSON.stringify([name, stat.mode, digest(readFileSync(path))])
      );
  }
  return hash.digest('hex');
}

export function workspaceSources(root, preflightRoot, cohere) {
  const shared = [
    'tests/sandbox/*',
    'scripts/lib/admin-sandbox.mjs',
    'package.json',
    'apps/*/package.json',
    'packages/*/package.json',
    'yarn.lock',
    '.yarnrc.yml',
    'tsconfig.json',
    'tsconfig.build.json'
  ];
  const builds = {
    api: sourceTree(root, [
      ...shared,
      'apps/funding-api/src/**/*',
      'packages/funding-core/src/**/*',
      'packages/funding-models/src/**/*',
      'scripts/operations-*.mjs'
    ]),
    web: sourceTree(root, [
      ...shared,
      'angular.json',
      'apps/funding-web/**/*',
      'apps/funding-web/.postcssrc.json',
      'packages/**/*'
    ]),
    'stripe-stub': sourceTree(root, [
      'tests/stripe-stub/**/*',
      '.dockerignore'
    ]),
    ...(preflightRoot
      ? {
          'preflight-api': sourceTree(preflightRoot, [
            'Dockerfile',
            '.dockerignore',
            'Dockerfile.dockerignore',
            'package*.json',
            'tsconfig*.json',
            'apps/*/package.json',
            'apps/api/**/*',
            'apps/worker/**/*',
            'packages/**/*',
            'migrations/**/*',
            'scripts/**/*',
            'tests/**/*.ts',
            'infrastructure/production/**/*'
          ])
        }
      : {})
  };
  const runtime = sourceTree(root, [
    'docker-compose.acceptance*.yml',
    'docker-compose.sandbox*.yml',
    'scripts/**/*',
    'tests/identity/**/*',
    'tests/playwright/support/acceptance-preflight-identity.mjs',
    'tests/playwright/fixtures/e2e-fixtures.mjs',
    'apps/funding-api/migrations/**/*'
  ]);
  const scope = [builds, runtime];
  if (cohere) {
    // Track the stable source file, never the random temporary mount or its contents.
    const stat = lstatSync(cohere.keyFile, { bigint: true });
    const assistantEnv = lstatSync(join(root, '.env'), {
      bigint: true,
      throwIfNoEntry: false
    });
    scope.push([
      assistantEnv?.ctimeNs.toString(),
      cohere.keyFile,
      String(stat.ino),
      String(stat.ctimeNs),
      String(stat.mtimeNs),
      String(stat.size),
      cohere.model,
      cohere.inputPricePerMillion,
      cohere.outputPricePerMillion
    ]);
  }
  return { builds, fingerprint: digest(JSON.stringify(scope)) };
}

/** Collect only service state before teardown. Container logs can contain private data. */
export function sandboxStartupDiagnostic(
  readDocker,
  composeArgs,
  services,
  cohere
) {
  let rows;
  try {
    rows = readDocker([
      ...composeArgs,
      'ps',
      '--all',
      '--format',
      '{{.Service}}|{{.State}}|{{.Health}}|{{.ExitCode}}'
    ]);
  } catch {
    return ''; // Keep the original Compose failure if Docker is unavailable.
  }
  const failures = [];
  let workerExited = false;
  for (const row of rows.split(/\r?\n/)) {
    const [service, state, health, code] = row.split('|');
    if (!services.includes(service)) continue;
    if (state === 'exited' && /^\d+$/.test(code)) {
      failures.push(`${service} (exit ${code})`);
      if (service === 'preflight-worker') workerExited = true;
    } else if (health === 'unhealthy') failures.push(`${service} (unhealthy)`);
  }
  if (!failures.length) return '';
  const hint =
    cohere && workerExited
      ? ' Vérifiez que Preflight accepte COHERE_API_KEY_FILE et les tarifs facultatifs. Pour simuler sans Cohere, utilisez yarn 6 --preflight-mock.'
      : '';
  return `\nÉchec au démarrage de ${failures.join(', ')}.${hint}`;
}

export async function healthyWorkspace(project, port, preflight, readDocker) {
  if (!Number.isInteger(port) || port < 1024 || port > 65535) return false;
  const expected = new Set([
    'postgres',
    'api',
    'mailpit',
    'stripe-stub',
    'web-oidc',
    ...(preflight
      ? [
          'sandbox-stream',
          'postgres-preflight',
          'preflight-api',
          'preflight-worker',
          'preflight-identity',
          'preflight-connector'
        ]
      : [])
  ]);
  const rows = readDocker([
    'ps',
    '--all',
    '--filter',
    'label=com.docker.compose.project=' + project,
    '--format',
    '{{.Label "org.openg7.admin-sandbox"}}|{{.Label "com.docker.compose.service"}}|{{.State}}|{{.Status}}|{{.Ports}}'
  ]);
  for (const row of rows.split(/\r?\n/)) {
    const [owned, service, state, status, ports] = row.split('|');
    if (
      owned !== 'true' ||
      !expected.delete(service) ||
      state !== 'running' ||
      (service !== 'mailpit' && !status.includes('(healthy)')) ||
      (service === 'web-oidc' &&
        !ports.includes('127.0.0.1:' + port + '->8080/tcp'))
    )
      return false;
  }
  if (expected.size) return false;
  try {
    const response = await fetch(
      'http://127.0.0.1:' + port + '/api/admin/auth/config',
      { redirect: 'error', signal: AbortSignal.timeout(4000) }
    );
    return response.ok && (await response.json()).mode === 'oidc';
  } catch {
    return false;
  }
}

// Check by exact name, including a pre-existing volume carrying foreign labels.
export function workspaceVolumes(project, preflight, readDocker) {
  const names = readDocker(['volume', 'ls', '--format', '{{.Name}}']).split(
    /\r?\n/
  );
  const owned = [];
  for (const key of [
    'funding-db',
    'funding-files',
    ...(preflight ? ['preflight-db'] : [])
  ]) {
    const name = project + '_' + key;
    if (!names.includes(name)) continue;
    const labels = JSON.parse(
      readDocker(['volume', 'inspect', '--format', '{{json .Labels}}', name])
    );
    assertSandboxCleanupLabels(project, [labels]);
    if (labels['com.docker.compose.volume'] !== key)
      throw new Error('Unexpected sandbox volume ownership.');
    owned.push(name);
  }
  return owned;
}

export async function prepareWorkspaceStorage({
  project,
  preflight,
  reset,
  initialized,
  readDocker,
  run
}) {
  const volumes = workspaceVolumes(project, preflight, readDocker);
  if (reset) {
    for (const name of volumes) {
      if (readDocker(['ps', '--all', '--quiet', '--filter', 'volume=' + name]))
        throw new Error('The simulation volume is still in use: ' + name);
    }
    if (volumes.length) {
      console.log('Réinitialisation des volumes de simulation de ' + project);
      await run('docker', ['volume', 'rm', ...volumes]);
    }
  } else if (initialized && volumes.length !== (preflight ? 3 : 2)) {
    throw new Error(
      'Sandbox storage is incomplete. Inspect its volumes or explicitly use --reset.'
    );
  }
}
