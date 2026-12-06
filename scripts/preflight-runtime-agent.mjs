#!/usr/bin/env node
import { isIP } from 'node:net';
import { mkdir, open, readFile, realpath, unlink } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  createPreflightRuntime,
  dockerCommand
} from './lib/preflight-runtime.mjs';

import { createRuntimeAgentServer } from './lib/preflight-runtime-http.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const token = process.env.PREFLIGHT_RUNTIME_AGENT_TOKEN;
const host = process.env.PREFLIGHT_RUNTIME_AGENT_HOST ?? '127.0.0.1';
const port = Number(process.env.PREFLIGHT_RUNTIME_AGENT_PORT ?? 4319);
if (!isIP(host) || !Number.isInteger(port) || port < 1024 || port > 65535)
  throw new Error('Invalid agent listening address.');
if (!token || !/^[A-Za-z0-9_-]{43,128}$/.test(token))
  throw new Error(
    'A private random agent token (43–128 URL-safe characters) is required.'
  );
const local = process.argv.slice(2).join(' ') === '--local';
if (!local && (process.argv.length !== 4 || process.argv[2] !== '--config'))
  throw new Error(
    'Usage: node scripts/preflight-runtime-agent.mjs --local | --config <private-json-file>'
  );
if (
  local &&
  !['development', 'test'].includes(
    process.env.FUNDING_PLATFORM_ENV ?? process.env.NODE_ENV ?? 'development'
  )
)
  throw new Error('Local agent forbidden in production.');
const config = local
  ? {
      context: (await dockerCommand(['context', 'show'], root, 10000)).trim(),
      environment: 'development',
      target: 'preflight',
      root: resolve(root, '../openg7-preflight'),
      project: 'openg7-preflight',
      envFile: '.local/identity-local.env',
      files: ['docker-compose.yml', 'compose.identity.local.yml'],
      profiles: ['identity-local'],
      services: ['preflight-web', 'preflight-worker'],
      stateFile: join(root, '.local/preflight-runtime/journal.json')
    }
  : JSON.parse(await readFile(process.argv[3], 'utf8'));
if (
  !config ||
  typeof config !== 'object' ||
  Array.isArray(config) ||
  Object.keys(config).some(
    (key) =>
      ![
        'environment',
        'target',
        'context',
        'root',
        'project',
        'envFile',
        'files',
        'profiles',
        'services',
        'stateFile'
      ].includes(key)
  ) ||
  !['development', 'production'].includes(config.environment) ||
  !['preflight', 'funding-connector'].includes(config.target) ||
  typeof config.context !== 'string' ||
  !/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,100}$/.test(config.context) ||
  typeof config.project !== 'string' ||
  !/^[a-z0-9][a-z0-9_-]{0,62}$/.test(config.project) ||
  !Array.isArray(config.files) ||
  !config.files.length ||
  config.files.length > 12 ||
  !Array.isArray(config.profiles) ||
  !config.profiles.every(
    (value) => typeof value === 'string' && /^[a-z0-9_-]+$/.test(value)
  ) ||
  !Array.isArray(config.services) ||
  !config.services.length ||
  new Set(config.services).size !== config.services.length ||
  !config.services.every((value) =>
    (config.target === 'funding-connector'
      ? ['preflight-connector']
      : ['preflight-web', 'preflight-worker']
    ).includes(value)
  ) ||
  !isAbsolute(config.root ?? '') ||
  !isAbsolute(config.stateFile ?? '')
)
  throw new Error('Invalid fixed runtime target.');
config.root = await realpath(config.root);
if (local) {
  const contexts = JSON.parse(
    await dockerCommand(['context', 'inspect', config.context], root, 10000)
  );
  const endpoint = contexts[0]?.Endpoints?.docker?.Host;
  if (typeof endpoint !== 'string' || !/^(npipe:\/\/|unix:\/\/)/.test(endpoint))
    throw new Error('Local Docker context required.');
}
for (const key of ['envFile', 'files']) {
  const values = key === 'files' ? config.files : [config.envFile];
  const paths = [];
  for (const value of values) {
    if (typeof value !== 'string' || !value || value.includes('\0'))
      throw new Error('Invalid configuration file.');
    const path = await realpath(resolve(config.root, value));
    const inside = relative(config.root, path);
    if (inside.startsWith('..') || isAbsolute(inside))
      throw new Error('Configuration must stay inside the fixed project.');
    paths.push(path);
  }
  config[key] = key === 'files' ? paths : paths[0];
}
await mkdir(dirname(config.stateFile), { recursive: true, mode: 0o700 });
// Refuse a second process, including after an unclean exit until operator reconciliation.
const lockPath = config.stateFile + '.lock';
const lock = await open(lockPath, 'wx', 0o600);
await lock.writeFile(String(process.pid));
const runtime = await createPreflightRuntime(config);
const server = createRuntimeAgentServer({ config, runtime, token });
server.listen(port, host, () => console.log('Preflight runtime agent ready.'));
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    server.close(async () => {
      await runtime.drain();
      await lock.close();
      await unlink(lockPath);
      process.exit(0);
    });
  });
