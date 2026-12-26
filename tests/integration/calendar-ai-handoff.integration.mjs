import test from 'node:test';
import { environment } from '../support/sandbox-environment.mjs';
import { recoverCollectives } from '../../dist/apps/funding-api/src/preflight/sandbox-collective-recovery.js';
import { prepareClosingGroups } from '../../dist/apps/funding-api/src/publication-automation/sandbox-collective.js';

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { startDisposablePostgres } from './support/disposable-postgres.mjs';
import { approveFixtureSubject } from './support/moderation-fixture.mjs';
import { workshopRemoteDetail } from '../support/publication-workshop-fixture.mjs';
import { readyDetail } from '../support/preflight-ready-fixture.mjs';
import { PreflightClientError } from '../../dist/apps/funding-api/src/preflight/client.js';
import { PublicationWorkshopService } from '../../dist/apps/funding-api/src/preflight/workshop.js';
import {
  createCalendarAiRelay,
  readCalendarAi
} from '../../dist/apps/funding-api/src/preflight/calendar-ai.js';
import { confirmCalendarReservation } from '../../dist/apps/funding-api/src/preflight/calendar-confirmation.js';
import { prepareCalendarRequest } from '../../dist/apps/funding-api/src/preflight/calendar-options.js';
import { PublicationAutomationService } from '../../dist/apps/funding-api/src/publication-automation/service.js';
import { fulfil } from '../../dist/apps/funding-api/src/sponsorship-fulfilment/evidence-write.js';
import { withPostgresTransaction } from '../../dist/apps/funding-api/src/postgres-transaction.js';
import { qualifySponsorshipCommitment } from '../../dist/apps/funding-api/src/sponsorship-commitments/qualification.js';
import {
  calendarAiObligationState,
  createSponsorshipOfferSnapshot
} from '../../dist/packages/funding-core/src/index.js';

