import type { IncomingMessage, ServerResponse } from 'node:http';

import type {
  SponsorMediaDeleteRequest,
  SponsorMediaDeleteResult,
  SponsorshipMediaResponse
} from '@openg7/funding-core';

import { createRouteMatcher, firstHeaderValue } from './http-routing.js';
import { ModerationError } from './moderation/policy.js';
import type { SponsorshipFollowupMediaHttpDependencies } from './sponsorship-followup-media.contracts.js';
import { createSponsorshipFollowupMediaUploadHttpHandler } from './sponsorship-followup-media-upload.http.js';

type ApiRequest = IncomingMessage;
type ApiResponse = ServerResponse<IncomingMessage>;

/** Own private follow-up media; JSON preflight and rate limits remain at the server boundary. */
export const createSponsorshipFollowupMediaHttpHandler = (
  dependencies: SponsorshipFollowupMediaHttpDependencies
) => {
  const {
    publicBaseOrigin,
    databaseAvailable,
    sponsorMediaMaxBytes,
    sponsorMediaMaxSupportingImages,
    readBody,
    writeJson,
    writeBinary,
    isValidFollowupToken,
    isValidUuid,
    isValidAdminExpectedVersion,
    hasOnlyKeys,
    routeAssetId,
    getFreshSponsorshipFollowupByToken,
    getSponsorMediaPreference,
    readUploadReceipt,
    listSponsorMediaAssets,
    getSponsorMediaStorageRecord,
    deleteSponsorMediaAsset,
    sponsorMediaStorage,
    deleteSponsorMediaObjects,
    writeSponsorMediaMutationFailure,
    insertAdminAuditLog,
    reportFailure
  } = dependencies;
  const handleUpload =
    createSponsorshipFollowupMediaUploadHttpHandler(dependencies);
  const { routeMatches } = createRouteMatcher(publicBaseOrigin);

  return async (
    request: ApiRequest,
    response: ApiResponse
  ): Promise<boolean> => {
    if (
      request.method === 'GET' &&
      routeMatches(
        request.url,
        '/sponsorship-followup/media/upload-receipt',
        '/api/sponsorship-followup/media/upload-receipt'
      )
    ) {
      const params = new URL(request.url ?? '/', publicBaseOrigin).searchParams;
      const token = firstHeaderValue(
          request.headers['x-sponsorship-followup-token']
        ),
        requestId = params.get('requestId');
      const receiptJson = (status: number, payload: unknown) =>
        writeJson(request, response, status, payload, {
          'Cache-Control': 'private, no-store'
        });
      if (!isValidFollowupToken(token) || !isValidUuid(requestId)) {
        receiptJson(400, {
          code: 'INVALID_MEDIA_RECEIPT',
          error: 'A private token and request identifier are required.'
        });
        return true;
      }
      try {
        if (!databaseAvailable() || !readUploadReceipt)
          throw new ModerationError('MEDIA_RECEIPT_UNAVAILABLE', 503);
        const followup = await getFreshSponsorshipFollowupByToken(token);
        if (!followup) throw new ModerationError('SPONSORSHIP_NOT_FOUND', 404);
        const result = await readUploadReceipt(
          followup.contributionId,
          requestId.toLowerCase()
        );
        receiptJson(200, result ? { found: true, result } : { found: false });
      } catch (error) {
        const status = error instanceof ModerationError ? error.status : 503;
        const code =
          error instanceof ModerationError
            ? error.code
            : 'MEDIA_RECEIPT_UNAVAILABLE';
        receiptJson(status, { code, error: code });
      }
      return true;
    }
    if (
      request.method === 'GET' &&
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
      const token = new URL(
        request.url ?? '/',
        publicBaseOrigin
      ).searchParams.get('token');
      if (!isValidFollowupToken(token)) {
        writeJson(request, response, 400, {
          error: 'Invalid sponsorship follow-up token.'
        });
        return true;
      }
      try {
        const followup = await getFreshSponsorshipFollowupByToken(token);
        if (!followup) {
          writeJson(request, response, 404, {
            error: 'Sponsorship follow-up was not found.'
          });
          return true;
        }
        const result: SponsorshipMediaResponse = {
          ...(getSponsorMediaPreference
            ? {
                preference: await getSponsorMediaPreference(
                  followup.contributionId
                )
              }
            : {}),
          assets: await listSponsorMediaAssets(followup.contributionId),
          limits: {
            maxUploadBytes: sponsorMediaMaxBytes,
            maxSupportingImages: sponsorMediaMaxSupportingImages,
            acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp']
          }
        };
        writeJson(request, response, 200, result);
      } catch (error) {
        reportFailure('Failed to load sponsorship media.', error);
        writeJson(request, response, 502, {
          error: 'Sponsorship media could not be loaded. Apply migration 017.'
        });
      }
      return true;
    }

    const sponsorMediaContentId =
      request.method === 'GET'
        ? routeAssetId(
            request.url,
            '/sponsorship-followup/media/content/',
            '/api/sponsorship-followup/media/content/'
          )
        : null;
    if (sponsorMediaContentId) {
      const token = firstHeaderValue(
        request.headers['x-sponsorship-followup-token']
      );
      if (!isValidFollowupToken(token)) {
        writeJson(request, response, 401, {
          error: 'Sponsorship follow-up token is required.'
        });
        return true;
      }
      try {
        const [followup, asset] = await Promise.all([
          getFreshSponsorshipFollowupByToken(token),
          getSponsorMediaStorageRecord(sponsorMediaContentId)
        ]);
        if (
          !followup ||
          !asset ||
          asset.contributionId !== followup.contributionId
        ) {
          writeJson(request, response, 404, {
            error: 'Sponsor media was not found.'
          });
          return true;
        }
        const image = await sponsorMediaStorage.readPrivateObject(
          asset.processedStorageKey
        );
        if (!image) {
          writeJson(request, response, 404, {
            error: 'Sponsor media was not found.'
          });
          return true;
        }
        writeBinary(request, response, 200, image, 'image/webp', {
          'Cache-Control': 'private, no-store'
        });
      } catch (error) {
        reportFailure('Failed to load sponsorship media preview.', error);
        writeJson(request, response, 404, {
          error: 'Sponsor media was not found.'
        });
      }
      return true;
    }

    if (await handleUpload(request, response)) return true;

    if (
      request.method === 'POST' &&
      routeMatches(
        request.url,
        '/sponsorship-followup/media/delete',
        '/api/sponsorship-followup/media/delete'
      )
    ) {
      let parsed: SponsorMediaDeleteRequest;
      try {
        parsed = JSON.parse(
          await readBody(request, 16 * 1024)
        ) as SponsorMediaDeleteRequest;
      } catch {
        writeJson(request, response, 400, {
          error: 'Invalid sponsor media delete request.'
        });
        return true;
      }
      if (
        !hasOnlyKeys(parsed, [
          'token',
          'assetId',
          'expectedVersion',
          'confirmed'
        ]) ||
        parsed.confirmed !== true ||
        !isValidFollowupToken(parsed.token) ||
        !isValidUuid(parsed.assetId) ||
        !isValidAdminExpectedVersion(parsed.expectedVersion)
      ) {
        writeJson(request, response, 400, {
          error: 'A valid token, media id, and version are required.'
        });
        return true;
      }
      try {
        const followup = await getFreshSponsorshipFollowupByToken(parsed.token);
        if (!followup) {
          writeJson(request, response, 404, {
            error: 'Sponsorship follow-up was not found.'
          });
          return true;
        }
        const deleted = await deleteSponsorMediaAsset({
          assetId: parsed.assetId,
          contributionId: followup.contributionId,
          expectedVersion: parsed.expectedVersion,
          allowApproved: false
        });
        if (deleted.status !== 'updated' || !deleted.asset) {
          writeSponsorMediaMutationFailure(
            request,
            response,
            deleted.status === 'conflict'
              ? 'conflict'
              : deleted.status === 'not_editable'
                ? 'not_editable'
                : deleted.status === 'approved_locked'
                  ? 'approved_locked'
                  : 'not_found'
          );
          return true;
        }
        await deleteSponsorMediaObjects(deleted.asset, {
          includePublic: false
        });
        await insertAdminAuditLog({
          actor: 'sponsor-followup',
          action: 'sponsorship.media.delete',
          entityType: 'sponsor_media_asset',
          entityId: deleted.asset.id,
          summary: 'Pending sponsor media deleted through the follow-up flow.',
          metadata: {
            contributionId: deleted.asset.contributionId,
            kind: deleted.asset.kind
          }
        });
        const result: SponsorMediaDeleteResult = {
          deleted: true,
          assetId: deleted.asset.id
        };
        writeJson(request, response, 200, result);
      } catch (error) {
        reportFailure('Failed to delete sponsorship media.', error);
        writeJson(request, response, 502, {
          error: 'Sponsor media could not be deleted.'
        });
      }
      return true;
    }

    return false;
  };
};
