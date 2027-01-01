import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, writeFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { PassThrough } from 'node:stream';
import test from 'node:test';
import { promisify } from 'node:util';

import {
  assertSandboxCleanupLabels,
  assertSandboxBuilder,
  sandboxBuildDefinition,
  cleanupSandboxResources,
  finishSandboxSession,
  listenForSandboxStop,
  sandboxAssistantEnvironment,
  sandboxComposeArgs,
  sandboxCohereKeyFile,
  sandboxEnvironment,
  sandboxLabel,
  sandboxManifest,
  sandboxPreflightProfile,
  sandboxPreflightRoot,
  sandboxNginxConfiguration,
  sandboxStages,
  withSandboxCohereKey
} from '../scripts/lib/admin-sandbox.mjs';

const root = resolve('.');

test('sandbox selects only explicitly enabled Funding Cohere settings', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'sandbox-assistant-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const file = join(directory, '.env');
  assert.deepEqual(await sandboxAssistantEnvironment(directory), {});
  const settings =
    'ADMIN_AI_PROVIDER=cohere\nADMIN_AI_MODEL=fixture\nADMIN_AI_API_KEY=test-only\nOTHER_PRIVATE=omit';
  await writeFile(file, settings);
  assert.deepEqual(await sandboxAssistantEnvironment(directory), {});
  await writeFile(file, 'ADMIN_AI_ASSISTANT_ENABLED=true\n' + settings);
  assert.deepEqual(await sandboxAssistantEnvironment(directory), {
    ADMIN_AI_ASSISTANT_ENABLED: 'true',
    ADMIN_AI_PROVIDER: 'cohere',
    ADMIN_AI_MODEL: 'fixture',
    ADMIN_AI_API_KEY: 'test-only'
  });
});

test('sandbox teardown runs after a runtime shutdown error and preserves that failure', async () => {
  const calls = [];
  const journalError = new Error('Synthetic journal write failure');
  await assert.rejects(
    finishSandboxSession({
      stopRuntime: async () => {
        calls.push('stop');
        throw journalError;
      },
      removeResources: async () => {
        calls.push('remove');
      }
    }),
    (error) => error === journalError
  );
  assert.deepEqual(calls, ['stop', 'remove']);
});

test('sandbox teardown reports both failures without masking the runtime error', async () => {
  const journalError = new Error('Synthetic journal write failure');
  const cleanupError = new Error('Synthetic teardown failure');
  await assert.rejects(
    finishSandboxSession({
      stopRuntime: async () => {
        throw journalError;
      },
      removeResources: async () => {
        throw cleanupError;
      }
    }),
    (error) =>
      error instanceof AggregateError &&
      error.errors[0] === journalError &&
      error.errors[1] === cleanupError
  );
});
const project = 'og7-acceptance-a1b2-c3d4';
const temporary = join(root, 'synthetic-sandbox');
const options = () => ({
  parent: {
    PATH: 'synthetic-toolchain',
    DATABASE_URL: 'forbidden-database',
    COMPOSE_FILE: 'forbidden.yml',
    COMPOSE_PROJECT_NAME: 'production',
    FUNDING_ADMIN_TOKEN: 'forbidden-secret',
    FUNDING_ADMIN_SESSION_SECRET: 'forbidden-secret',
    PREFLIGHT_RUNTIME_AGENT_URL: 'https://forbidden-agent.example.test',
    PREFLIGHT_RUNTIME_AGENT_TOKEN: 'forbidden-secret',
    SANDBOX_PREFLIGHT_RUNTIME_URL: 'https://forbidden-agent.example.test',
    SANDBOX_PREFLIGHT_RUNTIME_TOKEN: 'forbidden-secret',
    STRIPE_SECRET_KEY: 'sk_live_forbidden',
    STRIPE_API_HOST: 'api.stripe.com',
    SMTP_HOST: 'forbidden-smtp',
    SOCIAL_PUBLICATION_MODE: 'live',
    SANDBOX_PUBLIC_BASE_URL: 'https://forbidden.example.test'
  },
  root,
  project,
  envFile: join(temporary, 'empty.env'),
  webPort: 48080,
  stripePort: 44242,
  moderationWebPort: 48081,
  oidcProviderPort: 48082,
  moderationNginxFile: join(temporary, 'nginx-oidc.conf'),
  manifestFile: join(temporary, 'openg7-sandbox.json'),
  nginxFile: join(temporary, 'nginx.conf')
});

test('verification leaves stdin free for its browser runner instead of attaching a competing pipe reader', () => {
  const input = new PassThrough();
  let stops = 0;
  const detach = listenForSandboxStop(
    input,
    () => {
      stops++;
    },
    { enabled: false }
  );
  try {
    assert.equal(input.listenerCount('data'), 0);
    input.write('stop\n');
    assert.equal(stops, 0);
    assert.equal(input.read().toString(), 'stop\n');
    detach();
  } finally {
    input.destroy();
  }
});

test('sandbox caches cannot inherit a remote builder or disable BuildKit', () => {
  const input = options();
  Object.assign(input.parent, {
    ProgramData: 'C:/ProgramData',
    ProgramFiles: 'C:/Program Files',
    BUILDX_BUILDER: 'remote-builder',
    DOCKER_BUILDKIT: '0',
    COMPOSE_BAKE: 'false'
  });
  const env = sandboxEnvironment(input);
  assert.equal(env.ProgramData, input.parent.ProgramData);
  assert.equal(env.ProgramFiles, input.parent.ProgramFiles);
  assert.equal(env.BUILDX_BUILDER, undefined);
  assert.equal(env.DOCKER_BUILDKIT, '1');
  assert.equal(env.COMPOSE_BAKE, undefined);
  const local = {
    name: 'desktop-linux',
    endpoint: 'npipe:////./pipe/docker_engine'
  };
  const description =
    'Name: desktop-linux\nDriver: docker\nNodes:\nName: desktop-linux\nEndpoint: desktop-linux\n';
  assert.doesNotThrow(() => assertSandboxBuilder(description, local));
  assert.doesNotThrow(() =>
    assertSandboxBuilder(
      description.replace(
        'Endpoint: desktop-linux',
        'Endpoint: ' + local.endpoint
      ),
      local
    )
  );
  for (const invalid of [
    '',
    description.replace('Name: desktop-linux', 'Name: remote-builder'),
    description.replace('Driver: docker', 'Driver: remote'),
    description.replace('Driver: docker', 'Driver: docker-container'),
    description.replace(
      'Endpoint: desktop-linux',
      'Endpoint: ssh://external.example.test'
    ),
    description + 'Endpoint: desktop-linux\n'
  ])
    assert.throws(
      () => assertSandboxBuilder(invalid, local),
      /built-in Buildx/
    );
});

