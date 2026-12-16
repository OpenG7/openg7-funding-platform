#!/usr/bin/env node
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  mkdir,
  mkdtemp,
  readFile,
  rename,
  rm,
  writeFile
} from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  acceptanceToolchain,
  assertLocalDockerEndpoint
} from './lib/admin-acceptance.mjs';
import { startSandboxPreflightRuntime } from './lib/sandbox-preflight-runtime.mjs';
import {
  recoverSandboxSession,
  recoverStoppedSandboxes
} from './lib/sandbox-recovery.mjs';
import {
  workspaceProject,
  workspaceSources,
  prepareWorkspaceStorage,
  healthyWorkspace
} from './lib/sandbox-workspace.mjs';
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
    'yarn sandbox:admin [--verify] [--preflight-root <local checkout>] [--cleanup-only] [--cleanup-stopped] [--reset]\nInteractive launches reuse the healthy sandbox for this checkout. Ctrl+C, EOF or the line stop release its containers and networks. Simulation databases and media survive. --reset deletes this workspace simulation and starts fresh. --cleanup-only previews old stopped projects; add --cleanup-stopped to remove up to three projects stopped for more than seven days. Relative checkout paths are resolved from Funding. --verify runs a separate disposable browser recipe.'
  );
} else if (
  args.some(
    (arg) =>
      !['--verify', '--cleanup-only', '--cleanup-stopped', '--reset'].includes(
        arg
      )
  ) ||
  new Set(args).size !== args.length ||
  (args.includes('--verify') && args.includes('--cleanup-only')) ||
  (args.includes('--reset') &&
    (args.includes('--verify') || args.includes('--cleanup-only')))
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
      reset: args.includes('--reset'),
      cleanupOnly: args.includes('--cleanup-only'),
      cleanupStopped: args.includes('--cleanup-stopped')
    });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

async function main({
  verify,
  preflightRoot,
  cleanupOnly,
  cleanupStopped,
  reset
}) {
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
    const persistent = !verify && !cleanupOnly;
    const env = acceptanceToolchain(process.env);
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
    const project = persistent
      ? workspaceProject(root, endpoint, preflightRoot)
      : 'og7-acceptance-' + randomUUID();
    let composeArgs;
    const run = (command, arguments_, timeout) =>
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
            windowsHide: true,
            timeout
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
    const recoverOld = () =>
      recoverStoppedSandboxes({
        readDocker,
        run,
        endpoint,
        excludeProject: project,
        apply: cleanupStopped
      });
    if (cleanupStopped || cleanupOnly) await recoverOld();
    if (cleanupOnly) return;
    const sources = persistent
      ? workspaceSources(root, preflightRoot)
      : undefined;
    if (persistent) {
      session = await claimSandboxSession({
        root,
        endpoint,
        project,
        onStop: interrupt,
        fingerprint: sources.fingerprint,
        reuse: !reset
          ? (port) =>
              healthyWorkspace(project, port, !!preflightRoot, readDocker)
          : undefined,
        recover: (previousProject) =>
          recoverSandboxSession({
            project: previousProject,
            endpoint,
            readDocker,
            run: (command, args) => run(command, args, 120000)
          })
      });
      if (session.reused) {
        console.log(
          'Sandbox déjà active · http://127.0.0.1:' +
            session.port +
            '/admin/fundraiser/engine-room'
        );
        console.log('Le premier terminal continue de gérer la sandbox.');
        return;
      }
    }
    if (!cleanupStopped) await recoverOld();
    const profileDir = join(root, '.local', 'admin-sandbox');
    const profilePath = join(profileDir, project + '.json');
    let profile = {};
    if (persistent) {
      await mkdir(profileDir, { recursive: true, mode: 0o700 });
      try {
        profile = JSON.parse(await readFile(profilePath, 'utf8'));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      // A second owner must never adopt a running project after its registry was lost.
      for (const list of [
        ['ps', '--all'],
        ['network', 'ls']
      ]) {
        if (
          readDocker([
            ...list,
            '--quiet',
            '--filter',
            'label=com.docker.compose.project=' + project
          ])
        )
          throw new Error(
            'The sandbox still has Docker resources without an active lease. Check its original launcher.'
          );
      }
    }
    const saveProfile = async () => {
      const next = profilePath + '.tmp';
      await writeFile(next, JSON.stringify(profile), { mode: 0o600 });
      await rename(next, profilePath);
    };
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
    const ports = profile.ports ?? (await allocatePorts());
    await writeFile(
      bakeFile,
      JSON.stringify(sandboxBuildDefinition({ root, project, preflightRoot })),
      { mode: 0o600 }
    );
    Object.assign(
      env,
      sandboxEnvironment({
        persistent,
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
      })
    );
    composeArgs = sandboxComposeArgs({
      root,
      project,
      envFile,
      preflight: !!preflightRoot,
      persistent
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
    if (persistent) {
      await prepareWorkspaceStorage({
        project,
        preflight: !!preflightRoot,
        reset,
        initialized: profile.initialized,
        readDocker,
        run
      });
      if (reset) profile.initialized = false;
      profile.ports = ports;
      await saveProfile();
    }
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
        persistent,
        env
      });
      Object.assign(env, runtimeAgent.environment);
    }
    console.log(`Starting the isolated admin sandbox (${project}).`);
    await sandboxStages({
      run,
      build: async (services) => {
        const imageId = (service) =>
          readDocker([
            'image',
            'ls',
            '--no-trunc',
            '--format',
            '{{.ID}}',
            project +
              '-' +
              (service === 'preflight-api' ? 'preflight' : service) +
              ':latest'
          ]);
        const changed = services.filter(
          (service) =>
            !persistent ||
            !profile.images?.[service]?.id ||
            profile.images[service].source !== sources.builds[service] ||
            profile.images[service].id !== imageId(service)
        );
        if (!changed.length) return;
        await run('docker', [
          'buildx',
          'bake',
          '--builder',
          builderName,
          '--load',
          '--file',
          bakeFile,
          ...(preflightRoot ? ['--allow=fs.read=' + preflightRoot] : []),
          ...changed
        ]);
        if (persistent) {
          profile.images ??= {};
          for (const service of changed)
            profile.images[service] = {
              source: sources.builds[service],
              id: imageId(service)
            };
          await saveProfile();
        }
      },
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
      ready: async () => {
        if (persistent) {
          profile.initialized = true;
          await saveProfile();
          session.ready(ports[2]);
        }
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
            'Relancez yarn 6 pour retrouver cette adresse. Fermer ce terminal libère les réseaux et conserve vos dossiers de simulation.'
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
    session?.release?.({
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

async function allocatePorts() {
  const servers = Array.from({ length: 4 }, () => createServer());

  try {
    return await Promise.all(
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
}
