import type { PublicationFeed } from '@openg7/funding-core';
import type { PoolClient } from 'pg';

import { MODERATION_POLICY_VERSION } from '../../../../packages/funding-core/src/index.js';
import { getModerationContent } from '../moderation/content.js';
import { withPostgresTransaction } from '../postgres-transaction.js';
import {
  loadCalendarSource,
  type CalendarSource
} from '../preflight/calendar-basis.js';
import { workshopDigest } from '../preflight/workshop-source.js';
import { sandboxFlowSource } from '../sandbox-flow-capability.js';

import { composeSponsorshipContent } from './content.js';
import {
  audit,
  type DeliveryRow,
  type PublicationDeliveryWorkerContext
} from './context.js';
import { PublicationAutomationError } from './policy.js';
import { publicationCopy } from './sandbox-publication.js';
import { sources, type Source } from './sources.js';

// Review timestamps, status and other obligations change independently. Bind
// the proposed passage and its copy, even when the review follows the calendar.
export function sandboxDispatchDigest(
  source: CalendarSource,
  obligationId: string,
  feed: PublicationFeed,
  startsAt: string,
  beforeDraft = false
): string {
  const route = source.destinations.find(
    (d) => d.obligationId === obligationId
  );
  const draft =
    !beforeDraft &&
    source.draftBaseline.find((d) => d.obligationId === obligationId);
  return workshopDigest([
    source.contributionId,
    source.commitmentId,
    source.consentRecordId,
    source.displayName,
    obligationId,
    route?.obligationVersion,
    route?.target,
    route?.destination,
    route?.publicationFormat,
    feed.id,
    feed.accountId,
    feed.mode,
    feed.sandboxLocale,
    new Date(startsAt).toISOString(),
    draft ? [draft.id, draft.title, draft.body, draft.disclosureText] : null
  ]);
}

interface Receipt {
  request_id: string;
  tenant_id: string;
  actor: string;
  sandbox_dispatch_digest: string;
}

async function authorizedSource(
  db: PoolClient,
  row: DeliveryRow,
  feed: PublicationFeed,
  item: Source
) {
  if (!item.obligation_id) return;
  const { rows } = await db.query<Receipt>(
    `SELECT r.request_id,r.tenant_id,r.actor,r.sandbox_dispatch_digest
     FROM calendar_ai_reservations r JOIN publication_slots s ON s.id=r.slot_id
     JOIN sponsor_publication_batches b ON b.id=r.batch_id AND b.slot_id=s.id
     WHERE r.batch_id=$1 AND r.obligation_id=$2 AND r.contribution_id=$3
       AND s.starts_at=$4 AND b.scheduled_at=s.starts_at AND s.status='open' AND b.status='open'
       AND s.feed_target || ':' || s.channel=$5
       AND NOT EXISTS (SELECT 1 FROM calendar_ai_reservations newer WHERE newer.replaces_request_id=r.request_id)`,
    [
      row.batch_id,
      item.obligation_id,
      item.contribution_id,
      row.scheduled_at,
      feed.id
    ]
  );
  const receipt = rows[0];
  if (rows.length !== 1 || !receipt?.sandbox_dispatch_digest) return;
  const review = await sandboxFlowSource(db, item.contribution_id);
  if (!review?.reviewCurrent) return;
  const source = await loadCalendarSource(db, item.contribution_id);
  const route = source.destinations.find(
    (d) => d.obligationId === item.obligation_id
  );
  if (
    !source.active ||
    !source.reviewed ||
    !route ||
    route.publicationFormat !== row.publication_format
  )
    return;
  const date = row.scheduled_at.toISOString();
  if (
    receipt.sandbox_dispatch_digest !==
      sandboxDispatchDigest(source, item.obligation_id, feed, date) &&
    receipt.sandbox_dispatch_digest !==
      sandboxDispatchDigest(source, item.obligation_id, feed, date, true)
  )
    return;
  if (
    review.approvedTextVersions[item.obligation_id] !== route.obligationVersion
  ) {
    // The workshop can be used instead of per-service text approval.
    const adopted = await db.query(
      `SELECT 1 FROM preflight_workshop_adoptions a
       JOIN preflight_workshop_proposals p ON p.id=a.proposal_id
       WHERE p.tenant_id=$1 AND p.contribution_id=$2 AND a.drafts @> $3::jsonb
       AND NOT EXISTS (SELECT 1 FROM admin_service_preparation_decisions d
         WHERE d.obligation_id=$4 AND d.created_at >= a.created_at)`,
      [
        receipt.tenant_id,
        item.contribution_id,
        JSON.stringify([
          {
            id: item.id,
            obligationId: item.obligation_id,
            fingerprint: workshopDigest({
              title: item.title.trim(),
              body: item.body.trim(),
              disclosureText: item.disclosure_text.trim()
            })
          }
        ]),
        item.obligation_id
      ]
    );
    if (!adopted.rowCount) return;
  }
  return receipt;
}

