import '@angular/compiler';
import { DOCUMENT } from '@angular/common';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BrowserTestingModule } from '@angular/platform-browser/testing';
import { platformServer, ServerModule } from '@angular/platform-server';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { after, before, test } from 'node:test';

const hook = registerHooks({
  resolve(specifier, context, next) {
    if (['@openg7/funding-core', '@openg7/funding-i18n'].includes(specifier))
      return {
        url: new URL(
          `../dist/packages/${specifier.slice('@openg7/'.length)}/src/index.js`,
          import.meta.url
        ).href,
        shortCircuit: true
      };
    return next(specifier, context);
  }
});
const { AdminSandboxFlowService } =
  await import('../dist/apps/funding-web/src/app/features/funding/services/admin-sandbox-flow.service.js');
const { AdminSandboxService } =
  await import('../dist/apps/funding-web/src/app/features/funding/services/admin-sandbox.service.js');
const { FundingAdminService } =
  await import('../dist/apps/funding-web/src/app/features/funding/services/funding-admin.service.js');
hook.deregister();
before(() =>
  TestBed.initTestEnvironment(
    [BrowserTestingModule, ServerModule],
    platformServer()
  )
);
after(() => TestBed.resetTestEnvironment());
const id = '22222222-2222-4222-8222-222222222222';

function fixture() {
  const stored = new Map(),
    calls = [],
    generation = signal(0);
  const record = {
    id,
    payment_status: 'paid',
    amount: 15,
    currency: 'CAD',
    public_display_consent: true,
    version: 'v1',
    sponsor_review_status: 'pending_review'
  };
  const workshop = {
    contributionId: id,
    enabled: true,
    canPrepare: true,
    sourceVersion: 1,
    mission: null,
    proposal: null,
    history: [],
    calendarAi: {
      available: true,
      partial: false,
      jobs: [
        {
          id: 'synthetic-calendar',
          contributionId: id,
          state: 'review_ready',
          requiresConfirmation: true,
          simulated: true,
          obligationIds: ['facebook-obligation', 'linkedin-obligation'],
          errorCode: null,
          slots: ['facebook', 'linkedin'].map((channel) => ({
            id: 'option-' + channel,
            publicationFormat: 'individual_text',
            obligationId: channel + '-obligation',
            feedId: 'openg7:' + channel,
            startsAt: new Date(Date.now() + 3600000).toISOString(),
            timezone: 'America/Toronto',
            reason: 'Synthetic proposal'
          }))
        }
      ]
    }
  };
  const state = {
    feeds: ['openg7:facebook', 'openg7:linkedin'].map((id) => ({
      id,
      configured: true,
      mode: 'mock',
      connection: 'ready',
      paused: false,
      autoPrepare: true
    })),
    workerEnabled: false,
    workerVersion: 1,
    deliveries: []
  };
  const dossier = {
    contributionId: id,
    amountMinor: 1500,
    currency: 'CAD',
    paymentStatus: 'paid',
    publicConsent: true,
    publications: [],
    commitment: {
      id: 'agreement',
      contributionId: id,
      state: 'active',
      offer: {},
      obligations: ['facebook', 'linkedin'].map((channel) => ({
        id: channel + '-obligation',
        contributionId: id,
        commitmentId: 'agreement',
        channel,
        target: 'openg7',
        state: 'pending',
        format: 'individual_text',
        benefitId: channel + '_individual',
        ordinal: 1
      }))
    }
  };
  const sandbox = {
    available: signal(true),
    preflightAvailable: signal(true),
    preflightProvider: signal('mock'),
    journey: signal({
      contributionId: id,
      contributionType: 'sponsorship_interest',
      amountMinor: 1500,
      currency: 'CAD',
      completed: 0,
      total: 7
    }),
    pending: signal({ publicConsent: true }),
    trackingFailed: signal(false),
    refreshJourney: async () => {}
  };
  const options = {
    enabled: true,
    canRun: true,
    commitBeforeThrow: false,
    throwProfile: false,
    reviewCurrent: null
  };
  const admin = {
    identity: signal({ id: 'synthetic-owner', role: 'owner' }),
    sessionGeneration: generation,
    getSavedAdminToken: () => '',
    sandboxFlowCapability: async () => ({
      ...options,
      reviewCurrent:
        options.reviewCurrent ?? record.sponsor_review_status === 'approved',
      scenario: 'sponsorship_text_v1',
      amountMinor: dossier.amountMinor,
      currency: 'CAD',
      feeds: state.feeds.map((f) => f.id)
    }),
    getSponsorships: async () => ({ items: [record] }),
    getSponsorshipProgress: async () => ({
      status: 'ok',
      dossier: structuredClone(dossier)
    }),
    updateSponsorshipDetails: async (_token, input) => {
      calls.push(['profile', input]);
      if (!options.throwProfile || options.commitBeforeThrow)
        Object.assign(record, {
          sponsor_details_admin_completed_at: 'synthetic-confirmation',
          version: 'v2'
        });
      if (options.throwProfile) throw new Error('Synthetic lost response');
    },
    updateSponsorshipPublication: async (_token, input) => {
      calls.push(['presentation', input]);
      Object.assign(record, {
        sponsor_public_summary: input.publicSummary,
        sponsor_public_slug: input.publicSlug,
        version: 'v3'
      });
    },
    publicationWorkshop: {
      read: async () => structuredClone(workshop),
      prepare: async (input) => {
        calls.push(['preflight', input]);
        workshop.mission = {
          id: 'synthetic-mission',
          delivery: 'acknowledged',
          status: 'queued'
        };
        return workshop;
      },
      adopt: async () => {
        throw new Error('The controller must not adopt');
      }
    },
    publicationAutomation: async (input) => {
      if (!input) return structuredClone(state);
      calls.push(['automation', input]);
      assert.equal(input.action, 'worker');
      state.workerEnabled = true;
      return {};
    }
  };
  TestBed.configureTestingModule({
    providers: [
      {
        provide: DOCUMENT,
        useValue: {
          defaultView: {
            sessionStorage: {
              getItem: (k) => stored.get(k) ?? null,
              setItem: (k, v) => stored.set(k, v)
            }
          }
        }
      },
      { provide: FundingAdminService, useValue: admin },
      { provide: AdminSandboxService, useValue: sandbox }
    ]
  });
  const flow = TestBed.inject(AdminSandboxFlowService);
  TestBed.tick();
  flow.progress.set(structuredClone(dossier));
  return {
    flow,
    dossier,
    sandbox,
    admin,
    generation,
    record,
    workshop,
    state,
    calls,
    stored,
    options
  };
}

