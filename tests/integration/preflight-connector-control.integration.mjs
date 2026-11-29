import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import pg from 'pg';
import { startDisposablePostgres } from './support/disposable-postgres.mjs';
import { buildRuntimeRoleSql } from '../../scripts/lib/database-runtime-role.mjs';
import { createConnectorControl } from '../../dist/apps/funding-api/src/preflight/activation.js';
import { readConnectorSetting } from '../../dist/apps/funding-api/src/preflight/activation-settings.js';
import {
  enqueueActivatedPreflightMission,
  preflightTransaction
} from '../../dist/apps/funding-api/src/preflight/repository.js';
import { assertProductionDatabasePrivileges } from '../../dist/apps/funding-api/src/database-runtime-security.js';
import { createPreflightConnectorWorker } from '../../dist/apps/funding-api/src/preflight/worker.js';

const config = {
  enabled: true,
  administrativeControl: true,
  initiallyEnabled: false,
  tenantId: 'synthetic-control',
  maxCostUsd: 0
};
const input = (version, enabled = true) => ({
  requestId: randomUUID(),
  target: config.tenantId,
  expectedVersion: version,
  enabled,
  confirmation: enabled
    ? 'ACTIVATE_PREFLIGHT_CONNECTOR'
    : 'SUSPEND_PREFLIGHT_CONNECTOR'
});