test('sandbox builds only its required images while always migrating a fresh unseeded DB', async () => {
  for (const preflight of [false, true]) {
    const calls = [];
    await sandboxStages({
      preflight,
      run: async (command, args) => calls.push([command, ...args]),
      node: 'node',
      ready: async () => {},
      waitForStop: async () => {},
      cleanup: async () => {}
    });
    const build = calls.findIndex((call) => call[2] === 'build');
    assert.deepEqual(calls[build], [
      'docker',
      'compose',
      'build',
      'api',
      'web',
      'stripe-stub',
      ...(preflight ? ['preflight-api'] : [])
    ]);
    assert.ok(
      calls.findIndex((call) => call.includes('scripts/db-migrate.mjs')) > build
    );
    assert.equal(
      calls.some((call) => call.includes('scripts/e2e-seed.mjs')),
      false
    );
  }
});

test('the Bake graph has only explicit checkout inputs and project-owned image tags', () => {
  for (const preflightRoot of [undefined, join(root, 'synthetic-preflight')]) {
    const graph = sandboxBuildDefinition({ ...options(), preflightRoot });
    const names = [
      'api',
      'web',
      'stripe-stub',
      ...(preflightRoot ? ['preflight-api'] : [])
    ];
    assert.deepEqual(graph.group.default.targets, names);
    for (const name of names) {
      const target = graph.target[name];
      assert.equal(
        target.context,
        name === 'preflight-api' ? preflightRoot : root
      );
      assert.deepEqual(target.tags, [
        project + '-' + (name === 'preflight-api' ? 'preflight' : name)
      ]);
      assert.deepEqual(target.labels, {
        'org.openg7.admin-sandbox.project': project
      });
      assert.deepEqual(
        Object.keys(target).sort(),
        [
          'context',
          'dockerfile',
          'labels',
          'tags',
          ...(['api', 'web'].includes(name) ? ['target'] : [])
        ].sort()
      );
    }
    assert.doesNotMatch(
      JSON.stringify(graph),
      /forbidden|SECRET|DATABASE_URL|\.env/
    );
  }
  for (const invalid of [
    { root: '.', project },
    { root, project: 'production' },
    { root, project, preflightRoot: '../preflight' }
  ])
    assert.throws(() => sandboxBuildDefinition(invalid));
});

test('custom sandbox builds load images before startup and Compose never implicitly rebuilds them', async () => {
  const calls = [];
  await sandboxStages({
    preflight: true,
    run: async (command, args) => calls.push([command, ...args]),
    build: async (services) => calls.push(['bake', ...services]),
    node: 'node',
    ready: async () => {},
    waitForStop: async () => {},
    cleanup: async () => {}
  });
  assert.deepEqual(calls[0], ['docker', 'compose', 'config', '--quiet']);
  assert.deepEqual(calls[1], [
    'bake',
    'api',
    'web',
    'stripe-stub',
    'preflight-api'
  ]);
  for (const call of calls.filter((entry) => entry[2] === 'up'))
    assert.ok(call.includes('--no-build'));
  assert.equal(
    calls.some((call) => call[2] === 'build'),
    false
  );
  let cleaned = false;
  const refused = [];
  await assert.rejects(
    sandboxStages({
      run: async (command, args) => refused.push([command, ...args]),
      build: async () => {
        throw new Error('Synthetic builder failure');
      },
      node: 'node',
      ready: async () => {
        throw new Error('Unexpected readiness');
      },
      waitForStop: async () => {},
      cleanup: async () => {
        cleaned = true;
      }
    }),
    /Synthetic builder failure/
  );
  assert.equal(cleaned, true);
  assert.equal(
    refused.some((call) => call.includes('scripts/db-migrate.mjs')),
    false
  );
});

test('optional Preflight stays in the same explicit disposable project with sanitized environment', async () => {
  const preflightRoot = join(root, 'synthetic-preflight');
  const input = options();
  input.parent.ACCEPTANCE_PREFLIGHT_ROOT = 'forbidden-context';
  input.parent.OPENG7_PREFLIGHT_ACCEPTANCE = '1';
  assert.equal(sandboxEnvironment(input).ACCEPTANCE_PREFLIGHT_ROOT, undefined);
  assert.equal(
    sandboxEnvironment(input).OPENG7_PREFLIGHT_ACCEPTANCE,
    undefined
  );
  const env = sandboxEnvironment({ ...input, preflightRoot });
  const files = [
    'acceptance',
    'acceptance-preflight',
    'sandbox',
    'sandbox-preflight'
  ].map((name) => join(root, `docker-compose.${name}.yml`));
  assert.equal(env.COMPOSE_FILE, files.join(delimiter));
  assert.equal(env.ACCEPTANCE_PREFLIGHT_ROOT, preflightRoot);
  assert.equal(env.OPENG7_PREFLIGHT_ACCEPTANCE, '1');
  const args = sandboxComposeArgs({ ...input, preflight: true });
  assert.deepEqual(
    args.filter((_, index) => args[index - 1] === '--file'),
    files
  );
  assert.deepEqual(sandboxManifest({ preflight: true }), {
    ...sandboxManifest(),
    preflight: true
  });
  const cohereKeyFile = join(tmpdir(), 'synthetic-cohere-key');
  assert.deepEqual(
    sandboxManifest({ preflight: true, preflightCohere: true, cohereKeyFile }),
    {
      ...sandboxManifest({ preflight: true }),
      preflightProvider: 'cohere'
    }
  );
  const cohereEnv = sandboxEnvironment({
    ...input,
    preflightRoot,
    preflightCohere: true,
    cohereKeyFile,
    cohereModel: 'fixture-model',
    cohereInputPricePerMillion: 0.2
  });
  const cohereFiles = [
    ...files,
    join(root, 'docker-compose.sandbox-preflight-cohere.yml')
  ];
  assert.equal(cohereEnv.COMPOSE_FILE, cohereFiles.join(delimiter));
  assert.equal(cohereEnv.SANDBOX_PREFLIGHT_COHERE_KEY_FILE, cohereKeyFile);
  assert.equal(cohereEnv.SANDBOX_PREFLIGHT_COHERE_MODEL, 'fixture-model');
  assert.equal(
    cohereEnv.SANDBOX_PREFLIGHT_COHERE_INPUT_PRICE_PER_MILLION,
    '0.2'
  );
  assert.equal(cohereEnv.COHERE_API_KEY, undefined);
  const cohereArgs = sandboxComposeArgs({
    ...input,
    preflight: true,
    preflightCohere: true
  });
  assert.deepEqual(
    cohereArgs.filter((_, index) => cohereArgs[index - 1] === '--file'),
    cohereFiles
  );
  const overlay = await readFile(
    join(root, 'docker-compose.sandbox-preflight.yml'),
    'utf8'
  );
  for (const service of [
    'postgres-preflight',
    'preflight-identity',
    'preflight-api',
    'preflight-worker'
  ])
    assert.match(
      overlay,
      new RegExp(`${service}:\\s+labels:\\s+org.openg7.admin-sandbox: 'true'`)
    );
});