function reserveCalendar(f) {
  for (const slot of f.workshop.calendarAi.jobs[0].slots)
    slot.reservation = {
      slotId: 'slot-' + slot.obligationId,
      batchId: 'batch-' + slot.obligationId,
      startsAt: slot.startsAt,
      confirmedAt: new Date().toISOString()
    };
}

function mixedOrder() {
  const f = fixture();
  f.sandbox.journey.update((value) => ({ ...value, amountMinor: 1000 }));
  f.dossier.amountMinor = 1000;
  Object.assign(f.record, {
    amount: 10,
    sponsor_details_admin_completed_at: 'synthetic',
    sponsor_public_summary: 'Synthetic',
    sponsor_public_slug: 'synthetic',
    sponsor_review_status: 'approved'
  });
  const [facebook, linkedin] = f.dossier.commitment.obligations;
  const collective = {
    ...facebook,
    id: 'facebook-group',
    benefitId: 'facebook_batch',
    format: 'collective_text',
    minimumParticipants: 2
  };
  Object.assign(linkedin, {
    format: 'collective_text',
    benefitId: 'linkedin_batch',
    minimumParticipants: 2
  });
  f.dossier.commitment.obligations.push(
    collective,
    {
      ...facebook,
      id: 'web',
      channel: 'website',
      benefitId: 'website_mention',
      format: null
    },
    { ...facebook, id: 'adjusted', state: 'adjusted' }
  );
  const calendar = f.workshop.calendarAi.jobs[0];
  calendar.slots[1].publicationFormat = 'collective_text';
  calendar.slots.push({
    ...calendar.slots[0],
    id: 'group-slot',
    obligationId: collective.id,
    publicationFormat: 'collective_text'
  });
  calendar.obligationIds.push(collective.id);
  f.workshop.proposal = {
    adoptedAt: 'synthetic',
    provenance: { simulated: true }
  };
  reserveCalendar(f);
  f.state.workerEnabled = true;
  f.flow.accepted.set('mock');
  const jobs = calendar.slots.map((slot) => ({
    id: 'delivery-' + slot.id,
    kind: 'sponsorship',
    feedId: slot.feedId,
    batchId: slot.reservation.batchId,
    publicationFormat: slot.publicationFormat,
    mode: 'mock',
    status: 'draft',
    version: 1,
    scheduledAt: slot.startsAt,
    message: slot.id,
    accountId: slot.feedId,
    sponsors:
      slot.publicationFormat === 'individual_text'
        ? [{ id }]
        : [{ id: 'partner' }, { id }]
  }));
  return { ...f, jobs };
}

