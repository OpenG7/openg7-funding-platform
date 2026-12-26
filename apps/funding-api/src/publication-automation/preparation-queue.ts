import { randomUUID } from 'node:crypto';

import type {
  PublicationAutomationFilter,
  PublicationDeliveryStatus,
  PublicationFeed,
  PublicationFeedId,
  PublicationPreparationEntry,
  PublicationPreparationQueue,
  PublicationRecognitionSource
} from '@openg7/funding-core';

import {
  composePublicationRecognition,
  isValidPublicationMessage,
  missingPublicationRecognitionSources,
  publicationFormatCapability,
  publicationLane,
  selectPublicationRecognitionSources
} from '../../../../packages/funding-core/src/index.js';

import { recurrenceTimes } from './policy.js';
import {
  collectivePlans,
  type CollectiveCandidate
} from './collective-plans.js';
import { deliveryLocale, editorialBudget } from './sandbox-publication.js';
import {
  createPreparationOpportunityPlanner,
  type PreparationOpportunityPlanner
} from './preparation-opportunity.js';
import {
  preparationEligibilitySql,
  preparationFormatSql,
  preparationMinimumParticipantsSql,
  preparationModerationSql,
  preparationModerationSubjectSql,
  recognitionSource
} from './preparation-sources.js';
import type { Db, Source } from './sources.js';

export const PREPARATION_QUEUE_PAGE_SIZE = 200;

interface QueueRow extends Source {
  reserved_at: Date | null;
  cohere_slot: boolean | null;
  solo_authorized?: boolean;
  solo_until?: Date | null;
  reserved_count?: number;
  publication_format: import('@openg7/funding-core').SponsorshipPublicationFormat;
  minimum_participants: number;
  name: string;
  created_at: Date;
  created_at_key: string;
  scheduled_at: Date | null;
  batch_id: string | null;
  slot_id: string | null;
  status: string;
  delivery_id: string | null;
  delivery_status: PublicationDeliveryStatus | null;
  delivery_message: string | null;
  batch_capacity: number | null;
  batch_sources: PublicationRecognitionSource[];
  batch_all_eligible: boolean;
  moderation_allowed: boolean;
  batch_moderation_allowed: boolean;
  delivery_moderation_allowed: boolean;
  preparation_failed: boolean;
  prepared_current: boolean;
}

interface AvailableBatch {
  feed_id: PublicationFeedId;
  starts_at: Date;
  capacity: number;
  publication_format?: string | null;
  minimum_participants?: number;
  sources: PublicationRecognitionSource[];
}

const batchSourcesSql = (batch: string) =>
  `COALESCE((SELECT jsonb_agg(jsonb_build_object('id',member.id,'contributionId',member.contribution_id,'name',COALESCE(identity.sponsor_company_name,''),'title',member.title,'body',member.body,'disclosureText',member.disclosure_text) ORDER BY member.id)
    FROM sponsor_publication_drafts member JOIN fund_contributions identity ON identity.id=member.contribution_id
    WHERE member.batch_id=${batch}),'[]'::jsonb)`;

const batchEligibilitySql = (batch: string, target: string, channel: string) =>
  `NOT EXISTS(SELECT 1 FROM sponsor_publication_drafts member
    JOIN fund_contributions identity ON identity.id=member.contribution_id
    WHERE member.batch_id=${batch} AND (${preparationEligibilitySql('member', 'identity', target, channel)}) IS NOT TRUE)`;

const batchModerationSql = (batch: string) =>
  `NOT EXISTS(SELECT 1 FROM sponsor_publication_drafts member
    JOIN fund_contributions identity ON identity.id=member.contribution_id
    WHERE member.batch_id=${batch} AND (${preparationModerationSql('member', 'identity')}) IS NOT TRUE)`;

