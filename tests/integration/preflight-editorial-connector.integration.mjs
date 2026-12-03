import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import pg from 'pg';
import { buildRuntimeRoleSql } from '../../scripts/lib/database-runtime-role.mjs';

import { PublicationWorkshopService } from '../../dist/apps/funding-api/src/preflight/workshop.js';
import { createPreflightConnectorWorker } from '../../dist/apps/funding-api/src/preflight/worker.js';
import { PreflightClientError } from '../../dist/apps/funding-api/src/preflight/client.js';
import {
  enqueueActivatedPreflightMission,
  connectorStatus
} from '../../dist/apps/funding-api/src/preflight/repository.js';
import { withPostgresTransaction } from '../../dist/apps/funding-api/src/postgres-transaction.js';
import {
  startDisposablePostgres,
  observePostgresTransactions
} from './support/disposable-postgres.mjs';
import { recordFixtureSponsorshipAgreement } from './support/sponsorship-agreement-fixture.mjs';
import { workshopRemoteDetail } from '../support/publication-workshop-fixture.mjs';

const config = {
  enabled: true,
  administrativeControl: true,
  initiallyEnabled: false,
  editorialConnector: true,
  tenantId: 'synthetic-editorial-connector',
  baseUrl: 'https://preflight.invalid',
  tokenUrl: 'https://identity.invalid/token',
  clientId: 'synthetic-client',
  clientSecret: 'synthetic-secret',
  requestTimeoutMs: 1000,
  maxCostUsd: 0
};

async function regressionDossier(pool) {
  const id = (
    await pool.query(`INSERT INTO fund_contributions(contribution_type,amount_cents,currency,status,paid_at,
    sponsor_company_name,sponsor_contact_email,sponsor_public_summary,public_display_consent,sponsor_review_status,sponsor_site_visibility_held)
    VALUES('sponsorship_interest',25000,'CAD','paid',NOW(),'Synthetic regression partner','private@example.invalid',
      'Synthetic private preparation',TRUE,'approved',TRUE) RETURNING id`)
  ).rows[0].id;
  await recordFixtureSponsorshipAgreement(pool, id, {
    channels: ['website', 'facebook']
  });
  const commitment = (
    await pool.query(
      'SELECT id FROM sponsorship_commitments WHERE contribution_id=$1',
      [id]
    )
  ).rows[0].id;
  return { id, commitment };
}

function regressionRemote() {
  const missions = new Map(),
    submitted = [],
    invalidated = [];
  return {
    submitted,
    invalidated,
    client: {
      async notifySourceUpdate(event) {
        invalidated.push(event);
        return { duplicate: false, invalidated: 0 };
      },
      async getMission(id) {
        if (!missions.has(id))
          throw new PreflightClientError('preflight_http_error', false, 404);
        return missions.get(id);
      },
      async submit(mission) {
        submitted.push(mission);
        const detail = workshopRemoteDetail(mission);
        missions.set(mission.missionId, detail);
        return { mission: detail.mission, duplicate: false };
      }
    }
  };
}

test(
  'standalone relay skips inactive untracked sources and processes the next valid dossier',
  { timeout: 240000 },
  async (t) => {
    const { pool, stop } = await startDisposablePostgres();
    t.after(stop);
    const inactive = await regressionDossier(pool);
    await pool.query(
      "UPDATE fund_contributions SET status='refunded' WHERE id=$1",
      [inactive.id]
    );
    const active = await regressionDossier(pool);
    const remote = regressionRemote();
    const service = new PublicationWorkshopService(
      pool,
      { ...config, administrativeControl: false, editorialConnector: false },
      { client: remote.client }
    );
    await service.tick();
    const event = (
      await pool.query(
        'SELECT revision,processed_revision FROM preflight_workshop_events WHERE contribution_id=$1',
        [inactive.id]
      )
    ).rows[0];
    assert.equal(event.processed_revision, event.revision);
    assert.equal((await service.read(inactive.id)).mission, null);
    await assert.rejects(
      service.prepare(
        {
          contributionId: inactive.id,
          expectedSourceVersion: null,
          requestId: randomUUID()
        },
        'synthetic-owner'
      ),
      { code: 'PUBLICATION_WORKSHOP_SOURCE_INACTIVE' }
    );
    assert.equal(
      (await service.read(active.id)).mission.status,
      'review_ready'
    );
    assert.deepEqual(
      remote.submitted.map((mission) => mission.source.subjectId),
      [active.commitment]
    );
    assert.equal(
      remote.invalidated.some(
        (event) => event.source.subjectId === inactive.commitment
      ),
      false
    );
    await service.tick();
    assert.equal(
      remote.submitted.length,
      1,
      'the skipped source cannot poison later passes or duplicate valid work'
    );
  }
);