test('10 CAD guide tracks three exact social passages and the website, independently of payment and commercial fulfilment', async (t) => {
  const f = mixedOrder();
  t.after(() => TestBed.resetTestingModule());
  const { flow, jobs, dossier } = f;
  f.state.deliveries = [jobs[0]];
  await flow.start();
  assert.equal(flow.deliveryGoal, 3);
  assert.equal(flow.steps().length, 9);
  assert.equal(flow.phase(), 'authorization');
  assert.equal(flow.waitingGroup().size, 2);
  assert.equal(flow.deliveries()[0].id, jobs[0].id);
  jobs[0].status = 'approved';
  await flow.advance();
  assert.equal(flow.phase(), 'sending');
  assert.deepEqual(flow.steps().slice(6, 8), [
    { id: 'individualDelivery', done: false },
    { id: 'collectiveDelivery', done: false }
  ]);
  Object.assign(jobs[0], {
    status: 'published',
    externalPostId: 'mock-single'
  });
  await flow.advance();
  assert.equal(flow.phase(), 'grouping');
  assert.equal(flow.confirmedDeliveries(), 1);
  assert.deepEqual(flow.steps().slice(6, 8), [
    { id: 'individualDelivery', done: true },
    { id: 'collectiveDelivery', done: false }
  ]);
  f.state.deliveries = [...jobs].reverse();
  await flow.advance();
  assert.equal(flow.phase(), 'authorization');
  assert.equal(flow.currentDraft(jobs[1]), true);
  assert.equal(flow.currentDraft({ ...jobs[1], version: 2 }), false);
  assert.equal(
    flow.currentDraft({ ...jobs[1], sponsors: [{ id }, { id: 'changed' }] }),
    false
  );
  assert.equal(flow.currentDraft({ ...jobs[1], mode: 'live' }), false);
  assert.equal(
    flow.currentDraft({ ...jobs[1], sponsors: [{ id }, { id }] }),
    false
  );
  for (const job of jobs.slice(1))
    Object.assign(job, {
      status: 'published',
      externalPostId: 'receipt-' + job.id
    });
  dossier.website = { visible: true };
  await flow.advance();
  assert.equal(flow.confirmedDeliveries(), 3);
  assert.equal(flow.phase(), 'website');
  const web = dossier.commitment.obligations.find((item) => item.id === 'web');
  Object.assign(web, { state: 'fulfilled', fulfilmentEvidenceId: 'web-proof' });
  dossier.fulfilmentEvidence = [
    {
      id: 'web-proof',
      obligationId: 'web',
      channel: 'website',
      target: 'openg7'
    }
  ];
  await flow.advance();
  assert.notEqual(flow.percent(), 100);
  dossier.qualifiedFulfilmentEvidenceIds = ['web-proof'];
  await flow.advance();
  assert.equal(flow.phase(), 'complete');
  assert.equal(flow.percent(), 100);
  assert.equal(flow.active(), false);
  assert.deepEqual(f.calls, []);
  assert.equal(f.sandbox.journey().completed, 0);
});

