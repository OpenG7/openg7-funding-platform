import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';

import { AdminPreparationService } from '../../dist/apps/funding-api/src/admin-preparation.service.js';
import {
  ContributionActivityService,
  contributionNotificationConfig
} from '../../dist/apps/funding-api/src/contribution-activity.service.js';
import { AdminPreflightWorkSessionsService } from '../../dist/apps/funding-api/src/admin-preflight-work-sessions.service.js';
import { prepareContributionWebsite } from '../../dist/packages/funding-core/src/contribution-activity.js';
import { PreflightDeskService } from '../../dist/apps/funding-api/src/preflight/desk.js';
import { createAdminDossierPreparationHttpHandler } from '../../dist/apps/funding-api/src/admin-dossier-preparation.http.js';
import {
  createHttpTransport,
  readBody
} from '../../dist/apps/funding-api/src/http-transport.js';
import { adminRoleAllows } from '../../dist/apps/funding-api/src/admin-identity.js';
import { createAdminPublicationDraftOnConnection } from '../../dist/apps/funding-api/src/fund-publication-drafts.repository.js';
import { withPostgresTransaction } from '../../dist/apps/funding-api/src/postgres-transaction.js';
import { startDisposablePostgres } from './support/disposable-postgres.mjs';
import { recordFixtureSponsorshipAgreement } from './support/sponsorship-agreement-fixture.mjs';
import { recordPreDualPublicationFixtureAgreement } from './support/pre-dual-publication-agreement-fixture.mjs';
import { approveFixtureSubject } from './support/moderation-fixture.mjs';
import {
  buildMigrationSql,
  readMigrations
} from '../../scripts/lib/database-migrations.mjs';

const actor = 'synthetic-service-reviewer';

// Interleave a second connection deterministically, immediately before the
// first connection acquires the actor lock, without relying on database timing.
function beforeActorLock(pool, reviewer, interleave) {
  let fired = false;
  return {
    query: pool.query.bind(pool),
    async connect() {
      const db = await pool.connect();
      return {
        release: (destroy) => db.release(destroy),
        async query(sql, values) {
          if (!fired && values?.[0] === 'preflight-work-actor:' + reviewer) {
            fired = true;
            await interleave();
          }
          return db.query(sql, values);
        }
      };
    }
  };
}

const command = (receipt, decision = 'approved', reason) => ({
  contributionId: receipt.contributionId,
  obligationId: receipt.service.id,
  expectedVersion: receipt.version,
  requestId: randomUUID(),
  confirmed: true,
  decision,
  ...(reason ? { reason } : {})
});