test(
  'new paid dossiers captured during a pause resume once without historical backfill',
  { timeout: 240000 },
  async (t) => {
    const { pool, stop } = await startDisposablePostgres();
    t.after(stop);
    const historical = await regressionDossier(pool);
    const disabled = await regressionDossier(pool);
    assert.equal(
      await withPostgresTransaction(pool, (db) =>
        enqueueActivatedPreflightMission(db, disabled.commitment, {
          enabled: false,
          tenantId: '',
          maxCostUsd: 0,
          editorialConnector: true
        })
      ),
      null
    );
    await pool.query(
      'INSERT INTO preflight_connector_settings(tenant_id,enabled,version) VALUES($1,TRUE,1)',
      [config.tenantId]
    );
    const remote = regressionRemote();
    const service = new PublicationWorkshopService(pool, config, {
      client: remote.client
    });
    const worker = createPreflightConnectorWorker({
      pool,
      settings: config,
      client: remote.client,
      workshop: service
    });
    t.after(() => worker.stop());
    await worker.tick();
    assert.equal(
      remote.submitted.length,
      0,
      'enabling the relay alone must not backfill historical events'
    );
    await pool.query(
      'UPDATE preflight_connector_settings SET enabled=FALSE,version=2 WHERE tenant_id=$1',
      [config.tenantId]
    );
    // Existing standalone history without canonical metadata must not be reset by a replay during the pause.
    const legacy = await regressionDossier(pool);
    const oldService = new PublicationWorkshopService(
      pool,
      { ...config, administrativeControl: false, editorialConnector: false },
      { client: remote.client }
    );
    let old = await oldService.prepare(
      {
        contributionId: legacy.id,
        expectedSourceVersion: null,
        requestId: randomUUID()
      },
      'synthetic-owner'
    );
    await pool.query(
      "UPDATE preflight_workshop_missions SET mission_status='completed' WHERE id=$1",
      [old.mission.id]
    );
    old = await oldService.prepare(
      {
        contributionId: legacy.id,
        expectedSourceVersion: old.sourceVersion,
        requestId: randomUUID()
      },
      'synthetic-owner'
    );
    await pool.query(
      "UPDATE preflight_workshop_missions SET mission_status='completed' WHERE id=$1",
      [old.mission.id]
    );
    await pool.query('DELETE FROM preflight_sources WHERE contribution_id=$1', [
      legacy.id
    ]);
    await withPostgresTransaction(pool, (db) =>
      enqueueActivatedPreflightMission(db, legacy.commitment, config)
    );
    assert.equal(
      (
        await pool.query(
          'SELECT count(*) FROM preflight_sources WHERE contribution_id=$1',
          [legacy.id]
        )
      ).rows[0].count,
      '0'
    );
    const pending = await regressionDossier(pool);
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        withPostgresTransaction(pool, (db) =>
          enqueueActivatedPreflightMission(db, pending.commitment, config)
        )
      )
    );
    assert.ok(results.every((result) => result === null));
    const intent = (
      await pool.query(
        'SELECT source_version,source_hash,snapshot FROM preflight_sources WHERE contribution_id=$1',
        [pending.id]
      )
    ).rows[0];
    assert.ok(
      intent,
      'a paused, provisioned connector must retain the new paid source'
    );
    assert.equal(intent.snapshot.preparationMode, 'connector-editorial');
    assert.match(intent.source_hash, /^[a-f0-9]{64}$/);
    assert.equal(
      (
        await pool.query(
          'SELECT count(*) FROM preflight_workshop_missions WHERE contribution_id=$1',
          [pending.id]
        )
      ).rows[0].count,
      '0'
    );
    await worker.tick();
    assert.equal(remote.submitted.length, 0);
    assert.equal(remote.invalidated.length, 0);
    assert.equal((await service.read(pending.id)).canPrepare, false);
    // If the dossier loses eligibility while paused, resume invalidates instead of generating content.
    const withdrawn = await regressionDossier(pool);
    await withPostgresTransaction(pool, (db) =>
      enqueueActivatedPreflightMission(db, withdrawn.commitment, config)
    );
    await pool.query(
      "UPDATE fund_contributions SET status='refunded' WHERE id=$1",
      [withdrawn.id]
    );
    await pool.query(
      'UPDATE preflight_connector_settings SET enabled=TRUE,version=3 WHERE tenant_id=$1',
      [config.tenantId]
    );
    for (let index = 0; index < 3; index++) await worker.tick();
    const resumed = await service.read(pending.id);
    assert.equal(resumed.mission.status, 'review_ready');
    assert.ok(resumed.sourceVersion > intent.source_version);
    assert.deepEqual(
      remote.submitted.map((mission) => mission.source.subjectId),
      [pending.commitment]
    );
    const firstMissionId = resumed.mission.id;
    await withPostgresTransaction(pool, (db) =>
      enqueueActivatedPreflightMission(db, pending.commitment, config)
    );
    await worker.tick();
    assert.equal((await service.read(pending.id)).mission.id, firstMissionId);
    assert.equal(
      (await service.read(legacy.id)).sourceVersion,
      old.sourceVersion
    );
    assert.equal(remote.submitted.length, 1);
    for (const untouched of [historical, disabled])
      assert.equal(
        (
          await pool.query(
            'SELECT count(*) FROM preflight_sources WHERE contribution_id=$1',
            [untouched.id]
          )
        ).rows[0].count,
        '0'
      );
    assert.equal((await service.read(withdrawn.id)).proposal, null);
    assert.equal(
      (await pool.query('SELECT count(*) FROM social_publication_jobs')).rows[0]
        .count,
      '0'
    );
  }
);

