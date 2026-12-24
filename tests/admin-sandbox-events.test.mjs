import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { EventEmitter, once } from 'node:events';
import { createSandboxEvents } from '../dist/apps/funding-api/src/sandbox-events.js';
import { createHttpTransport } from '../dist/apps/funding-api/src/http-transport.js';
import { createRouteMatcher } from '../dist/apps/funding-api/src/http-routing.js';
import { watchSandbox } from '../dist/apps/funding-web/src/app/features/funding/services/sandbox-events.js';

test(
  'isolated sandbox authorizes streams, coalesces writes and never sends business data',
  { timeout: 5000 },
  async (t) => {
    const transport = createHttpTransport({
      isProduction: false,
      allowedOrigins: []
    });
    const clients = [];
    const released = [];
    const events = createSandboxEvents({
      pool: {
        async connect() {
          const client = Object.assign(new EventEmitter(), {
            query: async (sql) =>
              assert.equal(sql, 'LISTEN og7_sandbox_change'),
            release: (destroy) => released.push(destroy)
          });
          clients.push(client);
          return client;
        }
      },
      ...transport,
      ...createRouteMatcher('http://localhost'),
      ensureAdminAccess(req, res) {
        if (req.headers.authorization === 'synthetic') return true;
        transport.writeJson(req, res, 403, { code: 'DENIED' });
        return false;
      }
    });
    const server = createServer((req, res) => {
      if (!events(req, res)) {
        res.statusCode = req.url === '/failed' ? 409 : 200;
        res.end();
      }
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => {
      server.closeAllConnections();
      server.close();
    });
    const base = 'http://127.0.0.1:' + server.address().port;
    const url = base + '/api/admin/sandbox-events';
    const headers = { authorization: 'synthetic' };
    assert.equal((await fetch(url)).status, 403);
    assert.equal((await fetch(url, { headers, method: 'POST' })).status, 405);
    const stream = await fetch(url, { headers });
    assert.match(stream.headers.get('cache-control'), /no-store/);
    assert.match(stream.headers.get('content-type'), /^text\/event-stream/);
    const reader = stream.body.pipeThrough(new TextDecoderStream()).getReader();
    assert.equal((await reader.read()).value, 'data: ready\n\n');
    await fetch(base + '/failed', { method: 'POST' });
    await fetch(base + '/api/admin/sponsorships/media/approve-all/plan', {
      method: 'POST'
    });
    await new Promise((resolve) => setTimeout(resolve, 150));
    const start = Date.now();
    await Promise.all(
      [1, 2].map(() => fetch(base + '/synthetic', { method: 'POST' }))
    );
    assert.equal((await reader.read()).value, 'data: changed\n\n');
    assert.ok(Date.now() - start >= 75);
    const second = await fetch(url, { headers });
    const peer = second.body.pipeThrough(new TextDecoderStream()).getReader();
    assert.equal((await peer.read()).value, 'data: ready\n\n');
    assert.equal(clients.length, 1);
    clients[0].emit('notification', {
      channel: 'og7_sandbox_change',
      payload: 'synthetic'
    });
    for (const connection of [reader, peer]) {
      assert.equal((await connection.read()).value, 'data: changed\n\n');
    }
    clients[0].emit('error', new Error('offline'));
    clients[0].emit('end');
    assert.deepEqual(released, [true]);
    assert.ok((await reader.read()).done && (await peer.read()).done);
    const replacement = await fetch(url, { headers });
    assert.equal(clients.length, 2);
    await replacement.body.cancel();
  }
);

test(
  'stream parser handles split frames, reconnects after renewal and falls back on failure',
  { timeout: 3000 },
  async (t) => {
    let opens = 0,
      reads = 0;
    const states = [];
    const fallback = Promise.withResolvers();
    const stop = watchSandbox(
      async () => {
        if (++opens > 1) throw new TypeError('offline');
        return new Response(
          new ReadableStream({
            start(c) {
              for (const piece of [
                'data: rea',
                'dy\n',
                '\ndata: changed\r\n\r\ndata: renew\n\n'
              ])
                c.enqueue(new TextEncoder().encode(piece));
              c.close();
            }
          }),
          { headers: { 'content-type': 'text/event-stream' } }
        );
      },
      () => reads++,
      (state) => {
        states.push(state);
        if (state === 'fallback') fallback.resolve();
      }
    );
    t.after(stop);
    await fallback.promise;
    assert.deepEqual(states, ['connecting', 'live', 'fallback']);
    assert.equal(reads, 3);
    assert.equal(opens, 2);
  }
);