test('the guide drops stale receipts when reservations disappear and respects preparation blockers', async (t) => {
  const f = mixedOrder();
  t.after(() => TestBed.resetTestingModule());
  const { flow, jobs, state, workshop } = f;
  Object.assign(jobs[0], {
    status: 'published',
    externalPostId: 'mock-single'
  });
  state.deliveries = [jobs[0]];
  state.preparationCandidates = [
    {
      sponsorshipId: id,
      obligationId: 'facebook-group',
      nextOpportunity: { reason: 'MODERATION_REVIEW_REQUIRED' }
    },
    {
      sponsorshipId: id,
      obligationId: f.dossier.commitment.obligations[1].id,
      nextOpportunity: { reason: 'GROUP_PARTICIPANTS_REQUIRED' }
    }
  ];
  await flow.start();
  assert.equal(flow.confirmedDeliveries(), 1);
  assert.equal(flow.waitingGroup().size, 1);
  assert.equal(flow.waitingGroup().has('facebook-group'), false);
  workshop.calendarAi.jobs = [];
  await flow.advance();
  assert.equal(flow.confirmedDeliveries(), 0);
  assert.equal(flow.waitingGroup().size, 0);
  assert.equal(flow.phase(), 'calendar_waiting');
});

test('the guide never substitutes a different batch, incomplete group or non-mock delivery', async (t) => {
  for (const kind of [
    'foreign',
    'missing',
    'differentOrder',
    'partial',
    'duplicate',
    'live',
    'participant',
    'wrongBatch',
    'version'
  ]) {
    await t.test(kind, async () => {
      const f = mixedOrder();
      try {
        const group = f.jobs[1];
        f.state.deliveries = [group];
        if (kind === 'foreign')
          f.dossier.commitment.obligations[1].contributionId = 'other';
        if (kind === 'missing') f.dossier.commitment = null;
        if (kind === 'differentOrder') f.dossier.amountMinor = 1500;
        if (kind === 'partial') f.workshop.calendarAi.partial = true;
        if (kind === 'duplicate')
          f.state.deliveries.push({ ...group, id: 'other' });
        if (kind === 'live') group.mode = 'live';
        if (kind === 'participant') group.sponsors = [{ id }];
        if (kind === 'wrongBatch') group.batchId = 'different';
        if (kind === 'version')
          f.workshop.calendarAi.jobs[0].sourceVersion = 55;
        await f.flow.start();
        assert.equal(f.flow.confirmedDeliveries(), 0);
        assert.equal(f.flow.deliveries().length, 0);
        assert.equal(f.flow.decisionPhase(), null);
        assert.notEqual(f.flow.phase(), 'complete');
        assert.deepEqual(f.calls, []);
      } finally {
        TestBed.resetTestingModule();
      }
    });
  }
});

test('Cohere reuse needs both current individual destinations and their actual provenance', (t) => {
  const f = fixture();
  t.after(() => TestBed.resetTestingModule());
  const { flow, sandbox, workshop } = f;
  assert.equal(flow.launchMode(workshop), 'mock');
  sandbox.preflightProvider.set('cohere');
  assert.equal(flow.launchMode(null), 'cohere');
  assert.equal(flow.launchMode(workshop), 'cohere');
  const provenance = { provider: 'cohere', simulated: false };
  Object.assign(workshop.calendarAi.jobs[0], provenance, { sourceVersion: 1 });
  assert.equal(flow.launchMode(workshop), 'reuse');
  for (const invalidate of [
    (w) => {
      w.contributionId = 'other';
    },
    (w) => {
      w.calendarAi.partial = true;
    },
    (w) => {
      w.calendarAi.jobs[0].contributionId = 'other';
    },
    (w) => {
      w.calendarAi.jobs[0].sourceVersion = 2;
    },
    (w) => {
      w.calendarAi.jobs[0].slots.pop();
    },
    (w) => {
      w.calendarAi.jobs[0].slots[0].expired = true;
    },
    (w) => {
      w.calendarAi.jobs[0].slots[0].obsolete = true;
    },
    (w) => {
      w.calendarAi.jobs[0].slots[0].publicationFormat = 'collective_text';
    }
  ]) {
    const changed = structuredClone(workshop);
    invalidate(changed);
    assert.equal(flow.launchMode(changed), 'cohere');
  }
  reserveCalendar(f);
  for (const slot of workshop.calendarAi.jobs[0].slots)
    slot.reservation.provenance = provenance;
  Object.assign(workshop.calendarAi.jobs[0], {
    provider: 'mock',
    simulated: true
  });
  assert.equal(flow.launchMode(workshop), 'reuse');
  workshop.calendarAi.jobs[0].slots[0].reservation.provenance = {
    provider: 'mock',
    simulated: true
  };
  assert.equal(flow.launchMode(workshop), 'cohere');
});

