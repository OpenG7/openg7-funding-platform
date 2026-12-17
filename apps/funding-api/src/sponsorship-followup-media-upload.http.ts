import { createHash, randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

import type {
  SponsorMediaAsset,
  SponsorMediaKind,
  SponsorMediaUploadResult
} from '@openg7/funding-core';

import { isSafeSponsorshipText } from '../../../packages/funding-core/src/index.js';
import {
  normalizeSponsorMediaUsage,
  normalizeSponsorMediaTermsAcceptance,
  type SponsorMediaTermsAcceptance
} from '../../../packages/funding-core/src/index.js';

import { ModerationError } from './moderation/policy.js';
import {
  parseMultipartBoundary,
  parseMultipartFormData,
  type MultipartPart
} from './http-multipart.js';
import { createRouteMatcher } from './http-routing.js';
import { SPONSOR_MEDIA_MULTIPART_OVERHEAD_BYTES } from './sponsor-media-limits.js';
import { SponsorMediaPersistenceError } from './sponsor-media.repository.js';
import type { SponsorshipFollowupMediaUploadHttpDependencies } from './sponsorship-followup-media.contracts.js';

type ApiRequest = IncomingMessage;
type ApiResponse = ServerResponse<IncomingMessage>;

const allowedSponsorMediaKinds = new Set<SponsorMediaKind>([
  'logo',
  'supporting_image'
]);

const parseSponsorMediaKind = (value: string): SponsorMediaKind | null =>
  allowedSponsorMediaKinds.has(value as SponsorMediaKind)
    ? (value as SponsorMediaKind)
    : null;

const sponsorMediaPrivateBaseKey = (
  contributionId: string,
  assetId: string
): string => 'sponsors/' + contributionId + '/' + assetId;

export const createSponsorshipFollowupMediaUploadHttpHandler = (
  dependencies: SponsorshipFollowupMediaUploadHttpDependencies
) => {
  const {
    publicBaseOrigin,
    databaseAvailable,
    sponsorMediaMaxBytes,
    sponsorMediaMaxSupportingImages,
    SPONSOR_MEDIA_ALT_TEXT_MAX_LENGTH,
    followupEditablePaymentStatuses,
    readBodyBuffer,
    writeJson,
    isValidFollowupToken,
    isValidUuid,
    getFreshSponsorshipFollowupByToken,
    readUploadReceipt,
    getSponsorMediaStorageRecord,
    checkSponsorMediaUpload,
    createSponsorMediaAsset,
    processSponsorImage,
    sponsorMediaStorage,
    deleteSponsorMediaObjects,
    reportFailure
  } = dependencies;
  const { routeMatches } = createRouteMatcher(publicBaseOrigin);
  return async (
    request: ApiRequest,
    response: ApiResponse
  ): Promise<boolean> => {
    if (
      request.method === 'POST' &&
      routeMatches(
        request.url,
        '/sponsorship-followup/media',
        '/api/sponsorship-followup/media'
      )
    ) {
      if (!databaseAvailable()) {
        writeJson(request, response, 503, {
          error: 'Sponsorship media requires DATABASE_URL.'
        });
        return true;
      }
      const boundary = parseMultipartBoundary(request.headers['content-type']);
      if (!boundary) {
        writeJson(request, response, 400, {
          error: 'Sponsor media upload must use multipart/form-data.'
        });
        return true;
      }
      let parts: readonly MultipartPart[];
      try {
        parts = parseMultipartFormData(
          await readBodyBuffer(
            request,
            sponsorMediaMaxBytes + SPONSOR_MEDIA_MULTIPART_OVERHEAD_BYTES
          ),
          boundary
        );
      } catch {
        writeJson(request, response, 413, {
          code: 'SPONSOR_MEDIA_TOO_LARGE',
          error: 'Sponsor media upload is too large.'
        });
        return true;
      }
      const textPart = (name: string): string =>
        parts
          .find((part) => part.name === name)
          ?.data.toString('utf8')
          .trim() ?? '';
      const token = textPart('token');
      const requestId = textPart('requestId').toLowerCase();
      const kind = parseSponsorMediaKind(textPart('kind'));
      const altText = textPart('altText') || null;
      const file = parts.find((part) => part.name === 'media');
      let usage: import('@openg7/funding-core').SponsorMediaUsageRights;
      let termsAcceptance: SponsorMediaTermsAcceptance;
      try {
        usage = normalizeSponsorMediaUsage(
          textPart('usage') ? JSON.parse(textPart('usage')) : null
        );
        if (
          usage.state !== 'confirmed' ||
          textPart('usageConfirmed') !== 'true'
        )
          throw new Error('Explicit usage confirmation is required.');
      } catch {
        writeJson(request, response, 400, {
          code: 'INVALID_MEDIA_USAGE_REQUEST',
          error: 'Confirm the image usage permissions before uploading.'
        });
        return true;
      }
      try {
        termsAcceptance = normalizeSponsorMediaTermsAcceptance(
          textPart('termsAcceptance')
            ? JSON.parse(textPart('termsAcceptance'))
            : null
        );
      } catch (error) {
        const code =
          error instanceof Error && !(error instanceof SyntaxError)
            ? error.message
            : 'INVALID_MEDIA_TERMS_ACCEPTANCE';
        writeJson(request, response, 400, {
          code,
          error: 'Accept the current image usage terms before uploading.'
        });
        return true;
      }
      if (file && file.data.byteLength > sponsorMediaMaxBytes) {
        writeJson(request, response, 413, {
          code: 'SPONSOR_MEDIA_TOO_LARGE',
          error: 'Sponsor media upload is too large.'
        });
        return true;
      }
      if (
        parts.some(
          (part) =>
            ![
              'token',
              'kind',
              'altText',
              'media',
              'usage',
              'usageConfirmed',
              'requestId',
              'termsAcceptance'
            ].includes(part.name)
        ) ||
        new Set(parts.map((part) => part.name)).size !== parts.length ||
        !isValidFollowupToken(token) ||
        !isValidUuid(requestId) ||
        !kind ||
        !file?.filename ||
        file.data.byteLength === 0 ||
        (altText !== null && !isSafeSponsorshipText(altText)) ||
        (altText?.length ?? 0) > SPONSOR_MEDIA_ALT_TEXT_MAX_LENGTH
      ) {
        writeJson(request, response, 400, {
          error: 'A valid token, media kind, and image file are required.'
        });
        return true;
      }

      let originalStorageKey: string | null = null;
      let processedStorageKey: string | null = null;
      let assetId: string | null = null;
      let persistenceAttempted = false;
      let persistedAsset: SponsorMediaAsset | null = null;
      let stage: 'lookup' | 'image' | 'storage' | 'persistence' = 'lookup';
      try {
        const followup = await getFreshSponsorshipFollowupByToken(token);
        if (!followup) {
          writeJson(request, response, 404, {
            error: 'Sponsorship follow-up was not found.'
          });
          return true;
        }
        if (!followupEditablePaymentStatuses.has(followup.paymentStatus)) {
          writeJson(request, response, 409, {
            error: 'Payment for this sponsorship is not confirmed yet.'
          });
          return true;
        }
        const requestFingerprint = createHash('sha256')
          .update(
            JSON.stringify({
              action: 'followup_upload',
              contributionId: followup.contributionId,
              kind,
              filename: file.filename,
              contentType: file.contentType ?? null,
              altText,
              usage,
              termsAcceptance,
              originalChecksum: createHash('sha256')
                .update(file.data)
                .digest('hex')
            })
          )
          .digest('hex');
        const previous = await readUploadReceipt(
          followup.contributionId,
          requestId,
          requestFingerprint
        );
        if (previous) {
          writeJson(request, response, 201, previous);
          return true;
        }

        const eligibility = await checkSponsorMediaUpload(
          followup.contributionId,
          kind,
          sponsorMediaMaxSupportingImages
        );
        if (eligibility !== 'allowed') {
          // A concurrent winner may have committed after the first receipt read
          // and consumed the final quota slot. Reconcile before reporting refusal.
          const concurrent = await readUploadReceipt(
            followup.contributionId,
            requestId,
            requestFingerprint
          );
          if (concurrent) {
            writeJson(request, response, 201, concurrent);
            return true;
          }
          const error =
            eligibility === 'supporting_image_limit_reached'
              ? 'The supporting image limit has been reached.'
              : eligibility === 'logo_locked'
                ? 'The approved logo must be replaced by an administrator.'
                : eligibility === 'not_editable'
                  ? 'Sponsorship is not editable.'
                  : 'Sponsorship follow-up was not found.';
          writeJson(
            request,
            response,
            eligibility === 'contribution_not_found' ? 404 : 409,
            { code: eligibility, error }
          );
          return true;
        }

        stage = 'image';
        const image = await processSponsorImage({
          data: file.data,
          kind,
          originalFilename: file.filename
        });
        if (file.contentType && file.contentType !== image.originalMimeType) {
          writeJson(request, response, 400, {
            error: 'The declared image type does not match its contents.'
          });
          return true;
        }
        assetId = randomUUID();
        const baseKey = sponsorMediaPrivateBaseKey(
          followup.contributionId,
          assetId
        );
        originalStorageKey = `${baseKey}/original.${image.originalExtension}`;
        processedStorageKey = `${baseKey}/processed.webp`;
        stage = 'storage';
        await sponsorMediaStorage.writePrivateObject({
          key: originalStorageKey,
          data: image.originalData,
          contentType: image.originalMimeType
        });
        await sponsorMediaStorage.writePrivateObject({
          key: processedStorageKey,
          data: image.processedData,
          contentType: image.processedMimeType
        });

        stage = 'persistence';
        persistenceAttempted = true;
        const created = await createSponsorMediaAsset({
          requestId,
          requestFingerprint,
          termsAcceptance,
          originalChecksumSha256: createHash('sha256')
            .update(image.originalData)
            .digest('hex'),
          id: assetId,
          contributionId: followup.contributionId,
          kind,
          uploadedBy: 'sponsor',
          auditActor: 'sponsor-followup',
          storageDriver: sponsorMediaStorage.driver,
          originalFilename: image.originalFilename,
          originalMimeType: image.originalMimeType,
          originalSizeBytes: image.originalSizeBytes,
          originalStorageKey,
          processedSizeBytes: image.processedSizeBytes,
          processedStorageKey,
          checksumSha256: image.checksumSha256,
          width: image.width,
          height: image.height,
          altText,
          maxSupportingImages: sponsorMediaMaxSupportingImages,
          usage
        });
        if (created.status !== 'created') {
          await Promise.allSettled([
            sponsorMediaStorage.deletePrivateObject(originalStorageKey),
            sponsorMediaStorage.deletePrivateObject(processedStorageKey)
          ]);
          const statusCode =
            created.status === 'contribution_not_found' ? 404 : 409;
          const error =
            created.status === 'logo_locked'
              ? 'The approved logo must be replaced by an administrator.'
              : created.status === 'supporting_image_limit_reached'
                ? 'The supporting image limit has been reached.'
                : created.status === 'not_editable'
                  ? 'Sponsorship is not editable.'
                  : 'Sponsorship follow-up was not found.';
          writeJson(request, response, statusCode, {
            code: created.status,
            error
          });
          return true;
        }
        persistedAsset = created.asset;
        if (created.asset.id !== assetId) {
          await Promise.allSettled([
            sponsorMediaStorage.deletePrivateObject(originalStorageKey),
            sponsorMediaStorage.deletePrivateObject(processedStorageKey)
          ]);
        }
        if (created.replaced && created.asset.id === assetId) {
          await deleteSponsorMediaObjects(created.replaced, {
            includePublic: false
          });
        }
        const result: SponsorMediaUploadResult = {
          uploaded: true,
          asset: created.asset
        };
        writeJson(request, response, 201, result);
      } catch (error) {
        if (!persistenceAttempted && error instanceof ModerationError) {
          writeJson(request, response, error.status, {
            code: error.code,
            error: error.code
          });
          return true;
        }
        let orphaned = !persistenceAttempted;
        let uploaded: boolean | null = persistedAsset ? true : null;
        if (persistenceAttempted && !persistedAsset && assetId) {
          try {
            const stored = await getSponsorMediaStorageRecord(assetId);
            orphaned =
              error instanceof SponsorMediaPersistenceError &&
              error.rollbackConfirmed &&
              stored === null;
            uploaded = stored === null ? null : true;
          } catch {
            // A failed reconciliation cannot authorize removal of possibly committed objects.
          }
        }
        if (!orphaned) {
          const code = 'SPONSOR_MEDIA_UPLOAD_UNCONFIRMED';
          reportFailure('Sponsor media upload requires reconciliation.', {
            code
          });
          writeJson(request, response, 503, {
            code,
            uploaded,
            assetId,
            error:
              'Sponsor media upload could not be confirmed. Reload the media list before retrying.'
          });
          return true;
        }
        if (originalStorageKey) {
          await sponsorMediaStorage
            .deletePrivateObject(originalStorageKey)
            .catch(() => undefined);
        }
        if (processedStorageKey) {
          await sponsorMediaStorage
            .deletePrivateObject(processedStorageKey)
            .catch(() => undefined);
        }
        const code =
          stage === 'image'
            ? 'SPONSOR_MEDIA_INVALID_IMAGE'
            : 'SPONSOR_MEDIA_UPLOAD_UNAVAILABLE';
        if (
          error instanceof SponsorMediaPersistenceError &&
          error.rollbackConfirmed &&
          error.cause instanceof ModerationError
        ) {
          writeJson(request, response, error.cause.status, {
            code: error.cause.code,
            error: error.cause.code
          });
          return true;
        }
        reportFailure('Failed to upload sponsorship media.', { code });
        writeJson(request, response, stage === 'image' ? 400 : 503, {
          code,
          error:
            stage === 'image'
              ? 'Sponsor media must be a valid JPEG, PNG, or WebP image.'
              : 'Sponsor media upload is unavailable. Please try again later.'
        });
      }
      return true;
    }
    return false;
  };
};
