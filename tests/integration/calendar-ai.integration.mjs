import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import {
  createCalendarAiRelay,
  readCalendarAi
} from '../../dist/apps/funding-api/src/preflight/calendar-ai.js';
import { PublicationWorkshopService } from '../../dist/apps/funding-api/src/preflight/workshop.js';
import { confirmCalendarReservation } from '../../dist/apps/funding-api/src/preflight/calendar-confirmation.js';
import { PublicationAutomationService } from '../../dist/apps/funding-api/src/publication-automation/service.js';
import { approveFixtureSubject } from './support/moderation-fixture.mjs';
import { PreflightClientError } from '../../dist/apps/funding-api/src/preflight/client.js';
import { startDisposablePostgres } from './support/disposable-postgres.mjs';
import { recordFixtureSponsorshipAgreement } from './support/sponsorship-agreement-fixture.mjs';
import { workshopRemoteDetail } from '../support/publication-workshop-fixture.mjs';
import { readyDetail } from '../support/preflight-ready-fixture.mjs';
const config = {
  enabled: true,
  editorialConnector: false,
  tenantId: 'synthetic-calendar',
  baseUrl: 'https://preflight.invalid',
  tokenUrl: 'https://identity.invalid/token',
  clientId: 'synthetic-client',
  clientSecret: 'synthetic-secret',
  requestTimeoutMs: 1000,
  maxCostUsd: 0
};
test(
  'Preflight completion durably starts calendar inference once; uncertain responses, fencing and private proposals',
  { timeout: 120000 },
  async (t) => {
    const db = await startDisposablePostgres();
    t.after(db.stop);
    const { pool } = db;
    let failAfterSubmit = false;
    let duringCalendar = null;
    const missions = new Map();
    const sent = [];
    const client = {
      async notifySourceUpdate() {
        return { duplicate: false, invalidated: 0 };
      },
      async submit(mission) {
        sent.push(mission);
        if (!missions.has(mission.missionId)) {
          if (mission.workflow.type === 'publication-calendar-preparation-v1') {
            const detail = readyDetail(mission);
            detail.results.find((r) => r.kind === 'draft').output.body =
              JSON.stringify({
                selections: mission.input.calendarContext.items.map((item) => ({
                  itemId: item.id,
                  optionId: item.options[0].id,
                  reason: 'Simulation: first permitted slot'
                }))
              });
            missions.set(mission.missionId, detail);
          } else missions.set(mission.missionId, workshopRemoteDetail(mission));
        }
        if (
          failAfterSubmit &&
          mission.workflow.type === 'publication-calendar-preparation-v1'
        ) {
          failAfterSubmit = false;
          throw new PreflightClientError('preflight_timeout', true);
        }
        return {
          mission: missions.get(mission.missionId).mission,
          duplicate: false
        };
      },
      async getMission(id) {
        if (!missions.has(id))
          throw new PreflightClientError('preflight_http_error', false, 404);
        const detail = missions.get(id);
        if (
          detail.mission.workflow.type ===
            'publication-calendar-preparation-v1' &&
          duringCalendar
        ) {
          const effect = duringCalendar;
          duringCalendar = null;
          await effect(detail);
        }
        return detail;
      }
    };
    async function fixture(fixed = false) {
      const id = (
        await pool.query(
          `INSERT INTO fund_contributions(contribution_type,amount_cents,currency,status,paid_at,sponsor_company_name,sponsor_contact_email,sponsor_public_summary,public_display_consent,sponsor_review_status,sponsor_site_visibility_held) VALUES('sponsorship_interest',25000,'CAD','paid',NOW(),'Synthetic calendar partner','private@example.invalid','Synthetic preparation',TRUE,'approved',TRUE) RETURNING id`
        )
      ).rows[0].id;
      await recordFixtureSponsorshipAgreement(pool, id, {
        channels: ['website', 'facebook']
      });
      let fixedAt = null;
      if (fixed) {
        const { publicationDateTimeUtc } =
          await import('../../dist/packages/funding-core/src/index.js');
        fixedAt = publicationDateTimeUtc(
          new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10) +
            'T18:00',
          'America/Toronto'
        );
        const obligation = (
          await pool.query(
            `SELECT o.id FROM sponsorship_obligations o JOIN sponsorship_commitments c ON c.id=o.commitment_id WHERE c.contribution_id=$1 AND o.channel='facebook' LIMIT 1`,
            [id]
          )
        ).rows[0].id;
        const slot = (
          await pool.query(
            `INSERT INTO publication_slots(feed_target,channel,starts_at,capacity) VALUES('openg7','facebook',$1,1) RETURNING id`,
            [fixedAt]
          )
        ).rows[0].id;
        const batch = (
          await pool.query(
            `INSERT INTO sponsor_publication_batches(channel,capacity,slot_id) VALUES('facebook',1,$1) RETURNING id`,
            [slot]
          )
        ).rows[0].id;
        await pool.query(
          `INSERT INTO sponsor_publication_drafts(contribution_id,feed_target,channel,title,body,disclosure_text,obligation_id,batch_id) VALUES($1,'openg7','facebook','Synthetic fixed draft','Private body','Synthetic disclosure',$2,$3)`,
          [id, obligation, batch]
        );
      }
      const workshop = new PublicationWorkshopService(pool, config, { client });
      let job;
      for (let pass = 0; pass < 10 && !job; pass++) {
        await workshop.tick();
        job = (
          await pool.query(
            'SELECT * FROM calendar_ai_jobs WHERE contribution_id=$1',
            [id]
          )
        ).rows[0];
      }
      assert.ok(
        job,
        'import creates a durable job without an additional admin action'
      );
      return { id, job, workshop, fixedAt };
    }
    const first = await fixture();
    await first.workshop.tick();
    assert.equal(
      (
        await pool.query(
          'SELECT * FROM calendar_ai_jobs WHERE contribution_id=$1',
          [first.id]
        )
      ).rowCount,
      1
    );
    const relay = createCalendarAiRelay(pool, config, client);
    async function tickJob(id) {
      for (let pass = 0; pass < 10; pass++) {
        await relay.tick();
        const state = (
          await pool.query('SELECT state FROM calendar_ai_jobs WHERE id=$1', [
            id
          ])
        ).rows[0].state;
        if (!['queued', 'processing'].includes(state)) return;
      }
    }
    failAfterSubmit = true;
    await relay.tick();
    assert.equal(
      (
        await pool.query('SELECT state FROM calendar_ai_jobs WHERE id=$1', [
          first.job.id
        ])
      ).rows[0].state,
      'waiting'
    );
    await pool.query('UPDATE calendar_ai_jobs SET next_attempt_at=NOW()');
    await Promise.all([
      relay.tick(),
      createCalendarAiRelay(pool, config, client).tick()
    ]);
    const observation = await readCalendarAi(pool, config.tenantId, first.id);
    assert.equal(observation.jobs[0].state, 'review_ready');
    assert.equal(observation.jobs[0].simulated, true);
    assert.ok(observation.jobs[0].slots.length);
    const requests = sent.filter(
      (m) => m.workflow.type === 'publication-calendar-preparation-v1'
    );
    assert.equal(requests.length, 2);
    assert.deepEqual(requests[0], requests[1]);
    assert.ok(!JSON.stringify(requests).includes('private@example.invalid'));
    assert.equal(
      (await pool.query('SELECT * FROM publication_slots')).rowCount,
      0,
      'preparation is not a reservation'
    );
    assert.equal(
      (await pool.query('SELECT * FROM publication_deliveries')).rowCount,
      0,
      'no delivery or approval'
    );
    assert.equal(
      (
        await pool.query(
          "SELECT * FROM admin_audit_log WHERE action='calendar_ai.prepared'"
        )
      ).rowCount,
      1
    );
    const handoff = await fixture();
    await tickJob(handoff.job.id);
    let proposal = (await handoff.workshop.read(handoff.id)).proposal;
    assert.ok(proposal);
    const service = new PublicationAutomationService(
      pool,
      {},
      {
        SOCIAL_PUBLICATION_MODE: 'mock',
        SOCIAL_PUBLICATION_WORKER_ENABLED: 'false'
      }
    );
    // A running native planner must neither bypass AI nor overwrite the unadopted source baseline.
    await service.prepare('openg7:facebook', 'synthetic-planner');
    assert.equal(
      (
        await pool.query(
          'SELECT id FROM sponsor_publication_drafts WHERE contribution_id=$1',
          [handoff.id]
        )
      ).rowCount,
      0
    );
    await handoff.workshop.adopt(
      {
        contributionId: handoff.id,
        proposalId: proposal.id,
        expectedSourceVersion: proposal.sourceVersion,
        requestId: randomUUID()
      },
      'synthetic-admin'
    );
    await approveFixtureSubject(pool, { type: 'sponsorship', id: handoff.id });
    const planned = (await readCalendarAi(pool, config.tenantId, handoff.id))
      .jobs[0];
    assert.equal(
      planned.state,
      'review_ready',
      'editorial adoption preserves an unchanged scheduling basis'
    );
    const slot = planned.slots[0];
    assert.ok(slot.obligationId);
    const input = {
      contributionId: handoff.id,
      jobId: planned.id,
      obligationId: slot.obligationId,
      optionId: slot.id,
      planDigest: planned.planDigest,
      requestId: randomUUID(),
      confirmed: true
    };
    const feeds = (db) => service.feeds(db);
    await assert.rejects(
      confirmCalendarReservation(
        pool,
        config.tenantId,
        { ...input, planDigest: '0'.repeat(64) },
        'synthetic-admin',
        feeds
      ),
      { code: 'CALENDAR_PLAN_CHANGED' }
    );
    await service.prepare('openg7:facebook', 'synthetic-planner');
    assert.equal(
      (
        await pool.query(
          `SELECT job.id FROM publication_deliveries job JOIN sponsor_publication_drafts draft ON draft.batch_id=job.batch_id WHERE draft.contribution_id=$1`,
          [handoff.id]
        )
      ).rowCount,
      0,
      'no delivery before reservation confirmation'
    );
    let lostCommit = false;
    const uncertainPool = {
      query: (...args) => pool.query(...args),
      async connect() {
        const db = await pool.connect();
        return {
          release: (...args) => db.release(...args),
          async query(sql, ...args) {
            const result = await db.query(sql, ...args);
            if (sql === 'COMMIT' && !lostCommit) {
              lostCommit = true;
              throw new Error('Synthetic lost commit response');
            }
            return result;
          }
        };
      }
    };
    await Promise.all([
      confirmCalendarReservation(
        uncertainPool,
        config.tenantId,
        input,
        'synthetic-admin',
        feeds
      ),
      confirmCalendarReservation(
        pool,
        config.tenantId,
        input,
        'synthetic-admin',
        feeds
      )
    ]);
    assert.equal(
      lostCommit,
      true,
      'The exact receipt reconciles an acknowledged commit with a lost response'
    );
    assert.equal(
      (
        await pool.query(
          'SELECT * FROM calendar_ai_reservations WHERE job_id=$1',
          [planned.id]
        )
      ).rowCount,
      1
    );
    await assert.rejects(
      confirmCalendarReservation(
        pool,
        config.tenantId,
        input,
        'another-admin',
        feeds
      ),
      { code: 'CALENDAR_REQUEST_CONFLICT' }
    );
    const confirmed = (await readCalendarAi(pool, config.tenantId, handoff.id))
      .jobs[0].slots[0];
    assert.equal(confirmed.reservation.startsAt, slot.startsAt);
    await assert.rejects(
      confirmCalendarReservation(
        pool,
        config.tenantId,
        { ...input, requestId: randomUUID() },
        'synthetic-admin',
        feeds
      ),
      { code: 'CALENDAR_ALREADY_CONFIRMED' }
    );
    // Cadence edits after confirmation must not substitute a different execution date.
    await pool.query(
      "UPDATE publication_feeds SET weekdays='{0,1,2,3,4,5,6}',local_time='23:59' WHERE id='openg7:facebook'"
    );
    await service.prepare('openg7:facebook', 'synthetic-planner');
    const deliveries = (
      await pool.query(
        `SELECT job.status,job.scheduled_at FROM publication_deliveries job JOIN sponsor_publication_drafts draft ON draft.batch_id=job.batch_id WHERE draft.contribution_id=$1`,
        [handoff.id]
      )
    ).rows;
    assert.equal(deliveries.length, 1);
    assert.equal(deliveries[0].scheduled_at.toISOString(), slot.startsAt);
    assert.equal(
      deliveries[0].status,
      'draft',
      'reservation is not publication authorization'
    );
    // Restore the cadence for independent conflict and expiry cases below.
    await pool.query(
      "UPDATE publication_feeds SET weekdays='{2,4}',local_time='10:00' WHERE id='openg7:facebook'"
    );
    await pool.query(
      'UPDATE fund_contributions SET public_display_consent=FALSE WHERE id=$1',
      [first.id]
    );
    assert.equal(
      (await readCalendarAi(pool, config.tenantId, first.id)).jobs[0].state,
      'obsolete'
    );
    const second = await fixture();
    duringCalendar = async () => {
      await pool.query(
        'UPDATE fund_contributions SET public_display_consent=FALSE WHERE id=$1',
        [second.id]
      );
    };
    await tickJob(second.job.id);
    assert.equal(
      (
        await pool.query('SELECT state FROM calendar_ai_jobs WHERE id=$1', [
          second.job.id
        ])
      ).rows[0].state,
      'obsolete'
    );
    const third = await fixture();
    duringCalendar = async (detail) => {
      detail.results.find((r) => r.kind === 'draft').output.body =
        JSON.stringify({ selections: [] });
    };
    await tickJob(third.job.id);
    assert.equal(
      (
        await pool.query('SELECT state FROM calendar_ai_jobs WHERE id=$1', [
          third.job.id
        ])
      ).rows[0].state,
      'blocked'
    );
    const fourth = await fixture();
    duringCalendar = async (detail) => {
      const option = detail.mission.input.calendarContext.items[0].options[0];
      const [target, channel] = option.feedId.split(':');
      await pool.query(
        'INSERT INTO publication_slots(feed_target,channel,starts_at,capacity) VALUES($1,$2,$3,1)',
        [target, channel, option.startsAt]
      );
    };
    await tickJob(fourth.job.id);
    assert.equal(
      (
        await pool.query(
          'SELECT error_code FROM calendar_ai_jobs WHERE id=$1',
          [fourth.job.id]
        )
      ).rows[0].error_code,
      'CALENDAR_SLOT_CONFLICT'
    );
    const fixed = await fixture(true);
    await tickJob(fixed.job.id);
    const fixedView = (await readCalendarAi(pool, config.tenantId, fixed.id))
      .jobs[0];
    assert.equal(fixedView.state, 'review_ready');
    assert.equal(
      fixedView.slots[0].startsAt,
      fixed.fixedAt,
      'AI must preserve a fixed 18h reservation inherited through a batch'
    );
    const scoped = await readCalendarAi(pool, config.tenantId, randomUUID());
    assert.equal(scoped.jobs.length, 0);
    assert.equal((await readCalendarAi(pool, 'other-tenant')).jobs.length, 0);
  }
);

