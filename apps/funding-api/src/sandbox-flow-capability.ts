import type { Pool } from 'pg';

import { moderationApprovedSql } from './moderation/policy.js';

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
