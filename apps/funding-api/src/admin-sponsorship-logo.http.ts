import type { IncomingMessage, ServerResponse } from 'node:http';

import type {
  AdminSponsorLogoDeleteRequest,
  AdminSponsorLogoDeleteResult,
  AdminSponsorLogoUploadResult
} from '@openg7/funding-core';

import type { AdminAuditLogInput } from './fund-admin.repository.js';
import type {
  SponsorshipLogoInput,
  SponsorshipLogoDeleteInput,
  SponsorshipLogoMutationResult,
  SponsorshipMutationStatus
} from './fund-contributions.repository.js';
import {
  parseMultipartBoundary,
  parseMultipartFormData,
  type MultipartPart
} from './http-multipart.js';
import { createRouteMatcher } from './http-routing.js';
import type { createHttpTransport } from './http-transport.js';
import {
  parseSponsorLogoUpload,
  SPONSOR_LOGO_FILENAME_PATTERN,
  contentTypeForSponsorLogoFilename
} from './sponsor-logo-upload.js';
import type { SponsorLogoStorage } from './sponsor-media-storage.js';

type ApiRequest = IncomingMessage;
type ApiResponse = ServerResponse<IncomingMessage>;

export interface AdminSponsorshipLogoHttpDependencies {
  readonly publicBaseOrigin: string;
  readonly sponsorLogoMaxBytes: number;
  readonly ensureAdminAccess: (
    request: ApiRequest,
    response: ApiResponse
  ) => boolean;
  readonly getAdminAuditActor: (request: ApiRequest) => string;
  readonly readBody: (request: ApiRequest, maxBytes: number) => Promise<string>;
  readonly readBodyBuffer: (
    request: ApiRequest,
    maxBytes: number
  ) => Promise<Buffer>;
  readonly writeJson: ReturnType<typeof createHttpTransport>['writeJson'];
  readonly writeBinary: ReturnType<typeof createHttpTransport>['writeBinary'];
  readonly isValidUuid: (value: unknown) => value is string;
  readonly isValidAdminExpectedVersion: (value: unknown) => value is string;
  readonly getAdminSponsorshipLogoUrl: (
    contributionId: string
  ) => Promise<string | null>;
  readonly clearSponsorshipLogoUrl: (
    input: SponsorshipLogoDeleteInput
  ) => Promise<SponsorshipLogoMutationResult>;
  readonly updateSponsorshipLogoUrl: (
    input: SponsorshipLogoInput
  ) => Promise<SponsorshipLogoMutationResult>;
  readonly sponsorLogoStorage: SponsorLogoStorage;
  readonly getSponsorLogoFilenameFromUrl: (
    url: string | undefined
  ) => string | null;
  readonly sponsorLogoPublicUrlForFilename: (filename: string) => string;
  readonly deleteControlledSponsorLogoFile: (
    logoUrl: string | null,
    contributionId: string
  ) => Promise<boolean>;
  readonly writeSponsorshipMutationFailure: (
    request: ApiRequest,
    response: ApiResponse,
    status: SponsorshipMutationStatus,
    details?: {
      readonly currentVersion?: string | null;
      readonly paymentStatus?: string | null;
    }
  ) => void;
  readonly insertAdminAuditLog: (input: AdminAuditLogInput) => Promise<unknown>;
  readonly reportFailure: (message: string, error: unknown) => void;
}