const config = {
  enabled: true,
  editorialConnector: false,
  tenantId: 'synthetic-review',
  baseUrl: 'https://preflight.invalid',
  tokenUrl: 'https://identity.invalid/token',
  clientId: 'synthetic',
  clientSecret: 'synthetic',
  requestTimeoutMs: 1000,
  maxCostUsd: 0
};
test(
  'assisted calendar handoffs cover every benefit, collective capacity and independent fulfilments',
  { timeout: 120000 },
  async (t) => {
    const database = await startDisposablePostgres();
    t.after(database.stop);
    const pool = database.pool;
    const missions = new Map();
    let calendarCalls = 0;
    let duringCalendar;
    const client = {
      async notifySourceUpdate() {
        return { duplicate: false, invalidated: 0 };
      },
      async submit(mission) {
        if (mission.workflow.type === 'publication-calendar-preparation-v1')
          calendarCalls++;
        const detail =
          mission.workflow.type === 'publication-calendar-preparation-v1'
            ? readyDetail(mission)
            : workshopRemoteDetail(mission);
        if (mission.workflow.type === 'publication-calendar-preparation-v1')
          detail.results.find((r) => r.kind === 'draft').output.body =
            JSON.stringify({
              selections: mission.input.calendarContext.items.map((i) => ({
                itemId: i.id,
                optionId: i.options[0].id,
                reason: 'Synthetic allowed date'
              }))
            });
        missions.set(mission.missionId, detail);
        return { mission: detail.mission, duplicate: false };
      },
      async getMission(id) {
        if (!missions.has(id))
          throw new PreflightClientError('preflight_http_error', false, 404);
        if (
          duringCalendar &&
          missions.get(id).mission.workflow.type ===
            'publication-calendar-preparation-v1'
        ) {
          const run = duringCalendar;
          duringCalendar = undefined;
          await run();
        }
        return missions.get(id);
      }
    };
    const relay = createCalendarAiRelay(pool, config, client);
    const service = new PublicationAutomationService(
      pool,
      {},
      {
        SOCIAL_PUBLICATION_MODE: 'mock',
        SOCIAL_PUBLICATION_WORKER_ENABLED: 'false'
      }
    );
    async function fixture({
      min = 1,
      dual = false,
      channels = ['website', 'facebook'],
      format = 'collective_text'
    } = {}) {
      const id = (
        await pool.query(
          "INSERT INTO fund_contributions(contribution_type,amount_cents,currency,status,paid_at,sponsor_company_name,sponsor_contact_email,sponsor_public_summary,public_display_consent,sponsor_review_status,sponsor_site_visibility_held) VALUES('sponsorship_interest',1500,'CAD','paid',NOW(),'Synthetic review partner','synthetic@example.invalid','Synthetic body',TRUE,'approved',TRUE) RETURNING id"
        )
      ).rows[0].id;
      await withPostgresTransaction(pool, async (db) => {
        const a = (
          await db.query(
            "INSERT INTO sponsorship_commitments(contribution_id,provenance,state,qualification_reason) VALUES($1,'historical_unverified','needs_confirmation','synthetic') RETURNING version",
            [id]
          )
        ).rows[0];
        await qualifySponsorshipCommitment(
          db,
          {
            requestId: randomUUID(),
            contributionId: id,
            expectedVersion: a.version,
            confirmation: id,
            reason: 'Synthetic recorded standard terms',
            evidenceReference: 'synthetic://review',
            offer: {
              ...(dual
                ? createSponsorshipOfferSnapshot(1500, 'CAD')
                : {
                    amountMinor: 1500,
                    currency: 'CAD',
                    benefits: channels.map((channel) => ({
                      id:
                        channel === 'website'
                          ? 'website_mention'
                          : channel + '_batch',
                      channel,
                      target: 'openg7',
                      quantity: 1,
                      requiredElements: ['company_name'],
                      deadlineDays: null,
                      durationDays: null,
                      ...(channel === 'website'
                        ? {}
                        : { format, minimumParticipants: min })
                    }))
                  }),
              version: 'historical-qualification-v1'
            }
          },
          'synthetic-reviewer'
        );
      });
      const workshop = new PublicationWorkshopService(pool, config, { client });
      let job;
      for (let n = 0; n < 10 && !job; n++) {
        await workshop.tick();
        job = (
          await pool.query(
            'SELECT * FROM calendar_ai_jobs WHERE contribution_id=$1',
            [id]
          )
        ).rows[0];
      }
      assert.ok(job);
      for (let n = 0; n < 10; n++) {
        await relay.tick();
        if (
          (await readCalendarAi(pool, config.tenantId, id)).jobs[0].state ===
          'review_ready'
        )
          break;
      }
      const plan = (await readCalendarAi(pool, config.tenantId, id)).jobs[0];
      assert.equal(plan.state, 'review_ready');
      return { id, workshop, plan };
    }
    async function adopt(f) {
      const proposal = (await f.workshop.read(f.id)).proposal;
      await f.workshop.adopt(
        {
          contributionId: f.id,
          proposalId: proposal.id,
          expectedSourceVersion: proposal.sourceVersion,
          requestId: randomUUID()
        },
        'synthetic-reviewer'
      );
      await approveFixtureSubject(pool, { type: 'sponsorship', id: f.id });
    }
    async function confirm(f, slot = f.plan.slots[0], policy = {}) {
      return confirmCalendarReservation(
        pool,
        config.tenantId,
        {
          contributionId: f.id,
          jobId: f.plan.id,
          obligationId: slot.obligationId,
          optionId: slot.id,
          planDigest: f.plan.planDigest,
          ...policy,
          requestId: randomUUID(),
          confirmed: true
        },
        'synthetic-reviewer',
        (db) => service.feeds(db)
      );
    }
    async function reset() {
      await pool.query(
        'TRUNCATE fund_contributions,publication_deliveries,publication_slots,publication_recurrences,sponsor_publication_batches,sponsor_publication_drafts,admin_audit_log CASCADE'
      );
    }
    async function regenerate(partner) {
      const { sourceVersion } = await partner.workshop.read(partner.id);
      await partner.workshop.prepare(
        {
          contributionId: partner.id,
          expectedSourceVersion: sourceVersion,
          requestId: randomUUID()
        },
        'synthetic-reviewer'
      );
      for (let n = 0; n < 10; n++) {
        await partner.workshop.tick();
        const latest = (await readCalendarAi(pool, config.tenantId, partner.id))
          .jobs[0];
        if (latest.state === 'queued') return latest.id;
      }
      assert.fail('Expected a second workshop import');
    }
    await pool.query(
      "UPDATE publication_feeds SET weekdays='{0,1,2,3,4,5,6}',horizon_days=14,capacity=2"
    );
    await t.test(
      'editorial revisions reuse the validated calendar until a real conflict',
      async (t) => {
        t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
        const partner = await fixture({ dual: true });
        const calls = calendarCalls;
        const observe = () => readCalendarAi(pool, config.tenantId, partner.id);
        await adopt(partner);
        t.mock.timers.tick(31000);
        const next = await regenerate(partner);
        await relay.tick();
        const reused = (await observe()).jobs[0];
        assert.equal(reused.id, next);
        assert.equal(reused.state, 'review_ready', reused.errorCode);
        assert.equal(calendarCalls, calls);
        assert.notEqual(reused.planDigest, partner.plan.planDigest);
        assert.deepEqual(
          reused.slots.map((s) => s.id),
          partner.plan.slots.map((s) => s.id)
        );
        assert.equal(
          (await pool.query('SELECT 1 FROM calendar_ai_reservations')).rowCount,
          0
        );
        await confirm({ ...partner, plan: reused });
        t.mock.timers.tick(10000);
        await regenerate(partner);
        await relay.tick();
        const partial = (await observe()).jobs[0];
        assert.equal(partial.state, 'review_ready', partial.errorCode);
        assert.equal(partial.slots.length, 3);
        assert.equal(calendarCalls, calls);
        assert.equal(
          (
            await pool.query(
              "SELECT 1 FROM admin_audit_log WHERE action='calendar_ai.reused'"
            )
          ).rowCount,
          2
        );
        const taken = partial.slots[0];
        await pool.query(
          "INSERT INTO publication_slots(feed_target,channel,starts_at,capacity) VALUES('openg7',$1,$2,1)",
          [taken.feedId.split(':')[1], taken.startsAt]
        );
        await regenerate(partner);
        // Another workshop revision arrives while the replacement is in flight.
        // A second worker must leave that revision queued until it can reuse it.
        duringCalendar = async () => {
          await regenerate(partner);
          await relay.tick();
          assert.equal((await observe()).jobs[0].state, 'queued');
        };
        await relay.tick();
        await relay.tick();
        const replacement = (await observe()).jobs[0];
        assert.equal(replacement.state, 'review_ready', replacement.errorCode);
        assert.equal(calendarCalls, calls + 1);
        assert.ok(!replacement.slots.some((s) => s.id === taken.id));
        const firstDate = Math.min(
          ...replacement.slots.map((s) => Date.parse(s.startsAt))
        );
        t.mock.timers.tick(firstDate - Date.now() + 1000);
        await regenerate(partner);
        await relay.tick();
        const fresh = (await observe()).jobs[0];
        assert.equal(fresh.state, 'review_ready', fresh.errorCode);
        assert.equal(calendarCalls, calls + 2);
        assert.ok(
          fresh.slots.every((s) => Date.parse(s.startsAt) > Date.now())
        );
      }
    );
    await reset();
    await t.test(
      'an earlier confirmation during a second inference cannot block the other benefits',
      async (t) => {
        t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
        const partner = await fixture({ dual: true });
        const individual = partner.plan.slots.find(
          (s) =>
            s.feedId === 'openg7:facebook' &&
            s.publicationFormat === 'individual_text'
        );
        const other = partner.plan.slots.filter(
          (s) => s.obligationId !== individual.obligationId
        );
        const observe = () => readCalendarAi(pool, config.tenantId, partner.id);
        const second = await regenerate(partner);
        // An existing relay attempt must resume its own immutable request.
        const pending = (
          await pool.query('SELECT * FROM calendar_ai_jobs WHERE id=$1', [
            second
          ])
        ).rows[0];
        const payload = await prepareCalendarRequest(pool, pending, config);
        await pool.query(
          "UPDATE calendar_ai_jobs SET payload=$2,state='waiting' WHERE id=$1",
          [second, payload]
        );
        duringCalendar = () => confirm(partner, individual);
        await relay.tick();
        const result = await observe();
        assert.equal(result.jobs[0].id, second);
        assert.equal(result.jobs[0].state, 'review_ready');
        assert.equal(
          calendarAiObligationState(result, individual.obligationId).state,
          'reserved'
        );
        for (const slot of other)
          assert.equal(
            calendarAiObligationState(result, slot.obligationId).state,
            'ready'
          );
        await assert.rejects(
          confirm({ ...partner, plan: result.jobs[0] }, individual),
          { code: 'CALENDAR_ALREADY_CONFIRMED' }
        );

        // Simulate a pre-fix row. Reading it must recover the previous reviewed
        // proposal without rewriting the failed inference or issuing a new one.
        await pool.query(
          "UPDATE calendar_ai_jobs SET state='blocked',error_code='CALENDAR_SLOT_CONFLICT',plan=NULL WHERE id=$1",
          [second]
        );
        const recovered = await observe();
        assert.equal(recovered.jobs[0].state, 'obsolete');
        for (const slot of other) {
          const current = calendarAiObligationState(
            recovered,
            slot.obligationId
          );
          assert.equal(current.state, 'ready');
          assert.equal(current.job.id, partner.plan.id);
          assert.equal(current.job.planDigest, partner.plan.planDigest);
        }
        const taken = other.find((s) => s.feedId === 'openg7:linkedin');
        await pool.query(
          "INSERT INTO publication_slots(feed_target,channel,starts_at,capacity) VALUES('openg7','linkedin',$1,1)",
          [taken.startsAt]
        );
        assert.equal(
          calendarAiObligationState(await observe(), taken.obligationId).state,
          'blocked'
        );
        assert.equal(
          (
            await pool.query('SELECT state FROM calendar_ai_jobs WHERE id=$1', [
              second
            ])
          ).rows[0].state,
          'blocked'
        );
        const third = await regenerate(partner);
        await relay.tick();
        const fresh = (await observe()).jobs[0];
        assert.equal(fresh.id, third);
        assert.equal(fresh.state, 'review_ready');
        assert.ok(!fresh.obligationIds.includes(individual.obligationId));
        assert.equal(fresh.slots.length, other.length);
        assert.equal(
          (await pool.query('SELECT * FROM calendar_ai_reservations')).rowCount,
          1
        );
        assert.equal(
          (await pool.query('SELECT * FROM publication_deliveries')).rowCount,
          0
        );
      }
    );
    await reset();
    await t.test(
      'all four social benefits require their own reservation before native recruitment',
      async () => {
        const a = await fixture({ dual: true });
        assert.equal(a.plan.slots.length, 4);
        assert.equal(
          a.plan.slots.filter((s) => s.publicationFormat === 'individual_text')
            .length,
          2
        );
        await service.prepare('openg7:facebook', 'synthetic-reviewer');
        await service.prepare('openg7:linkedin', 'synthetic-reviewer');
        assert.equal(
          (await pool.query('SELECT * FROM sponsor_publication_drafts'))
            .rowCount,
          0
        );
        const firstCollective = a.plan.slots.find(
          (s) => s.publicationFormat === 'collective_text'
        );
        await confirm(a, firstCollective);
        await service.prepare('openg7:facebook', 'synthetic-reviewer');
        await service.prepare('openg7:linkedin', 'synthetic-reviewer');
        assert.equal(
          (await pool.query('SELECT * FROM sponsor_publication_drafts'))
            .rowCount,
          0,
          'confirmation cannot overwrite the unadopted editorial baseline'
        );
        await adopt(a);
        await service.prepare('openg7:facebook', 'synthetic-reviewer');
        await service.prepare('openg7:linkedin', 'synthetic-reviewer');
        assert.equal(
          (await pool.query('SELECT * FROM publication_deliveries')).rowCount,
          0
        );
        for (const slot of a.plan.slots)
          if (slot !== firstCollective) await confirm(a, slot);
        const b = await fixture({ dual: true });
        await adopt(b);
        for (const slot of b.plan.slots) await confirm(b, slot);
        await service.prepare('openg7:facebook', 'synthetic-reviewer');
        await service.prepare('openg7:linkedin', 'synthetic-reviewer');
        const jobs = (await pool.query('SELECT * FROM publication_deliveries'))
          .rows;
        assert.equal(
          jobs.length,
          6,
          'two individual and one collective draft delivery per channel'
        );
        assert.ok(
          jobs.every((j) => j.status === 'draft' && j.approved_at === null)
        );
        const missing =
          await pool.query(`SELECT d.id FROM sponsor_publication_drafts d JOIN publication_deliveries delivery ON delivery.batch_id=d.batch_id
      WHERE NOT EXISTS(SELECT 1 FROM calendar_ai_reservations r JOIN publication_slots s ON s.id=r.slot_id
        WHERE r.obligation_id=d.obligation_id AND r.batch_id=d.batch_id AND s.starts_at=delivery.scheduled_at)`);
        assert.equal(missing.rowCount, 0);
        assert.equal(
          (await pool.query('SELECT * FROM calendar_ai_reservations')).rowCount,
          8
        );
      }
    );
    await reset();
    await t.test(
      'an expired opt-in requests one calendar replacement and never renews twice',
      async (t) => {
        const partner = await fixture({ min: 2 });
        await adopt(partner);
        await pool.query(
          "UPDATE fund_contributions SET stripe_session_id='cs_test_stub_expired' WHERE id=$1",
          [partner.id]
        );
        const slot = partner.plan.slots[0];
        await confirm(partner, slot, {
          authorizeSandboxDispatch: true,
          sandboxCollective: 'solo24h'
        });
        t.mock.timers.enable({
          apis: ['Date'],
          now: Date.parse(slot.startsAt) + 1000
        });
        const feeds = async (db) =>
          (await service.feeds(db)).map((feed) => ({
            ...feed,
            paused: false,
            autoPrepare: true,
            connection: 'ready'
          }));
        const recover = () => recoverCollectives(pool, config, feeds);
        await recover();
        assert.equal(
          (
            await pool.query('SELECT state FROM calendar_ai_jobs WHERE id=$1', [
              partner.plan.id
            ])
          ).rows[0].state,
          'queued'
        );
        for (let i = 0; i < 5; i++) await relay.tick();
        await recover();
        const receipts = (
          await pool.query(
            'SELECT * FROM calendar_ai_reservations ORDER BY created_at'
          )
        ).rows;
        assert.equal(receipts.length, 2);
        assert.equal(receipts[1].replaces_request_id, receipts[0].request_id);
        assert.equal(receipts[1].provenance.solo, true);
        assert.equal(receipts[1].provenance.soloUntil, undefined);
        t.mock.timers.tick(86400000);
        await recover();
        assert.equal(
          (await pool.query('SELECT * FROM calendar_ai_reservations')).rowCount,
          2
        );
      }
    );
    await reset();
    await t.test(
      'a new authorized collective stays open until final assembly and retains its exact obligation',
      async (t) => {
        const old = process.env;
        process.env = { ...old, ...environment() };
        t.after(() => {
          process.env = old;
        });
        const worker = new PublicationAutomationService(
          pool,
          {},
          environment()
        );
        const sent = [];
        t.mock.method(globalThis, 'fetch', async (url, init) => {
          assert.ok(
            String(url).startsWith('http://stripe-stub:4242/__test__/social/')
          );
          if (init?.method === 'POST') {
            const { deliveryId } = JSON.parse(init.body);
            sent.push(deliveryId);
            return Response.json({ id: 'mock-' + deliveryId });
          }
          return Response.json({
            id: decodeURIComponent(String(url).split('/').at(-1))
          });
        });
        await pool.query('UPDATE publication_worker_settings SET enabled=TRUE');
        await pool.query(
          "UPDATE publication_feeds SET paused=FALSE,auto_prepare=TRUE WHERE id='openg7:facebook'"
        );
        await worker.command(
          { action: 'check', feedId: 'openg7:facebook' },
          'synthetic-reviewer'
        );
        const a = await fixture({ min: 2 });
        await adopt(a);
        await pool.query(
          "UPDATE fund_contributions SET stripe_session_id='cs_test_stub_solo' WHERE id=$1",
          [a.id]
        );
        const slot = a.plan.slots[0];
        await confirm(a, slot, {
          authorizeSandboxDispatch: true,
          sandboxCollective: 'solo24h'
        });
        await prepareClosingGroups(pool);
        await service.prepare('openg7:facebook', 'synthetic-reviewer');
        assert.equal(
          (await pool.query('SELECT id FROM publication_deliveries')).rowCount,
          0
        );
        t.mock.timers.enable({
          apis: ['Date'],
          now: Date.parse(slot.startsAt) - 10000
        });
        await service.prepare('openg7:facebook', 'synthetic-reviewer');
        const jobs = (await pool.query('SELECT * FROM publication_deliveries'))
          .rows;
        assert.equal(jobs.length, 1);
        assert.equal(jobs[0].publication_format, 'collective_text');
        assert.equal(jobs[0].status, 'draft');
        await worker.tick();
        const approved = (
          await pool.query('SELECT * FROM publication_deliveries WHERE id=$1', [
            jobs[0].id
          ])
        ).rows[0];
        assert.equal(
          approved.status,
          'approved',
          approved.error_code ?? 'Expected an approved simulation'
        );
        assert.deepEqual(sent, []);
        const obligations = approved.obligation_snapshot;
        assert.equal(obligations.length, 1);
        assert.equal(obligations[0].id, slot.obligationId);
        assert.equal(obligations[0].minimumParticipants, 2);
        t.mock.timers.tick(10001);
        await worker.tick();
        await worker.tick();
        assert.deepEqual(sent, [jobs[0].id]);
        assert.equal(
          (
            await pool.query(
              'SELECT status FROM publication_deliveries WHERE id=$1',
              [jobs[0].id]
            )
          ).rows[0].status,
          'published'
        );
      }
    );
    await reset();
    await t.test(
      'later collective partners join the same date and produce one complete private lot',
      async () => {
        const a = await fixture({ min: 2 });
        await adopt(a);
        await confirm(a);
        await service.prepare('openg7:facebook', 'synthetic-reviewer');
        assert.equal(
          (await pool.query('SELECT * FROM publication_deliveries')).rowCount,
          0
        );
        const b = await fixture({ min: 2 });
        await adopt(b);
        assert.ok(b.plan.slots[0].id.startsWith('shared-'));
        assert.equal(a.plan.slots[0].startsAt, b.plan.slots[0].startsAt);
        await confirm(b);
        await service.prepare('openg7:facebook', 'synthetic-reviewer');
        const jobs = (await pool.query('SELECT * FROM publication_deliveries'))
          .rows;
        assert.equal(jobs.length, 1);
        assert.equal(jobs[0].status, 'draft');
        assert.equal(
          (
            await pool.query(
              'SELECT * FROM sponsor_publication_drafts WHERE batch_id=$1',
              [jobs[0].batch_id]
            )
          ).rowCount,
          2
        );
        const c = await fixture({ min: 2 });
        assert.notEqual(
          c.plan.slots[0].startsAt,
          a.plan.slots[0].startsAt,
          'a full lot is not offered'
        );
      }
    );
    await reset();
    await t.test(
      'one remaining collective place cannot be consumed twice concurrently or by an incompatible format',
      async () => {
        const a = await fixture({ min: 2 });
        await adopt(a);
        await confirm(a);
        const individual = await fixture({ format: 'individual_text' });
        assert.ok(
          individual.plan.slots.every(
            (s) => s.startsAt !== a.plan.slots[0].startsAt
          )
        );
        const b = await fixture({ min: 2 });
        await adopt(b);
        const c = await fixture({ min: 2 });
        await adopt(c);
        const outcomes = await Promise.allSettled([confirm(b), confirm(c)]);
        assert.equal(
          outcomes.filter((r) => r.status === 'fulfilled').length,
          1
        );
        assert.ok(
          outcomes.some(
            (r) =>
              r.status === 'rejected' &&
              ['CALENDAR_SLOT_CONFLICT', 'CALENDAR_SLOT_FULL'].includes(
                r.reason.code
              )
          )
        );
        const receiptCount = await pool.query(
          'SELECT count(*)::int AS count FROM calendar_ai_reservations WHERE slot_id=(SELECT slot_id FROM calendar_ai_reservations WHERE contribution_id=$1)',
          [a.id]
        );
        assert.equal(receiptCount.rows[0].count, 2);
      }
    );
    await reset();
    await t.test(
      'website delivery and a changed sibling leave the unaffected social reservation valid',
      async () => {
        const c = await fixture({
          channels: ['website', 'facebook', 'linkedin']
        });
        await adopt(c);
        const facebook = c.plan.slots.find(
          (s) => s.feedId === 'openg7:facebook'
        );
        const linkedin = c.plan.slots.find(
          (s) => s.feedId === 'openg7:linkedin'
        );
        await confirm(c, facebook);
        const website = (
          await pool.query(
            "SELECT id,version FROM sponsorship_obligations WHERE contribution_id=$1 AND channel='website'",
            [c.id]
          )
        ).rows[0];
        await withPostgresTransaction(pool, (db) =>
          fulfil(db, {
            obligationId: website.id,
            obligationVersion: website.version,
            contributionId: c.id,
            channel: 'website',
            target: 'openg7',
            deliveryId: null,
            deliveryVersion: null,
            accountId: 'openg7:website',
            provenance: 'website_verified',
            externalPostId: null,
            externalPostUrl: null,
            message: 'Synthetic website evidence',
            sources: {},
            media: null,
            actor: 'synthetic-reviewer'
          })
        );
        let observed = (
          await readCalendarAi(pool, config.tenantId, c.id)
        ).jobs.find((j) => j.id === c.plan.id);
        assert.equal(observed.state, 'review_ready');
        assert.ok(
          observed.slots.find((s) => s.obligationId === facebook.obligationId)
            .reservation
        );
        await confirm(c, linkedin);
        await pool.query(
          'UPDATE sponsorship_obligations SET version=version+1 WHERE id=$1',
          [facebook.obligationId]
        );
        observed = (
          await readCalendarAi(pool, config.tenantId, c.id)
        ).jobs.find((j) => j.id === c.plan.id);
        assert.equal(observed.state, 'review_ready');
        assert.equal(
          observed.slots.find((s) => s.obligationId === facebook.obligationId)
            .obsolete,
          true
        );
        assert.equal(
          observed.slots.find((s) => s.obligationId === linkedin.obligationId)
            .obsolete,
          false
        );
        assert.ok(
          observed.slots.find((s) => s.obligationId === linkedin.obligationId)
            .reservation
        );
        await service.prepare('openg7:linkedin', 'synthetic-reviewer');
        const delivery = (
          await pool.query(
            "SELECT * FROM publication_deliveries WHERE feed_id='openg7:linkedin'"
          )
        ).rows[0];
        assert.ok(delivery);
        assert.equal(delivery.status, 'draft');
        assert.equal(delivery.scheduled_at.toISOString(), linkedin.startsAt);
        await pool.query(
          'UPDATE fund_contributions SET public_display_consent=FALSE WHERE id=$1',
          [c.id]
        );
        assert.equal(
          (await readCalendarAi(pool, config.tenantId, c.id)).jobs.find(
            (j) => j.id === c.plan.id
          ).state,
          'obsolete'
        );
      }
    );
  }
);
