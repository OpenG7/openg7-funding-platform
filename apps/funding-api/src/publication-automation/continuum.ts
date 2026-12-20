import type { PublicPublicationSchedule } from '@openg7/funding-core';
import type { Pool } from 'pg';

import { moderationApprovedSql } from '../moderation/policy.js';
import { SPONSOR_WEBSITE_VISIBLE_SQL } from '../sponsorship-website-eligibility.js';

import { preparationModerationSubjectSql } from './preparation-sources.js';

// Calendar edits move both slot and delivery. The recurrence keeps the
// original instant until that feed/time is assigned to another batch.
export function continuousBatchSql(
  batch: 'd.batch_id' | 'other.batch_id' | 'b.id',
  at: 'd.scheduled_at' | 'other.scheduled_at' | 's.starts_at'
) {
  return `EXISTS (SELECT 1 FROM calendar_ai_reservations origin
    JOIN publication_recurrences original ON original.batch_id=origin.batch_id
    JOIN publication_slots original_slot ON original_slot.id=origin.slot_id
    WHERE origin.batch_id=${batch} AND origin.option_id LIKE 'flow-%'
      AND original.starts_at=${at} AND original_slot.starts_at=original.starts_at
      AND original_slot.status<>'cancelled')`;
}

export function continuousDeliverySql(alias: 'd' | 'other') {
  return continuousBatchSql(`${alias}.batch_id`, `${alias}.scheduled_at`);
}

/** No delivery IDs, drafts, sponsor identities or social account credentials cross this boundary. */
export async function publicPublicationSchedule(
  pool: Pool | null,
  production: boolean
): Promise<PublicPublicationSchedule> {
  if (!pool) return { available: false, entries: [] };
  const result = await pool.query<{
    feed: PublicPublicationSchedule['entries'][number]['feed'];
    scheduled_at: Date;
    kind: PublicPublicationSchedule['entries'][number]['kind'];
    continuous: boolean;
    simulated: boolean;
  }>(
    `SELECT d.feed_id AS feed, d.scheduled_at, d.kind, d.mode='mock' AS simulated,
       ${continuousDeliverySql('d')} AS continuous
    FROM publication_deliveries d JOIN publication_feeds f ON f.id=d.feed_id
    WHERE d.public_schedule AND d.status='approved' AND d.approved_by IS NOT NULL AND d.approved_at IS NOT NULL
      AND NOT f.paused AND d.mode=$1 AND d.scheduled_at>NOW() AND d.scheduled_at<=NOW()+INTERVAL '28 days'
      AND ${moderationApprovedSql('publication_delivery', 'd.id')}
      AND (d.batch_id IS NULL OR (
        EXISTS (SELECT 1 FROM sponsor_publication_batches b WHERE b.id=d.batch_id AND b.status='scheduled')
        AND EXISTS (SELECT 1 FROM sponsor_publication_drafts draft WHERE draft.batch_id=d.batch_id)
        AND NOT EXISTS (SELECT 1 FROM sponsor_publication_drafts draft
          LEFT JOIN fund_contributions ON fund_contributions.id=draft.contribution_id
          WHERE draft.batch_id=d.batch_id AND (
            draft.status='scheduled' AND fund_contributions.status='paid'
            AND fund_contributions.sponsor_feed_status<>'hidden'
            AND ${SPONSOR_WEBSITE_VISIBLE_SQL}
            AND ${preparationModerationSubjectSql('publication_draft', 'draft.id')}
          ) IS NOT TRUE)))
    ORDER BY d.scheduled_at,d.feed_id,d.id LIMIT 24`,
    [production ? 'live' : 'mock']
  );
  return {
    available: true,
    entries: result.rows.map((row) => ({
      feed: row.feed,
      startsAt: row.scheduled_at.toISOString(),
      kind: row.kind,
      flow: row.continuous ? 'continuous' : 'planned',
      simulated: row.simulated
    }))
  };
}
