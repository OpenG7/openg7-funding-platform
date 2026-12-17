import type { IncomingMessage, ServerResponse } from 'node:http';

import type {
  AdminSponsorMediaDeleteRequest,
  AdminSponsorMediaReviewRequest,
  AdminSponsorMediaReviewResult,
  AdminSponsorMediaMetadataRequest,
  SponsorMediaAsset,
  SponsorMediaDeleteResult,
  SponsorshipMediaResponse
} from '@openg7/funding-core';

import type { AdminAuditLogInput } from './fund-admin.repository.js';
import { createRouteMatcher } from './http-routing.js';
import { ModerationError } from './moderation/policy.js';
import type { createHttpTransport } from './http-transport.js';
import { sponsorMediaThumbnail } from './sponsor-media-thumbnail.js';
import type {
  deleteSponsorMediaAsset as DeleteSponsorMediaAsset,
  reviewSponsorMediaAsset as ReviewSponsorMediaAsset,
  updateSponsorMediaMetadata as UpdateSponsorMediaMetadata,
  SponsorMediaMutationResult,
  SponsorMediaStorageRecord
} from './sponsor-media.repository.js';
import type { SponsorMediaStorage } from './sponsor-media-storage.js';

type ApiRequest = IncomingMessage;
type ApiResponse = ServerResponse<IncomingMessage>;
type LegacyPublicCopyCleanup =
  'not_required' | 'removed' | 'already_absent' | 'failed';

/** Bound admin media ports keep follow-up and public routes separate. */
export interface AdminSponsorshipMediaHttpDependencies {
  readonly getSponsorMediaPreference?: (
    contributionId: string
  ) => Promise<import('@openg7/funding-core').SponsorMediaPreference>;
  readonly publicBaseOrigin: string;
  readonly sponsorMediaMaxBytes: number;
  readonly sponsorMediaMaxSupportingImages: number;
  readonly SPONSOR_MEDIA_ALT_TEXT_MAX_LENGTH: number;
  readonly ensureAdminAccess: (
    request: ApiRequest,
    response: ApiResponse
  ) => boolean;
  readonly getAdminAuditActor: (request: ApiRequest) => string;
  readonly readBody: (request: ApiRequest, maxBytes: number) => Promise<string>;
  readonly writeJson: ReturnType<typeof createHttpTransport>['writeJson'];
  readonly writeBinary: ReturnType<typeof createHttpTransport>['writeBinary'];
  readonly isValidUuid: (value: unknown) => value is string;
  readonly isValidAdminExpectedVersion: (value: unknown) => value is string;
  readonly routeAssetId: (
    url: string | undefined,
    ...prefixes: readonly string[]
  ) => string | null;
  readonly listSponsorMediaAssets: (
    contributionId: string
  ) => Promise<readonly SponsorMediaAsset[]>;
  readonly getSponsorMediaStorageRecord: (
    assetId: string
  ) => Promise<SponsorMediaStorageRecord | null>;
  readonly reviewSponsorMediaAsset: (
    input: Parameters<typeof ReviewSponsorMediaAsset>[1]
  ) => Promise<SponsorMediaMutationResult>;
  readonly updateSponsorMediaMetadata: (
    input: Parameters<typeof UpdateSponsorMediaMetadata>[1]
  ) => Promise<SponsorMediaMutationResult>;
  readonly deleteSponsorMediaAsset: (
    input: Parameters<typeof DeleteSponsorMediaAsset>[1]
  ) => Promise<SponsorMediaMutationResult>;
  readonly sponsorMediaStorage: Pick<
    SponsorMediaStorage,
    'driver' | 'readPrivateObject' | 'deletePublicObject'
  >;
  readonly sponsorMediaPublicUrl: (assetId: string) => string;
  readonly deleteSponsorMediaObjects: (
    asset: SponsorMediaStorageRecord,
    options: { readonly includePublic: boolean }
  ) => Promise<void>;
  readonly writeSponsorMediaMutationFailure: (
    request: ApiRequest,
    response: ApiResponse,
    status: 'not_found' | 'conflict' | 'approved_locked' | 'not_editable'
  ) => void;
  readonly insertAdminAuditLog: (input: AdminAuditLogInput) => Promise<unknown>;
  readonly reportFailure: (message: string, error: unknown) => void;
}

