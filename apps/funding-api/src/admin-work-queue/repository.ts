import type { AdminAttentionItem } from '@openg7/funding-core';
import type { Pool } from 'pg';

import { loadAttentionDataset } from '../admin-assistant/attention.service.js';

import {
  STRIPE_STALLED_AFTER_MS,
  type QueueInvoiceCandidate,
  type QueueStripeEvent
} from './contracts.js';
import {
  buildWorkQueueItems,
  countPendingWorkQueueDossiers
} from './projection.js';
import { sponsorshipStageTiming } from './sponsorship-stages.js';
import { loadRefundFollowupItems } from './refund-followup.js';
import { loadReliabilityFollowupItems } from './reliability-followup.js';

/** Shared deterministic projection; callers paginate after cross-domain deduplication. */
export const loadAdminWorkQueue = async (
  pool: Pool | null,
  now = new Date()
): Promise<{
  sponsorshipStages?: ReturnType<typeof sponsorshipStageTiming>;
  registerCounts?: { invoices: number; sponsors: number };
  items: AdminAttentionItem[];
  missingSources: string[];
  pendingDossierCount: number | null;
}> => {
  if (!pool)
    return {
      items: [],
      missingSources: ['database'],
      pendingDossierCount: null
    };
  const required = [
    'fund_contributions',
    'stripe_events',
    'sponsorship_invoices',
    'sponsor_media_assets',
    'sponsor_publication_drafts',
    'sponsor_publication_batches',
    'publication_slots',
    'email_messages',
    'fund_transactions',
    'sponsorship_credit_notes',
    'admin_audit_log',
    'sponsorship_commitments',
    'sponsorship_offers',
    'sponsorship_obligations',
    'sponsorship_obligation_timing',
    'sponsorship_fulfilment_evidence',
    'sponsorship_obligation_reservations',
    'publication_deliveries',
    'publication_account_reservations',
    'publication_account_leases',
    'sponsorship_obligation_duration_attestations',
    'sponsorship_website_exposure_observations',
    'sponsorship_public_visibility_observations'
  ];
  const presence = await pool.query<{ name: string; present: boolean }>(
    "SELECT name, to_regclass('public.' || name) IS NOT NULL AS present FROM unnest($1::text[]) AS name",
    [required]
  );
  const missing = required.filter(
    (name) => !presence.rows.some((row) => row.name === name && row.present)
  );
  if (missing.length)
    return { items: [], missingSources: missing, pendingDossierCount: null };
  const [dataset, invoices, events, refunds, reliability, registers] =
    await Promise.all([
      // A list of responsibilities never requires adding distinct currencies.
      loadAttentionDataset(pool, now, true, false),
      pool.query<QueueInvoiceCandidate>(`SELECT c.id::text AS id, c.public_reference AS reference, c.paid_at::text AS paid_at
      FROM fund_contributions c LEFT JOIN sponsorship_invoices i ON i.contribution_id = c.id
      WHERE c.contribution_type = 'sponsorship_interest' AND c.status IN ('paid', 'refunded', 'disputed')
        AND c.stripe_session_id IS NOT NULL AND i.id IS NULL`),
      pool.query<QueueStripeEvent>(
        `SELECT stripe_event_id AS id, event_type, processing_status AS status, received_at::text AS received_at
      FROM stripe_events WHERE processing_status = 'failed' OR (processing_status = 'processing' AND received_at <= $1::timestamptz)`,
        [new Date(now.getTime() - STRIPE_STALLED_AFTER_MS).toISOString()]
      ),
      loadRefundFollowupItems(pool, now),
      loadReliabilityFollowupItems(pool, now),
      pool.query<{ invoices: number; sponsors: number }>(`SELECT
      (SELECT COUNT(*)::int FROM sponsorship_invoices) AS invoices,
      (SELECT COUNT(*)::int FROM fund_contributions WHERE contribution_type = 'sponsorship_interest'
        AND status IN ('paid', 'refunded', 'disputed')) AS sponsors`)
    ]);
  const items = buildWorkQueueItems(dataset, invoices.rows, events.rows, [
    ...refunds,
    ...reliability
  ]);
  return {
    items,
    sponsorshipStages: sponsorshipStageTiming(dataset.sponsorships, now),
    registerCounts: registers.rows[0],
    missingSources: [],
    pendingDossierCount: countPendingWorkQueueDossiers(items, dataset)
  };
};
