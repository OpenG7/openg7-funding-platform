import { randomBytes } from 'node:crypto';
import { mkdir, open, realpath, unlink, writeFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { isIP } from 'node:net';
import { dirname, join } from 'node:path';

import { assertLocalDockerEndpoint } from './admin-acceptance.mjs';
import {
  assertSandboxCleanupLabels,
  sandboxComposeArgs
} from './admin-sandbox.mjs';
import { createRuntimeAgentServer } from './preflight-runtime-http.mjs';
import { createPreflightRuntime, dockerCommand } from './preflight-runtime.mjs';

const services = Object.freeze(['preflight-api', 'preflight-worker']);

async function releaseRuntime(server, runtime, lock, lockPath) {
  const errors = [];
  for (const release of [
    async () => {
      if (server?.listening)
        await new Promise((resolve, reject) =>
          server.close((error) => (error ? reject(error) : resolve()))
        );
    },
    () => runtime?.drain(),
    () => lock.close(),
    () => unlink(lockPath)
  ]) {
    try {
      await release();
    } catch (error) {
      errors.push(error);
    }
  }
  if (errors.length)
    throw new AggregateError(errors, 'SANDBOX_RUNTIME_SHUTDOWN_FAILED');
}

/** Desktop forwards host.docker.internal to loopback; Linux uses its private bridge. */
export function sandboxRuntimeHost(
  platform,
  gateway,
  interfaces = networkInterfaces()
) {
  if (['win32', 'darwin'].includes(platform)) return '127.0.0.1';
  const [first, second] = (gateway ?? '').split('.').map(Number);
  const privateV4 =
    isIP(gateway ?? '') === 4 &&
    (first === 10 ||
      (first === 172 && second >= 16 && second <= 31) ||
      (first === 192 && second === 168));
  if (
    !privateV4 ||
    !Object.values(interfaces)
      .flat()
      .some((address) => address?.address === gateway && !address.internal)
  )
    throw new Error('SANDBOX_RUNTIME_PRIVATE_INTERFACE_REQUIRED');
  return gateway;
}

/** Owned by one sandbox launcher, never by a browser-selected project or .env. */
export async function startSandboxPreflightRuntime(
  {
    root,
    project,
    envFile,
    temporary,
    context,
    expectedEndpoint,
    env,
    persistent,
    preflightCohere = false
  },
  run = dockerCommand
) {
  const compose = sandboxComposeArgs({
    root,
    project,
    envFile,
    preflight: true,
    persistent,
    preflightCohere
  });
  if (
    !/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,100}$/.test(context ?? '') ||
    env.COMPOSE_PROJECT_NAME !== project
  )
    throw new Error('INVALID_SANDBOX_RUNTIME_SCOPE');
  if ((await realpath(dirname(envFile))) !== (await realpath(temporary)))
    throw new Error('INVALID_SANDBOX_RUNTIME_DIRECTORY');
  const execute = (args, timeout = 10000) => run(args, root, timeout, env);
  const dockerHost =
    !env.DOCKER_CONTEXT && env.DOCKER_HOST ? env.DOCKER_HOST : undefined;
  if (dockerHost) assertLocalDockerEndpoint(dockerHost);
  const selection = dockerHost
    ? ['--host', dockerHost]
    : ['--context', context];
  const endpoint =
    dockerHost ??
    JSON.parse(
      await execute([
        '--context',
        context,
        'context',
        'inspect',
        context,
        '--format',
        '{{json .Endpoints.docker.Host}}'
      ])
    );
  assertLocalDockerEndpoint(endpoint);
  if (endpoint !== expectedEndpoint)
    throw new Error('SANDBOX_RUNTIME_DOCKER_CONTEXT_MISMATCH');
  const host = ['win32', 'darwin'].includes(process.platform)
    ? '127.0.0.1'
    : sandboxRuntimeHost(
        process.platform,
        (
          await execute([
            ...selection,
            'network',
            'inspect',
            'bridge',
            '--format',
            '{{(index .IPAM.Config 0).Gateway}}'
          ])
        ).trim()
      );
  const directory = join(temporary, 'preflight-runtime');
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const lockPath = join(directory, 'journal.json.lock');
  const lock = await open(lockPath, 'wx', 0o600);
  let server;
  let runtime;
  try {
    await lock.writeFile(String(process.pid));
    const config = {
      root,
      context,
      ...(dockerHost ? { dockerHost } : {}),
      project,
      envFile,
      files: compose.filter((_, index) => compose[index - 1] === '--file'),
      profiles: [],
      services,
      environment: 'development',
      target: 'preflight',
      stateFile: join(directory, 'journal.json')
    };
    const scopedRun = async (args, cwd, timeout) => {
      // Recheck ownership on every observation and immediately before a start.
      const ids = (
        await execute([
          ...selection,
          'ps',
          '--all',
          '--quiet',
          '--filter',
          `label=com.docker.compose.project=${project}`
        ])
      )
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      if (!ids.length || ids.some((id) => !/^[a-f0-9]{12,64}$/.test(id)))
        throw new Error('SANDBOX_RUNTIME_CONTAINERS_REQUIRED');
      const labels = (
        await execute([
          ...selection,
          'inspect',
          '--format',
          '{{json .Config.Labels}}',
          ...ids
        ])
      )
        .trim()
        .split(/\r?\n/)
        .map((line) => JSON.parse(line));
      assertSandboxCleanupLabels(project, labels);
      if (
        !services.every((service) =>
          labels.some(
            (label) => label['com.docker.compose.service'] === service
          )
        )
      )
        throw new Error('SANDBOX_RUNTIME_SERVICES_REQUIRED');
      return run(args, cwd, timeout, env);
    };
    runtime = await createPreflightRuntime(config, scopedRun);
    const token = randomBytes(32).toString('base64url');
    server = createRuntimeAgentServer({ config, runtime, token });
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, host, resolve);
    });
    const environment = {
      SANDBOX_PREFLIGHT_RUNTIME_URL: `http://host.docker.internal:${server.address().port}`,
      SANDBOX_PREFLIGHT_RUNTIME_TOKEN: token
    };
    await writeFile(
      join(directory, 'agent.env'),
      Object.entries(environment)
        .map(([key, value]) => `${key}=${value}`)
        .join('\n') + '\n',
      { mode: 0o600 }
    );
    let closing;
    return {
      environment,
      stop: () => (closing ??= releaseRuntime(server, runtime, lock, lockPath))
    };
  } catch (error) {
    try {
      await releaseRuntime(server, runtime, lock, lockPath);
    } catch (releaseError) {
      throw new AggregateError(
        [error, releaseError],
        'SANDBOX_RUNTIME_START_FAILED'
      );
    }
    throw error;
  }
}
