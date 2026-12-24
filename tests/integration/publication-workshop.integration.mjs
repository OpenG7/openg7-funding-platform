import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import test from 'node:test';

import { PublicationWorkshopService } from '../../dist/apps/funding-api/src/preflight/workshop.js';
import { prepareCalendarRequest } from '../../dist/apps/funding-api/src/preflight/calendar-options.js';
import { createCalendarAiRelay } from '../../dist/apps/funding-api/src/preflight/calendar-relay.js';
import { readyDetail } from '../support/preflight-ready-fixture.mjs';
import { AdminPreparationService } from '../../dist/apps/funding-api/src/admin-preparation.service.js';
import { AdminPreflightWorkSessionsService } from '../../dist/apps/funding-api/src/admin-preflight-work-sessions.service.js';
import { PreflightClientError } from '../../dist/apps/funding-api/src/preflight/client.js';
import {
  createAdminPublicationDraftOnConnection,
  updateAdminPublicationDraftOnConnection
} from '../../dist/apps/funding-api/src/fund-publication-drafts.repository.js';
import { withPostgresTransaction } from '../../dist/apps/funding-api/src/postgres-transaction.js';
import { qualifySponsorshipCommitment } from '../../dist/apps/funding-api/src/sponsorship-commitments/qualification.js';
import { createSponsorshipOfferSnapshot } from '../../dist/packages/funding-core/src/index.js';
import {
  startDisposablePostgres,
  observePostgresTransactions
} from './support/disposable-postgres.mjs';
import { recordFixtureSponsorshipAgreement } from './support/sponsorship-agreement-fixture.mjs';
import { workshopRemoteDetail } from '../support/publication-workshop-fixture.mjs';
import {
  buildMigrationSql,
  readMigrations
} from '../../scripts/lib/database-migrations.mjs';

const config = {
  enabled: true,
  tenantId: 'synthetic-workshop-tenant',
  baseUrl: 'https://preflight.invalid',
  tokenUrl: 'https://identity.invalid/token',
  clientId: 'synthetic-client',
  clientSecret: 'synthetic-secret',
  requestTimeoutMs: 1000,
  maxCostUsd: 0
};

