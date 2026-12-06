import { createHash } from 'node:crypto';

import type {
  ModerationDecisionInput,
  SponsorMediaAsset,
  SponsorMediaReviewStatus
} from '@openg7/funding-core';
import type { Pool, PoolClient } from 'pg';

import {
  normalizeSponsorMediaUsage,
  normalizeSponsorMediaTermsAcceptance
} from '../../../../packages/funding-core/src/index.js';
import { insertAdminAuditLog } from '../fund-admin-audit.repository.js';
import { withPostgresTransaction } from '../postgres-transaction.js';
import {
  approveModeratedSubject,
  auditModeratedMutation,
  recordAdverseModeration,
  withModerationTransaction
} from '../moderation-legacy.js';
import { ModerationError } from '../moderation/policy.js';
import {
  isValidUuid,
  SPONSOR_MEDIA_ALT_TEXT_MAX_LENGTH
} from '../business-helpers/request-validation.js';
import { lockModerationDependencies } from '../moderation/content.js';

import type {
  CreateSponsorMediaAssetInput,
  CreateSponsorMediaAssetResult,
  SponsorMediaAssetRow,
  SponsorMediaMutationResult,
  SponsorMediaStorageRecord
} from './persistence-contracts.js';
import { SponsorMediaPersistenceError } from './persistence-error.js';
import { recordSponsorMediaTermsAcceptance } from './terms-acceptance.js';
import {
  editableContribution,
  mapAsset,
  mapStorageRecord
} from './persistence-mappers.js';
import {
  getAssetForUpdate,
  selectAssetColumns
} from './persistence-queries.js';

const createMediaTransaction = async (
  pool: Pool,
  operation: (client: PoolClient) => Promise<CreateSponsorMediaAssetResult>
): Promise<CreateSponsorMediaAssetResult> => {
  let rollbackConfirmed = false;
  try {
    return await withPostgresTransaction(pool, operation, {
      shouldCommit: (result) => result.status === 'created',
      preserveOriginalError: true,
      onRollbackConfirmed: () => {
        rollbackConfirmed = true;
      }
    });
  } catch (cause) {
    throw new SponsorMediaPersistenceError(cause, rollbackConfirmed);
  }
};

