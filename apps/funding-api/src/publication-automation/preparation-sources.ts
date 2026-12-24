import {
  type PublicationLocale,
  publicationLane,
  publicationLaneFormats,
  type PublicationLane,
  PUBLICATION_RECOGNITION_POLICY_VERSION,
  type PublicationRecognitionSource
} from '../../../../packages/funding-core/src/index.js';
import { moderationApprovedSql } from '../moderation/policy.js';
import {
  publicationDraftFormatSql,
  publicationDraftMinimumParticipantsSql,
  publicationDraftNeedsApprovedDossierSql
} from '../fund-publication-draft-obligations.persistence.js';
import { publicationSourceUncertainSql } from '../fund-publication-draft-retirement.persistence.js';

import { audit } from './context.js';
import { digest } from './policy.js';
import { editorialBudget, sandboxSignatures } from './sandbox-publication.js';
import type { Db, Source } from './sources.js';

// Routing cannot create a commercial promise. Only a recorded, open obligation qualifies.
export const eligibleDestination = (
  alias: string,
  target: string,
  channel: string
) =>
  `EXISTS(SELECT 1 FROM sponsorship_obligations destination_obligation
    JOIN sponsorship_commitments destination_commitment ON destination_commitment.id=destination_obligation.commitment_id
    WHERE destination_obligation.contribution_id=${alias}.id AND destination_commitment.state='active'
      AND destination_obligation.state IN ('pending','blocked')
      AND destination_obligation.target=${target} AND destination_obligation.channel=${channel})`;

/** Bound work per preparation, independently of the number of recurrences. */
export const PREPARATION_SCAN_LIMIT = 400;

export interface PreparationSource extends Source {
  calendar_required?: boolean;
  calendar_basis?: string | null;
  calendar_source_basis?:
    import('../preflight/calendar-basis.js').CalendarSourceBasis | null;
  calendar_at?: Date | null;
  calendar_batch_id?: string | null;
  name: string | null;
  source_fingerprint_material: string;
  render_budget: number;
  publication_format: import('@openg7/funding-core').SponsorshipPublicationFormat;
  minimum_participants: number;
}

/** The recorded format governs grouping; legacy drafts retain their recorded agreement. */
export const preparationFormatSql = publicationDraftFormatSql;
export const preparationMinimumParticipantsSql =
  publicationDraftMinimumParticipantsSql;

export const recognitionSource = (
  source: Source & { name: string | null }
): PublicationRecognitionSource => ({
  id: source.id,
  contributionId: source.contribution_id,
  name: source.name ?? '',
  title: source.title,
  body: source.body,
  disclosureText: source.disclosure_text
});

/**
 * PostgreSQL supplies the exact UTF-8 hash material used by Node. JSON preserves
 * nulls, field boundaries and raw Unicode; any authoritative text correction
 * invalidates a prior negative result, even when its normalized rendering agrees.
 * Aliases are internal constants, never request input.
 */
export const preparationFingerprintSql = (
  locale?: PublicationLocale,
  draft = 'd',
  contribution = 'c'
) => {
  // Even unsigned renders get a distinct scope from legacy diagnostics
  // which always recorded 2900, including for rejected trial copy.
  const scope = digest(
    JSON.stringify(locale ? [locale, sandboxSignatures[locale]] : [])
  );
  return `jsonb_build_array('${PUBLICATION_RECOGNITION_POLICY_VERSION}',${editorialBudget(locale)},'${scope}',${draft}.id::text,${draft}.contribution_id::text,${contribution}.sponsor_company_name,${draft}.title,${draft}.body,${draft}.disclosure_text,${draft}.feed_target,${draft}.channel)::text`;
};

export const preparationEligibilitySql = (
  draft = 'd',
  contribution = 'c',
  target = '$1',
  channel = '$2'
) =>
  `${draft}.feed_target=${target} AND ${draft}.channel=${channel}
   AND ${draft}.status IN ('draft','approved','scheduled')
   AND ${contribution}.status='paid' AND ${contribution}.public_display_consent IS TRUE
   AND ${contribution}.sponsor_review_status IN ('pending_review','approved')
   AND (${contribution}.sponsor_review_status='approved' OR NOT ${publicationDraftNeedsApprovedDossierSql(draft)})
   AND ${eligibleDestination(contribution, target, channel)}
   AND ${contribution}.sponsor_feed_status<>'hidden'
   AND NOT ${publicationSourceUncertainSql(`${contribution}.id`, `${draft}.channel`)}
   AND (${draft}.obligation_id IS NULL OR EXISTS(SELECT 1 FROM sponsorship_obligations own_passage
     WHERE own_passage.id=${draft}.obligation_id AND own_passage.state IN ('pending','blocked')
       AND own_passage.target=${target} AND own_passage.channel=${channel}))`;

/** Private preparation accepts never-reviewed content, without granting N0. */
export const preparationModerationSubjectSql = (
  subjectType: 'sponsorship' | 'publication_draft' | 'publication_delivery',
  subjectId: string
) =>
  `(NOT EXISTS(SELECT 1 FROM moderation_cases preparation_review
      WHERE preparation_review.subject_type='${subjectType}'
        AND preparation_review.subject_id=${subjectId}
        AND preparation_review.current_decision_id IS NOT NULL)
    OR ${moderationApprovedSql(subjectType, subjectId)})`;

