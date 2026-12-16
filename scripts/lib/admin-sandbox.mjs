import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { delimiter, isAbsolute, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';

import {
  acceptanceEnvironment,
  prepareAcceptanceStack
} from './admin-acceptance.mjs';

export const sandboxLabel = 'org.openg7.admin-sandbox';
export const sandboxBrowserArgs = Object.freeze([
  '--config',
  'tests/playwright-sandbox.config.mjs',
  '--workers=1'
]);

/** A failed journal flush must not skip the explicitly requested disposable teardown. */
export async function finishSandboxSession({ stopRuntime, removeResources }) {
  const errors = [];
  for (const finish of [stopRuntime, removeResources]) {
    try {
      await finish();
    } catch (error) {
      errors.push(error);
    }
  }
  if (errors.length === 1) throw errors[0];
  if (errors.length)
    throw new AggregateError(errors, 'SANDBOX_SHUTDOWN_FAILED');
}

/** A terminal, closed pipe or explicit command shares the same idempotent shutdown. */
export function listenForSandboxStop(
  input,
  requestStop,
  { enabled = true } = {}
) {
  if (!enabled) return () => {};
  const lines = createInterface({
    input,
    terminal: false,
    crlfDelay: Infinity
  });
  let stopped = false;
  const stopOnce = () => {
    if (stopped) return;
    stopped = true;
    requestStop();
  };
  const stop = (line) => {
    if (line.trim().toLowerCase() === 'stop') stopOnce();
  };
  lines.on('line', stop);
  lines.once('close', stopOnce);
  lines.once('error', stopOnce);
  input.once('close', stopOnce);
  return () => {
    lines.off('line', stop);
    lines.off('close', stopOnce);
    lines.off('error', stopOnce);
    input.off('close', stopOnce);
    lines.close();
  };
}

/** Public presentation capability only; it contains no credential or financial fact. */
export function sandboxManifest({ preflight = false } = {}) {
  return {
    version: 1,
    enabled: true,
    stripeBasePath: '/__sandbox/stripe',
    ...(preflight ? { preflight: true } : {})
  };
}

/** Explicit local build context only; never selected by inherited environment. */
export async function sandboxPreflightRoot(requested) {
  if (typeof requested !== 'string' || !isAbsolute(requested))
    throw new Error('--preflight-root requires an absolute local checkout.');
  const root = resolve(requested);
  const manifest = JSON.parse(
    await readFile(join(root, 'package.json'), 'utf8')
  );
  if (manifest.name !== 'openg7-preflight')
    throw new Error('The selected checkout is not OpenG7 Preflight.');
  await readFile(join(root, 'Dockerfile'), 'utf8');
  return root;
}

function sandboxComposeFiles(root, preflight, persistent) {
  return [
    join(root, 'docker-compose.acceptance.yml'),
    ...(preflight
      ? [join(root, 'docker-compose.acceptance-preflight.yml')]
      : []),
    join(root, 'docker-compose.sandbox.yml'),
    ...(preflight ? [join(root, 'docker-compose.sandbox-preflight.yml')] : []),
    ...(persistent ? [join(root, 'docker-compose.sandbox-storage.yml')] : []),
    ...(persistent && preflight
      ? [join(root, 'docker-compose.sandbox-preflight-storage.yml')]
      : [])
  ];
}

/** Reuse the sanitized acceptance environment, never a local application's .env. */
export function sandboxEnvironment(options) {
  const { manifestFile, nginxFile, preflightRoot, persistent, ...acceptance } =
    options;
  if (preflightRoot !== undefined && !isAbsolute(preflightRoot))
    throw new Error('Preflight checkout must be absolute.');
  if (
    ![manifestFile, nginxFile].every(
      (path) => typeof path === 'string' && isAbsolute(path)
    )
  )
    throw new Error('Sandbox configuration files must be absolute.');
  const env = acceptanceEnvironment(acceptance);
  return {
    ...env,
    DOCKER_BUILDKIT: '1',
    COMPOSE_FILE: sandboxComposeFiles(
      acceptance.root,
      !!preflightRoot,
      persistent
    ).join(delimiter),
    ...(preflightRoot
      ? {
          ACCEPTANCE_PREFLIGHT_ROOT: preflightRoot,
          OPENG7_PREFLIGHT_ACCEPTANCE: '1'
        }
      : {}),
    COMPOSE_PATH_SEPARATOR: delimiter,
    SANDBOX_MANIFEST_FILE: manifestFile,
    SANDBOX_NGINX_FILE: nginxFile,
    SANDBOX_PUBLIC_BASE_URL: env.MODERATION_WEB_BASE_URL,
    PLAYWRIGHT_BASE_URL: env.MODERATION_WEB_BASE_URL,
    FUNDING_ADMIN_TOKEN: randomBytes(32).toString('base64url'),
    FUNDING_ADMIN_SESSION_SECRET: randomBytes(32).toString('base64url')
  };
}

/** Use only the selected local Docker context's built-in builder, never a saved remote builder. */
export function assertSandboxBuilder(description, { name, endpoint }) {
  const actualName = /^Name:\s*([^\r\n]+)/m.exec(description)?.[1].trim();
  const driver = /^Driver:\s*([^\r\n]+)/m.exec(description)?.[1].trim();
  const endpoints = [...description.matchAll(/^Endpoint:\s*([^\r\n]+)/gm)].map(
    (match) => match[1].trim()
  );
  if (
    actualName !== name ||
    driver !== 'docker' ||
    endpoints.length !== 1 ||
    ![name, endpoint].includes(endpoints[0])
  )
    throw new Error(
      'Sandbox builds require the selected local Docker context built-in Buildx builder.'
    );
}

/** Build-only inputs: no Compose interpolation, .env, runtime credentials or shared image tags. */
export function sandboxBuildDefinition({ root, project, preflightRoot }) {
  if (!isAbsolute(root) || !/^og7-acceptance-[a-f0-9-]+$/.test(project))
    throw new Error('Invalid sandbox build scope.');
  if (preflightRoot !== undefined && !isAbsolute(preflightRoot))
    throw new Error('Preflight build context must be absolute.');
  const target = {
    api: {
      context: root,
      dockerfile: 'tests/sandbox/Dockerfile',
      target: 'api',
      tags: [project + '-api']
    },
    web: {
      context: root,
      dockerfile: 'tests/sandbox/Dockerfile',
      target: 'web',
      tags: [project + '-web']
    },
    'stripe-stub': {
      context: root,
      dockerfile: 'tests/stripe-stub/Dockerfile',
      tags: [project + '-stripe-stub']
    },
    ...(preflightRoot
      ? {
          'preflight-api': {
            context: preflightRoot,
            dockerfile: 'Dockerfile',
            tags: [project + '-preflight']
          }
        }
      : {})
  };
  return { group: { default: { targets: Object.keys(target) } }, target };
}

/** Freeze explicit Compose targets, including during teardown after an interruption. */
export function sandboxComposeArgs({
  root,
  project,
  envFile,
  preflight = false,
  persistent = false
}) {
  if (!/^og7-acceptance-[a-f0-9-]+$/.test(project))
    throw new Error('Invalid sandbox project.');
  if (![root, envFile].every(isAbsolute))
    throw new Error('Sandbox Compose paths must be absolute.');
  return [
    'compose',
    '--project-name',
    project,
    '--env-file',
    envFile,
    ...sandboxComposeFiles(root, preflight, persistent).flatMap((file) => [
      '--file',
      file
    ])
  ];
}

/** The proxy stays on the sandbox origin; no browser CORS exception is needed. */
export function sandboxNginxConfiguration(source, { oidc = false } = {}) {
  if (
    !source.includes('proxy_pass http://api:3333;') ||
    !source.includes('  location = /health {')
  )
    throw new Error('Missing sandbox proxy insertion point.');
  const proxy = `  location = /openg7-sandbox.json {
    default_type application/json;
    add_header Cache-Control "no-store" always;
    add_header X-Content-Type-Options "nosniff" always;
    try_files /openg7-sandbox.json =404;
  }

  location = /__sandbox/stripe { return 308 /__sandbox/stripe/; }
  location ^~ /__sandbox/stripe/ {
    access_log off;
    proxy_http_version 1.1;
    proxy_set_header Host $http_host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_pass http://stripe-stub:4242/;
    add_header Cache-Control "no-store" always;
    add_header X-Content-Type-Options "nosniff" always;
  }

`;
  const configured = oidc
    ? source.replaceAll(
        'proxy_pass http://api:3333;',
        'proxy_pass http://api:3334;'
      )
    : source;
  return configured.replace(
    '  location = /health {',
    proxy + '  location = /health {'
  );
}

/** Every discovered resource must belong to this disposable project and sandbox. */
export function assertSandboxCleanupLabels(project, labels) {
  if (!/^og7-acceptance-[a-f0-9-]+$/.test(project))
    throw new Error('Invalid sandbox cleanup project.');
  if (
    !Array.isArray(labels) ||
    labels.some(
      (resource) =>
        resource?.['com.docker.compose.project'] !== project ||
        resource?.[sandboxLabel] !== 'true'
    )
  )
    throw new Error('Refusing cleanup of resources outside this sandbox.');
}

/** Inspect every container and network before the single project-scoped mutation. */
export async function cleanupSandboxResources({ project, readDocker, run }) {
  assertSandboxCleanupLabels(project, []);
  for (const kind of ['container', 'network']) {
    const list = kind === 'container' ? ['ps', '--all'] : ['network', 'ls'];
    const ids = readDocker([
      ...list,
      '--quiet',
      '--filter',
      `label=com.docker.compose.project=${project}`
    ])
      .split(/\s+/)
      .filter(Boolean);
    if (!ids.length) continue;
    if (ids.some((id) => !/^[a-f0-9]{12,64}$/.test(id)))
      throw new Error('Invalid sandbox resource identifier.');
    const format =
      kind === 'container' ? '{{json .Config.Labels}}' : '{{json .Labels}}';
    const labels = readDocker([
      'inspect',
      '--type',
      kind,
      '--format',
      format,
      ...ids
    ])
      .split(/\r?\n/)
      .map((line) => JSON.parse(line));
    assertSandboxCleanupLabels(project, labels);
  }
  await run('docker', ['compose', 'down', '--remove-orphans']);
  for (const list of [
    ['ps', '--all'],
    ['network', 'ls']
  ]) {
    if (
      readDocker([
        ...list,
        '--quiet',
        '--filter',
        `label=com.docker.compose.project=${project}`
      ]).trim()
    )
      throw new Error(
        'Sandbox cleanup left resources; its session must be retained for recovery.'
      );
  }
}

/** Interactive lifetime: no browser runner or financial fixture seed is invoked. */
export async function sandboxStages({
  run,
  build,
  node,
  ready,
  waitForStop,
  cleanup,
  verify = false,
  preflight = false,
  cli,
  diagnostics = async () => {}
}) {
  try {
    if (verify && (typeof cli !== 'string' || !cli))
      throw new Error('Missing sandbox browser runner.');
    await prepareAcceptanceStack({
      run,
      build,
      node,
      seed: false,
      buildServices: [
        'api',
        'web',
        'stripe-stub',
        ...(preflight ? ['preflight-api'] : [])
      ],
      services: [
        'api',
        'mailpit',
        'stripe-stub',
        'web-oidc',
        ...(preflight
          ? [
              'preflight-api',
              'preflight-worker',
              'preflight-connector',
              'preflight-identity',
              'postgres-preflight'
            ]
          : [])
      ]
    });
    if (preflight)
      await run('docker', [
        'compose',
        'exec',
        '-T',
        'api',
        'node',
        '-e',
        "(async()=>{const health=await Promise.all([fetch('http://127.0.0.1:3400/health/ready'),fetch('http://127.0.0.1:3401/health')]);if(health.some(r=>!r.ok))throw Error();const {loadPreflightConfig}=await import('./dist/apps/funding-api/src/preflight/config.js');const {PreflightClient}=await import('./dist/apps/funding-api/src/preflight/client.js');await new PreflightClient(loadPreflightConfig()).listProposals(1,1);const r=await fetch(new URL('/runtime',process.env.PREFLIGHT_RUNTIME_AGENT_URL),{headers:{authorization:'Bearer '+process.env.PREFLIGHT_RUNTIME_AGENT_TOKEN},signal:AbortSignal.timeout(10000)});const s=await r.json();if(!r.ok||s.target!=='preflight'||s.environment!=='development'||s.state!=='running')throw Error();})().catch(()=>process.exit(1))"
      ]);
    await ready();
    if (verify) await run(node, [cli, 'test', ...sandboxBrowserArgs]);
    else await waitForStop();
  } catch (error) {
    await diagnostics().catch(() => {});
    throw error;
  } finally {
    await cleanup();
  }
}
