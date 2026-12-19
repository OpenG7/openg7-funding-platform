import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import {
  createCalendarAiRelay,
  readCalendarAi,
  requestCalendarAiReplan
} from '../../dist/apps/funding-api/src/preflight/calendar-ai.js';
import { PublicationWorkshopService } from '../../dist/apps/funding-api/src/preflight/workshop.js';
import { assertPreflightSchema } from '../../dist/apps/funding-api/src/preflight/repository.js';
import { confirmCalendarReservation } from '../../dist/apps/funding-api/src/preflight/calendar-confirmation.js';
import { prepareCalendarRequest } from '../../dist/apps/funding-api/src/preflight/calendar-options.js';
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
    let calendarProvenance = {
      provider: 'mock',
      model: 'deterministic-v1',
      simulated: true,
      estimatedCostUsd: 0
    };
    const missions = new Map();
    const sources = new Map();
    const sent = [];
    const client = {
      async notifySourceUpdate() {
        return { duplicate: false, invalidated: 0 };
      },
      async submit(mission) {
        sent.push(mission);
        // PreflightService.submit also deduplicates a source revision across mission/event IDs.
        const { tenantId, source, workflow, input, constraints } = mission;
        const key = JSON.stringify([
          tenantId,
          source.application,
          source.subjectType,
          source.subjectId,
          source.version,
          workflow.type,
          workflow.version
        ]);
        const existing = sources.get(key);
        if (existing) {
          if (!isDeepStrictEqual({ input, constraints }, existing.content))
            throw new PreflightClientError('preflight_http_error', false, 409);
          return {
            mission: missions.get(existing.id).mission,
            duplicate: true
          };
        }
        sources.set(key, {
          id: mission.missionId,
          content: { input, constraints }
        });
        if (!missions.has(mission.missionId)) {
          if (mission.workflow.type === 'publication-calendar-preparation-v1') {
            const detail = readyDetail(mission);
            const provenance = detail.results.find(
              (r) => r.kind === 'draft'
            ).provenance;
            Object.assign(provenance, calendarProvenance);
            if (!Object.hasOwn(calendarProvenance, 'estimatedCostUsd'))
              delete provenance.estimatedCostUsd;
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
    async function fixture(fixed = false, channels = ['website', 'facebook']) {
      const id = (
        await pool.query(
          `INSERT INTO fund_contributions(contribution_type,amount_cents,currency,status,paid_at,sponsor_company_name,sponsor_contact_email,sponsor_public_summary,public_display_consent,sponsor_review_status,sponsor_site_visibility_held) VALUES('sponsorship_interest',25000,'CAD','paid',NOW(),'Synthetic calendar partner','private@example.invalid','Synthetic preparation',TRUE,'approved',TRUE) RETURNING id`
        )
      ).rows[0].id;
      await recordFixtureSponsorshipAgreement(pool, id, { channels });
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
    assert.equal(observation.jobs[0].provider, 'mock');
    assert.equal(observation.jobs[0].model, 'deterministic-v1');
    assert.equal(observation.jobs[0].estimatedCostUsd, 0);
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
    calendarProvenance = {
      provider: 'cohere',
      model: 'fixture-cohere-model',
      simulated: false
    };
    const unpriced = await fixture();
    await tickJob(unpriced.job.id);
    const unpricedObservation = await readCalendarAi(
      pool,
      config.tenantId,
      unpriced.id
    );
    assert.equal(unpricedObservation.jobs[0].provider, 'cohere');
    assert.equal(unpricedObservation.jobs[0].model, 'fixture-cohere-model');
    assert.equal(unpricedObservation.jobs[0].simulated, false);
    assert.equal(unpricedObservation.jobs[0].estimatedCostUsd, null);
    calendarProvenance = {
      provider: 'mock',
      model: 'deterministic-v1',
      simulated: true,
      estimatedCostUsd: 0
    };
    assert.equal(
      (
        await pool.query(
          "SELECT * FROM admin_audit_log WHERE action='calendar_ai.prepared' AND entity_id=$1",
          [first.job.id]
        )
      ).rowCount,
      1
    );
    const handoff = await fixture(false, ['website', 'facebook', 'linkedin']);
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
    const oldSlot = planned.slots.find(
      (candidate) => candidate.feedId === 'openg7:facebook'
    );
    const siblingSlot = planned.slots.find(
      (candidate) => candidate.feedId === 'openg7:linkedin'
    );
    assert.ok(oldSlot && siblingSlot);
    const replanInput = {
      contributionId: handoff.id,
      jobId: planned.id,
      obligationId: oldSlot.obligationId,
      optionId: oldSlot.id,
      planDigest: planned.planDigest,
      requestId: randomUUID(),
      confirmed: true
    };
    const originalPlan = (
      await pool.query('SELECT plan FROM calendar_ai_jobs WHERE id=$1::uuid', [
        planned.id
      ])
    ).rows[0].plan;
    await pool.query(
      'UPDATE calendar_ai_jobs SET plan=$2::jsonb WHERE id=$1::uuid',
      [
        planned.id,
        JSON.stringify({
          ...originalPlan,
          selections: originalPlan.selections.filter(
            (selection) => selection.itemId === oldSlot.obligationId
          )
        })
      ]
    );
    const malformedPlan = (
      await readCalendarAi(pool, config.tenantId, handoff.id)
    ).jobs[0];
    await assert.rejects(
      requestCalendarAiReplan(
        pool,
        config,
        {
          ...replanInput,
          planDigest: malformedPlan.planDigest,
          requestId: randomUUID()
        },
        'synthetic-admin'
      ),
      { code: 'CALENDAR_REPLAN_CONTEXT_INVALID', status: 409 },
      'calendar validation failures are client conflicts, not transient service outages'
    );
    await pool.query(
      'UPDATE calendar_ai_jobs SET plan=$2::jsonb WHERE id=$1::uuid',
      [planned.id, JSON.stringify(originalPlan)]
    );
    const readHandoff = async () =>
      (await readCalendarAi(pool, config.tenantId, handoff.id)).jobs[0];
    for (const mode of ['rejected', 'exhausted']) {
      const failed = { ...replanInput, requestId: randomUUID() };
      await requestCalendarAiReplan(pool, config, failed, 'synthetic-admin');
      if (mode === 'exhausted') {
        await pool.query(
          "UPDATE calendar_ai_jobs SET attempts=5,state='processing',lease_until=NOW()-INTERVAL '1 minute' WHERE id=$1",
          [planned.id]
        );
      } else {
        duringCalendar = async () => {
          throw new PreflightClientError('preflight_http_error', false, 409);
        };
      }
      await tickJob(planned.id);
      const restored = await readHandoff();
      assert.equal(restored.state, 'review_ready');
      assert.equal(
        restored.errorCode,
        mode === 'exhausted'
          ? 'CALENDAR_ATTEMPTS_EXHAUSTED'
          : 'preflight_http_error'
      );
      assert.equal(restored.planDigest, planned.planDigest);
      assert.deepEqual(restored.slots, planned.slots);
      assert.equal(restored.provider, planned.provider);
      await requestCalendarAiReplan(pool, config, failed, 'synthetic-admin');
      assert.equal(
        (await readHandoff()).state,
        'review_ready',
        'replaying the receipt never requeues an inference'
      );
      assert.equal(
        (
          await pool.query(
            "SELECT 1 FROM admin_audit_log WHERE action='calendar_ai.replan_failed' AND metadata->>'requestId'=$1",
            [failed.requestId]
          )
        ).rowCount,
        1
      );
    }
    let releaseConfirmReads;
    let confirmReadStarted;
    const confirmRead = new Promise((resolve) => {
      confirmReadStarted = resolve;
    });
    const confirmContinue = new Promise((resolve) => {
      releaseConfirmReads = resolve;
    });
    const staleConfirmation = confirmCalendarReservation(
      pool,
      config.tenantId,
      { ...replanInput, requestId: randomUUID() },
      'synthetic-admin',
      async (db) => {
        confirmReadStarted();
        await confirmContinue;
        return service.feeds(db);
      }
    );
    await confirmRead;
    let lostReplanCommit = false;
    const uncertainReplanPool = {
      query: (...args) => pool.query(...args),
      async connect() {
        const db = await pool.connect();
        return {
          release: (...args) => db.release(...args),
          async query(sql, ...args) {
            const result = await db.query(sql, ...args);
            if (sql === 'COMMIT' && !lostReplanCommit) {
              lostReplanCommit = true;
              throw new Error('Synthetic lost replan commit response');
            }
            return result;
          }
        };
      }
    };
    await assert.rejects(
      requestCalendarAiReplan(
        uncertainReplanPool,
        config,
        replanInput,
        'synthetic-admin'
      )
    );
    assert.equal(lostReplanCommit, true);
    releaseConfirmReads();
    await assert.rejects(staleConfirmation, { code: 'CALENDAR_PLAN_CHANGED' });
    let queued = (
      await pool.query('SELECT * FROM calendar_ai_jobs WHERE id=$1', [
        planned.id
      ])
    ).rows[0];
    const remoteMissionId = queued.remote_mission_id;
    assert.notEqual(remoteMissionId, planned.id);
    assert.deepEqual(queued.plan, originalPlan);
    assert.equal(queued.replan_payload.source.subjectId, remoteMissionId);
    assert.notEqual(
      queued.replan_payload.source.subjectId,
      queued.payload.source.subjectId
    );
    assert.equal(
      queued.replan_payload.source.version,
      queued.payload.source.version
    );
    const replanContext = queued.replan_payload.input.calendarContext;
    assert.ok(
      replanContext.items
        .find((item) => item.id === oldSlot.obligationId)
        .options.every((option) => option.startsAt !== oldSlot.startsAt)
    );
    assert.deepEqual(
      replanContext.items
        .find((item) => item.id === siblingSlot.obligationId)
        .options.map((option) => option.startsAt),
      [siblingSlot.startsAt],
      'the other channel keeps its exact proposed time'
    );
    await requestCalendarAiReplan(pool, config, replanInput, 'synthetic-admin');
    queued = (
      await pool.query('SELECT * FROM calendar_ai_jobs WHERE id=$1', [
        planned.id
      ])
    ).rows[0];
    assert.equal(queued.remote_mission_id, remoteMissionId);
    assert.equal(
      (
        await pool.query(
          'SELECT * FROM preflight_workshop_requests WHERE request_id=$1',
          [replanInput.requestId]
        )
      ).rowCount,
      1
    );
    failAfterSubmit = true;
    await tickJob(planned.id);
    assert.equal((await readHandoff()).state, 'waiting');
    await pool.query(
      'UPDATE calendar_ai_jobs SET next_attempt_at=NOW() WHERE id=$1',
      [planned.id]
    );
    await tickJob(planned.id);
    const replanned = (await readCalendarAi(pool, config.tenantId, handoff.id))
      .jobs[0];
    const slot = replanned.slots.find(
      (candidate) => candidate.obligationId === oldSlot.obligationId
    );
    const preservedSlot = replanned.slots.find(
      (candidate) => candidate.obligationId === siblingSlot.obligationId
    );
    assert.ok(slot && preservedSlot);
    assert.notEqual(slot.startsAt, oldSlot.startsAt);
    assert.equal(preservedSlot.startsAt, siblingSlot.startsAt);
    const retries = sent.filter(
      (mission) => mission.missionId === remoteMissionId
    );
    assert.equal(retries.length, 2);
    assert.deepEqual(retries[0], retries[1]);
    assert.deepEqual(retries[0], queued.replan_payload);
    assert.ok(slot.obligationId);
    const input = {
      contributionId: handoff.id,
      jobId: replanned.id,
      obligationId: slot.obligationId,
      optionId: slot.id,
      planDigest: replanned.planDigest,
      requestId: randomUUID(),
      confirmed: true
    };
    const feeds = (db) => service.feeds(db);
    // A failed second replacement must restore the previous remote identity too.
    await requestCalendarAiReplan(
      pool,
      config,
      {
        ...input,
        requestId: randomUUID(),
        obligationId: preservedSlot.obligationId,
        optionId: preservedSlot.id
      },
      'synthetic-admin'
    );
    duringCalendar = async (detail) => {
      detail.results.find((r) => r.kind === 'draft').output.body =
        JSON.stringify({ selections: [] });
    };
    await tickJob(replanned.id);
    const recovered = await readHandoff();
    assert.equal(recovered.planDigest, input.planDigest);
    assert.equal(recovered.errorCode, 'CALENDAR_OUTPUT_INVALID');
    assert.deepEqual(recovered.slots, replanned.slots);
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
          [replanned.id]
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
    const confirmed = (
      await readCalendarAi(pool, config.tenantId, handoff.id)
    ).jobs[0].slots.find(
      (candidate) => candidate.obligationId === slot.obligationId
    );
    assert.equal(confirmed.reservation.startsAt, slot.startsAt);
    assert.deepEqual(confirmed.reservation.provenance, calendarProvenance);
    assert.equal(confirmed.canReplan, false);
    await assert.rejects(
      requestCalendarAiReplan(
        pool,
        config,
        { ...input, requestId: randomUUID() },
        'synthetic-admin'
      ),
      { code: 'CALENDAR_ALREADY_CONFIRMED' }
    );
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
    async function replanLinkedIn(previous, hasReservation) {
      const linkedin = previous.slots.find(
        (s) => s.feedId === 'openg7:linkedin'
      );
      await requestCalendarAiReplan(
        pool,
        config,
        {
          ...input,
          planDigest: previous.planDigest,
          obligationId: linkedin.obligationId,
          optionId: linkedin.id,
          requestId: randomUUID()
        },
        'synthetic-admin'
      );
      const readJob = async () =>
        (await readCalendarAi(pool, config.tenantId, handoff.id)).jobs[0];
      const checkFacebook = (job) => {
        const facebook = job.slots.find(
          (s) => s.obligationId === slot.obligationId
        );
        if (hasReservation) {
          assert.deepEqual(facebook.reservation, confirmed.reservation);
          assert.equal(facebook.canReplan, false);
        } else assert.equal(facebook, undefined);
      };
      const pending = await readJob();
      assert.equal(pending.replanObligationId, linkedin.obligationId);
      assert.equal(pending.planDigest, null);
      assert.equal(pending.provider, null);
      assert.equal(
        pending.obligationIds.includes(slot.obligationId),
        hasReservation
      );
      checkFacebook(pending);
      await tickJob(previous.id);
      const next = await readJob();
      assert.equal(next.state, 'review_ready', next.errorCode);
      assert.equal(next.replanObligationId, undefined);
      const choices = sent.at(-1).input.calendarContext.items[0].options;
      const selection = next.slots.find(
        (s) => s.obligationId === linkedin.obligationId
      );
      assert.equal(
        selection.selectionContext,
        choices.length === 1
          ? 'only'
          : choices.some(
                (o) => Date.parse(o.startsAt) < Date.parse(selection.startsAt)
              )
            ? 'other'
            : 'earliest'
      );
      assert.deepEqual(
        sent.at(-1).input.calendarContext.items.map((i) => i.id),
        [linkedin.obligationId]
      );
      assert.notEqual(
        next.slots.find((s) => s.obligationId === linkedin.obligationId)
          .startsAt,
        linkedin.startsAt
      );
      checkFacebook(next);
      return next;
    }
    const mockProvenance = calendarProvenance;
    calendarProvenance = {
      provider: 'cohere',
      model: 'fixture-cohere-model',
      simulated: false
    };
    const afterConfirmation = await replanLinkedIn(replanned, true);
    assert.equal(afterConfirmation.provider, 'cohere');
    assert.equal(afterConfirmation.estimatedCostUsd, null);
    calendarProvenance = mockProvenance;
    // Cadence edits after confirmation must not substitute a different execution date.
    await pool.query(
      "UPDATE publication_feeds SET weekdays='{0,1,2,3,4,5,6}',local_time='23:59' WHERE id='openg7:facebook'"
    );
    await service.prepare('openg7:facebook', 'synthetic-planner');
    const deliveries = (
      await pool.query(
        `SELECT job.id,job.status,job.scheduled_at FROM publication_deliveries job JOIN sponsor_publication_drafts draft ON draft.batch_id=job.batch_id WHERE draft.contribution_id=$1`,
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
    const withDraft = await replanLinkedIn(afterConfirmation, true);
    await pool.query(
      `WITH evidence AS (
        INSERT INTO sponsorship_fulfilment_evidence(obligation_id,contribution_id,obligation_version,channel,target,delivery_id,delivery_version,
          mode,account_id,provenance,external_post_id,message,source_snapshot,content_fingerprint,delivered_at,actor)
        VALUES($1,$2,1,'facebook','openg7',$3,1,'live','synthetic','provider_acknowledged','synthetic-post',
          'Synthetic fulfilment','[]',repeat('a',64),NOW(),'synthetic-admin') RETURNING id)
       UPDATE sponsorship_obligations SET state='fulfilled',fulfilment_evidence_id=evidence.id FROM evidence WHERE sponsorship_obligations.id=$1`,
      [slot.obligationId, handoff.id, deliveries[0].id]
    );
    await replanLinkedIn(withDraft, false);
    for (const when of ['before', 'during']) {
      const stale = await fixture(false, ['website', 'facebook', 'linkedin']);
      await tickJob(stale.job.id);
      const read = async () =>
        (await readCalendarAi(pool, config.tenantId, stale.id)).jobs[0];
      const before = await read();
      const target = before.slots.find((s) => s.feedId === 'openg7:facebook');
      const sibling = before.slots.find((s) => s.feedId === 'openg7:linkedin');
      await requestCalendarAiReplan(
        pool,
        config,
        {
          ...replanInput,
          jobId: before.id,
          contributionId: stale.id,
          planDigest: before.planDigest,
          requestId: randomUUID(),
          obligationId: target.obligationId,
          optionId: target.id
        },
        'synthetic-admin'
      );
      const changeTarget = () =>
        pool.query(
          'UPDATE sponsorship_obligations SET version=version+1 WHERE id=$1',
          [target.obligationId]
        );
      if (when === 'before') await changeTarget();
      else duringCalendar = changeTarget;
      const count = sent.length;
      await tickJob(before.id);
      assert.equal(sent.length - count, when === 'before' ? 0 : 1);
      const after = await read();
      assert.equal(after.errorCode, 'CALENDAR_SOURCE_OBSOLETE');
      assert.equal(after.planDigest, before.planDigest);
      assert.equal(
        after.slots.find((s) => s.obligationId === target.obligationId)
          .obsolete,
        true
      );
      assert.deepEqual(
        after.slots.find((s) => s.obligationId === sibling.obligationId),
        sibling
      );
    }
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
  'replanning can reach the fifth shared lot without reserving a place',
  { timeout: 120000 },
  async (t) => {
    const { pool, stop } = await startDisposablePostgres();
    t.after(stop);
    async function partner(quantity) {
      const {
        rows: [partner]
      } = await pool.query(
        `INSERT INTO fund_contributions(contribution_type,amount_cents,currency,status,paid_at,public_display_consent)
       VALUES('sponsorship_interest',25000,'CAD','paid',NOW(),TRUE) RETURNING id`
      );
      await recordFixtureSponsorshipAgreement(pool, partner.id, {
        channel: 'facebook',
        quantity
      });
      return (
        await pool.query(
          `INSERT INTO calendar_ai_jobs(tenant_id,parent_mission_id,contribution_id,source_version,source_digest,origin)
       VALUES($1,$2,$3,1,'synthetic','workshop') RETURNING *`,
          [config.tenantId, randomUUID(), partner.id]
        )
      ).rows[0];
    }
    const owner = await partner(5);
    const target = await partner(1);
    const { rows: slots } = await pool.query(
      `WITH slots AS (
       INSERT INTO publication_slots(feed_target,channel,starts_at,capacity)
       SELECT 'openg7','facebook',date_trunc('hour',NOW())+ordinal*INTERVAL '1 day',5
       FROM sponsorship_obligations WHERE contribution_id=$1 RETURNING id,starts_at
     ), batches AS (
       INSERT INTO sponsor_publication_batches(channel,capacity,slot_id,publication_format)
       SELECT 'facebook',5,id,'collective_text' FROM slots RETURNING id,slot_id
     ), receipts AS (
       INSERT INTO calendar_ai_reservations(request_id,tenant_id,job_id,contribution_id,obligation_id,option_id,plan_digest,request_hash,slot_id,batch_id,actor)
       SELECT gen_random_uuid(),$2,$3,$1,o.id,'shared-'||s.id,'plan','hash',s.id,b.id,'synthetic'
       FROM slots s JOIN batches b ON b.slot_id=s.id JOIN sponsorship_obligations o
       ON o.contribution_id=$1 AND s.starts_at=date_trunc('hour',NOW())+o.ordinal*INTERVAL '1 day'
     ) SELECT * FROM slots ORDER BY starts_at`,
      [owner.contribution_id, config.tenantId, owner.id]
    );
    assert.equal(slots.length, 5);
    const {
      rows: [{ id: obligationId }]
    } = await pool.query(
      'SELECT id FROM sponsorship_obligations WHERE contribution_id=$1',
      [target.contribution_id]
    );
    const mission = await prepareCalendarRequest(
      pool,
      {
        ...target,
        replan_obligation_id: obligationId,
        replan_excluded_starts_at: slots[0].starts_at
      },
      config,
      {
        destinations: [
          {
            obligationId,
            target: 'openg7',
            destination: 'facebook',
            format: 'collective'
          }
        ]
      }
    );
    assert.deepEqual(
      mission.input.calendarContext.items[0].options.map((o) => o.id),
      slots.slice(1).map((s) => 'shared-' + s.id)
    );
    assert.equal(
      (await pool.query('SELECT 1 FROM calendar_ai_reservations')).rowCount,
      5
    );
    assert.equal(
      (await pool.query('SELECT 1 FROM publication_deliveries')).rowCount,
      0
    );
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
    await db.pool.query(
      await readFile(
        new URL('080_calendar_ai_provider_provenance.sql', directory),
        'utf8'
      )
    );
    await assert.rejects(
      assertPreflightSchema(db.pool),
      /PREFLIGHT_SCHEMA_REQUIRED/
    );
    await db.pool.query(
      await readFile(new URL('081_calendar_ai_replans.sql', directory), 'utf8')
    );
    await assert.rejects(
      assertPreflightSchema(db.pool),
      /PREFLIGHT_SCHEMA_REQUIRED/
    );
    await db.pool.query(
      await readFile(
        new URL('082_calendar_ai_replan_recovery.sql', directory),
        'utf8'
      )
    );
    await assertPreflightSchema(db.pool);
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
