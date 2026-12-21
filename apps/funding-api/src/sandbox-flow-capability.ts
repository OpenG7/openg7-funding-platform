import type { Pool, PoolClient } from 'pg';

import { moderationApprovedSql } from './moderation/policy.js';

/** Only use on alias c after the server has verified sandbox isolation. */
export const sandboxSponsorSql = `c.contribution_type='sponsorship_interest'
  AND c.status='paid' AND upper(c.currency)='CAD' AND c.stripe_session_id ~ '^cs_test_stub_[a-zA-Z0-9]+$'`;
const sandboxSponsor = `c.id=$1::uuid AND ${sandboxSponsorSql}`;

/** Only meaningful after the server has verified isolation of the disposable stack. */
export async function isSandboxSponsorship(
  db: Pool | PoolClient,
  contributionId: string
): Promise<boolean> {
  const target = await db.query(
    `SELECT c.id FROM fund_contributions c WHERE ${sandboxSponsor}`,
    [contributionId]
  );
  return target.rowCount === 1;
}

// The sponsor dossier treats an unset first review as pending.
export function isInitialSponsorReview(status: unknown): boolean {
  return status === null || status === 'pending_review';
}

/** A pending source can block every projected service. Only skip that projection
 * for an actually pending obligation, never a persisted hold or a moderation decision. */
export async function canSkipSandboxSponsorReview(
  db: PoolClient,
  contributionId: string,
  obligationId?: string
): Promise<boolean> {
  const target = await db.query(
    `SELECT c.id FROM fund_contributions c WHERE ${sandboxSponsor}
      AND COALESCE(c.sponsor_review_status,'pending_review')='pending_review'
      AND c.public_display_consent IS TRUE AND c.sponsorship_refund_status='not_requested'
      AND c.sponsor_feed_status IS DISTINCT FROM 'hidden'
      AND ($2::uuid IS NULL OR EXISTS (
        SELECT 1 FROM sponsorship_obligations o
        WHERE o.contribution_id=c.id AND o.id=$2::uuid AND o.state='pending' AND o.blocked_reason IS NULL))
      AND (${moderationApprovedSql('sponsorship', 'c.id')} OR NOT EXISTS (
        SELECT 1 FROM moderation_cases mc WHERE mc.subject_type='sponsorship' AND mc.subject_id=c.id
          AND (mc.state<>'unreviewed' OR mc.current_decision_id IS NOT NULL OR EXISTS (
            SELECT 1 FROM moderation_decisions md WHERE md.case_id=mc.id))))`,
    [contributionId, obligationId ?? null]
  );
  return target.rowCount === 1;
}

/** Reuse the native policy, including source fingerprint, approved policy and open appeals. */
export async function sandboxSourceReview(
  pool: Pool | null,
  contributionId: string
): Promise<boolean> {
  if (!pool) return false;
  const result = await pool.query<{ reviewed: boolean }>(
    `SELECT ${moderationApprovedSql('sponsorship', '$1::uuid')} AS reviewed`,
    [contributionId]
  );
  return result.rows[0]?.reviewed === true;
}