/** Check API access before every owned preview or mutation. */
export const createAdminSponsorshipMediaHttpHandler = ({
  publicBaseOrigin,
  sponsorMediaMaxBytes,
  sponsorMediaMaxSupportingImages,
  SPONSOR_MEDIA_ALT_TEXT_MAX_LENGTH,
  ensureAdminAccess,
  getAdminAuditActor,
  getSponsorMediaPreference,
  readBody,
  writeJson,
  writeBinary,
  isValidUuid,
  isValidAdminExpectedVersion,
  routeAssetId,
  listSponsorMediaAssets,
  getSponsorMediaStorageRecord,
  reviewSponsorMediaAsset,
  updateSponsorMediaMetadata,
  deleteSponsorMediaAsset,
  sponsorMediaStorage,
  sponsorMediaPublicUrl,
  deleteSponsorMediaObjects,
  writeSponsorMediaMutationFailure,
  insertAdminAuditLog,
  reportFailure
}: AdminSponsorshipMediaHttpDependencies) => {
  const { routeMatches } = createRouteMatcher(publicBaseOrigin);
  const removeLegacyPublicCopy = async (
    asset: SponsorMediaStorageRecord
  ): Promise<LegacyPublicCopyCleanup> => {
    if (!asset.publicStorageKey) return 'not_required';
    try {
      return (await sponsorMediaStorage.deletePublicObject(
        asset.publicStorageKey
      ))
        ? 'removed'
        : 'already_absent';
    } catch {
      reportFailure('Legacy public sponsor media cleanup was incomplete.', {
        code: 'SPONSOR_MEDIA_PUBLIC_CLEANUP_INCOMPLETE'
      });
      return 'failed';
    }
  };

  return async (
    request: ApiRequest,
    response: ApiResponse
  ): Promise<boolean> => {
    if (
      request.method === 'GET' &&
      routeMatches(
        request.url,
        '/admin/sponsorships/media',
        '/api/admin/sponsorships/media'
      )
    ) {
      if (!ensureAdminAccess(request, response)) {
        return true;
      }
      const contributionId = new URL(
        request.url ?? '/',
        publicBaseOrigin
      ).searchParams.get('contributionId');
      if (!isValidUuid(contributionId)) {
        writeJson(request, response, 400, {
          error: 'Sponsor contribution id is invalid.'
        });
        return true;
      }
      try {
        const result: SponsorshipMediaResponse = {
          ...(getSponsorMediaPreference
            ? { preference: await getSponsorMediaPreference(contributionId) }
            : {}),
          assets: await listSponsorMediaAssets(contributionId),
          limits: {
            maxUploadBytes: sponsorMediaMaxBytes,
            maxSupportingImages: sponsorMediaMaxSupportingImages,
            acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp']
          }
        };
        writeJson(request, response, 200, result);
      } catch (error) {
        reportFailure('Failed to list sponsor media for admin.', error);
        writeJson(request, response, 502, {
          error: 'Sponsor media could not be loaded. Apply migration 017.'
        });
      }
      return true;
    }

    const adminMediaContentId =
      request.method === 'GET'
        ? routeAssetId(
            request.url,
            '/admin/sponsorships/media/content/',
            '/api/admin/sponsorships/media/content/'
          )
        : null;
    if (adminMediaContentId) {
      if (!ensureAdminAccess(request, response)) {
        return true;
      }
      const contentQuery = new URL(request.url ?? '/', publicBaseOrigin)
        .searchParams;
      const variant = contentQuery.get('variant');
      const expectedVersion = contentQuery.get('expectedVersion');
      if (expectedVersion !== null)
        response.setHeader('Cache-Control', 'private, no-store');
      if (
        expectedVersion !== null &&
        (!isValidAdminExpectedVersion(expectedVersion) ||
          expectedVersion.length > 128 ||
          /[\u0000-\u001f\u007f]/.test(expectedVersion) ||
          contentQuery.getAll('expectedVersion').length !== 1)
      ) {
        writeJson(request, response, 400, {
          code: 'INVALID_MEDIA_VERSION',
          error: 'Invalid media version.'
        });
        return true;
      }
      if (variant !== null && variant !== 'thumbnail') {
        writeJson(request, response, 400, {
          code: 'INVALID_MEDIA_VARIANT',
          error: 'Unknown media variant.'
        });
        return true;
      }
      try {
        const asset = await getSponsorMediaStorageRecord(adminMediaContentId);
        if (
          asset &&
          expectedVersion !== null &&
          (asset.version !== expectedVersion ||
            asset.id.toLowerCase() !== adminMediaContentId.toLowerCase())
        ) {
          writeJson(request, response, 409, {
            code: 'MEDIA_VERSION_CONFLICT',
            error: 'The media version has changed.'
          });
          return true;
        }
        const image = asset
          ? await sponsorMediaStorage.readPrivateObject(
              asset.processedStorageKey
            )
          : null;
        if (!asset || !image) {
          writeJson(request, response, 404, {
            error: 'Sponsor media was not found.'
          });
          return true;
        }
        const content =
          variant === 'thumbnail'
            ? await sponsorMediaThumbnail(image, asset.checksumSha256)
            : image;
        if (expectedVersion !== null) {
          const current =
            await getSponsorMediaStorageRecord(adminMediaContentId);
          if (
            !current ||
            current.id !== asset.id ||
            current.version !== expectedVersion ||
            current.contributionId !== asset.contributionId
          ) {
            writeJson(request, response, 409, {
              code: 'MEDIA_VERSION_CONFLICT',
              error: 'The media version has changed.'
            });
            return true;
          }
        }
        writeBinary(request, response, 200, content, 'image/webp', {
          'Cache-Control': 'private, no-store',
          ...(expectedVersion !== null
            ? {
                'X-OpenG7-Media-Version': expectedVersion,
                'Access-Control-Expose-Headers': 'X-OpenG7-Media-Version'
              }
            : {})
        });
      } catch (error) {
        reportFailure('Failed to load admin sponsor media preview.', error);
        writeJson(request, response, 404, {
          error: 'Sponsor media was not found.'
        });
      }
      return true;
    }

    if (
      request.method === 'POST' &&
      routeMatches(
        request.url,
        '/admin/sponsorships/media/metadata',
        '/api/admin/sponsorships/media/metadata'
      )
    ) {
      if (!ensureAdminAccess(request, response)) return true;
      let parsed: AdminSponsorMediaMetadataRequest;
      try {
        parsed = JSON.parse(
          await readBody(request, 32 * 1024)
        ) as AdminSponsorMediaMetadataRequest;
        if (
          !parsed ||
          !isValidUuid(parsed.assetId) ||
          !isValidAdminExpectedVersion(parsed.expectedVersion) ||
          parsed.confirmation !== parsed.assetId ||
          (parsed.altText !== null &&
            (typeof parsed.altText !== 'string' ||
              parsed.altText.length > SPONSOR_MEDIA_ALT_TEXT_MAX_LENGTH))
        )
          throw new Error('Invalid media metadata.');
      } catch {
        writeJson(request, response, 400, {
          code: 'INVALID_MEDIA_METADATA',
          error: 'Asset id, version, confirmation and caption are required.'
        });
        return true;
      }
      try {
        const result = await updateSponsorMediaMetadata({
          ...parsed,
          actor: getAdminAuditActor(request)
        });
        if (result.status !== 'updated' || !result.asset)
          writeSponsorMediaMutationFailure(
            request,
            response,
            result.status === 'conflict' ? 'conflict' : 'not_found'
          );
        else
          writeJson(request, response, 200, {
            updated: true,
            asset: result.asset
          });
      } catch (error) {
        if (error instanceof ModerationError)
          writeJson(request, response, error.status, {
            code: error.code,
            error: error.code
          });
        else {
          reportFailure('Failed to update sponsor media caption.', error);
          writeJson(request, response, 503, {
            code: 'MEDIA_METADATA_UNAVAILABLE',
            error: 'Sponsor media caption could not be saved.'
          });
        }
      }
      return true;
    }
    if (
      request.method === 'POST' &&
      routeMatches(
        request.url,
        '/admin/sponsorships/media/review',
        '/api/admin/sponsorships/media/review'
      )
    ) {
      if (!ensureAdminAccess(request, response)) {
        return true;
      }
      let parsed: AdminSponsorMediaReviewRequest;
      try {
        parsed = JSON.parse(
          await readBody(request, 32 * 1024)
        ) as AdminSponsorMediaReviewRequest;
      } catch {
        writeJson(request, response, 400, {
          error: 'Invalid sponsor media review request.'
        });
        return true;
      }
      const altText = parsed.altText?.trim() || null;
      const reviewStatus =
        parsed.reviewStatus === 'approved' || parsed.reviewStatus === 'rejected'
          ? parsed.reviewStatus
          : null;
      if (
        !isValidUuid(parsed.assetId) ||
        !isValidAdminExpectedVersion(parsed.expectedVersion) ||
        !reviewStatus ||
        (altText?.length ?? 0) > SPONSOR_MEDIA_ALT_TEXT_MAX_LENGTH ||
        (parsed.usageRestrictionsConfirmed !== undefined &&
          parsed.usageRestrictionsConfirmed !== true)
      ) {
        writeJson(request, response, 400, {
          error: 'Asset id, version, and review decision are required.'
        });
        return true;
      }

      try {
        const current = await getSponsorMediaStorageRecord(parsed.assetId);
        if (!current) {
          writeJson(request, response, 404, {
            error: 'Sponsor media was not found.'
          });
          return true;
        }

        const reviewed = await reviewSponsorMediaAsset({
          assetId: current.id,
          expectedVersion: parsed.expectedVersion,
          reviewStatus,
          altText,
          // Retain legacy public keys for separately authorized storage remediation.
          publicStorageKey: current.publicStorageKey,
          publicUrl:
            reviewStatus === 'approved'
              ? sponsorMediaPublicUrl(current.id)
              : null,
          reviewedBy: getAdminAuditActor(request),
          confirmation: parsed.confirmation,
          moderationDecision: parsed.moderationDecision,
          ...(parsed.usageRestrictionsConfirmed === true
            ? { usageRestrictionsConfirmed: true as const }
            : {})
        });

        if (reviewed.status !== 'updated' || !reviewed.asset) {
          writeSponsorMediaMutationFailure(
            request,
            response,
            reviewed.status === 'conflict'
              ? 'conflict'
              : reviewed.status === 'approved_locked'
                ? 'approved_locked'
                : 'not_found'
          );
          return true;
        }

        const legacyPublicCopyCleanup =
          reviewStatus === 'rejected'
            ? await removeLegacyPublicCopy(reviewed.asset)
            : 'not_required';

        if (reviewStatus === 'rejected')
          await insertAdminAuditLog({
            actor: getAdminAuditActor(request),
            action: `sponsorship.media.${reviewStatus}`,
            entityType: 'sponsor_media_asset',
            entityId: reviewed.asset.id,
            summary: `Sponsor media marked ${reviewStatus}.`,
            metadata: {
              contributionId: reviewed.asset.contributionId,
              kind: reviewed.asset.kind,
              storageDriver: sponsorMediaStorage.driver,
              ...(reviewStatus === 'rejected'
                ? { legacyPublicCopyCleanup }
                : {})
            }
          });
        const result: AdminSponsorMediaReviewResult = {
          updated: true,
          asset: reviewed.asset
        };
        if (legacyPublicCopyCleanup === 'failed') {
          writeJson(request, response, 502, {
            ...result,
            code: 'SPONSOR_MEDIA_PUBLIC_CLEANUP_INCOMPLETE',
            error:
              'The media review was saved, but the legacy public copy could not be removed.'
          });
        } else writeJson(request, response, 200, result);
      } catch (error) {
        if (error instanceof ModerationError) {
          writeJson(request, response, error.status, {
            code: error.code,
            error: error.code
          });
          return true;
        }
        reportFailure('Failed to review sponsor media.', error);
        writeJson(request, response, 502, {
          error: 'Sponsor media review could not be completed.'
        });
      }
      return true;
    }

    if (
      request.method === 'POST' &&
      routeMatches(
        request.url,
        '/admin/sponsorships/media/delete',
        '/api/admin/sponsorships/media/delete'
      )
    ) {
      if (!ensureAdminAccess(request, response)) {
        return true;
      }
      let parsed: AdminSponsorMediaDeleteRequest;
      try {
        parsed = JSON.parse(
          await readBody(request, 16 * 1024)
        ) as AdminSponsorMediaDeleteRequest;
      } catch {
        writeJson(request, response, 400, {
          error: 'Invalid sponsor media delete request.'
        });
        return true;
      }
      if (parsed.confirmation !== parsed.assetId) {
        writeJson(request, response, 400, {
          code: 'CONFIRMATION_REQUIRED',
          error: 'Confirm the selected media before deleting it.'
        });
        return true;
      }
      if (
        !isValidUuid(parsed.assetId) ||
        !isValidAdminExpectedVersion(parsed.expectedVersion)
      ) {
        writeJson(request, response, 400, {
          error: 'Sponsor media id and version are required.'
        });
        return true;
      }
      try {
        const current = await getSponsorMediaStorageRecord(parsed.assetId);
        if (!current) {
          writeJson(request, response, 404, {
            error: 'Sponsor media was not found.'
          });
          return true;
        }
        const deleted = await deleteSponsorMediaAsset({
          assetId: parsed.assetId,
          expectedVersion: parsed.expectedVersion,
          allowApproved: true
        });
        if (deleted.status !== 'updated' || !deleted.asset) {
          writeSponsorMediaMutationFailure(
            request,
            response,
            deleted.status === 'conflict'
              ? 'conflict'
              : deleted.status === 'approved_locked'
                ? 'approved_locked'
                : 'not_found'
          );
          return true;
        }
        const legacyPublicCopyCleanup = await removeLegacyPublicCopy(
          deleted.asset
        );
        await deleteSponsorMediaObjects(deleted.asset, {
          includePublic: false
        });
        await insertAdminAuditLog({
          actor: getAdminAuditActor(request),
          action: 'sponsorship.media.delete',
          entityType: 'sponsor_media_asset',
          entityId: deleted.asset.id,
          summary: 'Sponsor media deleted by an administrator.',
          metadata: {
            contributionId: deleted.asset.contributionId,
            kind: deleted.asset.kind,
            storageDriver: sponsorMediaStorage.driver,
            legacyPublicCopyCleanup
          }
        });
        const result: SponsorMediaDeleteResult = {
          deleted: true,
          assetId: deleted.asset.id
        };
        if (legacyPublicCopyCleanup === 'failed') {
          writeJson(request, response, 502, {
            ...result,
            code: 'SPONSOR_MEDIA_PUBLIC_CLEANUP_INCOMPLETE',
            error:
              'The media was deleted, but the legacy public copy could not be removed.'
          });
        } else writeJson(request, response, 200, result);
      } catch (error) {
        reportFailure('Failed to delete sponsor media for admin.', error);
        writeJson(request, response, 502, {
          error: 'Sponsor media could not be deleted.'
        });
      }
      return true;
    }

    return false;
  };
};