async function applyDraft(
  context: PublicationDeliveryWorkerContext,
  db: PoolClient,
  id: string
) {
  const row = (
    await db.query<DeliveryRow>(
      `SELECT * FROM publication_deliveries d WHERE id=$1 AND mode='mock' AND kind='sponsorship'
       AND status='draft' AND version=1 AND auto_managed AND scheduled_at>NOW()
       AND NOT EXISTS (SELECT 1 FROM publication_deliveries prior WHERE prior.batch_id=d.batch_id AND prior.id<>d.id)
     FOR UPDATE SKIP LOCKED`,
      [id]
    )
  ).rows[0];
  if (!row?.batch_id || row.media_id || row.photo_selections?.length) return;
  const feed = (await context.feeds(db)).find((f) => f.id === row.feed_id);
  if (
    feed?.mode !== 'mock' ||
    feed.paused ||
    !feed.autoPrepare ||
    feed.accountId !== row.account_id ||
    feed.connection !== 'ready' ||
    !(await context.workerSettings(db)).enabled
  )
    return;
  const members = await sources(db, row.batch_id, row.feed_id);
  const receipts: Receipt[] = [];
  for (const member of members) {
    const receipt = await authorizedSource(db, row, feed, member);
    if (!receipt || (receipts.length && receipt.actor !== receipts[0]!.actor))
      return;
    receipts.push(receipt);
  }
  const owner = receipts[0];
  if (!owner) return;
  const editorial = await composeSponsorshipContent(
    db,
    row.feed_id,
    members,
    feed.sandboxLocale
  );
  if (
    publicationCopy(editorial, !!feed.sandboxLocale, feed.sandboxLocale) !==
    row.message
  )
    return;
  const content = await getModerationContent(db, {
    type: 'publication_delivery',
    id
  });
  if (content.currentDecisionId || content.contentVersion !== 1) return;
  // Use the existing transaction for moderation, account capacity, obligation
  // locks and audit. The calendar request identifies the owner's decision.
  await context.command(
    {
      action: 'approve',
      id,
      version: row.version,
      confirmation: id,
      moderationDecision: {
        requestId: owner.request_id,
        policyVersion: MODERATION_POLICY_VERSION,
        contentVersion: content.contentVersion,
        contentFingerprint: content.fingerprint,
        expectedDecisionId: null,
        confirmation: id,
        level: 'N0'
      }
    },
    owner.actor,
    true,
    db
  );
  await audit(db, owner.actor, 'sandbox_schedule_applied', id, {
    requestIds: receipts.map((r) => r.request_id),
    version: row.version
  });
}

export async function applySandboxSchedule(
  context: PublicationDeliveryWorkerContext,
  now: Date
) {
  const candidates = await context.pool.query<{ id: string }>(
    `SELECT d.id FROM publication_deliveries d
     WHERE d.status='draft' AND d.version=1 AND d.mode='mock' AND d.auto_managed
       AND d.scheduled_at>$1 AND EXISTS (SELECT 1 FROM calendar_ai_reservations r
         WHERE r.batch_id=d.batch_id AND r.sandbox_dispatch_digest IS NOT NULL)
     ORDER BY d.scheduled_at,d.id`,
    [now]
  );
  for (const { id } of candidates.rows) {
    try {
      await withPostgresTransaction(context.pool, (db) =>
        applyDraft(context, db, id)
      );
    } catch (error) {
      // A pending review or an incompatible slot must not stop other deliveries.
      if (!(error instanceof PublicationAutomationError) || error.status >= 500)
        throw error;
    }
  }
}
