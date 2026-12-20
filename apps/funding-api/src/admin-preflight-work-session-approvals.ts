import type {
  AdminServiceApprovalBatch,
  AdminServicePreparationReceipt
} from '@openg7/funding-core';
import type { PoolClient } from 'pg';

import { requireWorkSession } from './admin-preflight-work-sessions.commands.js';

interface LockedSession {
  id: string;
  revision: number;
  status: 'active' | 'paused';
}

export async function lockApprovalSession(db: PoolClient, actor: string) {
  await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
    'preflight-work-actor:' + actor
  ]);
  return (
    await db.query<LockedSession>(
      `SELECT id,revision,status FROM admin_preflight_work_sessions
     WHERE actor=$1 AND status IN ('active','paused') FOR UPDATE`,
      [actor]
    )
  ).rows[0];
}

/** Run only for new decisions, in the same transaction as the private approvals. */
export async function syncApprovalSession(
  db: PoolClient,
  session: LockedSession | undefined,
  expected: AdminServiceApprovalBatch['workSession'],
  before: readonly AdminServicePreparationReceipt[],
  after: readonly AdminServicePreparationReceipt[]
) {
  requireWorkSession(
    session?.status !== 'paused' &&
      (expected === undefined ||
        (expected?.id === session?.id &&
          expected?.revision === session?.revision)),
    'WORK_SESSION_VERSION_CONFLICT',
    409
  );
  if (!session) return;
  const scope = [
    session.id,
    before[0]!.contributionId,
    before.map((r) => r.service.id)
  ];
  const items = await db.query<{
    obligation_id: string;
    observed_version: string;
    pending: string | null;
  }>(
    `SELECT obligation_id,observed_version,checkpoint->>'pendingDecision' AS pending
     FROM admin_preflight_work_session_items
     WHERE session_id=$1 AND contribution_id=$2 AND obligation_id=ANY($3::uuid[]) FOR UPDATE`,
    scope
  );
  if (!items.rows.length) return;
  const versions = new Map(before.map((r) => [r.service.id, r.version]));
  requireWorkSession(
    items.rows.every(
      (item) =>
        !item.pending &&
        item.observed_version === versions.get(item.obligation_id)
    ),
    'WORK_SESSION_VERSION_CONFLICT',
    409
  );
  await db.query(
    `UPDATE admin_preflight_work_session_items i
     SET observed_version=v.version, observed_content_version=v.content_version,
         state='saved', saved_at=clock_timestamp(), visited_at=COALESCE(visited_at,clock_timestamp())
     FROM unnest($3::uuid[], $4::text[], $5::text[]) AS v(id,version,content_version)
     WHERE i.session_id=$1 AND i.contribution_id=$2 AND i.obligation_id=v.id`,
    [...scope, after.map((r) => r.version), after.map((r) => r.contentVersion)]
  );
  await db.query(
    'UPDATE admin_preflight_work_sessions SET revision=revision+1,updated_at=clock_timestamp() WHERE id=$1',
    [session.id]
  );
}
