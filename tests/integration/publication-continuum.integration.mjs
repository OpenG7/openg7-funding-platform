import assert from 'node:assert/strict';
import test from 'node:test';
import {
  continuousCalendar,
  continuousOptions
} from '../../dist/apps/funding-api/src/preflight/calendar-continuous.js';
import { publicPublicationSchedule } from '../../dist/apps/funding-api/src/publication-automation/continuum.js';
import { startDisposablePostgres } from './support/disposable-postgres.mjs';
import { approveFixtureSubject } from './support/moderation-fixture.mjs';

test('Funding cadence uses actual dispatch and protects upcoming appointments per feed', async (t) => {
  const db = await startDisposablePostgres();
  t.after(db.stop);
  const { pool } = db;
  const now = new Date('2026-12-19T15:00:00.000Z');
  const feed = {
    id: 'openg7:facebook',
    continuousIntervalMinutes: 6,
    timezone: 'America/Toronto',
    localTime: '10:00',
    weekdays: [2, 4],
    horizonDays: 14
  };
  const time = (m) => new Date(+now + 60000 * m);
  const next = async (target = feed) => {
    const calendar = await continuousCalendar(pool, target, now);
    return continuousOptions(target, calendar, [], 1)[0].startsAt;
  };
  assert.equal(await next(), time(6).toISOString());
  await pool.query(
    `INSERT INTO publication_deliveries (feed_id,kind,message,scheduled_at,account_id,mode,status,published_at)
 VALUES ($1,'news','synthetic',$2,'fixture','mock','published',$3)`,
    [feed.id, time(-20), time(-2)]
  );
  assert.equal(await next(), time(4).toISOString());
  await pool.query(
    `INSERT INTO publication_deliveries (feed_id,kind,message,scheduled_at,account_id,mode)
 VALUES ($1,'news','synthetic',$2,'fixture','mock')`,
    [feed.id, time(9)]
  );
  assert.equal(await next(), time(15).toISOString());
  assert.equal(
    await next({ ...feed, id: 'openg7:linkedin' }),
    time(6).toISOString()
  );
  await pool.query(
    "UPDATE publication_deliveries SET status='cancelled' WHERE status='draft'"
  );
  assert.equal(await next(), time(4).toISOString());
});

test('Continuum requires explicit visibility and valid approval, omits private content and withdrawn dates', async (t) => {
  const db = await startDisposablePostgres();
  t.after(db.stop);
  const { pool } = db;
  const feed = 'openg7:linkedin';
  const when = new Date(Date.now() + 3600000);
  const {
    rows: [{ id }]
  } = await pool.query(
    `INSERT INTO publication_deliveries (feed_id,kind,message,scheduled_at,account_id,mode)
 VALUES ($1,'news','private test message',$2,'private-account','mock') RETURNING id`,
    [feed, when]
  );
  const visible = async () =>
    (await publicPublicationSchedule(pool, false)).entries;
  assert.deepEqual(await publicPublicationSchedule(null, false), {
    available: false,
    entries: []
  });
  await pool.query('UPDATE publication_feeds SET paused=false WHERE id=$1', [
    feed
  ]);
  await approveFixtureSubject(pool, { type: 'publication_delivery', id });
  await pool.query(
    "UPDATE publication_deliveries SET status='approved',approved_by='fixture',approved_at=NOW() WHERE id=$1",
    [id]
  );
  assert.deepEqual(await visible(), []);
  await pool.query(
    'UPDATE publication_deliveries SET public_schedule=TRUE WHERE id=$1',
    [id]
  );
  assert.deepEqual(await visible(), [
    {
      feed,
      kind: 'news',
      startsAt: when.toISOString(),
      simulated: true,
      flow: 'planned'
    }
  ]);
  assert.deepEqual((await publicPublicationSchedule(pool, true)).entries, []);
  await pool.query('UPDATE publication_feeds SET paused=true WHERE id=$1', [
    feed
  ]);
  assert.deepEqual(await visible(), []);
  await pool.query('UPDATE publication_feeds SET paused=false WHERE id=$1', [
    feed
  ]);
  await pool.query(
    "UPDATE publication_deliveries SET status='cancelled' WHERE id=$1",
    [id]
  );
  assert.deepEqual(await visible(), []);
});