test('continuing a Cohere schedule cannot trigger a paid preparation if the proposal disappears', async (t) => {
  const f = fixture();
  t.after(() => TestBed.resetTestingModule());
  f.sandbox.preflightProvider.set('cohere');
  const provenance = { provider: 'cohere', simulated: false };
  Object.assign(f.record, {
    sponsor_details_admin_completed_at: 'synthetic-confirmation',
    sponsor_public_summary: 'Synthetic',
    sponsor_public_slug: 'synthetic',
    sponsor_review_status: 'approved'
  });
  Object.assign(f.workshop.calendarAi.jobs[0], provenance);
  f.workshop.proposal = { adoptedAt: 'synthetic-adoption', provenance };
  f.flow.accepted.set(f.flow.launchMode(f.workshop));
  await f.flow.start();
  assert.equal(f.flow.phase(), 'calendar');
  f.workshop.proposal = null;
  f.workshop.calendarAi.jobs = [];
  await f.flow.advance();
  assert.equal(f.flow.phase(), 'unavailable');
  assert.equal(f.flow.active(), false);
  assert.equal(f.flow.accepted(), null);
  assert.deepEqual(f.calls, []);
});

test('queued and partial calendar observations never start Publications', async (t) => {
  for (const kind of ['queued', 'partial', 'unavailable', 'collective'])
    await t.test(kind, async () => {
      const f = fixture();
      try {
        Object.assign(f.record, {
          sponsor_details_admin_completed_at: 'synthetic',
          sponsor_public_summary: 'Synthetic',
          sponsor_public_slug: 'synthetic',
          sponsor_review_status: 'approved'
        });
        f.workshop.proposal = {
          adoptedAt: 'synthetic',
          provenance: { simulated: true, provider: 'mock' }
        };
        if (kind === 'unavailable') f.workshop.calendarAi.available = false;
        else if (kind === 'partial') {
          f.workshop.calendarAi.partial = true;
          f.workshop.calendarAi.jobs = [];
        } else if (kind === 'collective') {
          reserveCalendar(f);
          for (const slot of f.workshop.calendarAi.jobs[0].slots)
            slot.publicationFormat = 'collective_text';
        } else {
          f.workshop.calendarAi.jobs[0].state = 'queued';
          f.workshop.calendarAi.jobs[0].slots = [];
        }
        f.flow.accepted.set(f.sandbox.preflightProvider());
        await f.flow.start();
        assert.equal(
          f.flow.phase(),
          kind === 'unavailable' ? 'unavailable' : 'calendar_waiting'
        );
        assert.deepEqual(f.calls, []);
      } finally {
        TestBed.resetTestingModule();
      }
    });
});

test('an open human decision prevents the recipe from issuing automatic commands', async (t) => {
  const f = fixture();
  t.after(() => TestBed.resetTestingModule());
  f.flow.humanBusy.set(true);
  f.flow.accepted.set(f.sandbox.preflightProvider());
  await f.flow.start();
  await f.flow.advance();
  assert.deepEqual(f.calls, []);
  f.flow.humanBusy.set(false);
  await f.flow.advance();
  assert.equal(f.calls[0][0], 'profile');
});

