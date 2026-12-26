import type { PoolClient, Pool } from 'pg';

import { sandboxFlowEnabled } from '../sandbox-flow-config.js';

// Close assembly just before send: the normal approval path requires a future date.
export const assemblyLeadSeconds = 15;
export const soloReceiptSql = `
  r.sandbox_dispatch_digest IS NOT NULL AND r.provenance @> '{"solo":true}'::jsonb
  AND NOT EXISTS(SELECT 1 FROM calendar_ai_reservations newer WHERE newer.replaces_request_id=r.request_id)
  AND NOT EXISTS(SELECT 1 FROM calendar_ai_reservations other
    WHERE other.batch_id=r.batch_id AND other.obligation_id<>r.obligation_id
    AND NOT EXISTS(SELECT 1 FROM calendar_ai_reservations newer WHERE newer.replaces_request_id=other.request_id))`;

export async function soloAuthorized(
  db: Pick<PoolClient, 'query'>,
  batch: string | null,
  obligation: string | null | undefined,
  feed: string
) {
  if (!batch || !obligation || !sandboxFlowEnabled(process.env)) return false;
  const result = await db.query(
    `SELECT 1 FROM calendar_ai_reservations r
    JOIN publication_slots s ON s.id=r.slot_id
    JOIN sponsor_publication_batches b ON b.id=r.batch_id AND b.slot_id=s.id
    JOIN sponsorship_obligations o ON o.id=r.obligation_id AND o.contribution_id=r.contribution_id
    WHERE r.batch_id=$1 AND r.obligation_id=$2 AND s.feed_target||':'||s.channel=$3
      AND o.publication_format='collective_text' AND o.minimum_participants=2
      AND b.scheduled_at=s.starts_at AND s.status<>'cancelled' AND b.status<>'cancelled'
      AND s.starts_at<=$4::timestamptz+interval '${assemblyLeadSeconds} seconds'
      AND ${soloReceiptSql}`,
    [batch, obligation, feed, new Date()]
  );
  return result.rowCount === 1;
}

export const pendingSoloSql = `FROM calendar_ai_reservations r
  JOIN publication_slots s ON s.id=r.slot_id AND s.status='open'
  JOIN sponsor_publication_batches b ON b.id=r.batch_id AND b.slot_id=s.id AND b.status='open'
  WHERE ${soloReceiptSql}
  AND NOT EXISTS(SELECT 1 FROM publication_deliveries d WHERE d.batch_id=b.id)`;

export async function prepareClosingGroups(pool: Pool) {
  await pool.query(`UPDATE publication_feeds SET last_prepared_at=NULL WHERE auto_prepare AND NOT paused
    AND last_prepared_at IS NOT NULL AND id IN (SELECT s.feed_target||':'||s.channel ${pendingSoloSql}
      AND s.starts_at>NOW() AND s.starts_at<=NOW()+interval '${assemblyLeadSeconds} seconds')`);
}
