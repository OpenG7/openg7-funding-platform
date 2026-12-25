import type { Pool, PoolClient } from 'pg';

import type {
  ApiRequest,
  ApiResponse,
  HttpDispatcherContext
} from './http-composition/contracts.js';
import type { createHttpTransport } from './http-transport.js';

type Dependencies = Pick<
  ReturnType<typeof createHttpTransport>,
  'writeResponseHeaders' | 'writeJson'
> & {
  projection?: {
    changed(): void;
    disconnect(): void;
    handle(request: ApiRequest, response: ApiResponse): boolean;
  };
  canSeeBackup?: (request: ApiRequest) => boolean;
  wakeDispatch?: () => void;
  pool?: Pool | null;
  routeMatches: HttpDispatcherContext['matcher']['routeMatches'];
  ensureAdminAccess(request: ApiRequest, response: ApiResponse): boolean;
};

/** One disposable sandbox per API process. Never send identifiers or business data. */
export function createSandboxEvents({
  pool,
  wakeDispatch,
  projection,
  canSeeBackup,
  routeMatches,
  ensureAdminAccess,
  writeResponseHeaders,
  writeJson
}: Dependencies) {
  const owners = new WeakSet<ApiResponse>();
  const subscribers = new Set<ApiResponse>();
  let pending: NodeJS.Timeout | undefined;
  const topics = new Set<string>();
  function invalidate(topic = 'changed') {
    if (!subscribers.size) return;
    topics.add(topic);
    if (pending || !subscribers.size) return;
    pending = setTimeout(() => {
      pending = undefined;
      const batch = topics.has('changed') ? ['changed'] : [...topics];
      topics.clear();
      for (const stream of subscribers) {
        const frame = batch
          .filter((topic) => topic !== 'backup' || owners.has(stream))
          .join(',');
        if (!frame) continue;
        if (
          !stream.destroyed &&
          !stream.writableEnded &&
          !stream.write(`data: ${frame}\n\n`)
        )
          stream.end();
      }
    }, 100);
  }
  // Share one LISTEN connection across tabs. A broken subscription forces
  // clients back to ordinary authorized GETs until a new LISTEN succeeds.
  let listening: Promise<void> | undefined;
  async function subscribe(database: Pool) {
    let client: PoolClient | undefined;
    let released = false;
    const disconnect = () => {
      if (released) return;
      released = true;
      listening = undefined;
      if (wakeDispatch) setTimeout(startListener, 5000).unref();
      projection?.disconnect();
      client?.release(true);
      for (const stream of subscribers) stream.end();
    };
    try {
      client = await database.connect();
      client.once('error', disconnect);
      client.once('end', disconnect);
      client.on('notification', (event) => {
        if (event.channel !== 'og7_sandbox_change') return;
        const topic = event.payload ?? '';
        if (topic === 'projection') return projection?.changed();
        if (topic === 'contribution') projection?.changed();
        if (topic === 'dispatch') return wakeDispatch?.();
        invalidate(
          [
            'worker',
            'calendar',
            'publication',
            'journey',
            'contribution',
            'backup'
          ].includes(topic)
            ? topic
            : 'changed'
        );
      });
      await client.query('LISTEN og7_sandbox_change');
    } catch {
      disconnect();
      throw new Error('Sandbox events unavailable');
    }
  }
  function startListener() {
    if (!pool || listening) return;
    listening = subscribe(pool);
    void listening.then(wakeDispatch, () => {});
  }
  if (wakeDispatch) startListener();
  return (request: ApiRequest, response: ApiResponse): boolean => {
    if (projection?.handle(request, response)) return true;
    if (
      projection &&
      request.method === 'GET' &&
      routeMatches(
        request.url,
        '/public/fund-transparency',
        '/api/public/fund-transparency'
      )
    )
      response.setHeader('X-OpenG7-Fund-Events', '1');
    if (
      !routeMatches(
        request.url,
        '/admin/sandbox-events',
        '/api/admin/sandbox-events'
      )
    ) {
      if (
        subscribers.size &&
        !routeMatches(
          request.url,
          '/admin/contribution-activity/present',
          '/api/admin/contribution-activity/present',
          '/admin/backups',
          '/api/admin/backups',
          '/admin/search',
          '/api/admin/search'
        ) &&
        // Planning the review is a read of the current media, not an approval.
        !routeMatches(
          request.url,
          '/admin/sponsorships/media/approve-all/plan',
          '/api/admin/sponsorships/media/approve-all/plan'
        ) &&
        ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method ?? '')
      ) {
        response.once('finish', () => {
          if (response.statusCode >= 200 && response.statusCode < 300)
            invalidate();
        });
      }
      return false;
    }
    if (!ensureAdminAccess(request, response)) return true;
    if (request.method !== 'GET') {
      writeJson(
        request,
        response,
        405,
        { code: 'METHOD_NOT_ALLOWED', error: 'GET required.' },
        { Allow: 'GET' }
      );
      return true;
    }
    if (subscribers.size >= 32) {
      writeJson(request, response, 503, {
        code: 'STREAM_LIMIT',
        error: 'Stream temporarily unavailable.'
      });
      return true;
    }
    if (response.destroyed) return true;
    writeResponseHeaders(
      request,
      response,
      200,
      'text/event-stream; charset=utf-8',
      {
        'Cache-Control': 'private, no-store, no-transform',
        'X-Accel-Buffering': 'no'
      }
    );
    if (canSeeBackup?.(request)) owners.add(response);
    subscribers.add(response);
    // Bound session lifetime and force a new authorized snapshot even for worker changes.
    const expiry = setTimeout(() => {
      response.end('data: renew\n\n');
    }, 20000);
    response.once('close', () => {
      clearTimeout(expiry);
      subscribers.delete(response);
    });
    const ready = () => {
      if (!response.destroyed && !response.writableEnded)
        response.write('data: ready\n\n');
    };
    if (pool) {
      listening ??= subscribe(pool);
      void listening.then(ready, () => response.end());
    } else ready();
    return true;
  };
}