test('periodic reads keep a delivery review mounted until its state is known', async (t) => {
  const f = fixture();
  t.after(() => TestBed.resetTestingModule());
  Object.assign(f.record, {
    sponsor_details_admin_completed_at: 'synthetic-confirmation',
    sponsor_public_summary: 'Synthetic text',
    sponsor_public_slug: 'synthetic',
    sponsor_review_status: 'approved'
  });
  f.options.reviewCurrent = true;
  f.workshop.proposal = {
    adoptedAt: 'synthetic-adoption',
    provenance: { simulated: true, provider: 'mock' }
  };
  f.state.workerEnabled = true;
  reserveCalendar(f);
  f.state.deliveries = f.state.feeds.map((feed, index) => ({
    id: 'job-' + index,
    kind: 'sponsorship',
    batchId: f.workshop.calendarAi.jobs[0].slots[index].reservation.batchId,
    feedId: feed.id,
    publicationFormat: 'individual_text',
    status: 'draft',
    mode: 'mock',
    sponsors: [{ id }],
    scheduledAt: f.workshop.calendarAi.jobs[0].slots[index].startsAt,
    externalPostId: null
  }));
  f.flow.accepted.set(f.sandbox.preflightProvider());
  await f.flow.start();
  assert.equal(f.flow.phase(), 'authorization');
  let release;
  let started;
  const reading = new Promise((resolve) => {
    started = resolve;
  });
  f.admin.publicationAutomation = async () => {
    started();
    return new Promise((resolve) => {
      release = () => resolve(structuredClone(f.state));
    });
  };
  const pending = f.flow.advance();
  await reading;
  try {
    assert.equal(f.flow.phase(), 'authorization');
  } finally {
    release();
    await pending;
  }
  assert.equal(f.flow.phase(), 'authorization');
  assert.deepEqual(f.calls, []);
});

for (const provider of ['mock', 'cohere'])
  test(`complete ${provider} recipe stops at each human decision and only finishes after two mock delivery receipts`, async (t) => {
    const f = fixture();
    t.after(() => TestBed.resetTestingModule());
    f.sandbox.preflightProvider.set(provider);
    const provenance = { simulated: provider === 'mock', provider };
    Object.assign(f.workshop.calendarAi.jobs[0], provenance);
    f.flow.accepted.set(f.sandbox.preflightProvider());
    await f.flow.start();
    assert.equal(f.calls[0][0], 'profile');
    assert.equal(f.calls[0][1].confirmed, true);
    await f.flow.advance();
    assert.equal(f.calls[1][0], 'presentation');
    assert.equal(f.calls[1][1].feedStatus, 'planned');
    await f.flow.advance();
    assert.equal(f.flow.phase(), 'review');
    assert.equal(f.flow.decisionPhase(), 'review');
    f.sandbox.trackingFailed.set(true);
    assert.equal(f.flow.decisionPhase(), null);
    f.sandbox.trackingFailed.set(false);
    assert.equal(f.calls.length, 2);
    f.record.sponsor_review_status = 'approved';
    await f.flow.advance();
    assert.equal(f.calls[2][0], 'preflight');
    await f.flow.advance();
    assert.equal(f.flow.phase(), 'preparing');
    assert.equal(f.flow.decisionPhase(), null);
    f.workshop.proposal = {
      adoptedAt: null,
      sourceVersion: f.workshop.sourceVersion,
      provenance
    };
    await f.flow.advance();
    assert.equal(f.flow.phase(), 'adoption');
    assert.equal(f.flow.decisionPhase(), 'adoption');
    assert.equal(f.flow.completedSteps(), 3);
    assert.equal(f.flow.percent(), 42);
    assert.equal(f.calls.length, 3);
    f.workshop.proposal.adoptedAt = 'synthetic-human-adoption';
    await f.flow.advance();
    assert.equal(f.flow.phase(), 'calendar');
    assert.equal(f.flow.decisionPhase(), 'calendar');
    assert.equal(
      f.calls.length,
      3,
      'A ready AI proposal cannot start Publications'
    );
    reserveCalendar(f);
    await f.flow.advance();
    assert.equal(f.calls[3][1].action, 'worker');
    f.state.deliveries = f.state.feeds.map((feed, index) => ({
      id: 'job-' + index,
      kind: 'sponsorship',
      batchId: f.workshop.calendarAi.jobs[0].slots[index].reservation.batchId,
      feedId: feed.id,
      publicationFormat: 'individual_text',
      status: 'draft',
      mode: 'mock',
      sponsors: [{ id }],
      scheduledAt: f.workshop.calendarAi.jobs[0].slots[index].startsAt,
      externalPostId: null
    }));
    await f.flow.advance();
    assert.equal(f.flow.phase(), 'authorization');
    assert.equal(f.flow.decisionPhase(), 'authorization');
    const before = f.calls.length;
    await f.flow.advance();
    assert.equal(f.calls.length, before);
    for (const job of f.state.deliveries) job.status = 'approved';
    await f.flow.advance();
    assert.equal(f.flow.phase(), 'sending');
    assert.equal(f.flow.decisionPhase(), null);
    assert.equal(f.flow.deliveryGoal, 2);
    assert.equal(f.flow.confirmedDeliveries(), 0);
    f.state.deliveries[0].status = 'published';
    f.state.deliveries[0].externalPostId = 'mock-receipt-1';
    await f.flow.advance();
    assert.equal(f.flow.percent(), 85);
    assert.equal(f.flow.confirmedDeliveries(), 1);
    f.state.deliveries[1].status = 'published';
    await f.flow.advance();
    assert.equal(f.flow.confirmedDeliveries(), 1);
    assert.notEqual(
      f.flow.phase(),
      'complete',
      'Published without its receipt is insufficient'
    );
    f.state.deliveries[1].externalPostId = 'mock-receipt-2';
    await f.flow.advance();
    assert.equal(f.flow.phase(), 'complete');
    assert.equal(f.flow.completedSteps(), 7);
    assert.equal(f.flow.decisionPhase(), null);
    assert.equal(f.flow.percent(), 100);
    assert.equal(f.flow.confirmedDeliveries(), 2);
    assert.equal(f.flow.active(), false);
    assert.equal(
      f.sandbox.journey().completed,
      0,
      'A simulated journey must not fulfill the business commitments'
    );
    assert.ok(
      !/simulation.example|publicSummary|sessionToken/.test(
        [...f.stored.values()].join('')
      )
    );
  });

