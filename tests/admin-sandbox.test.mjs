import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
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
  sandboxComposeArgs,
  sandboxEnvironment,
  sandboxLabel,
  sandboxManifest,
  sandboxPreflightRoot,
  sandboxNginxConfiguration,
  sandboxStages
} from '../scripts/lib/admin-sandbox.mjs';

const root = resolve('.');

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
      assert.deepEqual(
        Object.keys(target).sort(),
        [
          'context',
          'dockerfile',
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

test('sandbox cleanup inspects both resource kinds before its single scoped teardown', async () => {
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
    ['read', 'read', 'read', 'read', 'mutate', 'read', 'read']
  );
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
    [['--preflight-root', root], /not OpenG7 Preflight/]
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
