import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { EventEmitter, once } from 'node:events';
import { observePublicFunding } from '../dist/apps/funding-web/src/app/features/funding/services/public-funding-events.js';
import { publicProjectionEvents } from '../dist/apps/funding-api/src/public-projection-events.js';
import { createSandboxEvents } from '../dist/apps/funding-api/src/sandbox-events.js';
import { createHttpTransport } from '../dist/apps/funding-api/src/http-transport.js';
import { createRouteMatcher } from '../dist/apps/funding-api/src/http-routing.js';
import { sandboxDispatchClock } from '../dist/apps/funding-api/src/sandbox-dispatch-clock.js';
import {
  observeSandbox,
  watchSandbox
} from '../dist/apps/funding-web/src/app/features/funding/services/sandbox-events.js';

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
      canSeeBackup: (req) => req.headers['x-test-role'] === 'owner',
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
    const second = await fetch(url, {
      headers: { ...headers, 'x-test-role': 'owner' }
    });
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
    for (const payload of ['calendar', 'calendar', 'worker', 'dispatch'])
      clients[0].emit('notification', {
        channel: 'og7_sandbox_change',
        payload
      });
    for (const connection of [reader, peer])
      assert.equal(
        (await connection.read()).value,
        'data: calendar,worker\n\n'
      );
    clients[0].emit('notification', {
      channel: 'og7_sandbox_change',
      payload: 'backup'
    });
    assert.equal((await peer.read()).value, 'data: backup\n\n');
    await fetch(base + '/api/admin/contribution-activity/present', {
      method: 'POST'
    });
    await new Promise((resolve) => setTimeout(resolve, 150));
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

test('subscribers share one session stream and ignore unrelated topics', async (t) => {
  let generation = 1,
    opens = 0,
    controller,
    signal;
  let role = 'owner';
  const client = {
    identity: () => ({ id: 'admin', sessionId: 'session', role }),
    sessionGeneration: () => generation,
    openSandboxEvents: async (s) => {
      opens++;
      signal = s;
      return new Response(
        new ReadableStream({
          start(c) {
            controller = c;
          }
        }),
        { headers: { 'content-type': 'text/event-stream' } }
      );
    }
  };
  const reads = [];
  const subscribe = (topic) =>
    observeSandbox(client, { topics: [topic], read: () => reads.push(topic) });
  const one = subscribe('worker'),
    two = subscribe('calendar');
  t.after(one);
  t.after(two);
  const send = async (frames) => {
    controller.enqueue(new TextEncoder().encode(frames));
    await new Promise((resolve) => setImmediate(resolve));
  };
  await send('data: ready\n\ndata: work');
  await send('er\n\ndata: journey\n\n');
  assert.deepEqual(reads, ['worker', 'calendar', 'worker']);
  assert.equal(opens, 1);
  one();
  assert.equal(signal.aborted, false);
  role = 'reader';
  await send('data: calendar\n\n');
  assert.equal(reads.length, 3);
  role = 'owner';
  generation++;
  await send('data: calendar\n\n');
  assert.equal(reads.length, 3);
  two();
  assert.equal(signal.aborted, true);
});

test('mock dispatch wakes without a browser, coalesces hints and catches deadlines', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 });
  let cycles = 0;
  const gate = Promise.withResolvers();
  const clock = sandboxDispatchClock(
    {
      query: async (_, [start]) => ({
        rows: [{ due: start.getTime() < 2000 ? new Date(2000) : null }]
      })
    },
    {
      tick: async () => {
        if (++cycles === 1) await gate.promise;
      }
    }
  );
  const flush = async (ms) => {
    t.mock.timers.tick(ms);
    await new Promise((resolve) => setImmediate(resolve));
  };
  clock.wake();
  clock.wake();
  await flush(100);
  assert.equal(cycles, 1);
  clock.wake();
  clock.wake();
  await flush(200);
  assert.equal(cycles, 1);
  gate.resolve();
  await flush(0);
  await flush(100);
  assert.equal(cycles, 2);
  await flush(599);
  assert.equal(cycles, 2);
  await flush(1);
  assert.equal(cycles, 3);
  await flush(30000);
  assert.equal(cycles, 3);
});

test('LISTEN remains active without SSE viewers and filters worker feedback', async () => {
  const client = Object.assign(new EventEmitter(), { query: async () => {} });
  let wakes = 0;
  createSandboxEvents({
    pool: { connect: async () => client },
    wakeDispatch: () => wakes++
  });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(wakes, 1);
  for (const payload of ['worker', 'journey', 'publication', 'dispatch'])
    client.emit('notification', { channel: 'og7_sandbox_change', payload });
  assert.equal(wakes, 2);
});

test(
  'public projection reveals no business data and ignores timestamp-only updates',
  { timeout: 5000 },
  async (t) => {
    const transport = createHttpTransport({
      isProduction: false,
      allowedOrigins: []
    });
    let amount = 0,
      reads = 0;
    const projection = publicProjectionEvents(
      createRouteMatcher('http://localhost').routeMatches,
      transport,
      async () => ({
        generated_at: String(++reads),
        last_updated_at: String(reads),
        amount
      })
    );
    const server = createServer((req, res) => {
      if (!projection.handle(req, res)) res.end();
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => {
      projection.disconnect();
      server.closeAllConnections();
      server.close();
    });
    const url =
      'http://127.0.0.1:' + server.address().port + '/api/public/fund-events';
    assert.equal((await fetch(url, { method: 'POST' })).status, 405);
    const response = await fetch(url);
    const reader = response.body
      .pipeThrough(new TextDecoderStream())
      .getReader();
    let frames = '';
    while (!frames.includes('changed')) frames += (await reader.read()).value;
    assert.equal(frames, 'retry: 5000\n\ndata: changed\n\n');
    projection.changed();
    await new Promise((resolve) => setTimeout(resolve, 400));
    assert.equal(reads, 2);
    amount = 1575;
    projection.changed();
    assert.equal((await reader.read()).value, 'data: changed\n\n');
    assert.equal(reads, 3);
    projection.disconnect();
    assert.equal((await reader.read()).done, true);
  }
);

test('public browser waits for an advertised stream, merges bursts and releases on hide', async (t) => {
  const previous = new Map(
    ['window', 'document', 'EventSource'].map((key) => [
      key,
      Object.getOwnPropertyDescriptor(globalThis, key)
    ])
  );
  t.after(() => {
    stop();
    for (const [key, value] of previous)
      if (value) Object.defineProperty(globalThis, key, value);
      else delete globalThis[key];
  });
  const sources = [];
  globalThis.window = {};
  globalThis.document = Object.assign(new EventTarget(), { hidden: false });
  globalThis.EventSource = class {
    constructor(url) {
      assert.equal(url, '/api/public/fund-events');
      sources.push(this);
    }
    close() {
      this.closed = true;
    }
  };
  let reads = 0;
  const gate = Promise.withResolvers();
  const stop = observePublicFunding(
    () => true,
    async () => {
      reads++;
      await gate.promise;
    },
    30000,
    Promise.resolve()
  );
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(sources.length, 1);
  for (const data of ['private', 'changed', 'changed', 'changed'])
    sources[0].onmessage({ data });
  assert.equal(reads, 1);
  gate.resolve();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(reads, 2);
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(sources[0].closed, true);
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  stop();
  assert.equal(sources[1].closed, true);
});
