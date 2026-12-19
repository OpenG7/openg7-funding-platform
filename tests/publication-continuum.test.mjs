import assert from 'node:assert/strict';
import test from 'node:test';
import { prepareCalendarRequest } from '../dist/apps/funding-api/src/preflight/calendar-options.js';
import { validateCalendarPlan } from '../dist/apps/funding-api/src/preflight/calendar-plan.js';
import { validateSettings } from '../dist/apps/funding-api/src/publication-automation/policy.js';

const now = Date.parse('2026-12-19T15:00:00.000Z');
const minute = (m) => new Date(now + m * 60000).toISOString();
const feeds = ['facebook', 'linkedin'].map((channel) => ({
  id: 'openg7:' + channel,
  timezone: 'America/Toronto',
  weekdays: [2, 4],
  localTime: '10:00',
  horizonDays: 14,
  capacity: 4,
  autoPrepare: false,
  paused: false,
  continuousIntervalMinutes: 6
}));
const destinations = ['facebook', 'linkedin'].map((destination) => ({
  obligationId: destination,
  target: 'openg7',
  destination,
  format: 'collective'
}));
const prepare = async (overrides = {}, settings = feeds) =>
  (
    await prepareCalendarRequest(
      {
        query: async (sql) => ({
          rows: sql.includes('FROM publication_feeds') ? settings : []
        })
      },
      { requires_confirmation: true, ...overrides },
      { maxCostUsd: 0 },
      { destinations }
    )
  ).input.calendarContext;

test('Saturday idle feeds use a six-minute opening while scheduled-only feeds keep Tuesday at 10 Toronto time', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now });
  const context = await prepare();
  assert.deepEqual(
    context.items.map((i) => i.options[0].startsAt),
    [minute(6), minute(6)]
  );
  const later = context.items.map((i) => ({
    itemId: i.id,
    optionId: i.options[1].id,
    reason: 'not the earliest'
  }));
  assert.throws(() => validateCalendarPlan({ selections: later }, context), {
    code: 'CALENDAR_OPTION_NOT_ALLOWED'
  });
  const planned = await prepare(
    {},
    feeds.map((f) => ({ ...f, continuousIntervalMinutes: 0 }))
  );
  assert.equal(
    planned.items[0].options[0].startsAt,
    '2026-12-22T15:00:00.000Z'
  );
  assert.equal(planned.items[0].cadence, undefined);
  for (const value of [-1, 1.5, 1441, null])
    assert.throws(
      () => validateSettings({ ...feeds[0], continuousIntervalMinutes: value }),
      { code: 'INVALID_SETTINGS' }
    );
});

test('a requested replan keeps valid siblings but renews other expired continuous proposals', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now });
  const calendarContext = await prepare();
  const job = {
    payload: { input: { calendarContext } },
    plan: {
      selections: calendarContext.items.map((i) => ({
        itemId: i.id,
        optionId: i.options[0].id
      }))
    },
    replan_obligation_id: 'facebook',
    replan_excluded_starts_at: minute(6)
  };
  assert.deepEqual(
    (await prepare(job)).items.map((i) => i.options[0].startsAt),
    [minute(12), minute(6)]
  );
  t.mock.timers.tick(7 * 60000);
  assert.deepEqual(
    (await prepare(job)).items.map((i) => i.options[0].startsAt),
    [minute(13), minute(13)]
  );
});
