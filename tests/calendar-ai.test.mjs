import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateCalendarPlan,
  allocateCalendarOptions
} from '../dist/apps/funding-api/src/preflight/calendar-ai.js';
import { calendarObligationMatches } from '../dist/apps/funding-api/src/preflight/calendar-basis.js';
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