test(
  '079 preserves an existing legacy calendar job and adds no reservation or delivery',
  { timeout: 120000 },
  async (t) => {
    const db = await startDisposablePostgres({ migrate: false });
    t.after(db.stop);
    const directory = new URL(
      '../../apps/funding-api/migrations/',
      import.meta.url
    );
    for (const file of (await readdir(directory))
      .filter((f) => /^\d+_.+\.sql$/.test(f) && Number(f.slice(0, 3)) < 79)
      .sort())
      await db.pool.query(await readFile(new URL(file, directory), 'utf8'));
    const id = (
      await db.pool.query(
        "INSERT INTO fund_contributions(contribution_type,amount_cents,currency,status) VALUES('sponsorship_interest',1500,'CAD','pending') RETURNING id"
      )
    ).rows[0].id;
    const schema = (await readdir(directory)).find((f) => f.startsWith('078_'));
    assert.ok(schema);
    const jobId = randomUUID();
    await db.pool.query(
      "INSERT INTO calendar_ai_jobs(id,tenant_id,contribution_id,parent_mission_id,origin,source_version,source_digest,state) VALUES($1,'synthetic-upgrade',$2,$3,'workshop',1,'legacy','queued')",
      [jobId, id, randomUUID()]
    );
    await db.pool.query(
      await readFile(
        new URL('079_calendar_ai_reservations.sql', directory),
        'utf8'
      )
    );
    const row = (
      await db.pool.query('SELECT * FROM calendar_ai_jobs WHERE id=$1', [jobId])
    ).rows[0];
    assert.equal(row.requires_confirmation, false);
    assert.equal(row.state, 'queued');
    assert.equal(row.source_digest, 'legacy');
    assert.equal(
      (await db.pool.query('SELECT * FROM calendar_ai_reservations')).rowCount,
      0
    );
    assert.equal(
      (await db.pool.query('SELECT * FROM publication_deliveries')).rowCount,
      0
    );
  }
);
