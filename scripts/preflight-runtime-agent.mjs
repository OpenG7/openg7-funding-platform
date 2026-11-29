#!/usr/bin/env node
import { timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { isIP } from 'node:net';
import { mkdir, open, readFile, realpath, unlink } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  createPreflightRuntime,
  dockerCommand
} from './lib/preflight-runtime.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const isUuid = (value) =>
  typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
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
const server = createServer(async (req, res) => {
  const reply = (status, body) => {
    res.writeHead(status, {
      'Content-Type': 'application/json',
      'Cache-Control': 'private, no-store'
    });
    res.end(JSON.stringify(body));
  };
  const supplied = Buffer.from(req.headers.authorization ?? '');
  const expected = Buffer.from('Bearer ' + token);
  if (
    supplied.length !== expected.length ||
    !timingSafeEqual(supplied, expected)
  )
    return reply(401, { code: 'UNAUTHORIZED' });
  if (req.headers.origin)
    return reply(403, { code: 'BROWSER_ACCESS_FORBIDDEN' });
  try {
    const url = new URL(req.url, 'http://localhost');
    if (
      url.pathname !== '/runtime' ||
      [...url.searchParams.keys()].some((key) => key !== 'requestId') ||
      url.searchParams.getAll('requestId').length > 1
    )
      return reply(404, { code: 'NOT_FOUND' });
    const id = url.searchParams.get('requestId');
    if (id !== null && !isUuid(id))
      return reply(400, { code: 'INVALID_REQUEST' });
    if (req.method === 'GET') return reply(200, await runtime.status(id));
    if (req.method !== 'POST')
      return reply(405, { code: 'METHOD_NOT_ALLOWED' });
    if (req.headers['content-type'] !== 'application/json' || id !== null)
      return reply(400, { code: 'INVALID_REQUEST' });
    let body = '';
    for await (const chunk of req) {
      body += chunk;
      if (Buffer.byteLength(body) > 2048)
        return reply(413, { code: 'BODY_TOO_LARGE' });
    }
    const input = JSON.parse(body);
    if (
      !input ||
      Object.keys(input).sort().join(',') !==
        'actor,confirmation,environment,requestId,target' ||
      !isUuid(input.requestId) ||
      typeof input.actor !== 'string' ||
      !input.actor ||
      input.actor.length > 200 ||
      input.confirmation !== 'START_PREFLIGHT'
    )
      return reply(400, { code: 'INVALID_REQUEST' });
    if (
      input.environment !== config.environment ||
      input.target !== config.target
    )
      return reply(409, { code: 'TARGET_CHANGED' });
    return reply(202, await runtime.start(input.requestId, input.actor));
  } catch (error) {
    reply(
      [
        'OPERATION_PENDING',
        'REQUEST_CONFLICT',
        'JOURNAL_FULL',
        'STATE_UNKNOWN'
      ].includes(error.message)
        ? 409
        : 503,
      { code: 'RUNTIME_UNAVAILABLE' }
    );
  }
});
server.requestTimeout = 10000;
server.headersTimeout = 5000;
server.maxConnections = 16;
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
