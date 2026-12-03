import type { Pool } from 'pg';
import type { PublicationWorkerActivity } from '@openg7/funding-core';

import { withPostgresTransaction } from '../postgres-transaction.js';

const activityQuery = (pool: Pool, sql: string, readOnly = false) =>
  withPostgresTransaction(
    pool,
    async (db) => {
      await db.query(
        "SET LOCAL lock_timeout='1s'; SET LOCAL statement_timeout='2s'"
      );
      return db.query(sql);
    },
    { readOnlySnapshot: readOnly, preserveOriginalError: true }
  );

const columns = {
  heartbeat: 'last_seen_at',
  started: 'last_cycle_started_at',
  completed: 'last_cycle_completed_at',
  paused: 'last_paused_at',
  failed: 'last_error_at'
} as const;

/** Internal aggregate writes only; never changes worker settings or publication state. */
export async function recordPublicationWorkerActivity(
  pool: Pool,
  event: keyof typeof columns
): Promise<void> {
  const column = columns[event];
  if (event === 'heartbeat') {
    await activityQuery(
      pool,
      `INSERT INTO publication_worker_activity(id,last_seen_at) VALUES(TRUE,NOW())
      ON CONFLICT(id) DO UPDATE SET last_seen_at=GREATEST(publication_worker_activity.last_seen_at,EXCLUDED.last_seen_at)`
    );
    return;
  }
  const failed = event === 'failed';
  await activityQuery(
    pool,
    `INSERT INTO publication_worker_activity(id,last_seen_at,${column}${failed ? ',last_error_code' : ''})
    VALUES(TRUE,NOW(),NOW()${failed ? ",'WORKER_CYCLE_FAILED'" : ''})
    ON CONFLICT(id) DO UPDATE SET
      last_seen_at=GREATEST(publication_worker_activity.last_seen_at,EXCLUDED.last_seen_at),
      ${column}=GREATEST(publication_worker_activity.${column},EXCLUDED.${column})
      ${failed ? ",last_error_code='WORKER_CYCLE_FAILED'" : ''}`
  );
}

export async function readPublicationWorkerActivity(
  pool: Pool
): Promise<PublicationWorkerActivity> {
  const { rows } = await activityQuery(
    pool,
    `SELECT last_seen_at,last_cycle_started_at,last_cycle_completed_at,last_paused_at,last_error_at,last_error_code FROM publication_worker_activity WHERE id=TRUE`,
    true
  );
  const row = rows[0];
  return {
    available: true,
    lastSeenAt: row?.last_seen_at?.toISOString() ?? null,
    lastCycleStartedAt: row?.last_cycle_started_at?.toISOString() ?? null,
    lastCycleCompletedAt: row?.last_cycle_completed_at?.toISOString() ?? null,
    lastPausedAt: row?.last_paused_at?.toISOString() ?? null,
    lastErrorAt: row?.last_error_at?.toISOString() ?? null,
    lastErrorCode:
      row?.last_error_code === 'WORKER_CYCLE_FAILED'
        ? 'WORKER_CYCLE_FAILED'
        : null
  };
}