test(
  'exact private preparation decisions are durable, versioned, audited, scoped and grant no publication authority',
  { timeout: 240000 },
  async (t) => {
    const { pool, stop } = await startDisposablePostgres({ migrate: false });
    t.after(stop);
    const database = (await pool.query('SELECT current_database() AS name'))
      .rows[0].name;
    const migrations = readMigrations('apps/funding-api/migrations');
    await pool.query(
      buildMigrationSql(
        migrations.filter((migration) => migration.version <= 63),
        { database }
      )
    );
    const service = new AdminPreparationService(pool);
    const prepareOrder = async ({ unreviewed = false } = {}) => {
      const id = (
        await pool.query(`INSERT INTO fund_contributions(contribution_type,amount_cents,currency,status,paid_at,
    sponsor_company_name,sponsor_public_summary,public_display_consent,sponsor_review_status,sponsor_site_visibility_held)
    VALUES('sponsorship_interest',50000,'CAD','paid',NOW(),'Synthetic exact workshop',
    'A prepared description for exact human review',TRUE,'approved',TRUE) RETURNING id`)
      ).rows[0].id;
      const channels = ['facebook', 'linkedin'];
      if (unreviewed) {
        await recordFixtureSponsorshipAgreement(pool, id, { channels });
      } else {
        await recordPreDualPublicationFixtureAgreement(pool, id, channels);
        await approveFixtureSubject(pool, { type: 'sponsorship', id });
      }
      for (const channel of channels)
        await withPostgresTransaction(pool, (db) =>
          createAdminPublicationDraftOnConnection(
            db,
            { contributionId: id, feedTarget: 'openg7', channel },
            actor
          )
        );
      const obligations = (
        await pool.query(
          'SELECT id,channel FROM sponsorship_obligations WHERE contribution_id=$1 ORDER BY channel',
          [id]
        )
      ).rows;
      const facebook = obligations.find((x) => x.channel === 'facebook').id;
      const linkedin = obligations.find((x) => x.channel === 'linkedin').id;
      return { id, facebook, linkedin };
    };
    const { id, facebook, linkedin } = await prepareOrder();
    const group = await prepareOrder();
    const facts = async () =>
      Object.fromEntries(
        await Promise.all(
          [
            'fund_contributions',
            'sponsorship_obligations',
            'sponsor_publication_drafts',
            'publication_deliveries',
            'email_messages'
          ].map(async (table) => [
            table,
            (await pool.query(`SELECT * FROM ${table} ORDER BY id`)).rows.map(
              (row) => {
                const historical = { ...row };
                delete historical.minimum_participants;
                return historical;
              }
            )
          ])
        )
      );
    const before = await facts();
    await assert.rejects(service.servicePreparation(id, facebook), {
      code: 'PREPARATION_SCHEMA_INCOMPATIBLE'
    });
    await pool.query(buildMigrationSql(migrations, { database }));
    await pool.query(buildMigrationSql(migrations, { database }));
    assert.deepEqual(await facts(), before);
    assert.deepEqual(
      (
        await pool.query(
          'SELECT minimum_participants FROM sponsorship_obligations WHERE contribution_id=$1 ORDER BY id',
          [id]
        )
      ).rows,
      [{ minimum_participants: 1 }, { minimum_participants: 1 }]
    );
    const receipt = await service.servicePreparation(id, facebook);
    assert.equal(receipt.context, 'service');
    assert.equal(receipt.service.id, facebook);
    assert.equal(receipt.siblings.length, 2);
    assert.equal(receipt.canApprove, true, JSON.stringify(receipt.blockers));
    assert.equal(receipt.draft.channel, 'facebook');
    assert.equal(receipt.provenance.preflightLink, 'unverified');
    assert.equal(receipt.history.length, 0);
    assert.equal(
      (await service.servicePreparation(id, facebook)).version,
      receipt.version
    );
    await assert.rejects(service.servicePreparation(id, randomUUID()), {
      code: 'PREPARATION_NOT_FOUND',
      status: 404
    });

    const request = command(receipt);
    const requests = [
      { input: request, actor },
      {
        input: { ...request, requestId: randomUUID() },
        actor: 'synthetic-other-session'
      }
    ];
    const concurrent = await Promise.all(
      requests.map(({ input, actor: reviewer }) =>
        service.decideServicePreparation(input, reviewer)
      )
    );
    const recordedDecision = concurrent[0].decision;
    assert.ok(recordedDecision);
    for (const approved of concurrent) {
      assert.equal(approved.status, 'approved');
      assert.equal(approved.history.length, 1);
      assert.equal(approved.canDecide, false);
      assert.deepEqual(approved.decision, recordedDecision);
    }
    assert.equal(
      (await service.decideServicePreparation(request, actor)).history.length,
      1
    );
    // Equivalent concurrent intents share one decision, but only the winning
    // request key is recorded. Test key reuse against that exact actor and key.
    const winningRequest = requests.find(
      ({ input, actor: reviewer }) =>
        input.requestId === recordedDecision.requestId &&
        reviewer === recordedDecision.actor
    );
    assert.ok(winningRequest);
    await assert.rejects(
      service.decideServicePreparation(
        {
          ...winningRequest.input,
          reason: 'A conflicting reuse of the request key.'
        },
        winningRequest.actor
      ),
      { code: 'PREPARATION_REQUEST_CONFLICT' }
    );
    await assert.rejects(
      service.decideServicePreparation(
        command(
          concurrent[0],
          'rejected',
          'Reject this specific prepared text.'
        ),
        actor
      ),
      { code: 'PREPARATION_ALREADY_DECIDED' }
    );
    assert.equal(
      (await service.servicePreparation(id, linkedin)).decision,
      null
    );
    assert.deepEqual(await facts(), before);
    assert.equal(
      (
        await pool.query(
          "SELECT count(*) FROM admin_audit_log WHERE action='preparation.service_decided'"
        )
      ).rows[0].count,
      '1'
    );

    const second = await service.servicePreparation(id, linkedin);
    const correctionRequest = command(
      second,
      'correction_requested',
      'Please clarify this exact prepared paragraph.'
    );
    const correction = await service.decideServicePreparation(
      correctionRequest,
      actor
    );
    assert.equal(correction.status, 'correction_requested');
    assert.equal(
      correction.history[0].reason,
      'Please clarify this exact prepared paragraph.'
    );
    assert.equal(
      (await service.servicePreparation(id, facebook)).status,
      'approved'
    );
    const desk = await new PreflightDeskService(pool).list({
      page: 1,
      pageSize: 20,
      stage: 'all'
    });
    assert.equal(desk.summary.toDeliver, 1);
    assert.equal(desk.summary.toPrepare, 1);
    assert.equal(desk.summary.delivered, 0);
    assert.deepEqual(await facts(), before);

    await pool.query(
      "UPDATE sponsor_publication_drafts SET body=body||' Human revision.',updated_at=clock_timestamp() WHERE contribution_id=$1 AND channel='linkedin'",
      [id]
    );
    const revised = await service.servicePreparation(id, linkedin);
    assert.equal(revised.decision, null);
    assert.equal(revised.history.length, 1);
    assert.equal(revised.canDecide, true);
    assert.notEqual(revised.version, second.version);
    await assert.rejects(
      service.decideServicePreparation(correctionRequest, actor),
      { code: 'PREPARATION_VERSION_CONFLICT', status: 409 }
    );
    const facebookRetained = await service.servicePreparation(id, facebook);
    assert.equal(facebookRetained.status, 'approved');
    assert.equal(facebookRetained.contentVersion, concurrent[0].contentVersion);
    assert.equal(facebookRetained.version, concurrent[0].version);
    assert.equal(facebookRetained.history.length, 1);
    await assert.rejects(
      service.decideServicePreparation(
        { ...command(second), decision: 'approved' },
        actor
      ),
      { code: 'PREPARATION_VERSION_CONFLICT' }
    );
    const rejected = await service.decideServicePreparation(
      command(
        revised,
        'rejected',
        'This revised content needs a new proposal.'
      ),
      actor
    );
    assert.equal(rejected.status, 'rejected');
    assert.equal(rejected.history.length, 2);
    assert.equal(
      (
        await pool.query(
          'SELECT state FROM sponsorship_obligations WHERE id=$1',
          [linkedin]
        )
      ).rows[0].state,
      'pending'
    );
    for (const sql of [
      'UPDATE admin_service_preparation_decisions SET actor=actor',
      'DELETE FROM admin_service_preparation_decisions'
    ])
      await assert.rejects(pool.query(sql), { code: '23514' });

    await t.test(
      'a Web proposal has its own exact review and never publishes the profile or covers a later passage',
      async () => {
        const webId = (
          await pool.query(`INSERT INTO fund_contributions(contribution_type,amount_cents,currency,status,paid_at,
        sponsor_company_name,sponsor_public_summary,public_display_consent,sponsor_review_status,sponsor_site_visibility_held)
        VALUES('sponsorship_interest',50000,'CAD','paid',NOW(),'Synthetic Web workshop',
        'Exact private Web presentation',TRUE,'approved',TRUE) RETURNING id`)
        ).rows[0].id;
        await recordFixtureSponsorshipAgreement(pool, webId, {
          benefits: [
            { channel: 'website', target: 'openg7', quantity: 2 },
            {
              channel: 'linkedin',
              target: 'openg7',
              quantity: 1,
              format: 'individual_portrait'
            }
          ]
        });
        await pool.query(
          "UPDATE sponsorship_obligations SET state='blocked',blocked_reason='MEDIA_MISSING',version=version+1 WHERE contribution_id=$1 AND channel='linkedin'",
          [webId]
        );
        await approveFixtureSubject(pool, { type: 'sponsorship', id: webId });
        const snapshot = prepareContributionWebsite({
          amountMinor: 50000,
          currency: 'CAD',
          paymentStatus: 'paid',
          contributionType: 'sponsorship_interest',
          publicConsent: true,
          companyName: 'Synthetic Web workshop',
          summary: 'Exact private Web presentation',
          reviewStatus: 'approved',
          hidden: false,
          refundPending: false,
          mediaApproved: false,
          workerEnabled: true
        });
        await pool.query(
          `INSERT INTO contribution_activity(contribution_id,amount_minor,currency,confirmed_at,snapshot,source_version,revision)
        SELECT id,amount_cents,currency,paid_at,$2::jsonb,concat(updated_at::text,'||true'),1 FROM fund_contributions WHERE id=$1`,
          [webId, JSON.stringify(snapshot)]
        );
        const webObligations = (
          await pool.query(
            "SELECT id FROM sponsorship_obligations WHERE contribution_id=$1 AND channel='website' ORDER BY ordinal",
            [webId]
          )
        ).rows;
        const webReceipt = await service.servicePreparation(
          webId,
          webObligations[0].id
        );
        assert.ok(
          webReceipt.dossier.blockers.some(
            (blocker) => blocker.code === 'obligation_blocked'
          )
        );
        assert.ok(
          webReceipt.dossier.blockers.some(
            (blocker) => blocker.code === 'required_media_missing'
          )
        );
        assert.equal(webReceipt.blockers.includes('obligation_blocked'), false);
        assert.equal(
          webReceipt.blockers.includes('required_media_missing'),
          false
        );
        assert.equal(
          webReceipt.canApprove,
          true,
          JSON.stringify(webReceipt.blockers)
        );
        assert.equal(webReceipt.draft.kind, 'website');
        assert.equal(webReceipt.draft.body, 'Exact private Web presentation');
        const webApproved = await service.decideServicePreparation(
          command(webReceipt),
          actor
        );
        assert.equal(webApproved.status, 'approved');
        const later = await service.servicePreparation(
          webId,
          webObligations[1].id
        );
        assert.equal(later.draft, null);
        assert.equal(later.canDecide, false);
        assert.equal(later.status, 'not_ready');
        await assert.rejects(
          service.decideServicePreparation(command(later), actor),
          { code: 'PREPARATION_DRAFT_UNAVAILABLE' }
        );
        const persisted = (
          await pool.query(
            'SELECT sponsor_site_visibility_held FROM fund_contributions WHERE id=$1',
            [webId]
          )
        ).rows[0];
        assert.equal(persisted.sponsor_site_visibility_held, true);
        assert.equal(
          (
            await pool.query(
              "SELECT count(*) FROM sponsorship_obligations WHERE contribution_id=$1 AND state='fulfilled'",
              [webId]
            )
          ).rows[0].count,
          '0'
        );
      }
    );

    const transport = createHttpTransport({
      isProduction: true,
      allowedOrigins: ['https://synthetic-workshop.invalid']
    });
    const sandbox = new AdminPreparationService(pool, 'sandbox');
    const handler = createAdminDossierPreparationHttpHandler({
      publicBaseOrigin: 'https://synthetic-workshop.invalid',
      preparations: service,
      sandboxPreparations: (req) =>
        req.headers['x-synthetic-role'] === 'owner' ? sandbox : null,
      readBody,
      writeJson: transport.writeJson,
      getAdminAuditActor: () => actor,
      ensureAdminAccess(request, response) {
        const role = request.headers['x-synthetic-role'] ?? 'reader';
        if (
          adminRoleAllows(
            role,
            request.method,
            new URL(request.url, 'https://synthetic-workshop.invalid').pathname
          )
        )
          return true;
        transport.writeJson(request, response, 403, {
          code: 'ADMIN_FORBIDDEN'
        });
        return false;
      }
    });
    const server = createServer(async (req, res) => {
      if (!(await handler(req, res))) res.writeHead(404).end();
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise((resolve) => server.close(resolve)));
    const url = `http://127.0.0.1:${server.address().port}/api/admin/sponsorships/preparation/service`;
    const read = await fetch(
      url + `?sponsorshipId=${id}&obligationId=${facebook}`
    );
    assert.equal(read.status, 200);
    assert.match(read.headers.get('cache-control'), /no-store/);
    const denied = await fetch(url + '/decision', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(request)
    });
    assert.equal(denied.status, 403);
    await t.test(
      'only the isolated turbine can approve private drafts of a pending stub sponsor',
      async () => {
        const { id, facebook, linkedin } = await prepareOrder({
          unreviewed: true
        });
        await pool.query(
          "UPDATE fund_contributions SET sponsor_review_status='pending_review' WHERE id=$1",
          [id]
        );
        const readService = async (
          obligationId,
          context = true,
          role = 'owner'
        ) => {
          const response = await fetch(
            url +
              `?sponsorshipId=${id}&obligationId=${obligationId}` +
              (context ? '&context=sandbox' : ''),
            { headers: { 'x-synthetic-role': role } }
          );
          assert.equal(response.status, 200);
          return response.json();
        };
        const post = (body, context = true, role = 'owner') =>
          fetch(url + '/approve-all' + (context ? '?context=sandbox' : ''), {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              'x-synthetic-role': role
            },
            body: JSON.stringify(body)
          });
        assert.equal((await readService(facebook)).canApprove, false);
        const stub = 'cs_test_stub_' + randomUUID().replaceAll('-', '');
        await pool.query(
          'UPDATE fund_contributions SET stripe_session_id=$2 WHERE id=$1',
          [id, stub]
        );
        const standard = await readService(facebook, false);
        assert.equal(standard.canApprove, false);
        assert.ok(standard.blockers.includes('sponsor_review_required'));
        assert.ok(standard.blockers.includes('moderation_review_required'));
        assert.equal(
          (await readService(facebook, true, 'operator')).canApprove,
          false
        );
        const receipts = await Promise.all([
          readService(facebook),
          readService(linkedin)
        ]);
        assert.equal(receipts[0].version, standard.version);
        for (const receipt of receipts) {
          assert.equal(
            receipt.canApprove,
            true,
            JSON.stringify(receipt.blockers)
          );
          assert.equal(receipt.sandboxSponsorReviewSkipped, true);
          assert.equal(
            receipt.checks.find((item) => item.code === 'sponsor_review').state,
            'not_required'
          );
        }
        const batch = {
          contributionId: id,
          workSession: null,
          confirmed: true,
          services: receipts.map(({ service, version }) => ({
            obligationId: service.id,
            expectedVersion: version,
            requestId: randomUUID()
          }))
        };
        assert.equal((await post(batch, false)).status, 409);
        assert.equal((await post(batch, true, 'operator')).status, 409);
        assert.equal((await post(batch, true, 'reader')).status, 403);
        await pool.query(
          "UPDATE sponsorship_obligations SET state='blocked',blocked_reason='manual_hold' WHERE id=$1",
          [linkedin]
        );
        assert.equal((await readService(linkedin)).canApprove, false);
        assert.equal((await post(batch)).status, 409);
        assert.equal((await readService(facebook)).decision, null);
        await pool.query(
          "UPDATE sponsorship_obligations SET state='pending',blocked_reason=NULL WHERE id=$1",
          [linkedin]
        );
        // Recheck provenance under the contribution lock, even with the version read above.
        await pool.query(
          'UPDATE fund_contributions SET stripe_session_id=NULL WHERE id=$1',
          [id]
        );
        assert.equal((await post(batch)).status, 409);
        await pool.query(
          'UPDATE fund_contributions SET stripe_session_id=$2 WHERE id=$1',
          [id, stub]
        );
        const unchanged = await facts();
        const approved = await post(batch);
        assert.equal(approved.status, 200);
        assert.equal((await approved.json()).decisions.length, 2);
        assert.equal((await post(batch)).status, 200);
        assert.deepEqual(await facts(), unchanged);
        for (const receipt of receipts) {
          const current = await readService(receipt.service.id);
          assert.equal(current.decision.decision, 'approved');
          assert.equal(
            current.service.preparation.serviceDecision.decision,
            'approved'
          );
          assert.equal(current.dossier.canApprove, false);
        }
        const audits = await pool.query(
          "SELECT metadata FROM admin_audit_log WHERE action='preparation.service_decided' AND metadata->>'contributionId'=$1",
          [id]
        );
        assert.equal(audits.rows.length, 2);
        assert.ok(
          audits.rows.every(
            ({ metadata }) => metadata.sandboxSponsorReviewSkipped === true
          )
        );
      }
    );
    await t.test(
      'one confirmation records an entire order atomically and replays without duplicate audits',
      async () => {
        const versions = await Promise.all(
          [group.facebook, group.linkedin].map((obligationId) =>
            service.servicePreparation(group.id, obligationId)
          )
        );
        const services = versions.map((receipt) => ({
          obligationId: receipt.service.id,
          expectedVersion: receipt.version,
          requestId: randomUUID()
        }));
        const sessions = new AdminPreflightWorkSessionsService(pool);
        const checkpoint = (session, pendingDecision) =>
          sessions.command(
            session.id,
            {
              requestId: randomUUID(),
              action: 'checkpoint',
              expectedRevision: session.revision,
              contributionId: group.id,
              obligationId: group.facebook,
              checkpoint: {
                pendingDecision,
                reason: 'Synthetic session note',
                view: 'preview'
              }
            },
            actor
          );
        // A second connection starts a review just before the batch gets the
        // actor lock. A snapshot taken before that lock misses the entire session.
        let pending;
        const racingService = new AdminPreparationService(
          beforeActorLock(pool, actor, async () => {
            const started = await sessions.start(
              {
                requestId: randomUUID(),
                contributionId: group.id,
                obligationId: group.facebook
              },
              actor
            );
            pending = await checkpoint(started, 'correction_requested');
          })
        );
        await assert.rejects(
          racingService.approveServiceBatch(
            {
              contributionId: group.id,
              confirmed: true,
              services,
              workSession: null
            },
            actor
          ),
          { code: 'WORK_SESSION_VERSION_CONFLICT', status: 409 }
        );
        for (const item of services)
          assert.equal(
            (await service.servicePreparation(group.id, item.obligationId))
              .decision,
            null
          );
        const workSession = { id: pending.id, revision: pending.revision };
        const payload = {
          contributionId: group.id,
          confirmed: true,
          services,
          workSession
        };
        const post = (body, role = 'operator') =>
          fetch(url + '/approve-all', {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              'x-synthetic-role': role
            },
            body: JSON.stringify(body)
          });
        const audits = async () =>
          (
            await pool.query(
              "SELECT metadata FROM admin_audit_log WHERE action='preparation.service_decided' AND metadata->>'contributionId'=$1",
              [group.id]
            )
          ).rows;
        assert.equal((await post(payload, 'reader')).status, 403);
        assert.equal((await post(payload)).status, 409);
        const current = await checkpoint(pending, null);
        workSession.revision = current.revision;
        for (const stale of [
          null,
          { ...workSession, revision: current.revision + 1 },
          { ...workSession, id: randomUUID() }
        ]) {
          assert.equal(
            (await post({ ...payload, workSession: stale })).status,
            409
          );
        }
        assert.equal(
          (await post({ ...payload, confirmed: false })).status,
          400
        );
        assert.equal(
          (
            await post({
              ...payload,
              services: [
                services[0],
                { ...services[1], obligationId: linkedin }
              ]
            })
          ).status,
          404
        );
        assert.equal(
          (
            await post({
              ...payload,
              services: [
                services[0],
                { ...services[1], expectedVersion: '0'.repeat(64) }
              ]
            })
          ).status,
          409
        );
        assert.equal(
          (await service.servicePreparation(group.id, group.facebook)).decision,
          null
        );
        assert.equal((await audits()).length, 0);
        const initial = await facts();
        const results = await Promise.all([post(payload), post(payload)]);
        results.push(
          await post({
            ...payload,
            services: services.map(
              ({ requestId, expectedVersion, obligationId }) => ({
                requestId,
                expectedVersion,
                obligationId
              })
            )
          })
        );
        for (const response of results) {
          const result = await response.json();
          assert.equal(response.status, 200, JSON.stringify(result));
          assert.deepEqual(
            result.decisions.map((item) => item.requestId),
            services.map((item) => item.requestId)
          );
          assert.ok(
            result.decisions.every(
              (item) =>
                item.decision === 'approved' && item.contributionId === group.id
            )
          );
        }
        assert.equal(
          (await post({ ...payload, services: [services[0]] })).status,
          409
        );
        const auditRows = await audits();
        assert.equal(auditRows.length, 2);
        assert.ok(
          auditRows.every(
            ({ metadata }) =>
              metadata.correlationId === services[0].requestId &&
              metadata.workSessionId === current.id
          )
        );
        const refreshed = (await sessions.state(actor)).current;
        assert.equal(refreshed.revision, current.revision + 1);
        for (const item of services) {
          const reviewed = await service.servicePreparation(
            group.id,
            item.obligationId
          );
          assert.equal(reviewed.history.length, 1);
          assert.equal(reviewed.decision.requestId, item.requestId);
          const saved = refreshed.items.find(
            (entry) => entry.obligationId === item.obligationId
          );
          assert.equal(saved.observedVersion, reviewed.version);
          assert.equal(saved.obsolete, false);
          assert.equal(saved.state, 'saved');
          if (item.obligationId === group.facebook)
            assert.deepEqual(saved.checkpoint, {
              pendingDecision: null,
              reason: 'Synthetic session note',
              view: 'preview'
            });
        }
        assert.deepEqual(await facts(), initial);
      }
    );
    await t.test(
      'a session opened behind an approval observes the committed version',
      async () => {
        const reviewer = 'synthetic-new-reviewer';
        await pool.query(
          "UPDATE sponsor_publication_drafts SET body=body||' Another revision.',updated_at=clock_timestamp() WHERE contribution_id=$1 AND channel='facebook'",
          [group.id]
        );
        const before = await service.servicePreparation(
          group.id,
          group.facebook
        );
        const sessions = new AdminPreflightWorkSessionsService(
          beforeActorLock(pool, reviewer, () =>
            service.approveServiceBatch(
              {
                contributionId: group.id,
                confirmed: true,
                workSession: null,
                services: [
                  {
                    obligationId: group.facebook,
                    requestId: randomUUID(),
                    expectedVersion: before.version
                  }
                ]
              },
              reviewer
            )
          )
        );
        const session = await sessions.start(
          {
            requestId: randomUUID(),
            contributionId: group.id,
            obligationId: group.facebook
          },
          reviewer
        );
        const current = await service.servicePreparation(
          group.id,
          group.facebook
        );
        assert.equal(current.status, 'approved');
        assert.notEqual(before.version, current.version);
        assert.equal(
          session.items.find((item) => item.obligationId === group.facebook)
            .observedVersion,
          current.version
        );
      }
    );
    const invalid = await fetch(
      url +
        `?sponsorshipId=${id}&obligationId=${facebook}&obligationId=${linkedin}`
    );
    assert.equal(invalid.status, 400);
    await pool.query(
      'UPDATE fund_contributions SET public_display_consent=FALSE,updated_at=clock_timestamp() WHERE id=$1',
      [id]
    );
    const consentRevoked = await service.servicePreparation(id, facebook);
    assert.equal(consentRevoked.decision, null);
    assert.equal(consentRevoked.canApprove, false);
    assert.ok(consentRevoked.blockers.includes('public_consent_missing'));
    assert.notEqual(
      consentRevoked.contentVersion,
      facebookRetained.contentVersion
    );
    assert.equal(consentRevoked.history.length, 1);
  }
);