test('yarn 6 selects Cohere for interactive work and isolates verification, cleanup and mock', async () => {
  const manifest = JSON.parse(
    await readFile(join(root, 'package.json'), 'utf8')
  );
  assert.equal(manifest.scripts['6:reset'], 'yarn 6 --reset');
  const command = manifest.scripts['6'].split(' ');
  assert.deepEqual(command.slice(0, 7), [
    'node',
    'scripts/docker-ready.mjs',
    '--',
    'node',
    'scripts/admin-sandbox.mjs',
    '--preflight-root',
    '../openg7-preflight'
  ]);
  const args = command.slice(7);
  const file = join(tmpdir(), 'synthetic key');
  const env = { SANDBOX_PREFLIGHT_COHERE_KEY_FILE: file };
  assert.deepEqual(sandboxPreflightProfile(args, undefined, env), {
    preflightCohere: true,
    cohereKeyFileRequested: file
  });
  const override = join(tmpdir(), 'override');
  assert.equal(
    sandboxPreflightProfile(args, override, env).cohereKeyFileRequested,
    override
  );
  for (const flags of [
    [],
    ...[
      '--verify',
      '--cleanup-only',
      '--cleanup-stopped',
      '--preflight-mock'
    ].map((flag) => [...args, flag])
  ]) {
    assert.deepEqual(sandboxPreflightProfile(flags, undefined, env), {
      preflightCohere: false,
      cohereKeyFileRequested: undefined
    });
  }
  assert.throws(
    () => sandboxPreflightProfile([...args, '--verify'], file, env),
    /requires the Cohere profile/
  );
  assert.throws(
    () =>
      sandboxPreflightProfile(['--preflight-cohere', '--verify'], file, env),
    /cannot use/
  );
});

test('yarn 6 mounts only the Preflight key and removes it after success, reuse or failure', async (t) => {
  const preflightRoot = await mkdtemp(join(tmpdir(), 'og7-preflight-env-'));
  t.after(() => rm(preflightRoot, { recursive: true, force: true }));
  const source = join(preflightRoot, '.env');
  const content =
    '\uFEFFOTHER_PRIVATE_SETTING=unrelated\r\nexport COHERE_API_KEY = "synthetic-only" # comment\r\nMODEL=ignored\r\n';
  await writeFile(source, content);
  const originalKey = process.env.COHERE_API_KEY;
  const run = (launch) =>
    withSandboxCohereKey(
      { root, preflightRoot, preflightCohere: true },
      launch
    );
  let first;
  let second;
  await run(async ({ cohereKeyFile, cohereSourceFile }) => {
    first = cohereKeyFile;
    assert.equal(cohereSourceFile, source);
    assert.notEqual(first, source);
    assert.equal(await readFile(first, 'utf8'), 'synthetic-only');
    if (process.platform !== 'win32')
      assert.equal((await stat(first)).mode & 0o777, 0o600);
    assert.ok(process.env.COHERE_API_KEY === originalKey);
    const env = sandboxEnvironment({
      ...options(),
      preflightRoot,
      preflightCohere: true,
      cohereKeyFile
    });
    assert.equal(env.SANDBOX_PREFLIGHT_COHERE_KEY_FILE, first);
    assert.equal(env.COHERE_API_KEY, undefined);
    assert.doesNotMatch(JSON.stringify(env), /synthetic-only|unrelated/);
    await assert.rejects(
      run(async (other) => {
        second = other.cohereKeyFile;
        assert.notEqual(second, first);
        assert.equal(other.cohereSourceFile, source);
        throw new Error('fixture launch failure');
      }),
      /fixture launch failure/
    );
    await assert.rejects(stat(second), { code: 'ENOENT' });
    assert.equal(await readFile(first, 'utf8'), 'synthetic-only');
  });
  await assert.rejects(stat(first), { code: 'ENOENT' });
  assert.equal(await readFile(source, 'utf8'), content);
});

test('sandbox keeps explicit key files, ignores dotenv in mock and rejects invalid fallback values', async (t) => {
  const preflightRoot = await mkdtemp(join(tmpdir(), 'og7-preflight-source-'));
  const privateDir = await mkdtemp(join(tmpdir(), 'og7-override-'));
  t.after(() =>
    Promise.all(
      [preflightRoot, privateDir].map((dir) =>
        rm(dir, { recursive: true, force: true })
      )
    )
  );
  const config = { root, preflightRoot, preflightCohere: true };
  const file = join(privateDir, 'override.key');
  await writeFile(file, 'explicit-fixture', { mode: 0o600 });
  await writeFile(
    join(preflightRoot, '.env'),
    'COHERE_API_KEY=synthetic-fallback'
  );
  await withSandboxCohereKey(
    { ...config, cohereKeyFileRequested: file },
    async ({ cohereKeyFile }) => {
      assert.equal(await readFile(cohereKeyFile, 'utf8'), 'explicit-fixture');
    }
  );
  assert.equal(await readFile(file, 'utf8'), 'explicit-fixture');
  await assert.rejects(
    withSandboxCohereKey(
      { ...config, cohereKeyFileRequested: join(privateDir, 'missing') },
      assert.fail
    ),
    /unavailable/
  );
  for (const value of [
    '',
    '"  "',
    '${MISSING}',
    '"private-canary\nsecond-line"'
  ]) {
    await writeFile(
      join(preflightRoot, '.env'),
      'COHERE_API_KEY=' + value + '\nUNRELATED=private-canary'
    );
    await assert.rejects(withSandboxCohereKey(config, assert.fail), (error) => {
      assert.match(error.message, /COHERE_API_KEY/);
      assert.doesNotMatch(error.message, /private-canary/);
      return true;
    });
  }
  await withSandboxCohereKey(
    { ...config, preflightCohere: false },
    (credential) => assert.deepEqual(credential, {})
  );
});