test('guided calendar uses each receipt even while a different provider replans', (t) => {
  const f = fixture();
  t.after(() => TestBed.resetTestingModule());
  f.sandbox.preflightProvider.set('cohere');
  reserveCalendar(f);
  const job = f.workshop.calendarAi.jobs[0];
  job.slots[0].reservation.provenance = {
    simulated: false,
    provider: 'cohere',
    model: 'fixture'
  };
  job.slots[1].reservation.provenance = { simulated: true, provider: 'mock' };
  for (const state of ['queued', 'blocked', 'review_ready']) {
    f.flow.workshop.set({
      ...f.workshop,
      calendarAi: {
        ...f.workshop.calendarAi,
        jobs: [{ ...job, state, simulated: true, provider: 'mock' }]
      }
    });
    assert.deepEqual(
      f.flow.calendarReservations().map((s) => s.slot.feedId),
      ['openg7:facebook']
    );
  }
  f.sandbox.preflightProvider.set('mock');
  assert.deepEqual(
    f.flow.calendarReservations().map((s) => s.slot.feedId),
    ['openg7:linkedin']
  );
});

test('a mismatched AI result cannot advance a guided sandbox', async (t) => {
  for (const provider of ['mock', 'cohere']) {
    await t.test(provider, async (t) => {
      const f = fixture();
      t.after(() => TestBed.resetTestingModule());
      f.sandbox.preflightProvider.set(provider);
      Object.assign(f.record, {
        sponsor_details_admin_completed_at: 'synthetic',
        sponsor_public_summary: 'Synthetic',
        sponsor_public_slug: 'synthetic',
        sponsor_review_status: 'approved'
      });
      f.workshop.proposal = {
        adoptedAt: 'synthetic',
        provenance: { provider, simulated: provider === 'mock' }
      };
      Object.assign(f.workshop.calendarAi.jobs[0], {
        provider: provider === 'mock' ? 'cohere' : 'another',
        simulated: false
      });
      reserveCalendar(f);
      f.flow.accepted.set(f.sandbox.preflightProvider());
      await f.flow.start();
      assert.equal(f.flow.phase(), 'unavailable');
      assert.equal(f.flow.calendarReservations().length, 0);
      assert.deepEqual(f.calls, []);
    });
  }
});

