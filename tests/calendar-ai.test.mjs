import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateCalendarPlan,
  allocateCalendarOptions,
  calendarPlanDigest
} from '../dist/apps/funding-api/src/preflight/calendar-ai.js';
import { calendarObligationMatches } from '../dist/apps/funding-api/src/preflight/calendar-basis.js';
import { prepareCalendarRequest } from '../dist/apps/funding-api/src/preflight/calendar-options.js';
import { readCalendarResult } from '../dist/apps/funding-api/src/preflight/calendar-plan.js';
import { parseRemoteMissionDetail } from '../dist/apps/funding-api/src/preflight/contracts.js';
import { calendarAiObligationState } from '../dist/packages/funding-core/src/index.js';
const context = {
  items: [
    {
      id: 'one',
      options: [
        {
          id: 'fixed-1',
          startsAt: '2030-03-10T22:00:00Z',
          feedId: 'openg7:facebook',
          timezone: 'America/Toronto'
        }
      ]
    },
    {
      id: 'two',
      options: [
        {
          id: 'free-1',
          startsAt: '2030-03-11T22:00:00Z',
          feedId: 'openg7:facebook',
          timezone: 'America/Toronto'
        }
      ]
    }
  ]
};

test('calendar keeps only known interruption diagnostics from the matching failed mission', async () => {
  const id = '11111111-1111-4111-8111-111111111111';
  const input = { calendarContext: context };
  const payload = { missionId: id, input };
  for (const [status, errorCode, code] of [
    ['failed', 'provider_output_limit', 'CALENDAR_PROVIDER_OUTPUT_LIMIT'],
    ['failed', 'provider_http_error', 'CALENDAR_PROVIDER_HTTP_ERROR'],
    ['failed', 'provider_http_400', 'CALENDAR_PROVIDER_HTTP_400'],
    ['failed', 'provider_http_503', 'CALENDAR_PROVIDER_HTTP_503'],
    ['failed', 'provider_http_200', 'CALENDAR_REMOTE_FAILED'],
    ['failed', 'provider_http_400_private', 'CALENDAR_REMOTE_FAILED'],
    ['failed', 'provider_http_429\n', 'CALENDAR_REMOTE_FAILED'],
    [
      'failed',
      'provider_response_incomplete',
      'CALENDAR_PROVIDER_RESPONSE_INCOMPLETE'
    ],
    ['failed', 'unknown upstream detail', 'CALENDAR_REMOTE_FAILED'],
    ['failed', null, 'CALENDAR_REMOTE_FAILED'],
    ['cancelled', 'provider_output_limit', 'CALENDAR_REMOTE_FAILED']
  ]) {
    const detail = parseRemoteMissionDetail(
      {
        mission: {
          id,
          input,
          tenantId: 'test',
          status,
          errorCode,
          revision: 1,
          workflow: {
            type: 'publication-calendar-preparation-v1',
            version: '1.0'
          },
          source: {
            application: 'funding-platform',
            subjectType: 'publication-calendar',
            subjectId: id,
            version: 1
          }
        },
        results: [],
        proposals: []
      },
      'test'
    );
    if (code === 'CALENDAR_REMOTE_FAILED')
      assert.equal(detail.mission.errorCode, undefined);
    const client = { getMission: async () => detail };
    await assert.rejects(readCalendarResult(client, { id }, payload), { code });
    await assert.rejects(
      readCalendarResult(client, { id }, { ...payload, input: {} }),
      { code: 'CALENDAR_RESPONSE_MISMATCH' }
    );
  }
});