test('yarn 6 refuses a missing key before Docker without reading raw credentials', async (t) => {
  const checkout = await mkdtemp(join(tmpdir(), 'og7-synthetic-preflight-'));
  t.after(() => rm(checkout, { recursive: true, force: true }));
  await writeFile(
    join(checkout, 'package.json'),
    JSON.stringify({ name: 'openg7-preflight' })
  );
  await writeFile(join(checkout, 'Dockerfile'), 'FROM scratch');
  await assert.rejects(
    promisify(execFile)(
      process.execPath,
      [
        'scripts/admin-sandbox.mjs',
        '--preflight-root',
        checkout,
        '--preflight-cohere-default'
      ],
      {
        cwd: root,
        windowsHide: true,
        env: { COHERE_API_KEY: 'synthetic-not-a-file', PATH: '' }
      }
    ),
    (error) => {
      assert.equal(error.code, 1);
      assert.match(error.stderr, /SANDBOX_PREFLIGHT_COHERE_KEY_FILE/);
      assert.match(error.stderr, /--preflight-mock/);
      assert.doesNotMatch(error.stderr, /synthetic-not-a-file/);
      return true;
    }
  );
});

test('Cohere key files must be local regular files outside both checkouts', async (t) => {
  const fundingCheckout = await mkdtemp(
    join(tmpdir(), 'og7-funding-key-test-')
  );
  const preflightCheckout = await mkdtemp(
    join(tmpdir(), 'og7-preflight-key-test-')
  );
  const privateDirectory = await mkdtemp(
    join(tmpdir(), 'og7-private-key-test-')
  );
  t.after(async () => {
    await Promise.all([
      rm(fundingCheckout, { recursive: true, force: true }),
      rm(preflightCheckout, { recursive: true, force: true }),
      rm(privateDirectory, { recursive: true, force: true })
    ]);
  });
  const keyFile = join(privateDirectory, 'cohere.key');
  const checkoutKey = join(fundingCheckout, 'cohere.key');
  await writeFile(keyFile, 'synthetic-key', { mode: 0o600 });
  await writeFile(checkoutKey, 'synthetic-key', { mode: 0o600 });
  assert.equal(
    await sandboxCohereKeyFile(keyFile, {
      root: fundingCheckout,
      preflightRoot: preflightCheckout
    }),
    keyFile
  );
  await assert.rejects(
    sandboxCohereKeyFile(checkoutKey, {
      root: fundingCheckout,
      preflightRoot: preflightCheckout
    }),
    /outside both source checkouts/
  );
  await assert.rejects(
    sandboxCohereKeyFile('relative-key', {
      root: fundingCheckout,
      preflightRoot: preflightCheckout
    }),
    /absolute/
  );
});

test('Preflight checkout is explicitly validated before any Docker operation', async () => {
  await assert.rejects(sandboxPreflightRoot('relative-path'), /absolute/);
  await assert.rejects(sandboxPreflightRoot(''), /absolute/);
  const checkout = await mkdtemp(
    join(tmpdir(), 'og7-sandbox-preflight-validation-')
  );
  try {
    await writeFile(
      join(checkout, 'package.json'),
      JSON.stringify({ name: 'foreign-project' })
    );
    await assert.rejects(
      sandboxPreflightRoot(checkout),
      /not OpenG7 Preflight/
    );
    await writeFile(
      join(checkout, 'package.json'),
      JSON.stringify({ name: 'openg7-preflight' })
    );
    await assert.rejects(sandboxPreflightRoot(checkout), /ENOENT/);
    await writeFile(join(checkout, 'Dockerfile'), 'FROM scratch\n');
    assert.equal(await sandboxPreflightRoot(checkout), checkout);
  } finally {
    // mkdtemp returns this exact owned directory, never a supplied checkout.
    assert.ok(
      checkout.startsWith(join(tmpdir(), 'og7-sandbox-preflight-validation-'))
    );
    await rm(checkout, { recursive: true, force: true });
  }
});

test('optional Preflight readiness is checked before exposing the sandbox, with cleanup on failure', async () => {
  const calls = [];
  let ready = false;
  let cleaned = false;
  await assert.rejects(
    sandboxStages({
      node: 'node',
      preflight: true,
      run: async (command, args) => {
        calls.push([command, ...args]);
        if (args.includes('-e'))
          throw new Error('Synthetic Preflight unavailable');
      },
      ready: async () => {
        ready = true;
      },
      waitForStop: async () => {},
      cleanup: async () => {
        cleaned = true;
      }
    }),
    /Synthetic Preflight unavailable/
  );
  assert.equal(ready, false);
  assert.equal(cleaned, true);
  const startup = calls.find((call) => call.includes('preflight-worker'));
  assert.ok(startup.includes('preflight-api'));
  assert.ok(startup.includes('postgres-preflight'));
  assert.ok(!calls.some((call) => call.includes('scripts/e2e-seed.mjs')));
});

