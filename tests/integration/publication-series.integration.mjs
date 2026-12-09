import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { startDisposablePostgres } from './support/disposable-postgres.mjs';
import { reservePublicationSeries } from '../../dist/apps/funding-api/src/publication-series.repository.js';

test(
  'daily reservations: atomic conflict, concurrent replay, retry after uncertain response and audit',
  { timeout: 120000 },
  async () => {
    const db = await startDisposablePostgres();
    try {
      const input = {
        requestId: randomUUID(),
        feedTarget: 'openg7',
        channel: 'facebook',
        startDate: '2099-03-08',
        endDate: '2099-03-10',
        localTime: '18:00',
        timezone: 'America/Toronto',
        capacity: 1
      };
      const before = await reservePublicationSeries(
        db.pool,
        input,
        'synthetic-owner',
        true
      );
      assert.equal(before.occurrences.length, 3);
      assert.equal(before.seriesId, null);
      assert.equal(
        (await db.pool.query('SELECT * FROM publication_series')).rowCount,
        0
      );
      const results = await Promise.all([
        reservePublicationSeries(db.pool, input, 'synthetic-owner', false),
        reservePublicationSeries(db.pool, input, 'synthetic-owner', false)
      ]);
      assert.equal(results.filter((r) => r.replayed).length, 1);
      assert.equal(
        (
          await db.pool.query(
            'SELECT * FROM publication_slots WHERE series_id=$1',
            [input.requestId]
          )
        ).rowCount,
        3
      );
      assert.equal(
        (
          await db.pool.query(
            "SELECT * FROM admin_audit_log WHERE action='publication_series.reserve' AND entity_id=$1",
            [input.requestId]
          )
        ).rowCount,
        1
      );
      const conflict = await reservePublicationSeries(
        db.pool,
        { ...input, requestId: randomUUID(), endDate: '2099-03-11' },
        'synthetic-owner',
        false
      );
      assert.equal(conflict.conflicts.length, 3);
      assert.equal(conflict.seriesId, null);
      assert.equal(
        (await db.pool.query('SELECT * FROM publication_series')).rowCount,
        1
      );
      await assert.rejects(
        reservePublicationSeries(
          db.pool,
          { ...input, capacity: 2 },
          'synthetic-owner',
          false
        ),
        { code: 'SERIES_REQUEST_CONFLICT' }
      );
      await assert.rejects(
        db.pool.query(
          "INSERT INTO publication_slots(feed_target,channel,starts_at,capacity) VALUES('openg7','facebook',$1,1)",
          [before.occurrences[0]]
        ),
        { code: '23505' }
      );
      // Two distinct requests race for the same dates: only one complete series wins.
      const racers = await Promise.all(
        [1, 2].map(() =>
          reservePublicationSeries(
            db.pool,
            {
              ...input,
              requestId: randomUUID(),
              startDate: '2099-04-01',
              endDate: '2099-04-03'
            },
            'synthetic-owner',
            false
          )
        )
      );
      assert.equal(racers.filter((r) => r.seriesId).length, 1);
      assert.equal(racers.filter((r) => r.conflicts.length === 3).length, 1);
      const { getPublicSponsorshipBatchAvailability } =
        await import('../../dist/apps/funding-api/src/fund-publication-calendar.repository.js');
      const publicAvailability = await getPublicSponsorshipBatchAvailability(
        db.pool
      );
      assert.equal(publicAvailability.slots.length, 0);
      const { listAdminPublicationSlots } =
        await import('../../dist/apps/funding-api/src/fund-publication-calendar.repository.js');
      const privateSlots = await listAdminPublicationSlots(db.pool);
      assert.equal(
        privateSlots.slots.filter((s) => s.seriesId === input.requestId).length,
        3
      );
      // Audit failure rolls back the series and every occurrence.
      await db.pool.query(
        "CREATE FUNCTION fail_series_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'synthetic failure'; END $$"
      );
      await db.pool.query(
        'CREATE TRIGGER fail_audit BEFORE INSERT ON admin_audit_log FOR EACH ROW EXECUTE FUNCTION fail_series_audit()'
      );
      const other = { ...input, requestId: randomUUID(), channel: 'linkedin' };
      await assert.rejects(
        reservePublicationSeries(db.pool, other, 'synthetic-owner', false)
      );
      assert.equal(
        (
          await db.pool.query(
            'SELECT * FROM publication_slots WHERE series_id=$1',
            [other.requestId]
          )
        ).rowCount,
        0
      );
      assert.equal(
        (
          await db.pool.query('SELECT * FROM publication_series WHERE id=$1', [
            other.requestId
          ])
        ).rowCount,
        0
      );
    } finally {
      await db.stop();
    }
  }
);