test('calendar fills the four choices only after applying the deadline and replan exclusion', async (t) => {
  t.mock.timers.enable({
    apis: ['Date'],
    now: Date.parse('2030-01-01T13:00:00Z')
  });
  const at = (day, hour = 12) => new Date(Date.UTC(2030, 0, 1 + day, hour));
  const feed = {
    id: 'openg7:facebook',
    timezone: 'UTC',
    localTime: '12:00',
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    horizonDays: 14
  };
  const destination = {
    obligationId: 'one',
    target: 'openg7',
    destination: 'facebook',
    format: 'collective'
  };
  async function dates(sharedDays, deadline, excluded, continuous = false) {
    const db = {
      async query(sql) {
        if (sql.includes('FROM publication_feeds')) return { rows: [feed] };
        if (sql.startsWith('SELECT due_at'))
          return { rows: [{ due_at: deadline }] };
        if (
          sql.startsWith(
            'SELECT s.id,s.starts_at,s.timezone FROM publication_slots'
          )
        )
          return {
            rows: sharedDays.map((day) => ({
              id: String(day),
              starts_at: at(day, 16),
              timezone: 'UTC'
            }))
          };
        assert.match(sql, /^SELECT /);
        return { rows: [] };
      }
    };
    const job = excluded
      ? { replan_obligation_id: 'one', replan_excluded_starts_at: excluded }
      : { requires_confirmation: continuous };
    const mission = await prepareCalendarRequest(
      db,
      job,
      { maxCostUsd: 0 },
      { destinations: [destination] }
    );
    return mission.input.calendarContext.items[0].options.map(
      (o) => new Date(o.startsAt)
    );
  }
  const free = [at(1), at(2), at(3)];
  const continuous = await dates([1], at(3), null, true);
  assert.deepEqual(continuous[0], at(1, 16));
  assert.ok(
    continuous[1] < continuous[0],
    'an earlier empty slot must not split the group'
  );
  assert.deepEqual(await dates([], at(3)), free);
  assert.deepEqual(await dates([1, 6, 7, 8], at(3)), [at(1, 16), ...free]);
  assert.deepEqual(await dates([5, 6, 7, 8], at(3)), free);
  assert.deepEqual(await dates([], null, at(1).toISOString()), [
    at(2),
    at(3),
    at(4),
    at(5)
  ]);
  await assert.rejects(dates([], at(1), at(1)), {
    code: 'CALENDAR_NO_AVAILABLE_SLOT'
  });
});

test('calendar options retain a distinct authoritative date for every benefit even when a shared collective date is constrained', () => {
  const option = (at) => ({
    id: at,
    startsAt: at,
    feedId: 'openg7:facebook',
    timezone: 'UTC'
  });
  const items = [
    { id: 'collective', options: [option('one'), option('two')] },
    { id: 'individual', options: [option('one')] }
  ];
  const allocated = allocateCalendarOptions(items);
  assert.deepEqual(allocated[0].options, [option('two')]);
  assert.deepEqual(allocated[1].options, [option('one')]);
  assert.throws(
    () =>
      allocateCalendarOptions(
        items.map((i) => ({ ...i, options: [option('one')] }))
      ),
    { code: 'CALENDAR_NO_AVAILABLE_SLOT' }
  );
});

test('calendar validity follows one exact obligation with compatibility for existing 079 snapshots', () => {
  const destination = {
    obligationId: 'facebook',
    obligationVersion: 1,
    destination: 'facebook',
    target: 'openg7',
    format: 'collective',
    publicationFormat: 'collective_text',
    minimumParticipants: 2
  };
  const basis = {
    schemaVersion: 2,
    contributionId: 'dossier',
    commitmentId: 'agreement',
    commitmentVersion: 1,
    active: true,
    publicConsent: true,
    consentRecordId: null,
    destinations: [destination],
    obligationVersions: [{ id: 'facebook', version: 1 }]
  };
  assert.equal(
    calendarObligationMatches(
      basis,
      { ...basis, commitmentVersion: 2 },
      'facebook'
    ),
    true
  );
  for (const change of [
    { obligationVersion: 2 },
    { target: 'openg20' },
    { publicationFormat: 'individual_text' },
    { minimumParticipants: 3 }
  ])
    assert.equal(
      calendarObligationMatches(
        basis,
        { ...basis, destinations: [{ ...destination, ...change }] },
        'facebook'
      ),
      false
    );
  assert.equal(
    calendarObligationMatches(
      basis,
      { ...basis, publicConsent: false },
      'facebook'
    ),
    false
  );
  assert.equal(
    calendarObligationMatches(
      basis,
      { ...basis, destinations: [] },
      'facebook'
    ),
    false
  );
  const { publicationFormat, minimumParticipants, ...legacy } = destination;
  assert.equal(
    calendarObligationMatches(
      { ...basis, schemaVersion: undefined, destinations: [legacy] },
      basis,
      'facebook'
    ),
    true
  );
});
const plan = {
  selections: [
    { itemId: 'one', optionId: 'fixed-1', reason: 'Fixed customer commitment' },
    { itemId: 'two', optionId: 'free-1', reason: 'Next available date' }
  ]
};
test('AI calendar accepts only a complete selection from authoritative options', () => {
  assert.deepEqual(validateCalendarPlan(plan, context), plan);
  for (const bad of [
    null,
    [],
    { selections: [] },
    { selections: [plan.selections[0], plan.selections[0]] },
    {
      selections: [
        { ...plan.selections[0], optionId: 'invented' },
        plan.selections[1]
      ]
    },
    { ...plan, approve: true },
    {
      selections: [
        { ...plan.selections[0], startsAt: '2035-01-01' },
        plan.selections[1]
      ]
    }
  ])
    assert.throws(() => validateCalendarPlan(bad, context));
});