/** Classify current facts only. This does not prepare, authorize or record audit. */
function queueEntry(
  row: QueueRow,
  available: readonly AvailableBatch[],
  budget: number
): PublicationPreparationEntry {
  const source = recognitionSource(row);
  const message = composePublicationRecognition([source]);
  let status: PublicationPreparationEntry['status'] = 'deferred';
  let reason: PublicationPreparationEntry['reason'] = 'AWAITING_PREPARATION';
  if (
    !row.moderation_allowed ||
    !row.batch_moderation_allowed ||
    !row.delivery_moderation_allowed
  ) {
    reason = 'MODERATION_REVIEW_REQUIRED';
  } else if (message.length > budget) {
    status = 'needs_correction';
    reason = 'INDIVIDUAL_TEXT_TOO_LONG';
  } else if (missingPublicationRecognitionSources(message, [source]).length) {
    status = 'needs_correction';
    reason = 'INVALID_SOURCE_CONTENT';
  } else if (row.delivery_id) {
    if (
      !isValidPublicationMessage(row.delivery_message) ||
      !row.batch_all_eligible ||
      row.batch_sources.length > (row.batch_capacity ?? 0) ||
      new Set(row.batch_sources.map((source) => source.contributionId)).size <
        (row.solo_authorized && row.reserved_count === 1
          ? 1
          : (row.minimum_participants ?? 1)) ||
      missingPublicationRecognitionSources(
        row.delivery_message!,
        row.batch_sources
      ).length
    ) {
      reason = 'EXISTING_BATCH_INVALID';
    } else if (row.delivery_status === 'draft') {
      status = 'retained';
      reason = 'AWAITING_APPROVAL';
    } else reason = 'PREPARATION_FAILED';
  } else if (row.batch_id) {
    reason = row.preparation_failed
      ? 'PREPARATION_FAILED'
      : 'AWAITING_PREPARATION';
  } else if (row.slot_id || (row.status === 'scheduled' && row.scheduled_at))
    reason = 'MANUAL_RESERVATION';
  else if (
    row.prepared_current &&
    !available.some((batch) => {
      if (batch.feed_id !== `${row.feed_target}:${row.channel}`) return false;
      if (
        batch.publication_format &&
        batch.publication_format !== row.publication_format
      )
        return false;
      const capability = publicationFormatCapability(
        row.channel,
        row.publication_format
      );
      const selection = selectPublicationRecognitionSources({
        budget,
        existingSources: batch.sources,
        candidates: [source],
        capacity: capability.requiresSingleSponsor ? 1 : batch.capacity
      });
      return (
        selection.retained.some((retained) => retained.id === row.id) &&
        new Set(
          selection.retained.map((participant) => participant.contributionId)
        ).size >=
          Math.max(
            row.minimum_participants ?? 1,
            batch.minimum_participants ?? 1,
            capability.multiImage ? 2 : 1
          )
      );
    })
  )
    reason = 'NO_SLOT_IN_HORIZON';
  return {
    draftId: row.id,
    sponsorshipId: row.contribution_id,
    name: row.name,
    feedId: `${row.feed_target}:${row.channel}` as PublicationFeedId,
    status,
    reason,
    renderedLength: message.length,
    budget,
    createdAt: row.created_at.toISOString(),
    scheduledAt: row.scheduled_at?.toISOString() ?? null,
    batchId: row.batch_id,
    deliveryId: row.delivery_id,
    deliveryStatus: row.delivery_status,
    publicationFormat: row.publication_format,
    ...((row.minimum_participants ?? 1) > 1
      ? { minimumParticipants: row.minimum_participants }
      : {})
  };
}

/**
 * Stream the confirmed scope once, in bounded chunks, to count rendering outcomes.
 * Only the requested page is retained in memory. The caller supplies one read-only
 * repeatable-read transaction; separate page requests are current, unfrozen facts.
 */
