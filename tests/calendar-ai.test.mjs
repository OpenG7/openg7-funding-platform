import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCalendarPlan } from '../dist/apps/funding-api/src/preflight/calendar-ai.js';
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