test(
  'persistent turbine control: additive migration, readiness, atomic audit, replay, concurrency and suspended producer',
  { timeout: 120000 },
  async (t) => {
    const { pool, stop } = await startDisposablePostgres({ migrate: false });
    let runtimePool;
    t.after(async () => {
      await runtimePool?.end();
      await stop();
    });
    t.diagnostic('Disposable database ready');
    const directory = new URL(
      '../../apps/funding-api/migrations/',
      import.meta.url
    );
    const migrations = (await readdir(directory))
      .filter((name) => /^\d+_.+\.sql$/.test(name))
      .sort();
    for (const name of migrations.filter((name) => !name.startsWith('074_')))
      await pool.query(await readFile(new URL(name, directory), 'utf8'));
    t.diagnostic('Prior migrations applied');
    let verifies = 0;
    let failVerification = false;
    const control = createConnectorControl(pool, config, async () => {
      verifies++;
      if (failVerification) throw new Error('private provider detail');
    });
    assert.deepEqual((await control.read()).blockers, ['schema_required']);
    await pool.query(
      await readFile(
        new URL('074_preflight_connector_control.sql', directory),
        'utf8'
      )
    );
    assert.equal((await control.read()).enabled, false);
    assert.deepEqual((await control.read()).blockers, ['relay_unavailable']);
    await assert.rejects(control.change(input(0), 'owner'), {
      code: 'PREFLIGHT_CONTROL_RELAY_UNAVAILABLE'
    });
    assert.equal(verifies, 0);
    const workerId = randomUUID();
    await pool.query(
      'INSERT INTO preflight_worker_heartbeats(worker_id,tenant_id) VALUES($1,$2)',
      [workerId, config.tenantId]
    );
    // A legacy worker heartbeat must not authorize control it cannot honor.
    assert.deepEqual((await control.read()).blockers, ['relay_unavailable']);
    const relay = createPreflightConnectorWorker({
      pool,
      settings: config,
      client: new Proxy(
        {},
        {
          get: () => () => {
            throw new Error('Suspended relay must not call the provider');
          }
        }
      )
    });
    assert.deepEqual(await relay.tick(), { delivered: 0, polled: 0 });
    await relay.stop();
    assert.deepEqual((await control.read()).blockers, []);
    failVerification = true;
    await assert.rejects(control.change(input(0), 'owner'), {
      code: 'PREFLIGHT_CONTROL_CONNECTION_UNAVAILABLE'
    });
    assert.equal((await control.read()).version, 0);
    failVerification = false;
    const command = input(0);
    const [a, b] = await Promise.all([
      control.change(command, 'owner'),
      control.change(command, 'owner')
    ]);
    assert.deepEqual(a, b);
    assert.equal(a.version, 1);
    assert.equal(await control.enabled(), true);
    assert.deepEqual(
      (await control.read(command.requestId, 'owner')).receipt,
      a
    );
    await assert.rejects(control.read(command.requestId, 'other-owner'), {
      code: 'PREFLIGHT_CONTROL_CONFLICT'
    });
    await assert.rejects(
      control.change({ ...command, enabled: false }, 'owner'),
      { code: 'PREFLIGHT_CONTROL_CONFLICT' }
    );
    await assert.rejects(control.change(command, 'other-owner'), {
      code: 'PREFLIGHT_CONTROL_CONFLICT'
    });
    const count = await pool.query(
      "SELECT count(*)::int AS n FROM admin_audit_log WHERE action='preflight.connector.activated'"
    );
    assert.equal(count.rows[0].n, 1);
    assert.equal(
      (await pool.query('SELECT count(*)::int n FROM preflight_missions'))
        .rows[0].n,
      0
    );
    const races = await Promise.allSettled([
      control.change(input(1, false), 'owner'),
      control.change(input(1, false), 'owner')
    ]);
    assert.equal(races.filter((x) => x.status === 'fulfilled').length, 1);
    assert.equal(
      races.find((x) => x.status === 'rejected').reason.code,
      'PREFLIGHT_CONTROL_VERSION_CONFLICT'
    );
    assert.equal(await control.enabled(), false);
    assert.equal(
      await createConnectorControl(pool, config, async () => {}).enabled(),
      false
    );
    await preflightTransaction(pool, async (db) =>
      assert.equal(
        await enqueueActivatedPreflightMission(db, randomUUID(), config),
        null
      )
    );
    assert.equal((await readConnectorSetting(pool, config)).version, 2);
    // Audit failure must roll back both the setting and the command receipt.
    await pool.query(`CREATE FUNCTION synthetic_fail_connector_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action='preflight.connector.activated' THEN RAISE EXCEPTION 'synthetic failure'; END IF; RETURN NEW; END; $$;
    CREATE TRIGGER synthetic_fail_connector_audit BEFORE INSERT ON admin_audit_log FOR EACH ROW EXECUTE FUNCTION synthetic_fail_connector_audit()`);
    const failed = input(2);
    await assert.rejects(control.change(failed, 'owner'));
    assert.equal((await control.read()).version, 2);
    assert.equal((await control.read(failed.requestId, 'owner')).receipt, null);
    await pool.query(
      'DROP TRIGGER synthetic_fail_connector_audit ON admin_audit_log'
    );
    // Limited application grants also support the new immutable receipt.
    const role = 'synthetic_connector_runtime';
    const password = 'synthetic-disposable-password-at-least-32';
    await pool.query(
      buildRuntimeRoleSql(
        { role, password, database: pool.options.database },
        { create: true }
      )
    );
    t.diagnostic('Runtime grants prepared');
    runtimePool = new pg.Pool({ ...pool.options, user: role, password });

    await assertProductionDatabasePrivileges(runtimePool, true);
    const runtime = createConnectorControl(runtimePool, config, async () => {});
    assert.deepEqual((await runtime.read()).blockers, []);
    const enabled = await runtime.change(input(2), 'owner');
    assert.equal(enabled.version, 3);
    await assert.rejects(
      runtimePool.query('UPDATE preflight_connector_commands SET actor=$1', [
        'other-owner'
      ]),
      { code: '42501' }
    );
    await assert.rejects(
      pool.query('UPDATE preflight_connector_commands SET actor=$1', [
        'other-owner'
      ]),
      { code: '23514' }
    );
    // A replay still reconciles after the relay disappears; it never resubmits or rechecks OAuth.
    await pool.query(
      "UPDATE preflight_worker_heartbeats SET seen_at=NOW()-INTERVAL '5 minutes'"
    );
    const previous = verifies;
    assert.deepEqual(await control.change(command, 'owner'), a);
    assert.equal(verifies, previous);
    await runtime.change(input(3, false), 'owner');
    assert.equal(await runtime.enabled(), false);
  }
);
