import assert from 'node:assert/strict';
import test from 'node:test';
import pg from 'pg';

import { PublicationAutomationService } from '../../dist/apps/funding-api/src/publication-automation/service.js';
import { readEngineRoom } from '../../dist/apps/funding-api/src/admin-engine-room.service.js';
import { startDisposablePostgres } from './support/disposable-postgres.mjs';
import { buildRuntimeRoleSql } from '../../scripts/lib/database-runtime-role.mjs';

test(
  'actual process signals and cycle outcomes persist across readers without starting work from a read',
  { timeout: 90000 },
  async (t) => {
    const database = await startDisposablePostgres();
    let runtime;
    t.after(async () => {
      await runtime?.end();
      await database.stop();
    });
    const pool = database.pool;
    const env = {
      SOCIAL_PUBLICATION_MODE: 'disabled',
      SOCIAL_PUBLICATION_WORKER_ENABLED: 'false'
    };
    const service = new PublicationAutomationService(pool, {}, env);
    t.mock.method(globalThis, 'fetch', async () =>
      assert.fail('No provider call is authorized by this measurement fixture')
    );
    const initial = await service.workerActivity();
    assert.equal(initial.available, true);
    assert.equal(initial.lastSeenAt, null);
    assert.equal(
      (
        await pool.query(
          'SELECT count(*)::int AS count FROM publication_worker_activity'
        )
      ).rows[0].count,
      0
    );
    await Promise.all([service.heartbeat(), service.heartbeat()]);
    const replica = new PublicationAutomationService(pool, {}, env);
    const present = await replica.workerActivity();
    assert.ok(present.lastSeenAt);
    assert.equal(present.lastCycleCompletedAt, null);
    assert.equal(
      (
        await pool.query(
          'SELECT count(*)::int AS count FROM publication_worker_activity'
        )
      ).rows[0].count,
      1
    );
    await service.tick();
    const waiting = await replica.workerActivity();
    assert.ok(waiting.lastPausedAt);
    assert.ok(waiting.lastCycleStartedAt);
    assert.equal(waiting.lastCycleCompletedAt, null);
    // This is only the helper's disposable database, with no deliveries or provider access.
    await pool.query(
      'UPDATE publication_worker_settings SET enabled=TRUE WHERE id=TRUE'
    );
    await service.tick();
    const completed = await replica.workerActivity();
    assert.ok(completed.lastCycleCompletedAt);
    const originalGuard = service.guardEligibility.bind(service);
    let release;
    let entered;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const started = new Promise((resolve) => {
      entered = resolve;
    });
    service.guardEligibility = async () => {
      entered();
      await gate;
      return originalGuard();
    };
    const running = service.tick();
    await started;
    await service.heartbeat();
    const during = await replica.workerActivity();
    assert.equal(during.lastCycleCompletedAt, completed.lastCycleCompletedAt);
    await service.tick();
    assert.equal(
      (await replica.workerActivity()).lastCycleStartedAt,
      during.lastCycleStartedAt
    );
    release();
    await running;
    const canary = 'synthetic-private-database-token';
    service.guardEligibility = async () => {
      throw new Error(canary);
    };
    await assert.rejects(service.tick(), /synthetic-private-database-token/);
    const failed = await replica.workerActivity();
    assert.equal(failed.lastErrorCode, 'WORKER_CYCLE_FAILED');
    assert.ok(failed.lastErrorAt);
    assert.equal(JSON.stringify(failed).includes(canary), false);
    service.guardEligibility = originalGuard;
    await service.tick();
    const recovered = await replica.workerActivity();
    assert.ok(
      Date.parse(recovered.lastCycleCompletedAt) >=
        Date.parse(failed.lastErrorAt)
    );
    assert.equal(recovered.lastErrorAt, failed.lastErrorAt);
    const unavailablePool = {
      async connect() {
        const client = await pool.connect();
        return {
          release: () => client.release(),
          query(sql, ...args) {
            if (String(sql).includes('publication_worker_activity'))
              throw new Error(canary);
            return client.query(sql, ...args);
          }
        };
      },
      query(sql, ...args) {
        if (String(sql).includes('publication_worker_activity'))
          throw new Error(canary);
        return pool.query(sql, ...args);
      }
    };
    const withoutMeasurement = new PublicationAutomationService(
      unavailablePool,
      {},
      env
    );
    await withoutMeasurement.tick();
    const view = await readEngineRoom(
      {
        publications: async () => ({
          workerEnabled: true,
          feeds: [],
          deliveries: []
        }),
        workerActivity: () => withoutMeasurement.workerActivity(),
        connectorEnabled: false,
        localPreparationEnabled: false,
        connector: async () =>
          assert.fail('No Preflight request from a process read')
      },
      {}
    );
    assert.equal(view.publications.available, true);
    assert.equal(view.publications.workerActivity.available, false);
    assert.equal(JSON.stringify(view).includes(canary), false);
    const lock = await pool.connect();
    try {
      await lock.query('BEGIN');
      await lock.query(
        'LOCK TABLE publication_worker_activity IN ACCESS EXCLUSIVE MODE'
      );
      // A blocked measurement must time out instead of preventing the business cycle.
      await service.tick();
      await assert.rejects(
        replica.workerActivity(),
        (error) => error.code === '55P03' || error.code === '57014'
      );
    } finally {
      await lock.query('ROLLBACK');
      lock.release();
    }
    await service.tick();
    assert.ok((await replica.workerActivity()).lastCycleCompletedAt);
    assert.equal(
      (
        await pool.query(
          'SELECT count(*)::int AS count FROM publication_deliveries'
        )
      ).rows[0].count,
      0
    );
    assert.equal(
      (
        await pool.query(
          'SELECT enabled FROM publication_worker_settings WHERE id=TRUE'
        )
      ).rows[0].enabled,
      true
    );
    const role = 'og7_activity_runtime';
    const password = 'synthetic-worker-runtime-only-password-12345';
    await pool.query(
      buildRuntimeRoleSql(
        { role, password, database: pool.options.database },
        { create: true }
      )
    );
    runtime = new pg.Pool({ ...pool.options, user: role, password });
    const limited = new PublicationAutomationService(runtime, {}, env);
    await limited.heartbeat();
    assert.equal((await limited.workerActivity()).available, true);
    assert.ok((await limited.workerActivity()).lastSeenAt);
  }
);