/** Check admin access before serving or changing a controlled sponsorship logo. */
export const createAdminSponsorshipLogoHttpHandler = ({
  publicBaseOrigin,
  sponsorLogoMaxBytes,
  ensureAdminAccess,
  getAdminAuditActor,
  readBody,
  readBodyBuffer,
  writeJson,
  writeBinary,
  isValidUuid,
  isValidAdminExpectedVersion,
  getAdminSponsorshipLogoUrl,
  clearSponsorshipLogoUrl,
  updateSponsorshipLogoUrl,
  sponsorLogoStorage,
  getSponsorLogoFilenameFromUrl,
  sponsorLogoPublicUrlForFilename,
  deleteControlledSponsorLogoFile,
  writeSponsorshipMutationFailure,
  insertAdminAuditLog,
  reportFailure
}: AdminSponsorshipLogoHttpDependencies) => {
  const { routeMatches } = createRouteMatcher(publicBaseOrigin);

  return async (
    request: ApiRequest,
    response: ApiResponse
  ): Promise<boolean> => {
    if (
      request.method === 'GET' &&
      routeMatches(
        request.url,
        '/admin/sponsorships/logo',
        '/api/admin/sponsorships/logo'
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
        const logoUrl = await getAdminSponsorshipLogoUrl(contributionId);
        const filename = getSponsorLogoFilenameFromUrl(logoUrl ?? undefined);

        if (!filename) {
          writeJson(request, response, 404, {
            error: 'Sponsor logo was not found.'
          });
          return true;
        }

        const contentType = contentTypeForSponsorLogoFilename(filename);

        if (!SPONSOR_LOGO_FILENAME_PATTERN.test(filename) || !contentType) {
          writeJson(request, response, 404, {
            error: 'Sponsor logo was not found.'
          });
          return true;
        }

        const logo = await sponsorLogoStorage.readLogo(filename);
        if (!logo) {
          writeJson(request, response, 404, {
            error: 'Sponsor logo was not found.'
          });
          return true;
        }

        writeBinary(request, response, 200, logo, contentType, {
          'Cache-Control': 'private, no-store'
        });
      } catch (error) {
        reportFailure('Failed to load admin sponsor logo preview.', error);
        writeJson(request, response, 404, {
          error: 'Sponsor logo was not found.'
        });
      }
      return true;
    }

    if (
      request.method === 'POST' &&
      routeMatches(
        request.url,
        '/admin/sponsorships/logo/delete',
        '/api/admin/sponsorships/logo/delete'
      )
    ) {
      if (!ensureAdminAccess(request, response)) {
        return true;
      }

      let parsed: Partial<AdminSponsorLogoDeleteRequest> | null;
      try {
        const body = await readBody(request, 16 * 1024);
        parsed = JSON.parse(
          body
        ) as Partial<AdminSponsorLogoDeleteRequest> | null;
      } catch {
        writeJson(request, response, 400, {
          error: 'Invalid sponsor logo delete request body.'
        });
        return true;
      }

      const contributionId = parsed?.contributionId;
      const expectedVersion = parsed?.expectedVersion;

      if (!isValidUuid(contributionId)) {
        writeJson(request, response, 400, {
          error: 'Sponsor contribution id is invalid.'
        });
        return true;
      }

      if (parsed?.confirmation !== contributionId) {
        writeJson(request, response, 400, {
          code: 'CONFIRMATION_REQUIRED',
          error: 'Confirm the selected sponsorship before deleting its logo.'
        });
        return true;
      }

      if (!isValidAdminExpectedVersion(expectedVersion)) {
        writeJson(request, response, 400, {
          error: 'Sponsor version is required.'
        });
        return true;
      }

      try {
        const deleteResult = await clearSponsorshipLogoUrl({
          contributionId,
          expectedVersion
        });

        if (!deleteResult.updated) {
          writeSponsorshipMutationFailure(
            request,
            response,
            deleteResult.status,
            {
              currentVersion: deleteResult.currentVersion
            }
          );
          return true;
        }

        const deletedMediaObject = await deleteControlledSponsorLogoFile(
          deleteResult.previousLogoUrl,
          contributionId
        );

        await insertAdminAuditLog({
          actor: getAdminAuditActor(request),
          action: 'sponsorship.logo.delete',
          entityType: 'sponsorship',
          entityId: contributionId,
          summary: 'Sponsor logo removed from controlled public display.',
          metadata: {
            deletedLogoUrl: deleteResult.previousLogoUrl,
            deletedMediaObject,
            storageDriver: sponsorLogoStorage.driver
          }
        });

        const result: AdminSponsorLogoDeleteResult = {
          updated: deleteResult.updated,
          contributionId,
          deletedLogoUrl: deleteResult.previousLogoUrl
        };
        writeJson(request, response, 200, result);
      } catch (error) {
        reportFailure('Failed to delete sponsor logo.', error);
        writeJson(request, response, 502, {
          error: 'Sponsor logo could not be deleted.'
        });
      }
      return true;
    }

    if (
      request.method === 'POST' &&
      routeMatches(
        request.url,
        '/admin/sponsorships/logo',
        '/api/admin/sponsorships/logo'
      )
    ) {
      if (!ensureAdminAccess(request, response)) {
        return true;
      }

      const boundary = parseMultipartBoundary(request.headers['content-type']);
      if (!boundary) {
        writeJson(request, response, 400, {
          error: 'Sponsor logo upload must use multipart/form-data.'
        });
        return true;
      }

      let parts: readonly MultipartPart[];
      try {
        const body = await readBodyBuffer(
          request,
          sponsorLogoMaxBytes + 64 * 1024
        );
        parts = parseMultipartFormData(body, boundary);
      } catch {
        writeJson(request, response, 413, {
          error: 'Sponsor logo upload is too large.'
        });
        return true;
      }

      const contributionId =
        parts
          .find((part) => part.name === 'contributionId')
          ?.data.toString('utf8')
          .trim() ?? '';
      const expectedVersion =
        parts
          .find((part) => part.name === 'expectedVersion')
          ?.data.toString('utf8')
          .trim() ?? '';

      if (!isValidUuid(contributionId)) {
        writeJson(request, response, 400, {
          error: 'Sponsor contribution id is invalid.'
        });
        return true;
      }

      if (!isValidAdminExpectedVersion(expectedVersion)) {
        writeJson(request, response, 400, {
          error: 'Sponsor version is required.'
        });
        return true;
      }

      const logo = parseSponsorLogoUpload(
        parts,
        contributionId,
        sponsorLogoMaxBytes
      );
      if (!logo) {
        writeJson(request, response, 400, {
          error: 'Sponsor logo must be a valid PNG, JPEG, or WebP image.'
        });
        return true;
      }

      if (!SPONSOR_LOGO_FILENAME_PATTERN.test(logo.filename)) {
        writeJson(request, response, 400, {
          error: 'Sponsor logo filename is invalid.'
        });
        return true;
      }

      const logoUrl = sponsorLogoPublicUrlForFilename(logo.filename);

      try {
        await sponsorLogoStorage.writeLogo({
          filename: logo.filename,
          data: logo.data,
          contentType: logo.mimeType
        });

        const updateResult = await updateSponsorshipLogoUrl({
          contributionId,
          logoUrl,
          expectedVersion
        });

        if (!updateResult.updated) {
          await sponsorLogoStorage
            .deleteLogo(logo.filename)
            .catch(() => undefined);
          writeSponsorshipMutationFailure(
            request,
            response,
            updateResult.status,
            {
              currentVersion: updateResult.currentVersion
            }
          );
          return true;
        }

        const replacedMediaObject = await deleteControlledSponsorLogoFile(
          updateResult.previousLogoUrl,
          contributionId
        );

        await insertAdminAuditLog({
          actor: getAdminAuditActor(request),
          action: 'sponsorship.logo.upload',
          entityType: 'sponsorship',
          entityId: contributionId,
          summary: 'Sponsor logo uploaded for controlled public display.',
          metadata: {
            logoUrl,
            previousLogoUrl: updateResult.previousLogoUrl,
            replacedMediaObject,
            storageDriver: sponsorLogoStorage.driver,
            mimeType: logo.mimeType,
            sizeBytes: logo.sizeBytes
          }
        });

        const result: AdminSponsorLogoUploadResult = {
          updated: updateResult.updated,
          contributionId,
          logoUrl,
          mimeType: logo.mimeType,
          sizeBytes: logo.sizeBytes
        };
        writeJson(request, response, 200, result);
      } catch (error) {
        reportFailure('Failed to upload sponsor logo.', error);
        writeJson(request, response, 502, {
          error: 'Sponsor logo could not be uploaded.'
        });
      }
      return true;
    }

    return false;
  };
};