export async function preparationQueue(
  db: Db,
  feeds: readonly PublicationFeed[],
  filter: PublicationAutomationFilter,
  now = new Date(),
  planner?: PreparationOpportunityPlanner
): Promise<PublicationPreparationQueue> {
  const dates = new Map(
    feeds.map((feed) => [feed.id, new Set(recurrenceTimes(feed, now))])
  );
  const available = (
    await db.query<AvailableBatch>(
      `SELECT r.feed_id,r.starts_at,b.capacity,b.publication_format,${batchSourcesSql('b.id')} AS sources,
         COALESCE((SELECT max(${preparationMinimumParticipantsSql('member')}) FROM sponsor_publication_drafts member WHERE member.batch_id=b.id),1) AS minimum_participants
       FROM publication_recurrences r JOIN sponsor_publication_batches b ON b.id=r.batch_id
       LEFT JOIN publication_deliveries delivery ON delivery.batch_id=b.id AND delivery.status<>'cancelled'
       WHERE b.status='open' AND r.starts_at>$1 AND r.starts_at<=$1+interval '29 days'
         AND (delivery.id IS NULL OR (delivery.status='draft' AND delivery.auto_managed))
         AND ${batchModerationSql('b.id')}
         AND (delivery.id IS NULL OR ${preparationModerationSubjectSql('publication_delivery', 'delivery.id')})
         AND ${batchEligibilitySql('b.id', "split_part(r.feed_id,':',1)", "split_part(r.feed_id,':',2)")}`,
      [now]
    )
  ).rows.filter((batch) =>
    dates.get(batch.feed_id)?.has(batch.starts_at.toISOString())
  );
  const opportunityPlanner =
    planner ?? (await createPreparationOpportunityPlanner(db, feeds, now));
  const offset = filter.queueOffset ?? 0;
  const candidates: CollectiveCandidate[] = [];
  const lanes = {
    sponsorshipId: filter.sponsorshipId ?? null,
    individual: 0,
    collective: 0,
    waitingForGroup: 0
  };
  const result: PublicationPreparationQueue = {
    lanes,
    entries: [],
    summary: { retained: 0, deferred: 0, needsCorrection: 0 },
    total: 0,
    offset,
    limit: PREPARATION_QUEUE_PAGE_SIZE,
    hasMore: false,
    scope: filter.sponsorshipId || filter.deliveryId ? 'filtered' : 'global',
    evaluatedAt: now.toISOString()
  };
  // A transaction-scoped cursor preserves the bounded Node memory contract without
  // planning and rescanning the same eligible scope for every 200-source chunk.
  // The identifier is generated internally and never contains request input.
  // Every row is consumed for the counters: prefer the complete-read plan,
  // instead of PostgreSQL's default fast-start plan for partially read cursors.
  await db.query('SET LOCAL cursor_tuple_fraction=1');
  const cursorName = `publication_queue_${randomUUID().replaceAll('-', '')}`;
  await db.query(
    `DECLARE ${cursorName} NO SCROLL CURSOR FOR
        SELECT d.id,d.contribution_id,d.obligation_id,d.title,d.body,d.disclosure_text,d.feed_target,d.channel,
           ${preparationFormatSql()} AS publication_format,
           ${preparationMinimumParticipantsSql()} AS minimum_participants,
           calendar.reserved_at,calendar.cohere_slot,calendar.solo_authorized,calendar.solo_until,calendar.reserved_count,
           COALESCE(c.sponsor_company_name,'') AS name,d.created_at,d.created_at::text AS created_at_key,d.scheduled_at,d.batch_id,d.slot_id,d.status,
           delivery.id AS delivery_id,delivery.status AS delivery_status,delivery.message AS delivery_message,
           b.capacity AS batch_capacity,${batchSourcesSql('d.batch_id')} AS batch_sources,
           ${batchEligibilitySql('d.batch_id', 'd.feed_target', 'd.channel')} AS batch_all_eligible,
           (${preparationModerationSql()}) AS moderation_allowed,
           ${batchModerationSql('d.batch_id')} AS batch_moderation_allowed,
           (delivery.id IS NULL OR ${preparationModerationSubjectSql('publication_delivery', 'delivery.id')}) AS delivery_moderation_allowed,
           EXISTS(SELECT 1 FROM admin_audit_log failed WHERE failed.action='publication_automation.preparation_blocked' AND failed.entity_id=d.batch_id::text AND failed.created_at>=b.updated_at) AS preparation_failed,
           EXISTS(SELECT 1 FROM admin_audit_log prepared WHERE prepared.action='publication_automation.prepare' AND prepared.entity_id=d.feed_target||':'||d.channel AND prepared.created_at>=greatest(d.updated_at,c.updated_at,feed.updated_at)) AS prepared_current
         FROM sponsor_publication_drafts d JOIN fund_contributions c ON c.id=d.contribution_id
         JOIN publication_feeds feed ON feed.id=d.feed_target||':'||d.channel
         LEFT JOIN LATERAL (
           SELECT slot.starts_at AS reserved_at,
             reservation.sandbox_dispatch_digest IS NOT NULL AND reservation.provenance @> '{"solo":true}'::jsonb AS solo_authorized,
             (reservation.provenance->>'soloUntil')::timestamptz AS solo_until,
             (SELECT count(DISTINCT other.contribution_id)::int FROM calendar_ai_reservations other
               WHERE other.batch_id=reservation.batch_id AND NOT EXISTS(SELECT 1 FROM calendar_ai_reservations newer
                 WHERE newer.replaces_request_id=other.request_id)) AS reserved_count,
             reservation.provenance @> '{"provider":"cohere","simulated":false}'::jsonb AS cohere_slot
           FROM calendar_ai_reservations reservation JOIN publication_slots slot ON slot.id=reservation.slot_id
           WHERE reservation.obligation_id=d.obligation_id AND reservation.contribution_id=d.contribution_id AND slot.status<>'cancelled'
           ORDER BY reservation.created_at DESC LIMIT 1
         ) calendar ON TRUE
         LEFT JOIN sponsor_publication_batches b ON b.id=d.batch_id
         LEFT JOIN publication_deliveries delivery ON delivery.batch_id=d.batch_id AND delivery.status<>'cancelled'
         WHERE ${preparationEligibilitySql('d', 'c', 'd.feed_target', 'd.channel')}
           AND (d.batch_id IS NULL OR b.status IN ('open','scheduled'))
           AND (delivery.id IS NULL OR delivery.status IN ('draft','blocked'))
           AND ($1::uuid IS NULL OR d.contribution_id=$1)
           AND ($2::uuid IS NULL OR delivery.id=$2)
         ORDER BY d.created_at,d.id`,
    [filter.sponsorshipId ?? null, filter.deliveryId ?? null]
  );
  for (;;) {
    const rows: QueueRow[] = (
      await db.query<QueueRow>(
        `FETCH FORWARD ${PREPARATION_QUEUE_PAGE_SIZE} FROM ${cursorName}`
      )
    ).rows;
    for (const row of rows) {
      const feed = feeds.find(
        (f) => f.id === row.feed_target + ':' + row.channel
      );
      const current = queueEntry(
        row,
        available,
        editorialBudget(
          deliveryLocale(feed?.sandboxLocale, row.delivery_message)
        )
      );
      const entry = {
        ...current,
        nextOpportunity: opportunityPlanner.project(
          current,
          recognitionSource(row)
        )
      };
      const lane = publicationLane(entry.publicationFormat);
      if (!entry.deliveryId && lane) {
        lanes[lane]++;
        if (
          lane === 'collective' &&
          entry.nextOpportunity?.reason === 'GROUP_PARTICIPANTS_REQUIRED'
        )
          lanes.waitingForGroup++;
      }
      if (entry.status === 'needs_correction') result.summary.needsCorrection++;
      else result.summary[entry.status]++;
      if (
        result.total >= offset &&
        result.entries.length < PREPARATION_QUEUE_PAGE_SIZE
      ) {
        result.entries.push(
          feed?.mode === 'mock'
            ? {
                ...entry,
                simulation: {
                  ...(row.solo_authorized && {
                    collective: {
                      participants: row.reserved_count ?? 1,
                      rolloverUntil: row.solo_until?.toISOString() ?? null
                    }
                  }),
                  ...(row.cohere_slot && { cohereSlot: true as const }),
                  reservedAt: row.reserved_at?.toISOString() ?? null,
                  obligationId: row.obligation_id,
                  ...(row.moderation_allowed &&
                  ['approved', 'scheduled'].includes(row.status)
                    ? {
                        text: [row.title, row.body, row.disclosure_text]
                          .filter(Boolean)
                          .join('\n\n')
                      }
                    : {})
                }
              }
            : entry
        );
        if (
          feed?.mode === 'mock' &&
          lane === 'collective' &&
          row.obligation_id &&
          !entry.batchId &&
          !entry.deliveryId &&
          !row.slot_id &&
          entry.nextOpportunity?.reason === 'GROUP_PARTICIPANTS_REQUIRED'
        ) {
          candidates.push({
            feedId: entry.feedId,
            publicationFormat: row.publication_format,
            source: recognitionSource(row),
            obligationId: row.obligation_id,
            capacity: feed.capacity,
            minimum: Math.max(2, row.minimum_participants ?? 2),
            budget: entry.budget
          });
        }
      }
      result.total++;
    }
    if (rows.length < PREPARATION_QUEUE_PAGE_SIZE) break;
  }
  // On an error the owning transaction rolls back and closes its cursor. Avoid
  // a CLOSE in that aborted transaction, which would conceal the original error.
  await db.query(`CLOSE ${cursorName}`);
  result.hasMore = offset + result.entries.length < result.total;
  return candidates.length
    ? { ...result, collectivePlans: collectivePlans(candidates) }
    : result;
}
