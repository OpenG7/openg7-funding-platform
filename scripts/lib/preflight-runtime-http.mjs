import { timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';

const isUuid = (value) =>
  typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

/** Shared authenticated protocol; its caller fixes the target and owns the lifetime. */
export function createRuntimeAgentServer({ config, runtime, token }) {
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(token ?? ''))
    throw new Error('INVALID_RUNTIME_TOKEN');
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
  return server;
}
