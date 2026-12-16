#!/usr/bin/env node
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertLocalDockerEndpoint } from './lib/admin-acceptance.mjs';
import { startSandboxPreflightRuntime } from './lib/sandbox-preflight-runtime.mjs';
import {
  recoverSandboxSession,
  recoverStoppedSandboxes
} from './lib/sandbox-recovery.mjs';
import { claimSandboxSession } from './lib/sandbox-session.mjs';
import {
  cleanupSandboxResources,
  finishSandboxSession,
  assertSandboxBuilder,
  sandboxBuildDefinition,
  listenForSandboxStop,
  sandboxComposeArgs,
  sandboxEnvironment,
  sandboxManifest,
  sandboxPreflightRoot,
  sandboxNginxConfiguration,
  sandboxStages
} from './lib/admin-sandbox.mjs';

const args = process.argv.slice(2);
let preflightRequested;
const preflightOption = args.indexOf('--preflight-root');
if (preflightOption >= 0) {
  preflightRequested = args[preflightOption + 1] ?? '';
  args.splice(preflightOption, 2);
}
if (args.includes('--help')) {
  console.log(
    'yarn sandbox:admin [--verify] [--preflight-root <local checkout>] [--cleanup-only] [--cleanup-stopped]\nInteractive launches automatically replace the recorded session in this checkout and local Docker daemon. Closing stdin or the launcher stops its sandbox; after a forced exit the next launch recovers its recorded project. Recovery previews other old stopped sandboxes by default. --cleanup-only previews without starting or replacing a session; add --cleanup-stopped to remove up to three projects stopped for more than seven days. Volumes and images are preserved. Relative checkout paths are resolved from Funding. Optional Preflight uses simulated AI. Choose owner to sign in. Ctrl+C or the line stop also removes the current sandbox. --verify runs an independent browser recipe and then removes it.'
  );
} else if (
  args.some(
    (arg) => !['--verify', '--cleanup-only', '--cleanup-stopped'].includes(arg)
  ) ||
  new Set(args).size !== args.length ||
  (args.includes('--verify') && args.includes('--cleanup-only'))
) {
  console.error('Unknown sandbox option. Use --help.');
  process.exitCode = 1;
} else {
  try {
    if (
      preflightRequested !== undefined &&
      (!preflightRequested.trim() || preflightRequested.startsWith('--'))
    )
      throw new Error('--preflight-root requires a local checkout path.');
    const preflightRoot =
      preflightRequested === undefined
        ? undefined
        : await sandboxPreflightRoot(
            resolve(
              dirname(fileURLToPath(import.meta.url)),
              '..',
              preflightRequested
            )
          );
    await main({
      verify: args.includes('--verify'),
      preflightRoot,
      cleanupOnly: args.includes('--cleanup-only'),
      cleanupStopped: args.includes('--cleanup-stopped')
    });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

async function main({ verify, preflightRoot, cleanupOnly, cleanupStopped }) {
  const startedAt = performance.now();
  if (Number(process.versions.node.split('.')[0]) < 22)
    throw new Error('The admin sandbox requires Node.js 22 or newer.');
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const temporary = await mkdtemp(join(tmpdir(), 'og7-sandbox-'));
  let activeChild;
  let interrupted = false;
  let cleaning = false;
  let removed = false;
  let runtimeAgent;
  let runtimeShutdownError;
  let session;
  const stop = new AbortController();
  const interrupt = () => {
    if (cleaning || interrupted) return;
    interrupted = true;
    stop.abort();
    activeChild?.kill('SIGTERM');
  };
  const signals = [
    'SIGINT',
    'SIGTERM',
    'SIGHUP',
    ...(process.platform === 'win32' ? ['SIGBREAK'] : [])
  ];
  for (const signal of signals) process.on(signal, interrupt);
  // Windows cannot share a pending pipe read with Playwright's inherited stdin.
  const detachInput = listenForSandboxStop(process.stdin, interrupt, {
    enabled: !verify && !cleanupOnly
  });
  try {
    const envFile = join(temporary, 'empty.env');
    const bakeFile = join(temporary, 'build.json');
    const manifestFile = join(temporary, 'openg7-sandbox.json');
    const nginxFile = join(temporary, 'nginx.conf');
    const moderationNginxFile = join(temporary, 'nginx-oidc.conf');
    const nginx = await readFile(
      join(root, 'apps/funding-web/nginx.conf'),
      'utf8'
    );
    await writeFile(envFile, '', { mode: 0o600 });
    await writeFile(
      manifestFile,
      JSON.stringify(sandboxManifest({ preflight: !!preflightRoot })),
      {
        mode: 0o644
      }
    );
    await writeFile(nginxFile, sandboxNginxConfiguration(nginx));
    await writeFile(
      moderationNginxFile,
      sandboxNginxConfiguration(nginx, { oidc: true })
    );
    const servers = Array.from({ length: 4 }, () => createServer());
    let ports;
    try {
      ports = await Promise.all(
        servers.map(
          (server) =>
            new Promise((done, fail) => {
              server.once('error', fail);
              server.listen(0, '127.0.0.1', () => done(server.address().port));
            })
        )
      );
    } finally {
      await Promise.all(
        servers.map(
          (server) =>
            new Promise((done) =>
              server.listening ? server.close(done) : done()
            )
        )
      );
    }
    const project = `og7-acceptance-${randomUUID()}`;
    await writeFile(
      bakeFile,
      JSON.stringify(sandboxBuildDefinition({ root, project, preflightRoot })),
      { mode: 0o600 }
    );
    const env = sandboxEnvironment({
      parent: process.env,
      root,
      project,
      envFile,
      webPort: ports[0],
      stripePort: ports[1],
      moderationWebPort: ports[2],
      oidcProviderPort: ports[3],
      moderationNginxFile,
      manifestFile,
      nginxFile,
      preflightRoot
    });
    const composeArgs = sandboxComposeArgs({
      root,
      project,
      envFile,
      preflight: !!preflightRoot
    });
    const artifacts = join(root, 'test-results', 'admin-sandbox');
    if (verify) {
      await mkdir(artifacts, { recursive: true });
      await rm(join(artifacts, 'docker.log'), { force: true });
      await writeFile(
        join(artifacts, 'run.json'),
        JSON.stringify(
          {
            project,
            baseURL: env.SANDBOX_PUBLIC_BASE_URL,
            startedAt: new Date().toISOString()
          },
          null,
          2
        )
      );
    }
    const dockerArguments = (arguments_) =>
      env.DOCKER_CONTEXT
        ? ['--context', env.DOCKER_CONTEXT, ...arguments_]
        : arguments_;
    const readDocker = (arguments_) =>
      execFileSync('docker', dockerArguments(arguments_), {
        cwd: root,
        env,
        encoding: 'utf8',
        windowsHide: true,
        timeout: 30000,
        maxBuffer: 1024 * 1024
      }).trim();
    const endpoint =
      (!env.DOCKER_CONTEXT && env.DOCKER_HOST) ||
      JSON.parse(
        readDocker([
          'context',
          'inspect',
          '--format',
          '{{json .Endpoints.docker.Host}}'
        ])
      );
    assertLocalDockerEndpoint(endpoint);
    if (interrupted) throw new Error('Sandbox startup interrupted.');
    const builderName =
      env.DOCKER_CONTEXT ||
      (env.DOCKER_HOST ? 'default' : readDocker(['context', 'show']));
    let builderDescription;
    try {
      builderDescription = readDocker(['buildx', 'inspect', builderName]);
    } catch {
      throw new Error(
        'Docker Buildx is required for cached sandbox builds. Check your Docker Desktop or Buildx installation.'
      );
    }
    assertSandboxBuilder(builderDescription, { name: builderName, endpoint });
    env.BUILDX_BUILDER = builderName;
    if (!env.DOCKER_HOST || env.DOCKER_CONTEXT)
      env.DOCKER_CONTEXT = builderName;
    if (!cleanupOnly && !verify) {
      session = await claimSandboxSession({
        root,
        endpoint,
        project,
        onStop: interrupt,
        recover: (previousProject) =>
          recoverSandboxSession({
            project: previousProject,
            endpoint,
            readDocker,
            run: async (command, args) => {
              // This recovery uses fixed resource IDs, never the new session's Compose scope.
              const child = spawn(command, dockerArguments(args), {
                cwd: root,
                env,
                stdio: 'inherit',
                windowsHide: true,
                timeout: 120000
              });
              await new Promise((done, fail) => {
                child.once('error', fail);
                child.once('exit', (code) =>
                  code === 0
                    ? done()
                    : fail(new Error('Previous sandbox recovery failed.'))
                );
              });
            }
          })
      });
    }
    const run = (command, arguments_) =>
      new Promise((done, fail) => {
        if (interrupted && !cleaning)
          return fail(new Error('Sandbox startup interrupted.'));
        const scoped =
          command === 'docker' && arguments_[0] === 'compose'
            ? [...composeArgs, ...arguments_.slice(1)]
            : arguments_;
        activeChild = spawn(
          command,
          command === 'docker' ? dockerArguments(scoped) : scoped,
          {
            cwd: root,
            env,
            stdio: 'inherit',
            windowsHide: true
          }
        );
        activeChild.once('error', fail);
        activeChild.once('exit', (code) => {
          activeChild = undefined;
          if (code === 0) done();
          else
            fail(
              new Error(
                `Sandbox stage failed: ${command} ${scoped.join(' ')} (exit ${code}).`
              )
            );
        });
      });
    await recoverStoppedSandboxes({
      readDocker,
      run,
      endpoint,
      excludeProject: project,
      apply: cleanupStopped
    });
    if (cleanupOnly) return;
    const cleanup = async () => {
      cleaning = true;
      await finishSandboxSession({
        stopRuntime: async () => {
          try {
            await runtimeAgent?.stop();
          } catch (error) {
            runtimeShutdownError = error;
            throw error;
          }
        },
        removeResources: async () => {
          await cleanupSandboxResources({ project, readDocker, run });
          removed = true;
        }
      });
    };
    if (preflightRoot) {
      runtimeAgent = await startSandboxPreflightRuntime({
        root,
        project,
        envFile,
        temporary,
        context: builderName,
        expectedEndpoint: endpoint,
        env
      });
      Object.assign(env, runtimeAgent.environment);
    }
    console.log(`Starting a separate disposable admin sandbox (${project}).`);
    await sandboxStages({
      run,
      build: (services) =>
        run('docker', [
          'buildx',
          'bake',
          '--builder',
          builderName,
          '--load',
          '--file',
          bakeFile,
          ...(preflightRoot ? ['--allow=fs.read=' + preflightRoot] : []),
          ...services
        ]),
      node: process.execPath,
      cleanup,
      verify,
      preflight: !!preflightRoot,
      cli: verify
        ? createRequire(import.meta.url).resolve('@playwright/test/cli')
        : undefined,
      diagnostics: verify
        ? async () => {
            const logs = execFileSync(
              'docker',
              dockerArguments([
                ...composeArgs,
                'logs',
                '--no-color',
                '--timestamps'
              ]),
              {
                cwd: root,
                env,
                windowsHide: true,
                timeout: 30000,
                maxBuffer: 16 * 1024 * 1024
              }
            );
            await writeFile(join(artifacts, 'docker.log'), logs);
          }
        : undefined,
      ready: () => {
        console.log(
          `Sandbox ready in ${((performance.now() - startedAt) / 1000).toFixed(1)} s.`
        );
        console.log(`Sandbox: ${env.SANDBOX_PUBLIC_BASE_URL}/admin/fundraiser`);
        console.log(
          `Simulation turbine: ${env.SANDBOX_PUBLIC_BASE_URL}/admin/fundraiser/engine-room`
        );
        if (preflightRoot)
          console.log(
            'Preflight and its runtime agent are ready. Activate the Funding connector in the Preflight turbine. AI is simulated; human review is still required.'
          );
        console.log(
          `Contribution form: ${env.SANDBOX_PUBLIC_BASE_URL}/fonds-des-batisseurs?intent=sponsorship#support`
        );
        console.log(
          'Sign in using the simulated identity provider and choose owner. No real payment or external message is sent.'
        );
        if (!verify)
          console.log(
            'This sandbox is replaced automatically by the next yarn 6 in this checkout and Docker daemon. Closing the launcher also removes it. Ctrl+C and stop remain available.'
          );
      },
      waitForStop: () =>
        new Promise((done) => {
          if (stop.signal.aborted) return done();
          const keepAlive = setInterval(() => {}, 60000);
          stop.signal.addEventListener(
            'abort',
            () => {
              clearInterval(keepAlive);
              done();
            },
            { once: true }
          );
        })
    });
  } finally {
    try {
      await runtimeAgent?.stop();
    } catch (error) {
      runtimeShutdownError = error;
    }
    detachInput();
    for (const signal of signals) process.off(signal, interrupt);
    session?.release({
      preserve: !!runtimeShutdownError || (cleaning && !removed)
    });
    if (
      dirname(resolve(temporary)) !== resolve(tmpdir()) ||
      !basename(temporary).startsWith('og7-sandbox-')
    )
      throw new Error(
        'Refusing cleanup outside the sandbox temporary directory.'
      );
    if (runtimeShutdownError || (cleaning && !removed)) {
      console.error(
        `Sandbox cleanup failed; its configuration is retained at ${temporary}.`
      );
    } else await rm(temporary, { recursive: true, force: true });
  }
}
