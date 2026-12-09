import type { Pool } from 'pg';

import {
  publicationSeriesOccurrences,
  type PublicationSeriesRequest,
  type PublicationSeriesResult
} from '../../../packages/funding-core/src/index.js';

import { withPostgresTransaction } from './postgres-transaction.js';

export class PublicationSeriesError extends Error {
  constructor(
    readonly code: string,
    readonly status: number
  ) {
    super(code);
  }
}
/** Atomic private reservations. Table lock also serializes existing single-slot writers. */
export async function reservePublicationSeries(
  pool: Pool | null,
  input: PublicationSeriesRequest,
  actor: string,
  preview: boolean,
  now = new Date()
): Promise<PublicationSeriesResult> {
  let occurrences: string[];
  try {
    occurrences = publicationSeriesOccurrences(input);
  } catch {
    throw new PublicationSeriesError('INVALID_SERIES', 400);
  }
  if (!pool) throw new PublicationSeriesError('DATABASE_REQUIRED', 503);
  // Explicit normalized fields: transport flags and unknown properties are not idempotency inputs.
  const canonical = {
    feedTarget: input.feedTarget,
    channel: input.channel,
    startDate: input.startDate,
    endDate: input.endDate,
    localTime: input.localTime,
    timezone: input.timezone,
    capacity: input.capacity
  };
  return withPostgresTransaction(pool, async (db) => {
    await db.query('LOCK TABLE publication_slots IN SHARE ROW EXCLUSIVE MODE');
    const previous = await db.query<{
      request: typeof canonical;
      occurrences: Date[];
    }>('SELECT request,occurrences FROM publication_series WHERE id=$1::uuid', [
      input.requestId
    ]);
    if (previous.rows[0]) {
      const old = previous.rows[0];
      if (
        Object.entries(canonical).some(
          ([key, value]) => old.request[key as keyof typeof canonical] !== value
        )
      )
        throw new PublicationSeriesError('SERIES_REQUEST_CONFLICT', 409);
      return {
        seriesId: input.requestId,
        occurrences: old.occurrences.map((d) => d.toISOString()),
        conflicts: [],
        replayed: true
      };
    }
    if (occurrences.some((d) => Date.parse(d) <= now.getTime()))
      throw new PublicationSeriesError('SERIES_DATE_IN_PAST', 400);
    const occupied = await db.query<{ starts_at: Date }>(
      `SELECT starts_at FROM publication_slots WHERE feed_target=$1 AND channel=$2 AND status<>'cancelled' AND starts_at=ANY($3::timestamptz[])`,
      [input.feedTarget, input.channel, occurrences]
    );
    const conflicts = [
      ...new Set(occupied.rows.map((r) => r.starts_at.toISOString()))
    ];
    if (preview || conflicts.length)
      return { seriesId: null, occurrences, conflicts, replayed: false };
    await db.query(
      'INSERT INTO publication_series(id,request,occurrences,actor) VALUES($1::uuid,$2::jsonb,$3::timestamptz[],$4)',
      [input.requestId, JSON.stringify(canonical), occurrences, actor]
    );
    await db.query(
      `INSERT INTO publication_slots(feed_target,channel,starts_at,timezone,capacity,status,series_id) SELECT $1,$2,d,$3,$4,'scheduled',$5::uuid FROM unnest($6::timestamptz[]) d`,
      [
        input.feedTarget,
        input.channel,
        input.timezone,
        input.capacity,
        input.requestId,
        occurrences
      ]
    );
    await db.query(
      `INSERT INTO admin_audit_log(actor,action,entity_type,entity_id,summary,metadata) VALUES($1,'publication_series.reserve','publication_series',$2,'Daily publication series reserved',$3::jsonb)`,
      [
        actor,
        input.requestId,
        JSON.stringify({
          requestId: input.requestId,
          result: 'reserved',
          count: occurrences.length,
          ...canonical
        })
      ]
    );
    return {
      seriesId: input.requestId,
      occurrences,
      conflicts: [],
      replayed: false
    };
  });
}
