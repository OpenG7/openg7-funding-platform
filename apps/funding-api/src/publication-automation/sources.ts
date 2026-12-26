import { isDeepStrictEqual } from 'node:util';

import type { Pool, PoolClient } from 'pg';
import type {
  PublicationFeedId,
  PublicationLocale,
  SponsorshipPublicationFormat
} from '@openg7/funding-core';

import {
  publicationFormatCapability,
  selectPublicationRecognitionSources
} from '../../../../packages/funding-core/src/index.js';
import { publicationDraftNeedsApprovedDossierSql } from '../fund-publication-draft-obligations.persistence.js';

import { soloAuthorized } from './sandbox-collective.js';
import { assert } from './policy.js';
import { editorialBudget } from './sandbox-publication.js';
import {
  eligibleDestination,
  recognitionSource,
  preparationEligibilitySql,
  preparationModerationSql,
  preparationModerationSubjectSql,
  preparationCandidateSql,
  PREPARATION_SCAN_LIMIT,
  preparationFormatSql,
  preparationMinimumParticipantsSql
} from './preparation-sources.js';

export { eligibleDestination } from './preparation-sources.js';

export type Db = Pool | PoolClient;
export interface Source {
  id: string;
  contribution_id: string;
  title: string;
  body: string;
  disclosure_text: string;
  feed_target: string;
  channel: string;
  obligation_id?: string;
}

export const sourceEqual = (a: Source[], b: Source[]) =>
  isDeepStrictEqual(a, b);
export const sourceMessage = (sources: Source[]) =>
  sources
    .map((s) =>
      [s.title, s.body, s.disclosure_text].filter(Boolean).join('\n\n')
    )
    .join('\n\n');

/** Current source facts, also used by preflight before an authorized send is due. */
export async function sourceIssues(
  db: Db,
  id: string
): Promise<{ codes: string[]; excludedSponsorIds: string[] }> {
  const rows = (
    await db.query(
      `SELECT c.id,c.status,c.public_display_consent,c.sponsor_review_status,c.sponsor_feed_status,
          (d.status IN ('approved','publishing') AND
            (c.sponsor_review_status = 'pending_review' OR c.sponsor_details_submitted_at > d.approved_at)) AS review_changed,
          (${eligibleDestination('c', 's.feed_target', 's.channel')}) destination_eligible
         FROM publication_deliveries d JOIN sponsor_publication_drafts s ON s.batch_id=d.batch_id
         JOIN fund_contributions c ON c.id=s.contribution_id WHERE d.id=$1`,
      [id]
    )
  ).rows;
  const codes = new Set<string>();
  const excludedSponsorIds: string[] = [];
  for (const r of rows) {
    const invalid =
      r.status !== 'paid' ||
      !r.public_display_consent ||
      r.sponsor_review_status === 'rejected' ||
      r.review_changed ||
      r.sponsor_feed_status === 'hidden' ||
      !r.destination_eligible;
    if (!invalid) continue;
    excludedSponsorIds.push(r.id);
    if (r.status !== 'paid') codes.add('PAYMENT_REQUIRED');
    if (!r.public_display_consent) codes.add('CONSENT_WITHDRAWN');
    if (r.review_changed) codes.add('SPONSOR_REVIEW_REQUIRED');
    if (
      r.sponsor_review_status === 'rejected' ||
      r.sponsor_feed_status === 'hidden'
    )
      codes.add('SOURCE_NOT_ELIGIBLE');
    if (!r.destination_eligible) codes.add('DESTINATION_CHANGED');
  }
  return {
    codes: [...codes].sort(),
    excludedSponsorIds: excludedSponsorIds.sort()
  };
}

export async function repairSources(
  db: Db,
  row: {
    batch_id: string | null;
    feed_id: PublicationFeedId;
    publication_format?: SponsorshipPublicationFormat;
  },
  locale?: PublicationLocale
): Promise<(Source & { name: string })[]> {
  const batch = (
    await db.query(
      `SELECT capacity,NOT EXISTS(SELECT 1 FROM publication_deliveries delivery
        WHERE delivery.batch_id=b.id AND delivery.status<>'cancelled'
          AND (${preparationModerationSubjectSql('publication_delivery', 'delivery.id')}) IS NOT TRUE) AS preparation_moderation_allowed
        FROM sponsor_publication_batches b WHERE id=$1`,
      [row.batch_id]
    )
  ).rows[0];
  if (!batch || !batch.preparation_moderation_allowed) return [];
  const [target, channel] = row.feed_id.split(':');
  const format = row.publication_format ?? 'collective_text';
  const existing = (
    await db.query(
      `SELECT d.id,d.contribution_id,d.title,d.body,d.disclosure_text,d.feed_target,d.channel,d.obligation_id,c.sponsor_company_name AS name,(${preparationModerationSql()}) AS preparation_moderation_allowed
       FROM sponsor_publication_drafts d JOIN fund_contributions c ON c.id=d.contribution_id
       WHERE d.batch_id=$1 AND ${preparationEligibilitySql('d', 'c', '$2', '$3')}
         AND ${preparationFormatSql()}=$4
       ORDER BY d.id`,
      [row.batch_id, target, channel, format]
    )
  ).rows as (Source & {
    name: string;
    preparation_moderation_allowed: boolean;
  })[];
  if (existing.some((source) => !source.preparation_moderation_allowed))
    return [];
  const candidates =
    format === 'collective_text' || format === 'individual_text'
      ? ((
          await db.query(
            `SELECT d.id,d.contribution_id,d.title,d.body,d.disclosure_text,d.feed_target,d.channel,d.obligation_id,c.sponsor_company_name AS name
       FROM sponsor_publication_drafts d JOIN fund_contributions c ON c.id=d.contribution_id
       WHERE ${preparationCandidateSql(locale)}
         AND ${preparationFormatSql()}=$4
       ORDER BY d.created_at,d.id LIMIT $3`,
            [target, channel, PREPARATION_SCAN_LIMIT, format]
          )
        ).rows as (Source & { name: string })[])
      : [];
  const selected = selectPublicationRecognitionSources({
    budget: editorialBudget(locale),
    existingSources: existing.map(recognitionSource),
    candidates: candidates.map(recognitionSource),
    capacity: publicationFormatCapability(channel!, format)
      .requiresSingleSponsor
      ? 1
      : batch.capacity
  });
  // A repair recipe must keep every eligible existing member intact. An invalid
  // retained base requires a source correction, not a proposal that cannot apply.
  if (selected.existingIssue) return [];
  const retained = new Set(selected.retained.map((source) => source.id));
  return [...existing, ...candidates].filter((source) =>
    retained.has(source.id)
  );
}