test(
  'Turbine prepares the exact private Web profile for a simulated payment without enabling publication',
  { timeout: 120000 },
  async (t) => {
    const { pool, stop } = await startDisposablePostgres();
    t.after(stop);
    const config = contributionNotificationConfig({});
    const ordinary = new ContributionActivityService(pool, config);
    const activity = new ContributionActivityService(pool, config, true);
    const turbine = new AdminPreparationService(pool, 'sandbox');
    const { rows } = await pool.query(`
    INSERT INTO fund_contributions(contribution_type,amount_cents,currency,status,paid_at,
      sponsor_company_name,sponsor_public_summary,public_display_consent,sponsor_review_status,
      sponsor_site_visibility_held,stripe_session_id)
    SELECT 'sponsorship_interest',50000,'CAD','paid',NOW(),'Synthetic workshop',
      'Exact private profile',TRUE,'pending_review',TRUE,session
    FROM unnest(ARRAY['cs_test_stub_Web1','cs_test_other']) AS session
    RETURNING id,stripe_session_id`);
    const contributionId = rows.find(
      (row) => row.stripe_session_id === 'cs_test_stub_Web1'
    ).id;
    const other = rows.find((row) => row.stripe_session_id === 'cs_test_other');
    await recordFixtureSponsorshipAgreement(pool, contributionId, {
      channels: ['website']
    });
    const obligationId = (
      await pool.query(
        'SELECT id FROM sponsorship_obligations WHERE contribution_id=$1',
        [contributionId]
      )
    ).rows[0].id;
    const read = () => turbine.servicePreparation(contributionId, obligationId);
    assert.equal((await read()).dossier.websitePreparationState, 'unavailable');
    await pool.query(
      `INSERT INTO contribution_activity(contribution_id,amount_minor,currency,confirmed_at)
    SELECT id,amount_cents,currency,paid_at FROM fund_contributions WHERE id=ANY($1::uuid[])`,
      [[contributionId, other.id]]
    );
    assert.equal((await read()).dossier.websitePreparationState, 'pending');
    await ordinary.tick();
    assert.equal(
      (await read()).dossier.websitePreparationState,
      'worker_stopped'
    );
    await activity.tick();
    const ready = await read();
    assert.equal(ready.canApprove, true, JSON.stringify(ready.blockers));
    assert.equal(ready.sandboxSponsorReviewSkipped, true);
    assert.equal(ready.draft.kind, 'website');
    assert.equal(ready.draft.body, 'Exact private profile');
    assert.equal(
      (
        await new AdminPreparationService(pool).servicePreparation(
          contributionId,
          obligationId
        )
      ).canApprove,
      false
    );
    const { items } = await activity.list();
    assert.equal(
      items.find((item) => item.contributionId === other.id).preparation.state,
      'worker_stopped'
    );
    assert.equal(
      items.find((item) => item.contributionId === contributionId).preparation
        .cartouche.body,
      ready.draft.body
    );
    const batch = {
      contributionId,
      confirmed: true,
      workSession: null,
      services: [
        {
          obligationId,
          requestId: randomUUID(),
          expectedVersion: ready.version
        }
      ]
    };
    await pool.query('UPDATE publication_worker_settings SET enabled=FALSE');
    await activity.tick();
    assert.equal(
      (await read()).dossier.websitePreparationState,
      'worker_stopped'
    );
    await assert.rejects(turbine.approveServiceBatch(batch, actor), {
      code: 'PREPARATION_VERSION_CONFLICT'
    });
    await pool.query('UPDATE publication_worker_settings SET enabled=NULL');
    await activity.tick();
    batch.services[0].expectedVersion = (await read()).version;
    const approved = await turbine.approveServiceBatch(batch, actor);
    await activity.tick();
    assert.deepEqual(await turbine.approveServiceBatch(batch, actor), approved);
    assert.equal((await read()).decision.decision, 'approved');
    assert.deepEqual(
      (
        await pool.query(
          `SELECT w.enabled,c.sponsor_review_status,c.sponsor_site_visibility_held,c.sponsor_public_summary
    FROM fund_contributions c CROSS JOIN publication_worker_settings w WHERE c.id=$1`,
          [contributionId]
        )
      ).rows[0],
      {
        enabled: null,
        sponsor_review_status: 'pending_review',
        sponsor_site_visibility_held: true,
        sponsor_public_summary: 'Exact private profile'
      }
    );
    await pool.query(
      'UPDATE fund_contributions SET public_display_consent=FALSE,updated_at=NOW() WHERE id=$1',
      [contributionId]
    );
    await activity.tick();
    const revoked = await read();
    assert.equal(revoked.draft, null);
    assert.equal(revoked.canApprove, false);
    assert.ok(revoked.blockers.includes('public_consent_missing'));
  }
);
