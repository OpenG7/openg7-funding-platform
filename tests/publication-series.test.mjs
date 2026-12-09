import assert from 'node:assert/strict';
import test from 'node:test';
import { publicationSeriesOccurrences } from '../dist/packages/funding-core/src/publication-series.js';
import { reservePublicationSeries } from '../dist/apps/funding-api/src/publication-series.repository.js';
import { adminRoleAllows } from '../dist/apps/funding-api/src/admin-identity.js';
import { createAdminPublicationSlotsHttpHandler } from '../dist/apps/funding-api/src/admin-publication-slots.http.js';
const input = {
  requestId: '11111111-1111-4111-8111-111111111111',
  feedTarget: 'openg7',
  channel: 'facebook',
  startDate: '2030-03-08',
  endDate: '2030-03-11',
  localTime: '18:00',
  timezone: 'America/Toronto',
  capacity: 1
};
test('daily civil dates are inclusive and retain 18h across both clock changes', () => {
  assert.deepEqual(publicationSeriesOccurrences(input), [
    '2030-03-08T23:00:00.000Z',
    '2030-03-09T23:00:00.000Z',
    '2030-03-10T22:00:00.000Z',
    '2030-03-11T22:00:00.000Z'
  ]);
  assert.deepEqual(
    publicationSeriesOccurrences({
      ...input,
      startDate: '2030-11-02',
      endDate: '2030-11-03'
    }),
    ['2030-11-02T22:00:00.000Z', '2030-11-03T23:00:00.000Z']
  );
  assert.equal(
    publicationSeriesOccurrences({ ...input, endDate: input.startDate }).length,
    1
  );
});
test('invalid dates, times, zones, volume and ambiguous/missing hours are rejected', () => {
  for (const patch of [
    { startDate: '2030-02-30' },
    { endDate: '2029-01-01' },
    { endDate: '2032-01-01' },
    { localTime: '24:00' },
    { capacity: 1.5 },
    { timezone: 'invalid' },
    { startDate: '2030-03-10', endDate: '2030-03-10', localTime: '02:30' },
    { startDate: '2030-11-03', endDate: '2030-11-03', localTime: '01:30' }
  ])
    assert.throws(() => publicationSeriesOccurrences({ ...input, ...patch }));
});
test('series route retains publication-management roles and rejects access before body or writes', async () => {
  for (const prefix of ['/admin', '/api/admin']) {
    assert.equal(
      adminRoleAllows('reader', 'POST', prefix + '/publication-series'),
      false
    );
    assert.equal(
      adminRoleAllows('operator', 'POST', prefix + '/publication-series'),
      true
    );
  }
  let invoked = false;
  const handler = createAdminPublicationSlotsHttpHandler({
    publicBaseOrigin: 'https://example.test',
    ensureAdminAccess: () => false,
    reservePublicationSeries: () => {
      invoked = true;
    },
    readBody: () => {
      throw Error('must not read');
    }
  });
  assert.equal(
    await handler({ method: 'POST', url: '/admin/publication-series' }, {}),
    true
  );
  assert.equal(invoked, false);
});
test('repository refuses nonpersistent operation rather than pretend a reservation succeeded', async () => {
  await assert.rejects(reservePublicationSeries(null, input, 'test', false), {
    code: 'DATABASE_REQUIRED'
  });
});

test('series HTTP validates preview intent and preserves conflict details', async () => {
  const replies = [];
  let calls = 0;
  const handler = createAdminPublicationSlotsHttpHandler({
    publicBaseOrigin: 'https://example.test',
    ensureAdminAccess: () => true,
    getAdminAuditActor: () => 'synthetic-owner',
    readBody: async (r) => r.body,
    writeJson: (_r, _s, status, body) => replies.push({ status, body }),
    reportFailure: () => assert.fail('unexpected failure'),
    reservePublicationSeries: async (payload, actor, preview) => {
      calls++;
      assert.equal(actor, 'synthetic-owner');
      assert.equal(preview, false);
      return {
        seriesId: null,
        occurrences: ['2030-03-08T23:00:00Z'],
        conflicts: ['2030-03-08T23:00:00Z'],
        replayed: false
      };
    }
  });
  await handler(
    {
      method: 'POST',
      url: '/admin/publication-series',
      body: JSON.stringify(input)
    },
    {}
  );
  assert.equal(replies.at(-1).status, 400);
  assert.equal(calls, 0);
  await handler(
    {
      method: 'POST',
      url: '/admin/publication-series',
      body: JSON.stringify({ ...input, preview: false })
    },
    {}
  );
  assert.equal(replies.at(-1).status, 409);
  assert.equal(calls, 1);
  assert.equal(replies.at(-1).body.conflicts.length, 1);
});