export async function sources(
  db: Db,
  batchId: string,
  feedId: PublicationFeedId,
  allowPending = false,
  lock = true
): Promise<Source[]> {
  const batch = (
    await db.query(
      `SELECT * FROM sponsor_publication_batches WHERE id=$1${lock ? ' FOR UPDATE' : ''}`,
      [batchId]
    )
  ).rows[0];
  assert(
    batch && ['open', 'scheduled'].includes(batch.status),
    'BATCH_UNAVAILABLE'
  );
  assert(
    !(
      await db.query(
        `SELECT 1 FROM social_publication_jobs WHERE batch_id=$1 AND status IN ('publishing','published','failed')`,
        [batchId]
      )
    ).rowCount,
    'LEGACY_DELIVERY_EXISTS'
  );
  const all = (
    await db.query(
      `SELECT d.id,d.contribution_id,d.title,d.body,d.disclosure_text,d.feed_target,d.channel,d.obligation_id,d.status,c.sponsor_feed_status,c.public_display_consent,c.sponsor_review_status,c.status AS payment_status,
        ${preparationFormatSql()} AS publication_format,${preparationMinimumParticipantsSql()} AS minimum_participants,
        ${publicationDraftNeedsApprovedDossierSql()} AS requires_approved_dossier,
        (${eligibleDestination('c', 'd.feed_target', 'd.channel')}) AS destination_eligible FROM sponsor_publication_drafts d JOIN fund_contributions c ON c.id=d.contribution_id WHERE d.batch_id=$1 ORDER BY d.id${lock ? ' FOR UPDATE OF d,c' : ''}`,
      [batchId]
    )
  ).rows;
  assert(all.length > 0 && all.length <= batch.capacity, 'EMPTY_BATCH');
  const format =
    batch.publication_format ?? all[0]?.publication_format ?? 'collective_text';
  const capability = publicationFormatCapability(feedId.split(':')[1]!, format);
  assert(
    all.every((source) => (source.publication_format ?? format) === format),
    'FORMAT_COMMITMENT_MISMATCH'
  );
  assert(
    !capability.requiresSingleSponsor || all.length === 1,
    format === 'individual_portrait'
      ? 'PORTRAIT_REQUIRES_ONE_SPONSOR'
      : 'INDIVIDUAL_REQUIRES_ONE_SPONSOR'
  );
  const minimumParticipants = Math.max(
    capability.multiImage ? 2 : 1,
    ...all.map((source) => source.minimum_participants ?? 1)
  );
  assert(
    new Set(all.map((source) => source.contribution_id)).size >=
      minimumParticipants ||
      (minimumParticipants === 2 &&
        format === 'collective_text' &&
        all.length === 1 &&
        (await soloAuthorized(db, batchId, all[0].obligation_id, feedId))),
    capability.multiImage
      ? 'COLLECTION_REQUIRES_MULTIPLE_SPONSORS'
      : 'COLLECTIVE_REQUIRES_MULTIPLE_SPONSORS'
  );
  assert(
    all.every(
      (d) =>
        `${d.feed_target}:${d.channel}` === feedId &&
        ['draft', 'approved', 'scheduled'].includes(d.status) &&
        d.public_display_consent &&
        (d.sponsor_review_status === 'approved' ||
          (allowPending &&
            !d.requires_approved_dossier &&
            d.sponsor_review_status === 'pending_review')) &&
        d.destination_eligible &&
        d.payment_status === 'paid' &&
        d.sponsor_feed_status !== 'hidden'
    ),
    'SOURCE_NOT_ELIGIBLE'
  );
  return all.map(
    ({
      id,
      contribution_id,
      title,
      body,
      disclosure_text,
      feed_target,
      channel,
      obligation_id
    }) => ({
      id,
      contribution_id,
      title,
      body,
      disclosure_text,
      feed_target,
      channel,
      ...(obligation_id ? { obligation_id } : {})
    })
  );
}
