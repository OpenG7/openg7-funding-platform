import type {
  ApiRequest,
  ApiResponse,
  HttpDispatcherContext
} from './http-composition/contracts.js';
import type { createHttpTransport } from './http-transport.js';

type Transport = Pick<
  ReturnType<typeof createHttpTransport>,
  'writeResponseHeaders' | 'writeJson'
>;

/** Compare the public GET projection only. No private activity or payload crosses this boundary. */
export function publicProjectionEvents(
  match: HttpDispatcherContext['matcher']['routeMatches'],
  transport: Transport,
  read: () => Promise<{ generated_at?: string }>
) {
  const clients = new Set<ApiResponse>();
  let baseline: string | undefined;
  let pending = false,
    dirty = false,
    epoch = 0;
  function disconnect() {
    epoch++;
    baseline = undefined;
    for (const response of clients) response.end();
    clients.clear();
  }
  function changed() {
    if (!clients.size) return;
    if (pending) {
      dirty = true;
      return;
    }
    pending = true;
    const version = epoch;
    setTimeout(async () => {
      try {
        if (!clients.size || version !== epoch) return;
        const report = await read();
        if (version !== epoch) return;
        const next = JSON.stringify(report, (key, value) =>
          key === 'generated_at' || key === 'last_updated_at'
            ? undefined
            : value
        );
        if (next !== baseline) {
          baseline = next;
          for (const response of clients)
            if (!response.write('data: changed\n\n')) response.end();
        }
      } catch {
        disconnect();
      } finally {
        pending = false;
        if (dirty) {
          dirty = false;
          changed();
        }
      }
    }, 250).unref();
  }
  function handle(request: ApiRequest, response: ApiResponse) {
    if (!match(request.url, '/public/fund-events', '/api/public/fund-events'))
      return false;
    if (request.method !== 'GET' || clients.size >= 64) {
      transport.writeJson(
        request,
        response,
        request.method === 'GET' ? 503 : 405,
        { error: 'Stream unavailable.' }
      );
      return true;
    }
    transport.writeResponseHeaders(
      request,
      response,
      200,
      'text/event-stream; charset=utf-8',
      {
        'Cache-Control': 'no-store, no-transform',
        'X-Accel-Buffering': 'no'
      }
    );
    clients.add(response);
    response.write('retry: 5000\n\n');
    const ping = setInterval(() => {
      if (!response.write(': keepalive\n\n')) response.end();
    }, 15000);
    const expiry = setTimeout(() => response.end(), 300000);
    response.once('close', () => {
      clearInterval(ping);
      clearTimeout(expiry);
      clients.delete(response);
      if (!clients.size) {
        baseline = undefined;
        epoch++;
      }
    });
    if (baseline === undefined) changed();
    else response.write('data: changed\n\n');
    return true;
  }
  return { handle, disconnect, changed };
}
