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

interface SandboxFlowSource {
  amountMinor: number;
  reviewCurrent: boolean;
  approvedTextVersions: Record<string, number>;
}

// Scheduling changes the social draft timestamp. Compare the actual copy with
// the latest decision for this passage, without reinstating any delivery rights.
const approvedTextVersionsSql = `(
  SELECT jsonb_object_agg(o.id::text, o.version)
  FROM sponsorship_obligations o
  JOIN LATERAL (
    SELECT decision, draft_id, draft_version, snapshot
    FROM admin_service_preparation_decisions
    WHERE contribution_id=c.id AND obligation_id=o.id
    ORDER BY created_at DESC, id DESC LIMIT 1
  ) review ON review.decision='approved'
  WHERE o.contribution_id=c.id AND o.state='pending'
    AND review.snapshot #>> '{obligation,version}'=o.version::text
    AND (
      (o.channel='website' AND EXISTS (
        SELECT 1 FROM contribution_activity a
        WHERE a.contribution_id=c.id AND a.id::text=review.draft_id
          AND a.revision::text=review.draft_version AND a.snapshot->>'state'='prepared'
          AND a.snapshot #>> '{cartouche,title}'=review.snapshot #>> '{draft,title}'
          AND a.snapshot #>> '{cartouche,body}'=review.snapshot #>> '{draft,body}'
          AND a.snapshot #>> '{cartouche,title}'=btrim(c.sponsor_company_name)
          AND a.snapshot #>> '{cartouche,body}'=btrim(c.sponsor_public_summary)
      )) OR EXISTS (
        SELECT 1 FROM sponsor_publication_drafts d
        WHERE d.contribution_id=c.id AND d.obligation_id=o.id AND d.id::text=review.draft_id
          AND d.channel=o.channel AND d.feed_target=o.target AND d.status NOT IN ('cancelled','rejected')
          AND d.title=review.snapshot #>> '{draft,title}'
          AND d.body=review.snapshot #>> '{draft,body}'
          AND d.disclosure_text=review.snapshot #>> '{draft,disclosureText}'
      )
    )
)`;

/** Reuse the native policy, including source fingerprint, approved policy and open appeals. */
export async function sandboxFlowSource(
  pool: Pick<PoolClient, 'query'> | null,
  contributionId: string
): Promise<SandboxFlowSource | null> {
  if (!pool) return null;
  const result = await pool.query<SandboxFlowSource>(
    `SELECT c.amount_cents::integer AS "amountMinor",
      ${moderationApprovedSql('sponsorship', 'c.id')} AS "reviewCurrent",
      COALESCE(${approvedTextVersionsSql}, '{}'::jsonb) AS "approvedTextVersions"
      FROM fund_contributions c WHERE ${sandboxSponsor} AND c.public_display_consent IS TRUE`,
    [contributionId]
  );
  return result.rows[0] ?? null;
}