export const createSponsorMediaAsset = async (
  pool: Pool | null,
  input: CreateSponsorMediaAssetInput
): Promise<CreateSponsorMediaAssetResult> => {
  if (!pool) {
    return { status: 'contribution_not_found' };
  }
  if (input.termsAcceptance || input.auditActor === 'sponsor-followup') {
    try {
      normalizeSponsorMediaTermsAcceptance(input.termsAcceptance);
      if (
        input.uploadedBy !== 'sponsor' ||
        input.auditActor !== 'sponsor-followup' ||
        normalizeSponsorMediaUsage(input.usage).state !== 'confirmed' ||
        !isValidUuid(input.requestId) ||
        !/^[a-f0-9]{64}$/.test(input.originalChecksumSha256 ?? '')
      )
        throw new Error('INVALID_MEDIA_TERMS_ACCEPTANCE');
    } catch (error) {
      throw new ModerationError(
        error instanceof Error
          ? error.message
          : 'INVALID_MEDIA_TERMS_ACCEPTANCE',
        400
      );
    }
  }
  if (input.requestId !== undefined || input.requestFingerprint !== undefined) {
    if (
      !isValidUuid(input.requestId) ||
      !/^[a-f0-9]{64}$/.test(input.requestFingerprint ?? '')
    )
      throw new ModerationError('INVALID_MEDIA_UPLOAD_REQUEST', 400);
  }
  return createMediaTransaction(pool, async (client) => {
    const contribution = await client.query<{
      readonly id: string;
      status: string;
      sponsor_review_status: string | null;
      sponsor_logo_url: string | null;
    }>(
      `SELECT id, status, sponsor_review_status, sponsor_logo_url
       FROM fund_contributions
       WHERE id = $1::uuid
         AND contribution_type = 'sponsorship_interest'
         AND status IN ('paid', 'refunded', 'disputed')
       FOR UPDATE`,
      [input.contributionId]
    );
    if (!contribution.rows[0]) {
      return { status: 'contribution_not_found' };
    }
    if (input.requestId) {
      const recorded = (
        await client.query<{
          actor: string;
          payload_fingerprint: string;
          result: { uploaded?: boolean; asset?: SponsorMediaAsset };
        }>(
          'SELECT actor,payload_fingerprint,result FROM sponsor_media_workspace_commands WHERE contribution_id=$1::uuid AND request_id=$2::uuid',
          [input.contributionId, input.requestId]
        )
      ).rows[0];
      if (recorded) {
        if (
          recorded.actor !== input.auditActor ||
          recorded.payload_fingerprint !== input.requestFingerprint ||
          recorded.result.uploaded !== true ||
          !recorded.result.asset ||
          recorded.result.asset.contributionId !== input.contributionId
        )
          throw new ModerationError('MEDIA_REQUEST_CONFLICT', 409);
        return {
          status: 'created',
          asset: recorded.result.asset,
          replaced: null
        };
      }
    }
    if (
      input.uploadedBy === 'sponsor' &&
      !editableContribution(contribution.rows[0])
    ) {
      return { status: 'not_editable' };
    }

    let replaced: SponsorMediaStorageRecord | null = null;
    if (input.fillOnly) {
      // The dossier lock serializes native uploads too. Never replace a human's logo
      // or add fixture photos once the user has supplied their own supporting images.
      const occupied = await client.query<{ id: string }>(
        `SELECT asset.id FROM sponsor_media_assets asset WHERE asset.contribution_id=$1::uuid AND asset.kind=$2 AND asset.deleted_at IS NULL
         AND ($2='logo' OR asset.original_filename=$3 OR NOT EXISTS (
           SELECT 1 FROM admin_audit_log audit WHERE audit.entity_type='sponsor_media_asset' AND audit.entity_id=asset.id::text
             AND audit.action='sponsorship.media.upload' AND audit.metadata @> '{"sandboxFixture":true}'::jsonb
         )) LIMIT 1`,
        [input.contributionId, input.kind, input.originalFilename]
      );
      if (
        occupied.rows.length ||
        (input.kind === 'logo' && contribution.rows[0].sponsor_logo_url?.trim())
      )
        return { status: 'fixture_media_present' };
    }
    if (input.kind === 'logo') {
      const existing = await client.query<SponsorMediaAssetRow>(
        `SELECT ${selectAssetColumns}
         FROM sponsor_media_assets
         WHERE contribution_id = $1::uuid
           AND kind = 'logo'
           AND deleted_at IS NULL
         FOR UPDATE`,
        [input.contributionId]
      );
      if (existing.rows[0]?.review_status === 'approved') {
        return { status: 'logo_locked' };
      }
      if (existing.rows[0]) {
        replaced = mapStorageRecord(existing.rows[0]);
        await client.query(
          `UPDATE sponsor_media_assets
           SET deleted_at = NOW(), updated_at = NOW()
           WHERE id = $1::uuid`,
          [existing.rows[0].id]
        );
      }
    } else {
      const count = await client.query<{ readonly count: string }>(
        `SELECT COUNT(*)::text AS count
         FROM sponsor_media_assets
         WHERE contribution_id = $1::uuid
           AND kind = 'supporting_image'
           AND deleted_at IS NULL`,
        [input.contributionId]
      );
      if (Number(count.rows[0]?.count ?? 0) >= input.maxSupportingImages) {
        return { status: 'supporting_image_limit_reached' };
      }
    }

    const sortOrderResult = await client.query<{
      readonly next_order: number;
    }>(
      `SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_order
       FROM sponsor_media_assets
       WHERE contribution_id = $1::uuid
         AND kind = $2
         AND deleted_at IS NULL`,
      [input.contributionId, input.kind]
    );
    const sortOrder =
      input.kind === 'logo' ? 0 : (sortOrderResult.rows[0]?.next_order ?? 0);
    const inserted = await client.query<SponsorMediaAssetRow>(
      `INSERT INTO sponsor_media_assets (
         id, contribution_id, kind, uploaded_by, original_filename,
         original_mime_type, original_size_bytes, original_storage_key,
         processed_size_bytes, processed_storage_key, checksum_sha256,
         width, height, alt_text, sort_order, usage_rights, original_checksum_sha256
       ) VALUES (
         $1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8,
         $9, $10, $11, $12, $13, $14, $15, $16::jsonb, $17
       )
       RETURNING ${selectAssetColumns}`,
      [
        input.id,
        input.contributionId,
        input.kind,
        input.uploadedBy,
        input.originalFilename,
        input.originalMimeType,
        input.originalSizeBytes,
        input.originalStorageKey,
        input.processedSizeBytes,
        input.processedStorageKey,
        input.checksumSha256,
        input.width,
        input.height,
        input.altText,
        sortOrder,
        JSON.stringify(normalizeSponsorMediaUsage(input.usage)),
        input.originalChecksumSha256 ?? null
      ]
    );
    // A private asset is reviewed and selected independently of the dossier text.
    // Uploading it does not change that text or its existing authorization.
    const audited = await insertAdminAuditLog(client, {
      actor: input.auditActor,
      action: 'sponsorship.media.upload',
      entityType: 'sponsor_media_asset',
      entityId: input.id,
      summary:
        'Sponsor media uploaded privately; no review or publication authorized.',
      metadata: {
        contributionId: input.contributionId,
        kind: input.kind,
        mimeType: input.originalMimeType,
        sizeBytes: input.originalSizeBytes,
        storageDriver: input.storageDriver,
        ...(input.fillOnly ? { sandboxFixture: true } : {}),
        ...(input.fillOnly &&
        normalizeSponsorMediaUsage(input.usage).state === 'confirmed'
          ? { syntheticUsage: true }
          : {}),
        ...(input.requestId ? { requestId: input.requestId } : {}),
        ...(replaced ? { replacedAssetId: replaced.id } : {})
      }
    });
    if (!audited) {
      throw new Error('Sponsor media upload audit is unavailable.');
    }
    const usage = normalizeSponsorMediaUsage(input.usage);
    const usageRequestId = input.requestId ?? input.id;
    const usageAcceptance = input.termsAcceptance
      ? await recordSponsorMediaTermsAcceptance(client, {
          assetId: input.id,
          contributionId: input.contributionId,
          requestId: usageRequestId,
          termsAcceptance: input.termsAcceptance,
          usage,
          originalChecksumSha256: input.originalChecksumSha256!,
          processedChecksumSha256: input.checksumSha256
        })
      : undefined;
    const asset = {
      ...mapAsset(inserted.rows[0]!),
      ...(usageAcceptance ? { usageAcceptance } : {})
    };
    if (usage.state === 'confirmed') {
      const captured = {
        assetId: input.id,
        usage,
        source: 'upload',
        checksumSha256: input.checksumSha256
      };
      await client.query(
        `INSERT INTO sponsor_media_usage_commands(contribution_id,request_id,operation,payload_fingerprint,result)
        VALUES($1,$2,'usage',$3,$4::jsonb)`,
        [
          input.contributionId,
          usageRequestId,
          createHash('sha256').update(JSON.stringify(captured)).digest('hex'),
          JSON.stringify({ updated: true, asset })
        ]
      );
      await client.query(
        `INSERT INTO sponsor_media_usage_history(asset_id,contribution_id,request_id,usage_rights,evidence_reference,actor,terms_acceptance_id)
        VALUES($1,$2,$3,$4::jsonb,NULL,$5,$6)`,
        [
          input.id,
          input.contributionId,
          usageRequestId,
          JSON.stringify(usage),
          input.auditActor,
          usageAcceptance?.id ?? null
        ]
      );
    }
    if (input.requestId) {
      await client.query(
        'INSERT INTO sponsor_media_workspace_commands(contribution_id,request_id,payload_fingerprint,result,actor) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5)',
        [
          input.contributionId,
          input.requestId,
          input.requestFingerprint,
          JSON.stringify({
            uploaded: true,
            asset
          }),
          input.auditActor
        ]
      );
    }
    return {
      status: 'created',
      asset,
      replaced
    };
  });
};

