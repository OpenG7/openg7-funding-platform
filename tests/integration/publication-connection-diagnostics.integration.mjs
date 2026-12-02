import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';

import { PublicationAutomationService } from '../../dist/apps/funding-api/src/publication-automation/service.js';
import { feedConfig } from '../../dist/apps/funding-api/src/publication-automation/policy.js';
import { PUBLICATION_CONNECTION_FAILURE_CODES } from '../../dist/packages/funding-core/src/index.js';
import {
  startDisposablePostgres,
  observePostgresTransactions
} from './support/disposable-postgres.mjs';

test(
  'connection diagnostics upgrade existing observations, persist safe causes atomically and invalidate old credentials',
  { timeout: 90000 },
  async (t) => {
    const database = await startDisposablePostgres({ migrate: false });
    t.after(database.stop);
    const pool = database.pool;
    const directory = new URL(
      '../../apps/funding-api/migrations/',
      import.meta.url
    );
    const migrations = (await readdir(directory))
      .filter((name) => /^\d{3}_.+\.sql$/.test(name))
      .sort();
    for (const name of migrations.filter(
      (name) => Number(name.slice(0, 3)) < 75
    )) {
      await pool.query(await readFile(new URL(name, directory), 'utf8'));
    }
    const id = 'openg20:facebook';
    const env = {
      SOCIAL_PUBLICATION_MODE: 'live',
      SOCIAL_PUBLICATION_OPENG20_FACEBOOK_ACCOUNT_ID: 'synthetic-page',
      SOCIAL_PUBLICATION_OPENG20_FACEBOOK_ACCESS_TOKEN: 'synthetic-token',
      SOCIAL_PUBLICATION_OPENG7_LINKEDIN_ACCOUNT_ID: 'synthetic-org',
      SOCIAL_PUBLICATION_OPENG7_LINKEDIN_ACCESS_TOKEN: 'synthetic-li-token'
    };
    await pool.query(
      "UPDATE publication_feeds SET connection='error',checked_at='2026-01-01T12:00:00Z',account_fingerprint=$2 WHERE id=$1",
      [id, feedConfig(id, env).fingerprint]
    );
    for (const name of migrations.filter(
      (name) => Number(name.slice(0, 3)) >= 75
    )) {
      await pool.query(await readFile(new URL(name, directory), 'utf8'));
    }
    const observed = observePostgresTransactions(pool);
    const service = new PublicationAutomationService(observed.pool, {}, env);
    const feed = async (feedId = id) =>
      (await service.feeds()).find((entry) => entry.id === feedId);
    const old = await feed();
    assert.equal(old.connection, 'error');
    assert.equal(old.checkedAt, '2026-01-01T12:00:00.000Z');
    assert.equal(old.connectionFailureCode, null);
    const canary = 'synthetic-private-provider-body-and-token';
    let reply = { status: 200, data: { id: 'synthetic-page' } };
    let lookups = 0;
    t.mock.method(globalThis, 'fetch', async (url, options) => {
      lookups++;
      assert.equal(observed.openTransactions, 0);
      assert.equal(options?.method ?? 'GET', 'GET');
      assert.match(String(url), /\/me\?fields=id$|\/organizationAcls\?/);
      if (reply.networkFailure) throw new Error(canary);
      return Response.json(reply.data ?? { error: { message: canary } }, {
        status: reply.status
      });
    });
    for (const [scenario, expected, target = id] of [
      [{ status: 401 }, 'PROVIDER_HTTP_401'],
      [{ status: 403 }, 'PROVIDER_HTTP_403'],
      [{ status: 429 }, 'PROVIDER_HTTP_429'],
      [{ status: 503 }, 'PROVIDER_UNAVAILABLE'],
      [{ status: 408 }, 'PROVIDER_UNAVAILABLE'],
      [{ status: 404 }, 'PROVIDER_REJECTED'],
      [{ status: 200, data: {} }, 'PROVIDER_INVALID_RESPONSE'],
      [{ status: 200, data: { id: 'different-page' } }, 'ACCOUNT_MISMATCH'],
      [{ networkFailure: true }, 'PROVIDER_UNREACHABLE'],
      [
        { status: 200, data: { elements: [] } },
        'ACCOUNT_PERMISSION',
        'openg7:linkedin'
      ]
    ]) {
      reply = scenario;
      await service.command(
        { action: 'check', feedId: target },
        'synthetic-owner'
      );
      const result = await feed(target);
      assert.equal(result.connection, 'error');
      assert.equal(result.connectionFailureCode, expected);
      assert.ok(Number.isFinite(Date.parse(result.checkedAt)));
    }
    const auditRows = (
      await pool.query(
        "SELECT metadata FROM admin_audit_log WHERE action='publication_automation.connection_check'"
      )
    ).rows;
    assert.equal(auditRows.length, 10);
    assert.equal(JSON.stringify(auditRows).includes(canary), false);
    assert.ok(
      auditRows.every((row) =>
        PUBLICATION_CONNECTION_FAILURE_CODES.includes(row.metadata.failureCode)
      )
    );
    assert.equal(JSON.stringify(await service.feeds()).includes(canary), false);
    // A legacy API knows checked_at but cannot associate a code with its new result.
    await pool.query(
      "UPDATE publication_feeds SET connection='error',checked_at=NOW() WHERE id=$1",
      [id]
    );
    assert.equal((await feed()).connectionFailureCode, null);
    env.SOCIAL_PUBLICATION_OPENG20_FACEBOOK_ACCESS_TOKEN =
      'synthetic-new-token';
    assert.equal((await feed()).connection, 'unchecked');
    assert.equal((await feed()).connectionFailureCode, null);
    reply = { status: 200, data: { id: 'synthetic-page' } };
    await service.command({ action: 'check', feedId: id }, 'synthetic-owner');
    assert.equal((await feed()).connection, 'ready');
    assert.equal((await feed()).connectionFailureCode, null);
    const previous = await feed();
    const failingPool = {
      query: (...args) => pool.query(...args),
      async connect() {
        const client = await pool.connect();
        return {
          release: () => client.release(),
          query: (sql, ...args) => {
            if (sql.startsWith('INSERT INTO admin_audit_log'))
              throw new Error('synthetic audit unavailable');
            return client.query(sql, ...args);
          }
        };
      }
    };
    const failingService = new PublicationAutomationService(
      failingPool,
      {},
      env
    );
    reply = { status: 403 };
    await assert.rejects(
      failingService.command(
        { action: 'check', feedId: id },
        'synthetic-owner'
      ),
      /synthetic audit unavailable/
    );
    assert.deepEqual(await feed(), previous);
    const before = lookups;
    env.SOCIAL_PUBLICATION_OPENG20_FACEBOOK_EXPIRES_AT = '2020-01-01T00:00:00Z';
    await service.command({ action: 'check', feedId: id }, 'synthetic-owner');
    assert.equal((await feed()).connectionFailureCode, 'TOKEN_EXPIRED');
    env.SOCIAL_PUBLICATION_OPENG20_FACEBOOK_EXPIRES_AT = '2099-01-01T00:00:00Z';
    assert.equal((await feed()).connectionFailureCode, null);
    reply = { status: 200, data: { id: 'synthetic-page' } };
    await service.command({ action: 'check', feedId: id }, 'synthetic-owner');
    assert.equal((await feed()).connection, 'ready');
    assert.equal((await feed()).connectionFailureCode, null);
    assert.equal(lookups, before + 1);
    delete env.SOCIAL_PUBLICATION_OPENG20_FACEBOOK_EXPIRES_AT;
    env.SOCIAL_PUBLICATION_OPENG20_FACEBOOK_ACCESS_TOKEN = '';
    await service.command({ action: 'check', feedId: id }, 'synthetic-owner');
    assert.equal((await feed()).connectionFailureCode, 'CONNECTION_REQUIRED');
    env.SOCIAL_PUBLICATION_MODE = 'disabled';
    await service.command({ action: 'check', feedId: id }, 'synthetic-owner');
    assert.equal((await feed()).connectionFailureCode, 'DISABLED');
    assert.equal(lookups, before + 1);
    for (const code of PUBLICATION_CONNECTION_FAILURE_CODES) {
      await pool.query(
        'UPDATE publication_feeds SET connection_failure_code=$2,connection_failure_at=checked_at WHERE id=$1',
        [id, code]
      );
    }
    await assert.rejects(
      pool.query(
        'UPDATE publication_feeds SET connection_failure_code=$2 WHERE id=$1',
        [id, canary]
      ),
      { code: '23514' }
    );
    assert.equal(
      (
        await pool.query(
          'SELECT count(*)::int AS count FROM publication_deliveries'
        )
      ).rows[0].count,
      0
    );
  }
);