test(
  '500 CAD workshop preserves all three promised destinations and adopts private native channel drafts without delivery authority',
  { timeout: 240000 },
  async (t) => {
    const { pool, stop } = await startDisposablePostgres();
    t.after(stop);
    const remote = new Map();
    let cohereFixture = false;
    const client = {
      async notifySourceUpdate() {
        return { duplicate: false, invalidated: 0 };
      },
      async getMission(id) {
        if (!remote.has(id))
          throw new PreflightClientError('preflight_http_error', false, 404);
        return remote.get(id);
      },
      async submit(mission) {
        const detail = workshopRemoteDetail(mission);
        if (cohereFixture)
          Object.assign(detail.proposals[0].provenance, {
            provider: 'cohere',
            simulated: false
          });
        for (const variant of detail.proposals[0].editorialPreparation.variants)
          variant.body = `Synthetic private ${variant.destination} preparation`;
        remote.set(mission.missionId, detail);
        return { mission: detail.mission, duplicate: false };
      }
    };
    const id = (
      await pool.query(`INSERT INTO fund_contributions(contribution_type,amount_cents,currency,status,paid_at,sponsor_company_name,
    sponsor_contact_email,sponsor_public_summary,public_display_consent,sponsor_review_status,sponsor_site_visibility_held)
    VALUES('sponsorship_interest',50000,'CAD','paid',NOW(),'Synthetic three-channel partner','private@example.invalid','Original public summary',TRUE,'approved',TRUE) RETURNING id`)
    ).rows[0].id;
    await recordFixtureSponsorshipAgreement(pool, id, {
      channels: ['website', 'facebook', 'linkedin']
    });
    const nativeLinkedIn = await withPostgresTransaction(pool, (db) =>
      createAdminPublicationDraftOnConnection(
        db,
        { contributionId: id, feedTarget: 'openg7', channel: 'linkedin' },
        'synthetic-operator'
      )
    );
    const obligationsBefore = (
      await pool.query(
        'SELECT id,channel,state,version,fulfilment_evidence_id FROM sponsorship_obligations WHERE contribution_id=$1 ORDER BY channel',
        [id]
      )
    ).rows;
    assert.deepEqual(
      obligationsBefore.map((obligation) => obligation.channel),
      ['facebook', 'linkedin', 'website']
    );
    const service = new PublicationWorkshopService(pool, config, { client });
    await service.tick();
    const prepared = await service.read(id);
    assert.deepEqual(
      prepared.proposal.editorialPreparation.variants
        .map((variant) => variant.destination)
        .sort(),
      ['facebook', 'linkedin', 'website'],
      'a 500 CAD agreement must not silently lose its LinkedIn obligation'
    );
    assert.equal(prepared.proposal.provenance.simulated, true);
    const request = {
      contributionId: id,
      proposalId: prepared.proposal.id,
      expectedSourceVersion: prepared.sourceVersion,
      requestId: randomUUID()
    };
    await service.adopt(request, 'synthetic-operator');
    await service.adopt(request, 'synthetic-operator');
    const drafts = (
      await pool.query(
        'SELECT id,channel,obligation_id,body,status,approved_at,published_at FROM sponsor_publication_drafts WHERE contribution_id=$1 ORDER BY channel',
        [id]
      )
    ).rows;
    assert.deepEqual(
      drafts.map((draft) => draft.channel),
      ['facebook', 'linkedin']
    );
    assert.equal(drafts[1].id, nativeLinkedIn.draft.id);
    for (const draft of drafts) {
      assert.equal(
        draft.body,
        `Synthetic private ${draft.channel} preparation`
      );
      assert.equal(draft.status, 'draft');
      assert.equal(draft.approved_at, null);
      assert.equal(draft.published_at, null);
      assert.equal(
        draft.obligation_id,
        obligationsBefore.find(
          (obligation) => obligation.channel === draft.channel
        ).id
      );
    }
    const profile = (
      await pool.query(
        'SELECT sponsor_public_summary,sponsor_site_visibility_held,sponsor_review_status,sponsor_details_submitted_at FROM fund_contributions WHERE id=$1',
        [id]
      )
    ).rows[0];
    assert.equal(
      profile.sponsor_public_summary,
      'Synthetic proposed public summary'
    );
    assert.equal(profile.sponsor_site_visibility_held, true);
    assert.equal(profile.sponsor_review_status, 'approved');
    assert.equal(profile.sponsor_details_submitted_at, null);
    const adoptions = (
      await pool.query(
        'SELECT a.drafts FROM preflight_workshop_adoptions a JOIN preflight_workshop_proposals p ON p.id=a.proposal_id WHERE p.contribution_id=$1',
        [id]
      )
    ).rows;
    assert.equal(adoptions.length, 1, 'the same adoption is idempotent');
    assert.deepEqual(
      adoptions[0].drafts.map((draft) => draft.destination).sort(),
      ['facebook', 'linkedin', 'website']
    );
    assert.deepEqual(
      (
        await pool.query(
          'SELECT id,channel,state,version,fulfilment_evidence_id FROM sponsorship_obligations WHERE contribution_id=$1 ORDER BY channel',
          [id]
        )
      ).rows,
      obligationsBefore,
      'preparation and adoption never fulfil the promised services'
    );
    for (const table of [
      'publication_deliveries',
      'sponsorship_fulfilment_evidence',
      'admin_service_preparation_decisions'
    ])
      assert.equal(
        (await pool.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n,
        0,
        'adoption creates no publication, proof or preparation decision'
      );

    await withPostgresTransaction(pool, (db) =>
      updateAdminPublicationDraftOnConnection(
        db,
        {
          draftId: drafts[1].id,
          body: 'Human LinkedIn correction to preserve'
        },
        'synthetic-editor'
      )
    );
    await service.tick();
    const regenerated = await service.read(id);
    await assert.rejects(
      service.adopt(
        {
          contributionId: id,
          proposalId: regenerated.proposal.id,
          expectedSourceVersion: regenerated.sourceVersion,
          requestId: randomUUID()
        },
        'synthetic-operator'
      ),
      { code: 'PUBLICATION_WORKSHOP_MANUAL_CHANGES_PRESERVED' }
    );
    assert.equal(
      (
        await pool.query(
          'SELECT body FROM sponsor_publication_drafts WHERE id=$1',
          [drafts[1].id]
        )
      ).rows[0].body,
      'Human LinkedIn correction to preserve'
    );
    await t.test(
      'a pending sandbox sponsor can transfer a proposal privately before review',
      async () => {
        const synthetic = (
          await pool.query(
            `INSERT INTO fund_contributions(contribution_type,amount_cents,currency,status,paid_at,sponsor_company_name,
         sponsor_contact_email,sponsor_public_summary,public_display_consent,sponsor_review_status,sponsor_site_visibility_held)
         VALUES('sponsorship_interest',50000,'CAD','paid',NOW(),'Synthetic pending partner','demo@example.invalid',
          'Private presentation',TRUE,'pending_review',TRUE) RETURNING id`
          )
        ).rows[0].id;
        await recordFixtureSponsorshipAgreement(pool, synthetic, {
          channels: ['website', 'facebook', 'linkedin']
        });
        await service.tick();
        const pending = await service.read(synthetic, 'sandbox');
        assert.ok(pending.proposal);
        assert.equal(pending.canAdopt, false);
        await pool.query(
          'UPDATE fund_contributions SET stripe_session_id=$2 WHERE id=$1',
          [synthetic, 'cs_test_stub_' + randomUUID().replaceAll('-', '')]
        );
        const transfer = {
          contributionId: synthetic,
          proposalId: pending.proposal.id,
          expectedSourceVersion: pending.sourceVersion,
          requestId: randomUUID()
        };
        assert.equal((await service.read(synthetic)).canAdopt, false);
        await assert.rejects(service.adopt(transfer, 'synthetic-owner'), {
          code: 'PUBLICATION_WORKSHOP_PROPOSAL_NOT_CURRENT'
        });
        const scoped = await service.read(synthetic, 'sandbox');
        assert.equal(scoped.canAdopt, true);
        assert.equal(scoped.sandboxSponsorReviewSkipped, true);
        await service.adopt(transfer, 'synthetic-owner', 'sandbox');
        const result = (
          await pool.query(
            `SELECT sponsor_review_status, sponsor_site_visibility_held,
          (SELECT count(*)::int FROM sponsor_publication_drafts WHERE contribution_id=$1) AS drafts,
          (SELECT count(*)::int FROM admin_service_preparation_decisions WHERE contribution_id=$1) AS decisions,
          (SELECT count(*)::int FROM admin_audit_log WHERE action='publication_workshop.adopt' AND entity_id=$1::text
            AND metadata @> '{"sandboxSponsorReviewSkipped":true}') AS audits
          FROM fund_contributions WHERE id=$1::uuid`,
            [synthetic]
          )
        ).rows[0];
        assert.deepEqual(result, {
          sponsor_review_status: 'pending_review',
          sponsor_site_visibility_held: true,
          drafts: 2,
          decisions: 0,
          audits: 1
        });
        const approvals = new AdminPreparationService(pool, 'sandbox');
        const social = pending.proposal.editorialPreparation.variants.find(
          (variant) => variant.destination === 'facebook'
        ).obligationId;
        const draft = await approvals.servicePreparation(synthetic, social);
        assert.equal(draft.canApprove, true, JSON.stringify(draft.blockers));
        const approved = await approvals.decideServicePreparation(
          {
            contributionId: synthetic,
            obligationId: social,
            decision: 'approved',
            confirmed: true,
            expectedVersion: draft.version,
            requestId: randomUUID()
          },
          'synthetic-owner'
        );
        assert.equal(approved.decision.decision, 'approved');
        assert.equal(approved.sandboxSponsorReviewSkipped, true);
      }
    );

    const turbine = new AdminPreparationService(pool, 'sandbox', service);
    const sessions = new AdminPreflightWorkSessionsService(pool);
    async function proposals() {
      const contributionId = (
        await pool.query(
          `INSERT INTO fund_contributions(contribution_type,amount_cents,currency,status,paid_at,sponsor_company_name,
          sponsor_contact_email,sponsor_public_summary,public_display_consent,sponsor_review_status,sponsor_site_visibility_held,stripe_session_id)
        VALUES('sponsorship_interest',50000,'CAD','paid',NOW(),'Synthetic turbine partner','demo@example.invalid',
          'Original summary',TRUE,'pending_review',FALSE,$1) RETURNING id`,
          ['cs_test_stub_' + randomUUID().replaceAll('-', '')]
        )
      ).rows[0].id;
      await recordFixtureSponsorshipAgreement(pool, contributionId, {
        channels: ['website', 'facebook', 'linkedin']
      });
      // A tick processes one mission, including regeneration for the preceding test.
      let state;
      for (let attempt = 0; attempt < 5 && !state?.proposal; attempt++) {
        await service.tick();
        state = await service.read(contributionId, 'sandbox');
      }
      assert.ok(state.proposal);
      assert.equal(
        state.canAdopt,
        false,
        'a whole proposal cannot change an unheld Web profile'
      );
      assert.equal(state.canSaveSandboxSocialDraft, true);
      assert.equal(
        (await service.read(contributionId)).canSaveSandboxSocialDraft,
        undefined
      );
      const services = [];
      for (const variant of state.proposal.editorialPreparation.variants) {
        const { obligationId, destination } = variant;
        const receipt = await turbine.servicePreparation(
          contributionId,
          obligationId
        );
        if (destination === 'website') {
          assert.equal(receipt.sandboxProposal, undefined);
          continue;
        }
        assert.equal(receipt.draft, null);
        assert.equal(
          receipt.sandboxProposal?.body,
          variant.body,
          JSON.stringify(receipt.blockers)
        );
        services.push({
          obligationId,
          requestId: randomUUID(),
          expectedVersion: receipt.version,
          proposalVersion: receipt.sandboxProposal.version
        });
      }
      assert.equal(services.length, 2);
      return { contributionId, confirmed: true, workSession: null, services };
    }
    const draftsFor = async (id) =>
      (
        await pool.query(
          'SELECT id,obligation_id,channel,body,status,approved_at,published_at FROM sponsor_publication_drafts WHERE contribution_id=$1 ORDER BY channel',
          [id]
        )
      ).rows;

    await t.test(
      'Turbine creates only the confirmed passage, synchronizes its session and replays the exact private decision',
      async () => {
        const batch = await proposals();
        const {
          contributionId,
          services: [first, other]
        } = batch;
        const actor = 'synthetic-reviewer';
        const session = await sessions.start(
          {
            requestId: randomUUID(),
            contributionId,
            obligationId: first.obligationId
          },
          actor
        );
        batch.services = [first];
        assert.deepEqual(await draftsFor(contributionId), []);
        await assert.rejects(turbine.approveServiceBatch(batch, actor), {
          code: 'WORK_SESSION_VERSION_CONFLICT'
        });
        assert.deepEqual(await draftsFor(contributionId), []);
        batch.workSession = { id: session.id, revision: session.revision };
        const result = await turbine.approveServiceBatch(batch, actor);
        assert.deepEqual(
          await turbine.approveServiceBatch(batch, actor),
          result
        );
        const [draft] = await draftsFor(contributionId);
        assert.equal(draft.obligation_id, first.obligationId);
        assert.equal(draft.id, result.decisions[0].draftId);
        assert.equal(draft.status, 'draft');
        assert.equal(draft.approved_at, null);
        assert.equal(draft.published_at, null);
        const receipt = await turbine.servicePreparation(
          contributionId,
          first.obligationId
        );
        assert.equal(result.decisions[0].draftVersion, receipt.draft.version);
        assert.equal(receipt.decision.decision, 'approved');
        assert.equal(
          (await sessions.state(actor)).current.revision,
          session.revision + 1
        );
        assert.equal((await draftsFor(contributionId)).length, 1);
        assert.equal(
          (await turbine.servicePreparation(contributionId, other.obligationId))
            .draft,
          null
        );
        assert.equal(
          (
            await pool.query(
              'SELECT sponsor_public_summary FROM fund_contributions WHERE id=$1',
              [contributionId]
            )
          ).rows[0].sponsor_public_summary,
          'Original summary'
        );
        assert.equal(
          (
            await pool.query(
              `SELECT 1 FROM admin_audit_log WHERE action='publication_draft.create' AND entity_id=$1 AND metadata->>'proposalVersion'=$2`,
              [draft.id, first.proposalVersion]
            )
          ).rowCount,
          1
        );
        await assert.rejects(
          turbine.approveServiceBatch(
            {
              ...batch,
              services: [{ ...first, proposalVersion: other.proposalVersion }]
            },
            actor
          ),
          { code: 'PREPARATION_REQUEST_CONFLICT' }
        );
      }
    );
    await t.test(
      'Turbine validates the whole proposal selection atomically and refuses the normal API context',
      async () => {
        const batch = await proposals();
        const {
          contributionId,
          services: [first, second]
        } = batch;
        const actor = 'synthetic-batch';
        await assert.rejects(
          new AdminPreparationService(pool).approveServiceBatch(batch, actor),
          { code: 'PREPARATION_VERSION_CONFLICT' }
        );
        await assert.rejects(
          turbine.approveServiceBatch(
            {
              ...batch,
              services: [
                first,
                { ...second, proposalVersion: first.proposalVersion }
              ]
            },
            actor
          ),
          { code: 'PREPARATION_VERSION_CONFLICT' }
        );
        assert.deepEqual(await draftsFor(contributionId), []);
        const result = await turbine.approveServiceBatch(batch, actor);
        assert.equal(result.decisions.length, 2);
        assert.deepEqual(
          (await draftsFor(contributionId)).map((d) => d.body),
          [
            'Synthetic private facebook preparation',
            'Synthetic private linkedin preparation'
          ]
        );
        assert.equal(
          (await pool.query('SELECT 1 FROM publication_deliveries')).rowCount,
          0
        );
      }
    );
    await t.test(
      'Turbine edits a proposal without approving it and preserves the saved version against stale approval',
      async () => {
        const batch = await proposals();
        const {
          contributionId,
          services: [first, second]
        } = batch;
        const actor = 'synthetic-editor';
        const session = await sessions.start(
          {
            requestId: randomUUID(),
            contributionId,
            obligationId: first.obligationId
          },
          actor
        );
        const input = {
          ...first,
          contributionId,
          requestId: randomUUID(),
          workSessionId: session.id,
          expectedSessionRevision: session.revision,
          title: 'Edited title',
          body: 'Edited text',
          disclosureText: 'Edited disclosure'
        };
        await assert.rejects(sessions.saveDraft(input, actor), {
          code: 'PREPARATION_VERSION_CONFLICT'
        });
        const saved = await sessions.saveDraft(input, actor, service);
        assert.equal(saved.receipt.draft.body, input.body);
        assert.equal(saved.receipt.decision, null);
        assert.equal(
          (await sessions.saveDraft(input, actor, service)).receipt.draft.id,
          saved.receipt.draft.id
        );
        await assert.rejects(
          turbine.approveServiceBatch(batch, 'synthetic-other'),
          { code: 'PREPARATION_VERSION_CONFLICT' }
        );
        await assert.rejects(
          turbine.approveServiceBatch(
            { ...batch, services: [second] },
            'synthetic-other'
          ),
          { code: 'PREPARATION_VERSION_CONFLICT' }
        );
        assert.deepEqual(
          (await draftsFor(contributionId)).map((d) => d.body),
          [input.body]
        );
        await service.tick();
        const fresh = await turbine.servicePreparation(
          contributionId,
          second.obligationId
        );
        const mixed = await turbine.approveServiceBatch(
          {
            ...batch,
            services: [
              {
                obligationId: first.obligationId,
                requestId: randomUUID(),
                expectedVersion: saved.receipt.version
              },
              {
                ...second,
                proposalVersion: fresh.sandboxProposal.version,
                expectedVersion: fresh.version
              }
            ]
          },
          'synthetic-other'
        );
        assert.equal(mixed.decisions.length, 2);
        assert.equal(mixed.decisions[0].draftId, saved.receipt.draft.id);
      }
    );
    async function dualOrder() {
      const contributionId = (
        await pool.query(
          `
        INSERT INTO fund_contributions(contribution_type,amount_cents,currency,status,paid_at,sponsor_company_name,
          sponsor_contact_email,sponsor_public_summary,public_display_consent,sponsor_review_status,sponsor_site_visibility_held,stripe_session_id)
        VALUES('sponsorship_interest',50000,'CAD','paid',NOW(),'Synthetic dual partner','demo@example.invalid',
          'Private presentation',TRUE,NULL,TRUE,$1) RETURNING id`,
          ['cs_test_stub_' + randomUUID().replaceAll('-', '')]
        )
      ).rows[0].id;
      const offer = createSponsorshipOfferSnapshot(50000, 'CAD');
      await withPostgresTransaction(pool, async (db) => {
        const agreement = (
          await db.query(
            "INSERT INTO sponsorship_commitments(contribution_id,provenance,state,qualification_reason) VALUES($1,'historical_unverified','needs_confirmation','synthetic') RETURNING version",
            [contributionId]
          )
        ).rows[0];
        await qualifySponsorshipCommitment(
          db,
          {
            requestId: randomUUID(),
            contributionId,
            expectedVersion: agreement.version,
            confirmation: contributionId,
            reason: 'Synthetic dual social benefits',
            evidenceReference: 'synthetic://dual',
            offer: { ...offer, version: 'historical-qualification-v1' }
          },
          'synthetic-admin'
        );
      });
      let state;
      for (let i = 0; i < 10 && !state?.proposal; i++) {
        await service.tick();
        state = await service.read(contributionId, 'sandbox');
      }
      assert.ok(state.proposal);
      assert.equal(state.canSaveSandboxSocialDraft, true);
      assert.equal(state.sandboxSponsorReviewSkipped, true);
      const variants = state.proposal.editorialPreparation.variants;
      assert.equal(variants.length, offer.benefits.length);
      const facebook = variants.filter((v) => v.destination === 'facebook');
      assert.deepEqual(facebook.map((v) => v.format).sort(), [
        'collective',
        'individual'
      ]);
      assert.equal(facebook[0].body, facebook[1].body);
      return { contributionId, state, variants, facebook };
    }
    cohereFixture = true;
    for (const mode of ['collective', 'batch', 'adopt']) {
      await t.test(
        'Turbine retains both Facebook formats and scopes identical copy by obligation · ' +
          mode,
        async () => {
          const { contributionId, state, variants, facebook } =
            await dualOrder();
          assert.deepEqual(
            state.calendarAi.jobs,
            [],
            'Cohere slots wait for service approval'
          );
          const normal = new AdminPreparationService(pool);
          const collective = facebook.find((v) => v.format === 'collective');
          const standard = await normal.servicePreparation(
            contributionId,
            collective.obligationId
          );
          assert.ok(standard.blockers.includes('sponsor_review_required'));
          assert.equal(standard.sandboxSponsorReviewSkipped, undefined);
          const social = variants.filter((v) => v.destination !== 'website');
          const selected = mode === 'collective' ? [collective] : social;
          if (mode === 'adopt') {
            await service.adopt(
              {
                contributionId,
                proposalId: state.proposal.id,
                expectedSourceVersion: state.sourceVersion,
                requestId: randomUUID()
              },
              'synthetic-owner',
              'sandbox'
            );
          } else {
            const services = [];
            for (const { obligationId, format } of selected) {
              const receipt = await turbine.servicePreparation(
                contributionId,
                obligationId
              );
              assert.equal(receipt.service.format, format + '_text');
              assert.equal(
                receipt.sandboxProposal?.canApprove,
                true,
                JSON.stringify(receipt.blockers)
              );
              services.push({
                obligationId,
                requestId: randomUUID(),
                expectedVersion: receipt.version,
                proposalVersion: receipt.sandboxProposal.version
              });
            }
            const batch = {
              contributionId,
              confirmed: true,
              workSession: null,
              services
            };
            const result = await turbine.approveServiceBatch(
              batch,
              'synthetic-dual'
            );
            assert.equal(result.decisions.length, selected.length);
            assert.deepEqual(
              await turbine.approveServiceBatch(batch, 'synthetic-dual'),
              result
            );
            const jobs = (
              await pool.query(
                'SELECT * FROM calendar_ai_jobs WHERE contribution_id=$1',
                [contributionId]
              )
            ).rows;
            assert.equal(jobs.length, 1);
            assert.equal(jobs[0].state, 'queued');
            const payload = await prepareCalendarRequest(pool, jobs[0], config);
            assert.deepEqual(
              payload.input.calendarContext.items.map((i) => i.id).sort(),
              selected.map((v) => v.obligationId).sort()
            );
            assert.equal(
              (await service.read(contributionId)).calendarAi.jobs[0]
                .parentMissionId,
              state.mission.id
            );
          }
          const drafts = await draftsFor(contributionId);
          assert.equal(drafts.length, selected.length);
          for (const variant of social) {
            const receipt = await turbine.servicePreparation(
              contributionId,
              variant.obligationId
            );
            const draft = drafts.find(
              (d) => d.obligation_id === variant.obligationId
            );
            if (!selected.includes(variant)) {
              assert.equal(receipt.draft, null);
              assert.equal(receipt.decision, null);
              continue;
            }
            assert.equal(receipt.service.content.draftId, draft.id);
            assert.equal(receipt.draft.id, draft.id);
            assert.equal(draft.body, variant.body);
            assert.equal(draft.published_at, null);
            assert.equal(draft.approved_at, null);
            if (mode === 'adopt') assert.equal(receipt.decision, null);
            else {
              assert.equal(receipt.decision.draftId, draft.id);
              assert.equal(
                receipt.service.preparation.serviceDecision.decision,
                'approved'
              );
            }
          }
          if (mode === 'adopt') {
            assert.deepEqual(
              (await service.read(contributionId)).calendarAi.jobs,
              []
            );
            for (const { obligationId } of facebook) {
              const receipt = await turbine.servicePreparation(
                contributionId,
                obligationId
              );
              await turbine.decideServicePreparation(
                {
                  contributionId,
                  obligationId,
                  decision: 'approved',
                  confirmed: true,
                  expectedVersion: receipt.version,
                  requestId: randomUUID()
                },
                'synthetic-owner'
              );
            }
            const jobs = (await service.read(contributionId)).calendarAi.jobs;
            assert.equal(jobs.length, 2);
            assert.ok(
              jobs.every(
                (j) => j.approvalScoped && j.obligationIds.length === 1
              )
            );
            assert.deepEqual(
              jobs.flatMap((j) => j.obligationIds).sort(),
              facebook.map((f) => f.obligationId).sort()
            );
            // Isolate the two successive approvals from unrelated test missions.
            await pool.query(
              "UPDATE calendar_ai_jobs SET next_attempt_at=NOW()+interval '1 day' WHERE contribution_id<>$1",
              [contributionId]
            );
            const calls = [];
            const relay = createCalendarAiRelay(pool, config, {
              ...client,
              async submit(mission) {
                const detail = readyDetail(mission);
                const draft = detail.results.find((r) => r.kind === 'draft');
                Object.assign(draft.provenance, {
                  provider: 'cohere',
                  simulated: false
                });
                const items = mission.input.calendarContext.items;
                calls.push(items.map((item) => item.id));
                draft.output.body = JSON.stringify({
                  selections: items.map((item) => ({
                    itemId: item.id,
                    optionId: item.options[0].id,
                    reason: 'Synthetic choice'
                  }))
                });
                remote.set(mission.missionId, detail);
                return { mission: detail.mission, duplicate: false };
              }
            });
            await relay.tick();
            await relay.tick();
            await relay.tick();
            assert.deepEqual(
              calls,
              facebook.map((v) => [v.obligationId])
            );
            const ready = (await service.read(contributionId)).calendarAi.jobs;
            assert.deepEqual(
              ready.map((j) => j.state),
              ['review_ready', 'review_ready']
            );
            assert.notEqual(
              ready[0].slots[0].startsAt,
              ready[1].slots[0].startsAt
            );
          }
        }
      );
    }
  }
);

test(
  'durable workshop survives unavailable Preflight, isolates source versions and adopts only unchanged private drafts',
  { timeout: 240000 },
  async (t) => {
    const { pool, stop } = await startDisposablePostgres({ migrate: false });
    t.after(stop);
    const database = (await pool.query('SELECT current_database() AS name'))
      .rows[0].name;
    const migrations = readMigrations('apps/funding-api/migrations');
    await pool.query(
      buildMigrationSql(
        migrations.filter((m) => m.version < 69),
        { database }
      )
    );
    const observed = observePostgresTransactions(pool),
      remote = new Map();
    let offline = true,
      submitted = 0;
    const client = {
      async notifySourceUpdate() {
        assert.equal(observed.openTransactions, 0);
        if (offline) throw new PreflightClientError('preflight_timeout', true);
        return { duplicate: false, invalidated: 0 };
      },
      async getMission(id) {
        assert.equal(observed.openTransactions, 0);
        const detail = remote.get(id);
        if (!detail)
          throw new PreflightClientError('preflight_http_error', false, 404);
        return detail;
      },
      async submit(mission) {
        assert.equal(observed.openTransactions, 0);
        submitted++;
        const detail = workshopRemoteDetail(mission);
        remote.set(mission.missionId, detail);
        return { mission: detail.mission, duplicate: false };
      }
    };
    const service = new PublicationWorkshopService(observed.pool, config, {
      client
    });
    const id = (
      await pool.query(`INSERT INTO fund_contributions(contribution_type,amount_cents,currency,status,paid_at,
    public_display_consent,sponsor_site_visibility_held) VALUES('sponsorship_interest',25000,'CAD','paid',NOW(),FALSE,TRUE) RETURNING id`)
    ).rows[0].id;
    // This agreement predates 069. Seed the old schema explicitly instead of
    // calling today's qualification service, which requires later migrations.
    const historicalOffer = {
      version: 'historical-qualification-v1',
      amountMinor: 25000,
      currency: 'CAD',
      benefits: ['website', 'facebook'].map((channel) => ({
        id: channel === 'website' ? 'website_mention' : 'facebook_batch',
        channel,
        target: 'openg7',
        quantity: 1,
        requiredElements: ['company_name'],
        deadlineDays: null,
        durationDays: null,
        ...(channel === 'website' ? {} : { format: 'collective_text' })
      }))
    };
    await withPostgresTransaction(pool, async (db) => {
      const snapshot = JSON.stringify(historicalOffer);
      const offer = (
        await db.query(
          `INSERT INTO sponsorship_offers(public_reference,version,fingerprint,amount_minor,currency,snapshot,provenance)
           VALUES($1,$2,$3,25000,'CAD',$4::jsonb,'historical_qualification') RETURNING id`,
          [
            id,
            historicalOffer.version,
            createHash('sha256').update(snapshot).digest('hex'),
            snapshot
          ]
        )
      ).rows[0];
      const commitment = (
        await db.query(
          `INSERT INTO sponsorship_commitments(contribution_id,offer_id,provenance,state,activated_at)
           VALUES($1,$2,'qualified_historical','active',NOW()) RETURNING id`,
          [id, offer.id]
        )
      ).rows[0];
      for (const benefit of historicalOffer.benefits)
        await db.query(
          `INSERT INTO sponsorship_obligations(commitment_id,contribution_id,benefit_id,channel,target,ordinal,publication_format)
           VALUES($1,$2,$3,$4,$5,1,$6)`,
          [
            commitment.id,
            id,
            benefit.id,
            benefit.channel,
            benefit.target,
            benefit.format ?? null
          ]
        );
      await db.query(
        `INSERT INTO sponsorship_obligation_timing(obligation_id,deadline_days,duration_days)
         SELECT id,NULL,NULL FROM sponsorship_obligations WHERE commitment_id=$1`,
        [commitment.id]
      );
    });
    const pristine = async () => ({
      obligations: (
        await pool.query(
          'SELECT id,state,version,fulfilment_evidence_id FROM sponsorship_obligations WHERE contribution_id=$1 ORDER BY id',
          [id]
        )
      ).rows,
      deliveries: (
        await pool.query(
          'SELECT count(*)::int AS n FROM publication_deliveries'
        )
      ).rows[0].n,
      proofs: (
        await pool.query(
          'SELECT count(*)::int AS n FROM sponsorship_fulfilment_evidence'
        )
      ).rows[0].n,
      decisions: (
        await pool.query(
          'SELECT count(*)::int AS n FROM admin_service_preparation_decisions'
        )
      ).rows[0].n
    });
    const before = await pristine();
    const disabled = new PublicationWorkshopService(observed.pool, {
      enabled: false
    });
    assert.equal(
      (await disabled.read(id)).enabled,
      false,
      'disabled connector does not require the new tables'
    );
    await assert.rejects(service.ready(), {
      code: 'PUBLICATION_WORKSHOP_SCHEMA_REQUIRED'
    });
    await pool.query(buildMigrationSql(migrations, { database }));
    await pool.query(buildMigrationSql(migrations, { database }));
    assert.deepEqual(
      await pristine(),
      before,
      '069 preserves the existing agreements and decisions and is runner-idempotent'
    );
    assert.equal((await service.read(id)).sourceVersion, null);
    assert.equal(
      (
        await pool.query(
          'SELECT count(*)::int AS n FROM preflight_workshop_missions'
        )
      ).rows[0].n,
      0,
      'reads do not generate'
    );
    await service.tick();
    const queued = await service.read(id);
    assert.equal(queued.sourceVersion, 1);
    assert.equal(queued.mission.delivery, 'uncertain');
    assert.equal(submitted, 0);
    offline = false;
    await pool.query(
      'UPDATE preflight_workshop_missions SET next_attempt_at=NOW()'
    );
    const restarted = new PublicationWorkshopService(observed.pool, config, {
      client
    });
    await Promise.all([restarted.tick(), service.tick()]);
    const partial = await service.read(id);
    assert.equal(submitted, 1);
    assert.equal(partial.proposal.editorialPreparation.state, 'partial');
    assert.equal(partial.canAdopt, false);
    assert.deepEqual(
      partial.proposal.editorialPreparation.variants
        .map((v) => v.destination)
        .sort(),
      ['facebook', 'website']
    );
    assert.ok(
      partial.proposal.editorialPreparation.common.missingInformation.includes(
        'organization'
      )
    );
    assert.ok(
      partial.proposal.editorialPreparation.common.missingInformation.includes(
        'contact_email'
      )
    );
    assert.equal(partial.proposal.provenance.simulated, true);
    await service.tick();
    assert.equal(submitted, 1, 'unchanged events never create another mission');
    await assert.rejects(
      service.adopt(
        {
          contributionId: id,
          proposalId: partial.proposal.id,
          expectedSourceVersion: 1,
          requestId: randomUUID()
        },
        'synthetic-operator'
      ),
      { code: 'PUBLICATION_WORKSHOP_PROPOSAL_NOT_CURRENT' }
    );
    await pool.query(
      `UPDATE fund_contributions SET sponsor_company_name='Synthetic partner',sponsor_contact_email='private@example.invalid',
    sponsor_public_summary='Synthetic consented source',public_display_consent=TRUE,sponsor_review_status='approved',updated_at=clock_timestamp() WHERE id=$1`,
      [id]
    );
    assert.equal(
      (await service.read(id)).proposal,
      null,
      'changed source blocks stale proposal before the worker runs'
    );
    await service.tick();
    const prepared = await service.read(id);
    assert.equal(prepared.sourceVersion, 2);
    assert.equal(prepared.canAdopt, true);
    assert.equal(
      prepared.history.find((p) => p.id === partial.proposal.id).obsolete,
      true
    );
    const payload = (
      await pool.query(
        'SELECT payload FROM preflight_workshop_missions WHERE id=$1',
        [prepared.mission.id]
      )
    ).rows[0].payload;
    assert.doesNotMatch(
      JSON.stringify(payload),
      /private@example|25000|amountMinor|currency/
    );
    assert.equal(
      (
        await pool.query(
          'SELECT sponsor_details_submitted_at FROM fund_contributions WHERE id=$1',
          [id]
        )
      ).rows[0].sponsor_details_submitted_at,
      null,
      'administrative correction is not a sponsor form submission'
    );
    const request = {
      contributionId: id,
      proposalId: prepared.proposal.id,
      expectedSourceVersion: 2,
      requestId: randomUUID()
    };
    const candidates = [
      { request, actor: 'synthetic-operator' },
      {
        request: { ...request, requestId: randomUUID() },
        actor: 'synthetic-other'
      }
    ];
    const concurrent = await Promise.allSettled(
      candidates.map(({ request: input, actor }) => service.adopt(input, actor))
    );
    assert.equal(concurrent.filter((r) => r.status === 'fulfilled').length, 1);
    const successful =
      candidates[
        concurrent.findIndex((result) => result.status === 'fulfilled')
      ];
    await service.adopt(successful.request, successful.actor);
    await assert.rejects(service.adopt(successful.request, 'different-actor'), {
      code: 'PUBLICATION_WORKSHOP_REQUEST_CONFLICT'
    });
    assert.equal(
      (
        await pool.query(
          'SELECT count(*)::int AS n FROM preflight_workshop_adoptions'
        )
      ).rows[0].n,
      1
    );
    const drafts = (
      await pool.query(
        'SELECT * FROM sponsor_publication_drafts WHERE contribution_id=$1',
        [id]
      )
    ).rows;
    assert.equal(drafts.length, 1);
    assert.equal(drafts[0].status, 'draft');
    assert.equal(drafts[0].approved_at, null);
    assert.equal(drafts[0].published_at, null);
    assert.deepEqual(
      await pristine(),
      before,
      'adoption creates no business decision, delivery or fulfilment proof'
    );
    await service.tick();
    const current = await service.read(id);
    await withPostgresTransaction(pool, (db) =>
      updateAdminPublicationDraftOnConnection(
        db,
        {
          draftId: drafts[0].id,
          body: 'Manually corrected synthetic channel text'
        },
        'synthetic-editor'
      )
    );
    await assert.rejects(
      service.adopt(
        {
          contributionId: id,
          proposalId: current.proposal.id,
          expectedSourceVersion: current.sourceVersion,
          requestId: randomUUID()
        },
        'synthetic-operator'
      ),
      { code: 'PUBLICATION_WORKSHOP_PROPOSAL_NOT_CURRENT' }
    );
    await service.tick();
    const regenerated = await service.read(id);
    await assert.rejects(
      service.adopt(
        {
          contributionId: id,
          proposalId: regenerated.proposal.id,
          expectedSourceVersion: regenerated.sourceVersion,
          requestId: randomUUID()
        },
        'synthetic-operator'
      ),
      { code: 'PUBLICATION_WORKSHOP_MANUAL_CHANGES_PRESERVED' }
    );
    assert.equal(
      (
        await pool.query(
          'SELECT body FROM sponsor_publication_drafts WHERE id=$1',
          [drafts[0].id]
        )
      ).rows[0].body,
      'Manually corrected synthetic channel text'
    );
    const otherTenant = new PublicationWorkshopService(
      pool,
      { ...config, tenantId: 'different-tenant' },
      { client }
    );
    assert.equal((await otherTenant.read(id)).proposal, null);
    assert.equal((await otherTenant.read(id)).history.length, 0);
    await assert.rejects(
      otherTenant.adopt(successful.request, successful.actor),
      { code: 'PUBLICATION_WORKSHOP_REQUEST_CONFLICT' }
    );
    await assert.rejects(
      pool.query("UPDATE preflight_workshop_proposals SET proposal='{}'"),
      /immutable/
    );
    await assert.rejects(
      pool.query("UPDATE preflight_workshop_missions SET payload='{}'"),
      /immutable/
    );
    assert.deepEqual(await pristine(), before);
  }
);

test(
  'native manually edited channel drafts are preserved across regeneration and public Web content remains locked',
  { timeout: 240000 },
  async (t) => {
    const { pool, stop } = await startDisposablePostgres();
    t.after(stop);
    const remote = new Map(),
      client = {
        async notifySourceUpdate() {
          return { duplicate: false, invalidated: 0 };
        },
        async getMission(id) {
          if (!remote.has(id))
            throw new PreflightClientError('preflight_http_error', false, 404);
          return remote.get(id);
        },
        async submit(mission) {
          const detail = workshopRemoteDetail(mission);
          remote.set(mission.missionId, detail);
          return { mission: detail.mission, duplicate: false };
        }
      };
    const id = (
      await pool.query(`INSERT INTO fund_contributions(contribution_type,amount_cents,currency,status,paid_at,sponsor_company_name,
    sponsor_contact_email,sponsor_public_summary,public_display_consent,sponsor_review_status,sponsor_site_visibility_held)
    VALUES('sponsorship_interest',25000,'CAD','paid',NOW(),'Synthetic editable partner','private@example.invalid','Original public summary',TRUE,'approved',TRUE) RETURNING id`)
    ).rows[0].id;
    await recordFixtureSponsorshipAgreement(pool, id, {
      channels: ['website', 'facebook']
    });
    const draft = await withPostgresTransaction(pool, (db) =>
      createAdminPublicationDraftOnConnection(
        db,
        { contributionId: id, feedTarget: 'openg7', channel: 'facebook' },
        'synthetic'
      )
    );
    await withPostgresTransaction(pool, (db) =>
      updateAdminPublicationDraftOnConnection(
        db,
        { draftId: draft.draft.id, body: 'Private manual channel text' },
        'synthetic'
      )
    );
    const service = new PublicationWorkshopService(pool, config, { client });
    await service.tick();
    const state = await service.read(id);
    await assert.rejects(
      service.adopt(
        {
          contributionId: id,
          proposalId: state.proposal.id,
          expectedSourceVersion: state.sourceVersion,
          requestId: randomUUID()
        },
        'synthetic'
      ),
      { code: 'PUBLICATION_WORKSHOP_MANUAL_CHANGES_PRESERVED' }
    );
    assert.equal(
      (
        await pool.query(
          'SELECT sponsor_public_summary FROM fund_contributions WHERE id=$1',
          [id]
        )
      ).rows[0].sponsor_public_summary,
      'Original public summary',
      'whole adoption rolls back on a channel conflict'
    );
    await pool.query(
      'UPDATE fund_contributions SET sponsor_site_visibility_held=FALSE WHERE id=$1',
      [id]
    );
    assert.equal((await service.read(id)).canAdopt, false);
  }
);

test(
  'lost remote acknowledgement and a failed local import reconcile the same mission and preserve its native draft identity',
  { timeout: 240000 },
  async (t) => {
    const { pool, stop } = await startDisposablePostgres();
    t.after(stop);
    const remote = new Map();
    let submitted = 0,
      failImport = false,
      failGeneration = false;
    const faultyPool = {
      query: (...args) => pool.query(...args),
      async connect() {
        const db = await pool.connect();
        return {
          async query(sql, ...args) {
            if (
              failImport &&
              typeof sql === 'string' &&
              sql.startsWith('INSERT INTO preflight_workshop_proposals')
            ) {
              failImport = false;
              throw new Error('Synthetic interrupted local import');
            }
            return db.query(sql, ...args);
          },
          release: () => db.release()
        };
      }
    };
    const client = {
      async notifySourceUpdate() {
        return { duplicate: false, invalidated: 0 };
      },
      async getMission(id) {
        if (!remote.has(id))
          throw new PreflightClientError('preflight_http_error', false, 404);
        return remote.get(id);
      },
      async submit(mission) {
        submitted++;
        const detail = workshopRemoteDetail(mission);
        if (failGeneration) {
          detail.mission.status = 'failed';
          detail.proposals = [];
        }
        remote.set(mission.missionId, detail);
        if (submitted === 1)
          throw new PreflightClientError('preflight_timeout', true);
        return { mission: detail.mission, duplicate: false };
      }
    };
    const id = (
      await pool.query(`INSERT INTO fund_contributions(contribution_type,amount_cents,currency,status,paid_at,sponsor_company_name,
    sponsor_contact_email,sponsor_public_summary,public_display_consent,sponsor_review_status,sponsor_site_visibility_held)
    VALUES('sponsorship_interest',25000,'CAD','paid',NOW(),'Synthetic automatic partner','private@example.invalid','Existing public source',TRUE,'approved',TRUE) RETURNING id`)
    ).rows[0].id;
    await recordFixtureSponsorshipAgreement(pool, id, {
      channels: ['website', 'facebook']
    });
    const native = await withPostgresTransaction(pool, (db) =>
      createAdminPublicationDraftOnConnection(
        db,
        { contributionId: id, feedTarget: 'openg7', channel: 'facebook' },
        'synthetic'
      )
    );
    const service = new PublicationWorkshopService(faultyPool, config, {
      client
    });
    await service.tick();
    const initial = await service.read(id);
    assert.equal(initial.mission.delivery, 'uncertain');
    assert.equal(submitted, 1);
    failImport = true;
    await pool.query(
      'UPDATE preflight_workshop_missions SET next_attempt_at=NOW()'
    );
    await service.tick();
    assert.equal(
      (await service.read(id)).mission.delivery,
      'uncertain',
      'acknowledged remote work survives a transient local storage error'
    );
    assert.equal(submitted, 1);
    await pool.query(
      'UPDATE preflight_workshop_missions SET next_attempt_at=NOW()'
    );
    await new PublicationWorkshopService(faultyPool, config, { client }).tick();
    const recovered = await service.read(id);
    assert.equal(recovered.mission.id, initial.mission.id);
    assert.ok(recovered.proposal);
    assert.equal(submitted, 1);
    await service.adopt(
      {
        contributionId: id,
        proposalId: recovered.proposal.id,
        expectedSourceVersion: 1,
        requestId: randomUUID()
      },
      'synthetic'
    );
    const rows = (
      await pool.query(
        'SELECT id,body,status,approved_at FROM sponsor_publication_drafts WHERE contribution_id=$1',
        [id]
      )
    ).rows;
    assert.equal(rows.length, 1);
    assert.equal(rows[0].id, native.draft.id);
    assert.equal(rows[0].body, 'Synthetic proposal for explicit human review');
    assert.equal(rows[0].status, 'draft');
    assert.equal(rows[0].approved_at, null);
    failGeneration = true;
    await service.tick();
    const failed = await service.read(id);
    assert.equal(failed.mission.delivery, 'failed');
    assert.equal(failed.mission.errorCode, 'PREFLIGHT_GENERATION_FAILED');
    assert.equal(failed.proposal, null);
    failGeneration = false;
    const regenerate = {
      contributionId: id,
      expectedSourceVersion: failed.sourceVersion,
      requestId: randomUUID()
    };
    const next = await service.prepare(regenerate, 'synthetic');
    assert.equal(next.sourceVersion, failed.sourceVersion + 1);
    assert.equal(
      (await service.prepare(regenerate, 'synthetic')).mission.id,
      next.mission.id,
      'explicit regeneration is idempotent'
    );
    await service.tick();
    assert.ok((await service.read(id)).proposal);
    const many = (
      await pool.query(`INSERT INTO fund_contributions(contribution_type,amount_cents,currency,status,paid_at,
      public_display_consent,sponsor_site_visibility_held) VALUES('sponsorship_interest',25000,'CAD','paid',NOW(),FALSE,TRUE) RETURNING id`)
    ).rows[0].id;
    await recordFixtureSponsorshipAgreement(pool, many, {
      benefits: [
        { channel: 'website', target: 'openg7', quantity: 1 },
        { channel: 'facebook', target: 'openg7', quantity: 21 }
      ]
    });
    await service.tick();
    const passages = await service.read(many);
    assert.equal(
      passages.proposal.editorialPreparation.variants.length,
      2,
      'preparation targets the next passage per destination without exceeding transport limits'
    );
    const firstPassage = passages.proposal.editorialPreparation.variants.find(
      (v) => v.destination === 'facebook'
    ).obligationId;
    assert.equal(
      (
        await pool.query(
          'SELECT count(*)::int AS n FROM sponsorship_obligations WHERE contribution_id=$1',
          [many]
        )
      ).rows[0].n,
      22,
      'all promises remain recorded'
    );
    await pool.query(
      "UPDATE sponsorship_obligations SET state='adjusted',version=version+1 WHERE id=$1",
      [firstPassage]
    );
    await service.tick();
    const following = await service.read(many);
    assert.notEqual(
      following.proposal.editorialPreparation.variants.find(
        (v) => v.destination === 'facebook'
      ).obligationId,
      firstPassage
    );
    assert.equal(following.sourceVersion, passages.sourceVersion + 1);
  }
);