export const deleteSponsorMediaAsset = async (
  pool: Pool | null,
  input: {
    readonly assetId: string;
    readonly contributionId?: string;
    readonly expectedVersion: string;
    readonly allowApproved: boolean;
  }
): Promise<SponsorMediaMutationResult> => {
  if (!pool) {
    return { status: 'not_found', asset: null };
  }
  return withPostgresTransaction<SponsorMediaMutationResult>(
    pool,
    async (client) => {
      if (input.contributionId) {
        // Lock the dossier before the asset, as uploads do, and recheck a concurrent refusal.
        const contribution = await client.query<{
          status: string;
          sponsor_review_status: string | null;
        }>(
          `SELECT status, sponsor_review_status FROM fund_contributions
         WHERE id = $1::uuid AND contribution_type = 'sponsorship_interest' FOR UPDATE`,
          [input.contributionId]
        );
        if (
          !contribution.rows[0] ||
          !editableContribution(contribution.rows[0])
        ) {
          return { status: 'not_editable', asset: null };
        }
      }
      const row = await getAssetForUpdate(client, input.assetId);
      if (
        !row ||
        (input.contributionId && row.contribution_id !== input.contributionId)
      ) {
        return { status: 'not_found', asset: null };
      }
      const asset = mapStorageRecord(row);
      if (!input.allowApproved && row.review_status === 'approved') {
        return { status: 'approved_locked', asset };
      }
      if (row.version !== input.expectedVersion) {
        return { status: 'conflict', asset };
      }
      await client.query(
        `UPDATE sponsor_media_assets
       SET deleted_at = NOW(), updated_at = NOW()
       WHERE id = $1::uuid`,
        [input.assetId]
      );
      return { status: 'updated', asset };
    },
    {
      shouldCommit: (result) => result.status === 'updated',
      preserveOriginalError: true
    }
  );
};