test('interactive sandbox ignores inherited applications and credentials and generates private local secrets', () => {
  const env = sandboxEnvironment(options());
  const another = sandboxEnvironment(options());
  assert.equal(env.PATH, 'synthetic-toolchain');
  for (const key of [
    'PREFLIGHT_RUNTIME_AGENT_URL',
    'PREFLIGHT_RUNTIME_AGENT_TOKEN',
    'SANDBOX_PREFLIGHT_RUNTIME_URL',
    'SANDBOX_PREFLIGHT_RUNTIME_TOKEN'
  ])
    assert.equal(env[key], undefined);
  assert.equal(env.COMPOSE_PROJECT_NAME, project);
  assert.equal(
    env.COMPOSE_FILE,
    [
      join(root, 'docker-compose.acceptance.yml'),
      join(root, 'docker-compose.sandbox.yml')
    ].join(delimiter)
  );
  assert.equal(env.COMPOSE_ENV_FILES, options().envFile);
  assert.equal(env.COMPOSE_DISABLE_ENV_FILE, 'true');
  assert.equal(env.OPENG7_E2E_ENV_FILE, options().envFile);
  assert.equal(env.OPENG7_E2E_ISOLATED, '1');
  assert.equal(env.SANDBOX_PUBLIC_BASE_URL, 'http://127.0.0.1:48081');
  assert.equal(env.PLAYWRIGHT_BASE_URL, env.SANDBOX_PUBLIC_BASE_URL);
  assert.equal(env.MODERATION_WEB_BASE_URL, env.SANDBOX_PUBLIC_BASE_URL);
  assert.equal(env.DATABASE_URL, undefined);
  assert.equal(env.SMTP_HOST, undefined);
  assert.equal(env.SOCIAL_PUBLICATION_MODE, undefined);
  assert.ok(env.FUNDING_ADMIN_TOKEN.length >= 32);
  assert.ok(env.FUNDING_ADMIN_SESSION_SECRET.length >= 32);
  assert.notEqual(env.FUNDING_ADMIN_TOKEN, env.FUNDING_ADMIN_SESSION_SECRET);
  assert.notEqual(env.FUNDING_ADMIN_TOKEN, another.FUNDING_ADMIN_TOKEN);
  assert.notEqual(
    env.FUNDING_ADMIN_SESSION_SECRET,
    another.FUNDING_ADMIN_SESSION_SECRET
  );
  assert.match(env.STRIPE_SECRET_KEY, /^sk_test_/);
  assert.equal(
    Object.values(env).some((value) => /forbidden|sk_live_/.test(value)),
    false
  );
});

test('sandbox environment refuses foreign projects, malformed paths and overlapping ports', () => {
  for (const changes of [
    { project: 'production' },
    { project: '../og7-acceptance-a1' },
    { manifestFile: 'relative.json' },
    { nginxFile: undefined },
    { moderationWebPort: 48080 },
    { stripePort: 3333 },
    { oidcProviderPort: 443 }
  ])
    assert.throws(() => sandboxEnvironment({ ...options(), ...changes }));
});

test('the public manifest is the exact versioned presentation contract without authentication or payment data', () => {
  const env = sandboxEnvironment(options());
  assert.deepEqual(sandboxManifest(), {
    version: 1,
    enabled: true,
    stripeBasePath: '/__sandbox/stripe'
  });
  const publicJson = JSON.stringify(sandboxManifest());
  for (const secret of [
    env.FUNDING_ADMIN_TOKEN,
    env.FUNDING_ADMIN_SESSION_SECRET,
    env.STRIPE_WEBHOOK_SECRET
  ])
    assert.equal(publicJson.includes(secret), false);
  assert.equal(
    /token|secret|password|paid|contributionId/.test(publicJson),
    false
  );
});