test('calendar plan digest changes for a replan remote mission while legacy identities remain stable', () => {
  const job = {
    id: '20000000-0000-4000-8000-000000000001',
    parent_mission_id: '20000000-0000-4000-8000-000000000002',
    contribution_id: '20000000-0000-4000-8000-000000000003',
    source_version: 1,
    source_digest: 'source',
    origin: 'workshop',
    state: 'review_ready',
    payload: { input: { calendarFeedDigest: 'feed-settings' } },
    plan,
    simulated: true,
    attempts: 0,
    claim_token: '',
    error_code: null,
    basis_digest: 'basis'
  };
  const initial = calendarPlanDigest(job);
  assert.equal(
    calendarPlanDigest({ ...job, remote_mission_id: job.id }),
    initial
  );
  assert.notEqual(
    calendarPlanDigest({
      ...job,
      remote_mission_id: '30000000-0000-4000-8000-000000000001'
    }),
    initial
  );
});

test('calendar stages retain exact obligation membership and never infer a reservation from readiness', () => {
  const slot = {
    id: 'option',
    startsAt: '2030-03-10T22:00:00Z',
    feedId: 'openg7:facebook',
    timezone: 'America/Toronto',
    reason: 'Synthetic',
    obligationId: 'one'
  };
  const job = {
    id: 'job',
    contributionId: 'dossier',
    state: 'review_ready',
    obligationIds: ['one'],
    slots: [slot],
    errorCode: null,
    simulated: true,
    requiresConfirmation: true
  };
  const observation = { available: true, partial: false, jobs: [job] };
  assert.equal(calendarAiObligationState(observation, 'one').state, 'ready');
  assert.equal(calendarAiObligationState(observation, 'two').state, 'waiting');
  assert.equal(
    calendarAiObligationState({ ...observation, partial: true }, 'two').state,
    'unavailable'
  );
  assert.equal(
    calendarAiObligationState({ ...observation, available: false }, 'one')
      .state,
    'unavailable'
  );
  const reservation = {
    slotId: 'slot',
    batchId: 'batch',
    confirmedAt: '2026-12-13T18:00:00Z',
    startsAt: slot.startsAt
  };
  const reserved = { ...job, slots: [{ ...slot, reservation }] };
  assert.equal(
    calendarAiObligationState(
      {
        ...observation,
        jobs: [{ ...job, id: 'new-job', state: 'queued', slots: [] }, reserved]
      },
      'one'
    ).state,
    'reserved'
  );
  assert.equal(
    calendarAiObligationState(
      { ...observation, jobs: [{ ...reserved, state: 'obsolete' }] },
      'one'
    ).state,
    'obsolete'
  );
  assert.equal(
    calendarAiObligationState(
      {
        ...observation,
        jobs: [
          {
            ...reserved,
            slots: reserved.slots.map((s) => ({ ...s, obsolete: true }))
          }
        ]
      },
      'one'
    ).state,
    'obsolete'
  );
});
