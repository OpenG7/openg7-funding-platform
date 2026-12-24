import type { IncomingMessage, ServerResponse } from 'node:http';

import type { PreflightRuntimeStatus } from '@openg7/funding-core';

import { isValidUuid } from './business-helpers/request-validation.js';
import type { createHttpTransport } from './http-transport.js';

interface RuntimePorts {
  readonly publicBaseOrigin: string;
  readonly isProduction: boolean;
  readonly ensureAdminAccess: (
    req: IncomingMessage,
    res: ServerResponse
  ) => boolean;
  readonly isOwner: (req: IncomingMessage) => boolean;
  readonly actor: (req: IncomingMessage) => string;
  readonly readBody: (
    req: IncomingMessage,
    maxBytes: number
  ) => Promise<string>;
  readonly writeJson: ReturnType<typeof createHttpTransport>['writeJson'];
  readonly audit: (actor: string, requestId: string) => Promise<boolean>;
}

/** Secrets and the fixed agent address remain server-side. No browser-selected command. */
export function runtimeAgentConfiguration(
  env: NodeJS.ProcessEnv,
  isProduction: boolean
) {
  const address = env.PREFLIGHT_RUNTIME_AGENT_URL;
  const token = env.PREFLIGHT_RUNTIME_AGENT_TOKEN;
  if (!address && !token) return null;
  if (!address || !token || !/^[A-Za-z0-9_-]{43,128}$/.test(token))
    throw new Error('INVALID_PREFLIGHT_RUNTIME_CONFIGURATION');
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    throw new Error('INVALID_PREFLIGHT_RUNTIME_CONFIGURATION');
  }
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== '/' ||
    (url.protocol !== 'https:' &&
      !(
        url.protocol === 'http:' &&
        !isProduction &&
        ['127.0.0.1', 'localhost', 'host.docker.internal'].includes(
          url.hostname
        )
      ))
  )
    throw new Error('INVALID_PREFLIGHT_RUNTIME_CONFIGURATION');
  return { url: new URL('/runtime', url), token };
}

function validStatus(value: unknown): value is PreflightRuntimeStatus {
  if (!value || typeof value !== 'object') return false;
  const status = value as PreflightRuntimeStatus;
  return (
    Object.keys(status).sort().join(',') ===
      'environment,observedAt,operation,state,target' &&
    ['development', 'production'].includes(status.environment) &&
    ['preflight', 'funding-connector'].includes(status.target) &&
    ['running', 'stopped', 'unknown'].includes(status.state) &&
    typeof status.observedAt === 'string' &&
    Number.isFinite(Date.parse(status.observedAt)) &&
    (status.operation === null ||
      (isValidUuid(status.operation?.requestId) &&
        Object.keys(status.operation).sort().join(',') ===
          'finishedAt,requestId,startedAt,state' &&
        ['starting', 'succeeded', 'failed', 'uncertain'].includes(
          status.operation.state
        ) &&
        typeof status.operation.startedAt === 'string' &&
        Number.isFinite(Date.parse(status.operation.startedAt)) &&
        (status.operation.finishedAt === null ||
          (typeof status.operation.finishedAt === 'string' &&
            Number.isFinite(Date.parse(status.operation.finishedAt))))))
  );
}