test('sandbox nginx preserves production routes while adding no-store same-origin Stripe routing and OIDC API', async () => {
  const source = await readFile(
    join(root, 'apps/funding-web/nginx.conf'),
    'utf8'
  );
  const configured = sandboxNginxConfiguration(source, { oidc: true });
  assert.ok(!configured.includes('sandbox-stream'));
  const live = sandboxNginxConfiguration(source, { oidc: true, stream: true });
  assert.ok(live.includes('location = /api/admin/sandbox-events {'));
  assert.ok(live.includes('location = /api/public/fund-events {'));
  assert.ok(live.includes('location ^~ /api/admin/preflight/rehearsals/ {'));
  assert.ok(live.includes('proxy_buffering off;'));
  assert.ok(live.includes('proxy_pass http://sandbox-stream:8080;'));
  assert.ok(configured.includes('location = /openg7-sandbox.json {'));
  assert.ok(configured.includes('try_files /openg7-sandbox.json =404;'));
  assert.ok(configured.includes('location ^~ /__sandbox/stripe/ {'));
  assert.ok(configured.includes('proxy_pass http://stripe-stub:4242/;'));
  assert.ok(configured.includes('add_header Cache-Control "no-store" always;'));
  assert.ok(!configured.includes('proxy_pass http://api:3333;'));
  assert.equal(
    configured.match(/proxy_pass http:\/\/api:3334;/g).length,
    source.match(/proxy_pass http:\/\/api:3333;/g).length
  );
  assert.ok(configured.includes('location = /api/admin/sponsorships/logo {'));
  assert.ok(configured.includes('client_max_body_size 9m;'));
  assert.ok(configured.includes('location = /health {'));
  for (const configuration of [source, configured]) {
    const clientRoutes = configuration.match(
      /location ~ (\^\/\(\?:admin\/[^\n]+) \{/
    );
    assert.ok(clientRoutes, 'declared client-rendered routes exist');
    const clientRoute = new RegExp(clientRoutes[1]);
    for (const path of [
      '/admin/fundraiser/sponsors',
      '/admin/fundraiser/sponsors/quality',
      '/admin/fundraiser/sponsors/quality/'
    ])
      assert.ok(clientRoute.test(path), path);
    for (const path of [
      '/admin/fundraiser/sponsors/quality/unknown',
      '/admin/fundraiser/sponsors/quality-extra',
      '/admin/fundraiser/unknown'
    ])
      assert.equal(clientRoute.test(path), false, path);
    assert.match(
      configuration,
      /location \/ \{[^}]*try_files \$uri \$uri\/ =404;/
    );
  }
  assert.ok(!source.includes('/openg7-sandbox.json'));
  assert.ok(
    sandboxNginxConfiguration(source).includes('proxy_pass http://api:3333;')
  );
  assert.throws(() => sandboxNginxConfiguration('server {}'));
});

test('Compose mutations always name both owned files and the unique sandbox project explicitly', () => {
  assert.deepEqual(sandboxComposeArgs(options()), [
    'compose',
    '--project-name',
    project,
    '--env-file',
    options().envFile,
    '--file',
    join(root, 'docker-compose.acceptance.yml'),
    '--file',
    join(root, 'docker-compose.sandbox.yml')
  ]);
  assert.throws(() =>
    sandboxComposeArgs({ ...options(), project: 'openg7-local' })
  );
  assert.throws(() => sandboxComposeArgs({ ...options(), envFile: '.env' }));
});

test('teardown rejects any container or network without both exact project and sandbox labels', () => {
  const owned = {
    'com.docker.compose.project': project,
    [sandboxLabel]: 'true'
  };
  assert.doesNotThrow(() => assertSandboxCleanupLabels(project, []));
  assert.doesNotThrow(() =>
    assertSandboxCleanupLabels(project, [owned, { ...owned }])
  );
  for (const resource of [
    null,
    {},
    { ...owned, [sandboxLabel]: 'false' },
    { ...owned, 'com.docker.compose.project': 'openg7-local' }
  ])
    assert.throws(
      () => assertSandboxCleanupLabels(project, [owned, resource]),
      /Refusing cleanup/
    );
  assert.throws(() => assertSandboxCleanupLabels('production', [owned]));
});

test('sandbox cleanup verifies teardown before pruning only its own dangling images', async () => {
  const events = [];
  let removed = false;
  const owned = {
    'com.docker.compose.project': project,
    [sandboxLabel]: 'true'
  };
  await cleanupSandboxResources({
    project,
    readDocker: (args) => {
      events.push(['read', ...args]);
      if (removed) return '';
      if (args[0] === 'ps') return 'a'.repeat(12) + '\n' + 'b'.repeat(64);
      if (args[0] === 'network') return 'c'.repeat(12);
      assert.equal(args[0], 'inspect');
      return args
        .slice(5)
        .map(() => JSON.stringify(owned))
        .join('\n');
    },
    run: async (command, args) => {
      events.push(['mutate', command, ...args]);
      removed = true;
    }
  });
  assert.deepEqual(
    events.map((event) => event[0]),
    ['read', 'read', 'read', 'read', 'mutate', 'read', 'read', 'mutate']
  );
  assert.deepEqual(events[7], [
    'mutate',
    'docker',
    'image',
    'prune',
    '-f',
    '--filter',
    'label=org.openg7.admin-sandbox.project=' + project
  ]);
  assert.equal(events[0].at(-1), `label=com.docker.compose.project=${project}`);
  assert.equal(events[2].at(-1), `label=com.docker.compose.project=${project}`);
  assert.deepEqual(events[4], [
    'mutate',
    'docker',
    'compose',
    'down',
    '--remove-orphans'
  ]);
});

test('disposable sandbox removes only its unused verified Bake tags after teardown', async () => {
  const calls = [];
  const graph = sandboxBuildDefinition({
    ...options(),
    preflightRoot: join(root, 'preflight')
  });
  const disposableTags = Object.values(graph.target).flatMap(
    (target) => target.tags
  );
  const id = 'sha256:' + 'a'.repeat(64);
  const used = 'sha256:' + 'b'.repeat(64);
  const ownership = 'label=org.openg7.admin-sandbox.project=' + project;
  await cleanupSandboxResources({
    project,
    disposableTags,
    readDocker: (args) => {
      if (args[0] === 'ps')
        return args.at(-1) === 'ancestor=' + used ? 'other-container' : '';
      if (args[0] === 'network') return '';
      assert.equal(calls[0][0], 'compose');
      if (args[1] === 'inspect') return id;
      assert.deepEqual(args.slice(0, -1), [
        'image',
        'ls',
        '--no-trunc',
        '--quiet',
        '--filter',
        ownership
      ]);
      if (args.at(-1) === project + '-web:latest') return used;
      if (args.at(-1) === project + '-stripe-stub:latest') return '';
      return id;
    },
    run: async (_command, args) => calls.push(args)
  });
  assert.deepEqual(calls, [
    ['compose', 'down', '--remove-orphans'],
    ['image', 'rm', '--no-prune', project + '-api:latest'],
    ['image', 'rm', '--no-prune', project + '-preflight:latest'],
    ['image', 'prune', '-f', '--filter', ownership]
  ]);
});

test('sandbox refuses a foreign tag or an image replaced during teardown', async () => {
  const calls = [];
  const cleanup = (tag) =>
    cleanupSandboxResources({
      project,
      disposableTags: [tag],
      readDocker: (args) =>
        args[0] === 'image'
          ? 'sha256:' + (args[1] === 'ls' ? 'a' : 'b').repeat(64)
          : '',
      run: async (_command, args) => calls.push(args)
    });
  await assert.rejects(
    cleanup('foreign-api'),
    /Invalid disposable sandbox tag/
  );
  assert.deepEqual(calls, []);
  await assert.rejects(cleanup(project + '-api'), /tag changed/);
  assert.deepEqual(calls, [['compose', 'down', '--remove-orphans']]);
});

test('a successful Compose exit cannot hide resources left by an interrupted startup', async () => {
  const owned = {
    'com.docker.compose.project': project,
    [sandboxLabel]: 'true'
  };
  let mutations = 0;
  await assert.rejects(
    cleanupSandboxResources({
      project,
      readDocker: (args) =>
        args[0] === 'inspect' ? JSON.stringify(owned) : 'a'.repeat(12),
      run: async () => {
        mutations++;
      }
    }),
    /cleanup left resources/
  );
  assert.equal(mutations, 1);
});

test('sandbox cleanup refuses foreign or uninspectable resources before any mutation', async (t) => {
  const owned = {
    'com.docker.compose.project': project,
    [sandboxLabel]: 'true'
  };
  for (const fault of [
    'foreign-container',
    'foreign-network',
    'missing-label',
    'invalid-id',
    'invalid-json',
    'read-failure'
  ]) {
    await t.test(fault, async () => {
      const mutations = [];
      await assert.rejects(
        cleanupSandboxResources({
          project,
          readDocker: (args) => {
            if (fault === 'read-failure')
              throw new Error('Synthetic Docker read failure');
            if (args[0] === 'ps')
              return fault === 'invalid-id'
                ? '../foreign-resource'
                : 'a'.repeat(12);
            if (args[0] === 'network') return 'b'.repeat(12);
            if (fault === 'invalid-json') return 'not JSON';
            const kind = args[2];
            if (fault === `foreign-${kind}`)
              return JSON.stringify({
                ...owned,
                'com.docker.compose.project': 'openg7-local'
              });
            if (fault === 'missing-label')
              return JSON.stringify({ 'com.docker.compose.project': project });
            return JSON.stringify(owned);
          },
          run: async (...args) => {
            mutations.push(args);
          }
        })
      );
      assert.deepEqual(mutations, []);
    });
  }
  let reads = 0;
  await assert.rejects(
    cleanupSandboxResources({
      project: 'openg7-local',
      readDocker: () => {
        reads++;
        return '';
      },
      run: async () => {
        throw new Error('Must not mutate');
      }
    }),
    /Invalid sandbox cleanup project/
  );
  assert.equal(reads, 0);
});

test('sandbox cleanup propagates a failed teardown without retrying or targeting another stack', async () => {
  const mutations = [];
  const failure = new Error('Synthetic teardown failure');
  await assert.rejects(
    cleanupSandboxResources({
      project,
      readDocker: () => '',
      run: async (command, args) => {
        mutations.push([command, ...args]);
        throw failure;
      }
    }),
    (error) => error === failure
  );
  assert.deepEqual(mutations, [
    ['docker', 'compose', 'down', '--remove-orphans']
  ]);
});

test('interactive startup migrates an empty private DB and waits for explicit stop without seeding or running Playwright', async () => {
  const commands = [];
  const ready = Promise.withResolvers();
  const stop = Promise.withResolvers();
  let cleanups = 0;
  const pending = sandboxStages({
    run: async (command, args) => commands.push([command, ...args]),
    node: 'node',
    ready: () => ready.resolve(),
    waitForStop: () => stop.promise,
    cleanup: async () => {
      cleanups++;
    }
  });
  await ready.promise;
  assert.equal(cleanups, 0);
  assert.ok(
    commands.some(
      (command) => command.join(' ') === 'node scripts/db-migrate.mjs'
    )
  );
  assert.ok(
    commands.some(
      (command) =>
        command.join(' ') ===
        'docker compose up -d --wait api mailpit stripe-stub web-oidc'
    )
  );
  assert.ok(
    commands.some((command) =>
      command.includes('/app/tests/identity/docker-moderation-server.mjs')
    )
  );
  assert.ok(
    commands.some((command) =>
      command.includes('scripts/lib/admin-acceptance-readiness.mjs')
    )
  );
  assert.equal(
    commands.some((command) =>
      /e2e-seed|playwright|db:restore|:live/.test(command.join(' '))
    ),
    false
  );
  stop.resolve();
  await pending;
  assert.equal(cleanups, 1);
});

test('a stop line from a pipe releases the interactive lifetime and performs cleanup once', async () => {
  const input = new PassThrough();
  const stop = Promise.withResolvers();
  const ready = Promise.withResolvers();
  let cleanups = 0;
  const detach = listenForSandboxStop(input, () => stop.resolve());
  try {
    const pending = sandboxStages({
      run: async () => {},
      node: 'node',
      ready: () => ready.resolve(),
      waitForStop: () => stop.promise,
      cleanup: async () => {
        cleanups++;
      }
    });
    await ready.promise;
    input.write('status\nnot-stop\n');
    await new Promise((done) => setImmediate(done));
    assert.equal(cleanups, 0);
    input.write('sto');
    await new Promise((done) => setImmediate(done));
    assert.equal(cleanups, 0);
    input.write('p\r\n');
    await pending;
    assert.equal(cleanups, 1);
  } finally {
    detach();
    input.destroy();
  }
});

test('closing stdin stops the sandbox once while detaching its listener does not request shutdown', async () => {
  for (const ending of ['end', 'close', 'error', 'stop-and-end', 'detach']) {
    const input = new PassThrough();
    let stops = 0;
    const detach = listenForSandboxStop(input, () => {
      stops++;
    });
    if (ending === 'end') input.end('ordinary input\n');
    else if (ending === 'close') input.destroy();
    else if (ending === 'error')
      input.destroy(new Error('Synthetic input failure'));
    else if (ending === 'stop-and-end') input.end('stop\nstop\n');
    else {
      detach();
      input.write('stop\n');
    }
    await new Promise((done) => setImmediate(done));
    assert.equal(stops, ending === 'detach' ? 0 : 1);
    detach();
    input.destroy();
  }
});

test('interactive startup failure cleans its own resources once and does not announce readiness', async () => {
  for (const failure of ['config', 'build', 'migration', 'identity']) {
    let cleanups = 0;
    let ready = false;
    await assert.rejects(
      sandboxStages({
        run: async (_command, args) => {
          const stage = args.join(' ');
          if (
            (failure === 'config' && args.includes('config')) ||
            (failure === 'build' && args.includes('build')) ||
            (failure === 'migration' && stage.includes('db-migrate')) ||
            (failure === 'identity' &&
              stage.includes('docker-moderation-server'))
          )
            throw new Error('Synthetic startup failure');
        },
        node: 'node',
        ready: () => {
          ready = true;
        },
        waitForStop: async () => {},
        cleanup: async () => {
          cleanups++;
        }
      }),
      /Synthetic startup failure/
    );
    assert.equal(ready, false);
    assert.equal(cleanups, 1);
  }
});

test('teardown failure is not reported as a successful interactive session', async () => {
  await assert.rejects(
    sandboxStages({
      run: async () => {},
      node: 'node',
      ready: async () => {},
      waitForStop: async () => {},
      cleanup: async () => {
        throw new Error('Synthetic cleanup refusal');
      }
    }),
    /Synthetic cleanup refusal/
  );
});

test('verify runs the dedicated browser recipe once against OIDC and never waits for stdin', async () => {
  const commands = [];
  let cleanups = 0;
  await sandboxStages({
    run: async (command, args) => commands.push([command, ...args]),
    node: 'node22',
    cli: 'synthetic-playwright-cli',
    verify: true,
    ready: async () => {},
    waitForStop: async () => {
      throw new Error('Verify must not wait for stdin');
    },
    cleanup: async () => {
      cleanups++;
    }
  });
  assert.deepEqual(commands.at(-1), [
    'node22',
    'synthetic-playwright-cli',
    'test',
    '--config',
    'tests/playwright-sandbox.config.mjs',
    '--workers=1'
  ]);
  assert.equal(
    commands.filter((command) => command.includes('synthetic-playwright-cli'))
      .length,
    1
  );
  assert.equal(
    commands.some((command) => command.includes('scripts/e2e-seed.mjs')),
    false
  );
  assert.equal(cleanups, 1);
});

test('verify preserves a browser failure, captures diagnostics and still cleans the sandbox once', async () => {
  const events = [];
  const failure = new Error('Synthetic browser failure');
  await assert.rejects(
    sandboxStages({
      run: async (_command, args) => {
        if (args[0] === 'synthetic-playwright-cli') {
          events.push('browser');
          throw failure;
        }
      },
      node: 'node22',
      cli: 'synthetic-playwright-cli',
      verify: true,
      ready: async () => {
        events.push('ready');
      },
      waitForStop: async () => {
        throw new Error('Verify must not wait');
      },
      diagnostics: async () => {
        events.push('diagnostics');
        throw new Error('Synthetic diagnostics failure');
      },
      cleanup: async () => {
        events.push('cleanup');
      }
    }),
    (error) => error === failure
  );
  assert.deepEqual(events, ['ready', 'browser', 'diagnostics', 'cleanup']);
});

test('verify rejects a missing browser runner before creating services and retains cleanup failures', async () => {
  let commands = 0;
  let cleanups = 0;
  await assert.rejects(
    sandboxStages({
      run: async () => {
        commands++;
      },
      node: 'node22',
      verify: true,
      ready: async () => {},
      waitForStop: async () => {},
      cleanup: async () => {
        cleanups++;
      }
    }),
    /Missing sandbox browser runner/
  );
  assert.equal(commands, 0);
  assert.equal(cleanups, 1);
  await assert.rejects(
    sandboxStages({
      run: async () => {},
      node: 'node22',
      cli: 'synthetic-playwright-cli',
      verify: true,
      ready: async () => {},
      waitForStop: async () => {},
      cleanup: async () => {
        throw new Error('Synthetic verification cleanup failure');
      }
    }),
    /Synthetic verification cleanup failure/
  );
});

test('sandbox override retains isolated services and labels every teardown target', async () => {
  const source = await readFile(
    join(root, 'docker-compose.sandbox.yml'),
    'utf8'
  );
  const base = await readFile(
    join(root, 'docker-compose.acceptance.yml'),
    'utf8'
  );
  assert.equal((source.match(/labels: \*sandbox-labels/g) ?? []).length, 7);
  assert.ok(source.includes("org.openg7.admin-sandbox: 'true'"));
  assert.ok(
    source.includes(
      "STUB_PUBLIC_BASE_URL: '${SANDBOX_PUBLIC_BASE_URL:?}/__sandbox/stripe'"
    )
  );
  assert.ok(
    source.includes("FUNDING_PUBLIC_BASE_URL: '${SANDBOX_PUBLIC_BASE_URL:?}'")
  );
  assert.ok(source.includes("SOCIAL_PUBLICATION_WORKER_ENABLED: 'false'"));
  assert.ok(source.includes('/usr/share/nginx/html/openg7-sandbox.json:ro'));
  assert.ok(!source.includes('ports:'));
  assert.ok(base.includes('tmpfs:'));
  assert.ok(base.includes('127.0.0.1:${ACCEPTANCE_MODERATION_WEB_PORT:?}'));
});

test('sandbox CLI help and rejected options run without a Docker daemon or inherited credentials', async () => {
  const execute = promisify(execFile);
  const { stdout } = await execute(
    process.execPath,
    ['scripts/admin-sandbox.mjs', '--help'],
    { cwd: root, windowsHide: true }
  );
  assert.match(stdout, /Ctrl\+C/);
  assert.match(stdout, /line stop/);
  assert.match(stdout, /Relative checkout paths/);
  for (const [args, expected] of [
    [['--reset', '--verify'], /Unknown sandbox option/],
    [['--reset', '--cleanup-only'], /Unknown sandbox option/],
    [['--preflight-root'], /requires a local checkout path/],
    [['--preflight-root', '--verify'], /requires a local checkout path/],
    // A relative Funding path must resolve before manifest validation, without Docker.
    [['--preflight-root', '.'], /not OpenG7 Preflight/],
    [['--preflight-root', root], /not OpenG7 Preflight/],
    [['--preflight-cohere'], /requires --preflight-root/],
    [
      [
        '--preflight-root',
        root,
        '--preflight-cohere',
        '--cohere-key-file',
        join(tmpdir(), 'missing-key')
      ],
      /not OpenG7 Preflight/
    ]
  ])
    await assert.rejects(
      execute(process.execPath, ['scripts/admin-sandbox.mjs', ...args], {
        cwd: root,
        windowsHide: true
      }),
      (error) => {
        assert.equal(error.code, 1);
        assert.match(error.stderr, expected);
        return true;
      }
    );
  await assert.rejects(
    execute(process.execPath, ['scripts/admin-sandbox.mjs', '--production'], {
      cwd: root,
      windowsHide: true
    }),
    (error) => {
      assert.equal(error.code, 1);
      assert.match(error.stderr, /Unknown sandbox option/);
      return true;
    }
  );
});

test('acceptance CI always runs the sandbox recipe and requires its success', async () => {
  const source = await readFile(
    join(root, '.github/workflows/admin-acceptance.yml'),
    'utf8'
  );
  const block = (name) =>
    source.match(
      new RegExp(
        `^  ${name}:\\r?\\n(?:(?!^  [a-zA-Z_][a-zA-Z0-9_]*:)[\\s\\S])*`,
        'm'
      )
    )?.[0] ?? '';
  const sandbox = block('sandbox');
  assert.match(sandbox, /run: yarn test:e2e:sandbox/);
  assert.doesNotMatch(sandbox, /^    (?:if|continue-on-error|strategy):/m);
  const recipe = sandbox
    .split(/^      - /m)
    .find((step) => step.includes('run: yarn test:e2e:sandbox'));
  assert.ok(recipe);
  assert.doesNotMatch(recipe, /^\s+(?:if|continue-on-error):/m);
  const acceptance = block('acceptance');
  assert.match(acceptance, /^    needs:\s*\[[\s\S]*?\bsandbox\b[\s\S]*?\]/m);
  assert.match(
    acceptance,
    /SANDBOX_RESULT: \$\{\{ needs\.sandbox\.result \}\}/
  );
  assert.match(acceptance, /test "\$SANDBOX_RESULT" = success/);
});