export const preparationModerationSql = (draft = 'd', contribution = 'c') =>
  `${preparationModerationSubjectSql('sponsorship', `${contribution}.id`)}
   AND ${preparationModerationSubjectSql('publication_draft', `${draft}.id`)}`;

export const currentBlockedSourceSql = (
  locale?: PublicationLocale,
  draft = 'd',
  contribution = 'c'
) =>
  `EXISTS (SELECT 1 FROM admin_audit_log diagnostic
    WHERE diagnostic.entity_type='sponsor_publication_draft'
      AND diagnostic.entity_id=${draft}.id::text
      AND diagnostic.action='publication_automation.source_render_blocked'
      AND diagnostic.metadata->>'reason' IN ('SOURCE_TEXT_TOO_LONG','SOURCE_CONTENT_MISSING')
      AND diagnostic.metadata->>'fingerprint'=encode(digest(${preparationFingerprintSql(locale, draft, contribution)},'sha256'),'hex'))`;

/** Only new recruits share this scope; existing members keep their own guards. */
export const preparationCandidateSql = (
  locale?: PublicationLocale,
  draft = 'd',
  contribution = 'c',
  target = '$1',
  channel = '$2'
) =>
  `${draft}.batch_id IS NULL AND ${draft}.slot_id IS NULL
   AND ${draft}.status IN ('draft','approved')
   AND ${preparationEligibilitySql(draft, contribution, target, channel)}
   AND ${preparationModerationSql(draft, contribution)}
   AND NOT ${currentBlockedSourceSql(locale, draft, contribution)}`;

export async function preparationCandidates(
  db: Db,
  target: string,
  channel: string,
  limit: number,
  locale?: PublicationLocale
): Promise<PreparationSource[]> {
  if (limit <= 0) return [];
  const read = async (
    size: number,
    lane?: PublicationLane,
    seen: string[] = []
  ) =>
    (
      await db.query<PreparationSource>(
        `SELECT d.*,calendar_job.requires_confirmation AS calendar_required,calendar_job.basis_digest AS calendar_basis,calendar_slot.source_basis AS calendar_source_basis,calendar_slot.starts_at AS calendar_at,calendar_slot.batch_id AS calendar_batch_id,c.sponsor_company_name AS name,${preparationFingerprintSql(locale)} AS source_fingerprint_material,${editorialBudget(locale)} AS render_budget,${preparationFormatSql()} AS publication_format,${preparationMinimumParticipantsSql()} AS minimum_participants
       FROM sponsor_publication_drafts d JOIN fund_contributions c ON c.id=d.contribution_id
       LEFT JOIN LATERAL(SELECT j.* FROM calendar_ai_jobs j WHERE j.contribution_id=d.contribution_id AND j.requires_confirmation
         ORDER BY j.created_at DESC,j.id LIMIT 1) calendar_job ON TRUE
       LEFT JOIN LATERAL(SELECT s.starts_at,r.batch_id,j.source_basis FROM calendar_ai_reservations r JOIN calendar_ai_jobs j ON j.id=r.job_id
         JOIN publication_slots s ON s.id=r.slot_id JOIN sponsor_publication_batches b ON b.id=r.batch_id AND b.slot_id=s.id
         WHERE r.obligation_id=d.obligation_id AND r.tenant_id=calendar_job.tenant_id AND s.status='open' AND b.status='open'
         ORDER BY r.created_at DESC LIMIT 1) calendar_slot ON TRUE
       WHERE ${preparationCandidateSql(locale)}
         ${lane ? 'AND ' + preparationFormatSql() + '=ANY($4::text[]) AND d.id<>ALL($5::uuid[])' : ''}
       ORDER BY d.created_at,d.id LIMIT $3 FOR UPDATE OF d SKIP LOCKED`,
        lane
          ? [target, channel, size, publicationLaneFormats[lane], seen]
          : [target, channel, size]
      )
    ).rows;
  // Preserve FIFO until the scan fills. Give either lane up to half the
  // window, leaving unused capacity to the other lane. Never move reservations.
  const first = await read(limit);
  if (first.length < limit) return first;
  const individual = first.filter(
    (row) => publicationLane(row.publication_format) === 'individual'
  ).length;
  const minority = individual < limit / 2 ? 'individual' : 'collective';
  const minorityCount = Math.min(individual, limit - individual);
  const missing = Math.floor(limit / 2) - minorityCount;
  if (!missing) return first;
  const extra = await read(
    missing,
    minority,
    first.map((row) => row.id)
  );
  if (!extra.length) return first;
  let remaining = limit - extra.length - minorityCount;
  const retained = first.filter((row) => {
    if (publicationLane(row.publication_format) === minority) return true;
    if (!remaining) return false;
    remaining--;
    return true;
  });
  return retained.concat(extra);
}

/** Transactional, append-only diagnosis. Never records collective or date limits. */
export async function recordBlockedSource(
  db: Db,
  actor: string,
  source: PreparationSource,
  renderedLength: number,
  reason: 'SOURCE_TEXT_TOO_LONG' | 'SOURCE_CONTENT_MISSING'
): Promise<void> {
  await audit(
    db,
    actor,
    'source_render_blocked',
    source.id,
    {
      fingerprint: digest(source.source_fingerprint_material),
      policyVersion: PUBLICATION_RECOGNITION_POLICY_VERSION,
      budget: source.render_budget,
      renderedLength,
      reason
    },
    'sponsor_publication_draft'
  );
}