export const reviewSponsorMediaAsset = async (
  pool: Pool | null,
  input: {
    readonly assetId: string;
    readonly expectedVersion: string;
    readonly reviewStatus: Exclude<SponsorMediaReviewStatus, 'pending_review'>;
    readonly altText: string | null;
    readonly publicStorageKey: string | null;
    readonly publicUrl: string | null;
    readonly reviewedBy: string;
    readonly confirmation?: string;
    readonly moderationDecision?: ModerationDecisionInput;
    readonly usageRestrictionsConfirmed?: true;
  }
): Promise<SponsorMediaMutationResult> => {
  if (!pool) {
    return { status: 'not_found', asset: null };
  }
  return withPostgresTransaction(
    pool,
    async (db) => {
      if (input.reviewStatus === 'rejected')
        await lockModerationDependencies(db, {
          type: 'media',
          id: input.assetId
        });
      const current = await getAssetForUpdate(db, input.assetId);
      if (!current) return { status: 'not_found', asset: null } as const;
      if (current.version !== input.expectedVersion)
        return {
          status: 'conflict',
          asset: mapStorageRecord(current)
        } as const;
      if (
        (input.confirmation ?? input.moderationDecision?.confirmation) !==
        input.assetId
      )
        throw new ModerationError('CONFIRMATION_REQUIRED', 400);
      const subject = { type: 'media', id: input.assetId } as const;
      if (input.reviewStatus === 'rejected') {
        await recordAdverseModeration(
          db,
          subject,
          input.reviewedBy,
          input.moderationDecision,
          ['N3']
        );
        const reviewed = await getAssetForUpdate(db, input.assetId);
        return {
          status: 'updated',
          asset: reviewed ? mapStorageRecord(reviewed) : null
        } as const;
      }
      if ((current.alt_text?.trim() || null) !== input.altText)
        throw new ModerationError('MODERATION_CONTENT_CHANGED');
      const usage = normalizeSponsorMediaUsage(current.usage_rights);
      if (usage.state !== 'confirmed')
        throw new ModerationError(
          usage.state === 'withdrawn'
            ? 'MEDIA_USAGE_WITHDRAWN'
            : 'MEDIA_USAGE_CONFIRMATION_REQUIRED'
        );
      if (
        usage.restrictions &&
        !current.usage_restrictions_reviewed &&
        input.usageRestrictionsConfirmed !== true
      )
        throw new ModerationError('MEDIA_RESTRICTIONS_REVIEW_REQUIRED');
      if (usage.restrictions && input.usageRestrictionsConfirmed === true) {
        const audited = await insertAdminAuditLog(db, {
          actor: input.reviewedBy,
          action: 'sponsorship.media.restrictions-reviewed',
          entityType: 'sponsor_media_asset',
          entityId: input.assetId,
          summary: 'Exact image usage restrictions explicitly reviewed.',
          metadata: { version: input.expectedVersion }
        });
        if (!audited)
          throw new ModerationError('MEDIA_USAGE_AUDIT_UNAVAILABLE', 503);
      }
      await approveModeratedSubject(
        db,
        subject,
        input.reviewedBy,
        input.moderationDecision
      );
      const result = await db.query<SponsorMediaAssetRow>(
        `UPDATE sponsor_media_assets
     SET review_status = $2,
         alt_text = $3,
         public_storage_key = $4,
         public_url = $5,
         reviewed_at = NOW(),
         reviewed_by = $6,
         usage_restrictions_reviewed = $8,
         updated_at = NOW()
     WHERE id = $1::uuid
       AND deleted_at IS NULL
       AND updated_at::text = $7
     RETURNING ${selectAssetColumns}`,
        [
          input.assetId,
          input.reviewStatus,
          input.altText,
          input.publicStorageKey,
          input.publicUrl,
          input.reviewedBy,
          input.expectedVersion,
          !usage.restrictions ||
            input.usageRestrictionsConfirmed === true ||
            current.usage_restrictions_reviewed === true
        ]
      );
      if (result.rows[0]) {
        await auditModeratedMutation(
          db,
          subject,
          input.reviewedBy,
          'sponsorship.media.approved'
        );
        return {
          status: 'updated',
          asset: mapStorageRecord({
            ...result.rows[0],
            usage_rights: current.usage_rights
          })
        };
      }
      return { status: 'conflict', asset: mapStorageRecord(current) } as const;
    },
    { shouldCommit: (result) => result.status === 'updated' }
  );
};