test(
  'connector owns editorial versions, pause, receipt recovery and private human adoption',
  { timeout: 240000 },
  async (t) => {
    const { pool, stop } = await startDisposablePostgres();
    let runtimePool;
    t.after(async () => {
      await runtimePool?.end();
      await stop();
    });
    const context = (
      await pool.query(
        'SELECT current_database() AS database,current_user AS owner'
      )
    ).rows[0];
    const runtimePassword = 'synthetic-disposable-runtime-password-123456789';
    await pool.query(
      buildRuntimeRoleSql(
        {
          ...context,
          role: 'editorial_test_runtime',
          password: runtimePassword
        },
        { create: true }
      )
    );
    runtimePool = new pg.Pool({
      ...pool.options,
      user: 'editorial_test_runtime',
      password: runtimePassword
    });
    const observed = observePostgresTransactions(runtimePool);
    const remote = new Map();
    const calls = [];
    let loseResponse = true;
    const client = {
      async notifySourceUpdate(event) {
        assert.equal(observed.openTransactions, 0);
        calls.push(['source', event.source.version]);
        return { duplicate: false, invalidated: 0 };
      },
      async getMission(id) {
        assert.equal(observed.openTransactions, 0);
        calls.push(['read', id]);
        if (!remote.has(id))
          throw new PreflightClientError('preflight_http_error', false, 404);
        return remote.get(id);
      },
      async submit(mission) {
        assert.equal(observed.openTransactions, 0);
        calls.push(['submit', mission.missionId]);
        remote.set(mission.missionId, workshopRemoteDetail(mission));
        if (loseResponse) {
          loseResponse = false;
          throw new PreflightClientError('preflight_timeout', true);
        }
        return {
          mission: { id: mission.missionId, status: 'review_ready' },
          duplicate: false
        };
      }
    };
    const fixture = async () => {
      const id = (
        await pool.query(`INSERT INTO fund_contributions(contribution_type,amount_cents,currency,status,paid_at,
      sponsor_company_name,sponsor_contact_email,sponsor_public_summary,public_display_consent,sponsor_review_status,sponsor_site_visibility_held)
      VALUES('sponsorship_interest',50000,'CAD','paid',NOW(),'Synthetic partner','private@example.invalid','Original public presentation',TRUE,'approved',TRUE)
      RETURNING id`)
      ).rows[0].id;
      await recordFixtureSponsorshipAgreement(pool, id, {
        channels: ['website', 'facebook', 'linkedin']
      });
      const commitment = (
        await pool.query(
          'SELECT id FROM sponsorship_commitments WHERE contribution_id=$1',
          [id]
        )
      ).rows[0].id;
      return { id, commitment };
    };
    const historical = await fixture();
    const tracked = await fixture();
    const legacyTracked = await fixture();
    const legacyWorkshop = new PublicationWorkshopService(
      pool,
      { ...config, administrativeControl: false, editorialConnector: false },
      { client }
    );
    const legacyState = await legacyWorkshop.prepare(
      {
        contributionId: legacyTracked.id,
        expectedSourceVersion: null,
        requestId: randomUUID()
      },
      'synthetic-owner'
    );
    const legacyPayload = (
      await pool.query(
        'SELECT payload FROM preflight_workshop_missions WHERE id=$1',
        [legacyState.mission.id]
      )
    ).rows[0].payload;
    remote.set(legacyPayload.missionId, workshopRemoteDetail(legacyPayload));
    await pool.query(
      "UPDATE preflight_workshop_missions SET delivery='uncertain' WHERE id=$1",
      [legacyState.mission.id]
    );
    // Reproduce the old schema's history before a common source owner was recorded.
    await pool.query('DELETE FROM preflight_sources WHERE contribution_id=$1', [
      legacyTracked.id
    ]);
    // Existing generic missions keep their history. The editorial revision must be higher.
    const legacy = { enabled: true, tenantId: config.tenantId, maxCostUsd: 0 };
    await withPostgresTransaction(pool, (db) =>
      enqueueActivatedPreflightMission(db, tracked.commitment, legacy)
    );
    const legacyVersion = (
      await pool.query(
        'SELECT source_version FROM preflight_sources WHERE commitment_id=$1',
        [tracked.commitment]
      )
    ).rows[0].source_version;
    const service = new PublicationWorkshopService(observed.pool, config, {
      client
    });
    const worker = createPreflightConnectorWorker({
      pool: observed.pool,
      settings: config,
      client,
      workshop: service
    });
    t.after(() => worker.stop());
    await worker.tick();
    assert.deepEqual(
      calls,
      [],
      'a paused relay only heartbeats, even with a legacy pending request'
    );
    assert.equal((await service.read(tracked.id)).canPrepare, false);
    await assert.rejects(
      service.prepare(
        {
          contributionId: tracked.id,
          expectedSourceVersion: null,
          requestId: randomUUID()
        },
        'synthetic-owner'
      ),
      { code: 'PUBLICATION_WORKSHOP_CONNECTOR_SUSPENDED' }
    );
    await pool.query(
      'INSERT INTO preflight_connector_settings(tenant_id,enabled,version) VALUES($1,TRUE,1)',
      [config.tenantId]
    );
    await worker.tick();
    await worker.tick();
    const reclaimed = await service.read(legacyTracked.id);
    assert.equal(reclaimed.mission.id, legacyState.mission.id);
    assert.equal(reclaimed.sourceVersion, legacyState.sourceVersion);
    assert.equal(reclaimed.mission.status, 'review_ready');
    let state = await service.read(tracked.id);
    assert.equal(state.sourceVersion, legacyVersion + 1);
    assert.equal(state.mission.delivery, 'uncertain');
    assert.equal(calls.filter(([kind]) => kind === 'submit').length, 1);
    const payload = (
      await pool.query(
        'SELECT payload FROM preflight_workshop_missions WHERE id=$1',
        [state.mission.id]
      )
    ).rows[0].payload;
    assert.deepEqual(
      payload.input.editorialContext.destinations
        .map((d) => d.destination)
        .sort(),
      ['facebook', 'linkedin', 'website']
    );
    assert.equal(
      JSON.stringify(payload).includes('private@example.invalid'),
      false
    );
    assert.equal(
      (
        await pool.query(
          'SELECT count(*) FROM preflight_workshop_missions WHERE contribution_id=$1',
          [historical.id]
        )
      ).rows[0].count,
      '0'
    );
    assert.equal(
      (
        await pool.query(
          "SELECT count(*) FROM preflight_outbox WHERE status='pending' AND commitment_id=$1",
          [tracked.commitment]
        )
      ).rows[0].count,
      '0'
    );
    assert.equal(
      (
        await pool.query(
          'SELECT count(*) FROM preflight_missions WHERE current AND commitment_id=$1',
          [tracked.commitment]
        )
      ).rows[0].count,
      '0'
    );
    const pending = await connectorStatus(pool, config.tenantId, true);
    assert.equal(pending.pending, 1);
    // Recover a lost acknowledgement by reading the exact mission, without another submission.
    await pool.query(
      'UPDATE preflight_workshop_missions SET next_attempt_at=NOW() WHERE id=$1',
      [state.mission.id]
    );
    await worker.tick();
    state = await service.read(tracked.id);
    assert.equal(state.mission.status, 'review_ready');
    assert.equal(state.canAdopt, true);
    assert.equal(calls.filter(([kind]) => kind === 'submit').length, 1);
    assert.equal(
      (await connectorStatus(pool, config.tenantId, true)).pending,
      0
    );
    // Automatic detection and duplicate events reuse the same mission and source version.
    const ids = await Promise.all(
      Array.from({ length: 5 }, () =>
        withPostgresTransaction(pool, (db) =>
          enqueueActivatedPreflightMission(db, tracked.commitment, config)
        )
      )
    );
    assert.ok(ids.every((id) => id === state.mission.id));
    assert.equal(
      (await service.read(tracked.id)).sourceVersion,
      state.sourceVersion
    );
    await assert.rejects(
      withPostgresTransaction(pool, (db) =>
        enqueueActivatedPreflightMission(db, tracked.commitment, legacy)
      ),
      /PREFLIGHT_PREPARATION_MODE_CONFLICT/
    );
    const oldWorkshop = new PublicationWorkshopService(
      pool,
      { ...config, administrativeControl: false, editorialConnector: false },
      { client }
    );
    await assert.rejects(oldWorkshop.tick(), {
      code: 'PUBLICATION_WORKSHOP_TRANSPORT_CONFLICT'
    });
    // Pause prevents new work, but human adoption remains private and idempotent.
    await pool.query(
      'UPDATE preflight_connector_settings SET enabled=FALSE,version=version+1 WHERE tenant_id=$1',
      [config.tenantId]
    );
    const beforePause = calls.length;
    await worker.tick();
    assert.equal(calls.length, beforePause);
    state = await service.read(tracked.id);
    assert.equal(state.transport.enabled, false);
    assert.equal(state.canPrepare, false);
    assert.equal(state.canAdopt, true);
    const adoption = {
      contributionId: tracked.id,
      proposalId: state.proposal.id,
      expectedSourceVersion: state.sourceVersion,
      requestId: randomUUID()
    };
    await service.adopt(adoption, 'synthetic-owner');
    await service.adopt(adoption, 'synthetic-owner');
    assert.equal(
      (await pool.query('SELECT count(*) FROM preflight_workshop_adoptions'))
        .rows[0].count,
      '1'
    );
    assert.equal(
      (
        await pool.query(
          'SELECT sponsor_site_visibility_held FROM fund_contributions WHERE id=$1',
          [tracked.id]
        )
      ).rows[0].sponsor_site_visibility_held,
      true
    );
    assert.equal(
      (
        await pool.query(
          'SELECT count(*) FROM sponsor_publication_drafts WHERE contribution_id=$1 AND (approved_at IS NOT NULL OR published_at IS NOT NULL)',
          [tracked.id]
        )
      ).rows[0].count,
      '0'
    );
    assert.equal(
      (await pool.query('SELECT count(*) FROM social_publication_jobs')).rows[0]
        .count,
      '0'
    );
    assert.equal(
      calls.length,
      beforePause,
      'adoption never contacts Preflight'
    );
    const previousVersion = state.sourceVersion;
    await pool.query(
      "UPDATE fund_contributions SET sponsor_public_summary='Changed synthetic presentation' WHERE id=$1",
      [tracked.id]
    );
    await worker.tick();
    assert.equal(
      calls.length,
      beforePause,
      'source changes stay pending during suspension'
    );
    await pool.query(
      'UPDATE preflight_connector_settings SET enabled=TRUE,version=version+1 WHERE tenant_id=$1',
      [config.tenantId]
    );
    await worker.tick();
    state = await service.read(tracked.id);
    assert.equal(state.sourceVersion, previousVersion + 1);
    assert.equal(state.history.filter((p) => !p.obsolete).length, 1);
    assert.equal(calls.filter(([kind]) => kind === 'submit').length, 2);
    assert.equal(
      (
        await pool.query(
          'SELECT count(*) FROM preflight_workshop_missions WHERE contribution_id=$1',
          [historical.id]
        )
      ).rows[0].count,
      '0'
    );
  }
);