export function createPreflightRuntimeHttpHandler(
  ports: RuntimePorts,
  config = runtimeAgentConfiguration(process.env, ports.isProduction),
  transport: typeof fetch = fetch
) {
  return async (
    req: IncomingMessage,
    res: ServerResponse
  ): Promise<boolean> => {
    const url = new URL(req.url ?? '/', ports.publicBaseOrigin);
    if (
      ![
        '/admin/engine-room/preflight-runtime',
        '/api/admin/engine-room/preflight-runtime'
      ].includes(url.pathname)
    )
      return false;
    res.setHeader('Cache-Control', 'private, no-store');
    if (!ports.ensureAdminAccess(req, res)) return true;
    const send = (status: number, code: string) =>
      ports.writeJson(req, res, status, { code });
    if (!['GET', 'POST'].includes(req.method ?? '')) {
      res.setHeader('Allow', 'GET, POST');
      send(405, 'METHOD_NOT_ALLOWED');
      return true;
    }
    if (!config) {
      send(503, 'PREFLIGHT_RUNTIME_NOT_CONFIGURED');
      return true;
    }
    if (
      [...url.searchParams.keys()].some((key) => key !== 'requestId') ||
      url.searchParams.getAll('requestId').length > 1 ||
      (url.searchParams.has('requestId') &&
        !isValidUuid(url.searchParams.get('requestId')))
    ) {
      send(400, 'INVALID_RUNTIME_REQUEST');
      return true;
    }
    let body: string | undefined;
    if (req.method === 'POST') {
      if (!ports.isOwner(req)) {
        send(403, 'OWNER_REQUIRED');
        return true;
      }
      if (req.headers.origin !== ports.publicBaseOrigin) {
        send(403, 'ORIGIN_FORBIDDEN');
        return true;
      }
      if (
        req.headers['content-type']?.split(';')[0].trim().toLowerCase() !==
        'application/json'
      ) {
        send(415, 'INVALID_RUNTIME_REQUEST');
        return true;
      }
      try {
        const input = JSON.parse(await ports.readBody(req, 2048));
        if (
          !input ||
          Array.isArray(input) ||
          url.search ||
          Object.keys(input).sort().join(',') !==
            'confirmation,environment,requestId,target' ||
          !isValidUuid(input.requestId) ||
          input.confirmation !== 'START_PREFLIGHT' ||
          !['development', 'production'].includes(input.environment) ||
          !['preflight', 'funding-connector'].includes(input.target)
        )
          throw new Error();
        body = JSON.stringify({ ...input, actor: ports.actor(req) });
      } catch {
        send(400, 'INVALID_RUNTIME_REQUEST');
        return true;
      }
      try {
        if (!(await ports.audit(ports.actor(req), JSON.parse(body).requestId)))
          throw new Error();
      } catch {
        send(503, 'PREFLIGHT_RUNTIME_AUDIT_UNAVAILABLE');
        return true;
      }
    }
    let dispatched = false;
    try {
      const target = new URL(config.url);
      target.search = url.search;
      // Verify the environment before any start, including a misrouted production agent.
      const call = (method: string, content?: string) =>
        transport(target, {
          method,
          body: content,
          headers: {
            Authorization: 'Bearer ' + config.token,
            ...(content ? { 'Content-Type': 'application/json' } : {})
          },
          redirect: 'error',
          signal: AbortSignal.timeout(15000)
        });
      const observation = await call('GET');
      const state: unknown = await observation.json();
      if (
        !observation.ok ||
        !validStatus(state) ||
        (state.environment === 'production') !== ports.isProduction
      )
        throw new Error();
      if (!body) ports.writeJson(req, res, 200, state);
      else {
        const expected = JSON.parse(body);
        if (
          expected.environment !== state.environment ||
          expected.target !== state.target
        ) {
          send(409, 'PREFLIGHT_RUNTIME_TARGET_CHANGED');
          return true;
        }
        dispatched = true;
        const response = await call('POST', body);
        const result: unknown = await response.json();
        if (response.status === 409) send(409, 'PREFLIGHT_RUNTIME_CONFLICT');
        else if (
          !response.ok ||
          !validStatus(result) ||
          result.operation?.requestId !== expected.requestId ||
          result.environment !== state.environment ||
          result.target !== state.target
        )
          throw new Error();
        else ports.writeJson(req, res, 202, result);
      }
    } catch {
      send(
        503,
        body && !dispatched
          ? 'PREFLIGHT_RUNTIME_CHECK_UNAVAILABLE'
          : 'PREFLIGHT_RUNTIME_UNAVAILABLE'
      );
    }
    return true;
  };
}