/** Prepare an edited public caption before a separate review of its exact content. */
export const updateSponsorMediaMetadata = async (
  pool: Pool | PoolClient | null,
  input: {
    readonly assetId: string;
    readonly expectedVersion: string;
    readonly confirmation: string;
    readonly altText: string | null;
    readonly actor: string;
  }
): Promise<SponsorMediaMutationResult> => {
  if (!pool) return { status: 'not_found', asset: null };
  if (input.confirmation !== input.assetId)
    throw new ModerationError('CONFIRMATION_REQUIRED', 400);
  if (
    input.altText != null &&
    (typeof input.altText !== 'string' ||
      input.altText.length > SPONSOR_MEDIA_ALT_TEXT_MAX_LENGTH)
  )
    throw new ModerationError('INVALID_MEDIA_METADATA', 400);
  return withModerationTransaction(
    pool,
    async (db) => {
      await lockModerationDependencies(db, {
        type: 'media',
        id: input.assetId
      });
      const current = await getAssetForUpdate(db, input.assetId);
      if (!current) return { status: 'not_found', asset: null } as const;
      if (current.version !== input.expectedVersion)
        return {
          status: 'conflict',
          asset: mapStorageRecord(current)
        } as const;
      const altText = input.altText?.trim() || null;
      if ((current.alt_text?.trim() || null) === altText)
        return { status: 'updated', asset: mapStorageRecord(current) } as const;
      const result = await db.query<SponsorMediaAssetRow>(
        `UPDATE sponsor_media_assets SET alt_text=$2,review_status='pending_review',public_url=NULL,reviewed_at=NULL,reviewed_by=NULL,updated_at=NOW() WHERE id=$1 RETURNING ${selectAssetColumns}`,
        [input.assetId, altText]
      );
      const audited = await insertAdminAuditLog(db, {
        actor: input.actor,
        action: 'sponsorship.media.metadata',
        entityType: 'sponsor_media_asset',
        entityId: input.assetId,
        summary: 'Sponsor media caption changed and requires a new review.',
        metadata: { contributionId: current.contribution_id }
      });
      if (!audited)
        throw new Error('Sponsor media metadata audit is unavailable.');
      return {
        status: 'updated',
        asset: mapStorageRecord(result.rows[0]!)
      } as const;
    },
    (result) => result.status === 'updated'
  );
};