test('unknown profile result is reconciled from facts before continuing, without replaying the mutation', async (t) => {
  for (const committed of [false, true])
    await t.test(String(committed), async () => {
      const f = fixture();
      try {
        f.options.throwProfile = true;
        f.options.commitBeforeThrow = committed;
        f.flow.accepted.set(f.sandbox.preflightProvider());
        await f.flow.start();
        assert.equal(f.flow.active(), false);
        f.flow.accepted.set(f.sandbox.preflightProvider());
        await f.flow.start();
        assert.equal(
          f.calls.filter(([action]) => action === 'profile').length,
          1
        );
        assert.equal(f.flow.phase(), committed ? 'profile' : 'uncertain');
      } finally {
        TestBed.resetTestingModule();
      }
    });
});

test('an obsolete source review or a live destination cannot start the delivery engine', async (t) => {
  for (const failure of ['review', 'live'])
    await t.test(failure, async () => {
      const f = fixture();
      try {
        Object.assign(f.record, {
          sponsor_details_admin_completed_at: 'synthetic',
          sponsor_public_summary: 'synthetic',
          sponsor_public_slug: 'synthetic',
          sponsor_review_status: 'approved'
        });
        f.workshop.proposal = {
          adoptedAt: 'synthetic-human-adoption',
          provenance: { provider: 'mock', simulated: true }
        };
        if (failure === 'review') f.options.reviewCurrent = false;
        else {
          f.state.feeds[0].mode = 'live';
          reserveCalendar(f);
        }
        f.flow.accepted.set(f.sandbox.preflightProvider());
        await f.flow.start();
        assert.equal(
          f.flow.phase(),
          failure === 'review' ? 'review' : 'unavailable'
        );
        assert.deepEqual(f.calls, []);
        assert.equal(f.state.workerEnabled, false);
      } finally {
        TestBed.resetTestingModule();
      }
    });
});

test('a revoked session during the source read cannot cause a later mutation', async (t) => {
  const f = fixture();
  t.after(() => TestBed.resetTestingModule());
  let resolveRead, entered;
  const reading = new Promise((resolve) => {
    entered = resolve;
  });
  f.admin.getSponsorships = async () => {
    entered();
    return new Promise((resolve) => {
      resolveRead = resolve;
    });
  };
  f.flow.accepted.set(f.sandbox.preflightProvider());
  const started = f.flow.start();
  await reading;
  f.generation.set(1);
  TestBed.tick();
  resolveRead({ items: [f.record] });
  await started;
  assert.deepEqual(f.calls, []);
  assert.equal(f.flow.active(), false);
  assert.equal(f.flow.workshop(), null);
});

test('missing confirmation, a reader, server refusal, a pause and changed session prevent automatic actions', async (t) => {
  for (const failure of [
    'confirmation',
    'reader',
    'capability',
    'pause',
    'session'
  ])
    await t.test(failure, async () => {
      const f = fixture();
      try {
        if (failure === 'reader')
          f.admin.identity.set({ id: 'synthetic-owner', role: 'reader' });
        if (failure === 'capability') f.options.enabled = false;
        if (failure !== 'confirmation')
          f.flow.accepted.set(f.sandbox.preflightProvider());
        if (failure === 'pause' || failure === 'session') {
          await f.flow.start();
          const before = f.calls.length;
          if (failure === 'pause') f.flow.pause();
          else {
            f.generation.set(1);
            TestBed.tick();
          }
          await f.flow.advance();
          assert.equal(f.calls.length, before);
          assert.equal(f.flow.active(), false);
        } else {
          await f.flow.start();
          assert.equal(f.calls.length, 0);
        }
      } finally {
        TestBed.resetTestingModule();
      }
    });
});
