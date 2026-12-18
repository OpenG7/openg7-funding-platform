import { SandboxFixtureService } from '../sandbox-fixture.service.js';
import { createSandboxFixtureHttpHandler } from '../sandbox-fixture.http.js';
import { createSponsorMediaUsageHttpHandler } from '../sponsor-media-usage.http.js';
import { getSponsorMediaPreference } from '../sponsor-media-usage.repository.js';
import { createAdminSponsorshipMediaHttpHandler } from '../admin-sponsorship-media.http.js';
import { createAdminSponsorshipLogoHttpHandler } from '../admin-sponsorship-logo.http.js';
import { createSponsorMediaWorkspaceHttpHandler } from '../sponsor-media-workspace/http.js';
import { SponsorMediaWorkspaceService } from '../sponsor-media-workspace/service.js';
import { createSponsorMediaAnalysisHttpHandler } from '../sponsor-media-analysis.http.js';
import { SponsorMediaAnalysisService } from '../sponsor-media-analysis/service.js';
import { createSponsorMediaUploadHttpHandler } from '../sponsor-media-upload.http.js';
import { SponsorMediaUploadService } from '../sponsor-media-upload.service.js';
import {
  createSponsorMediaExportHttpHandler,
  SponsorMediaExportService
} from '../sponsor-media-workspace/export.js';
import {
  deleteSponsorMediaAsset,
  getSponsorMediaStorageRecord,
  listSponsorMediaAssets,
  reviewSponsorMediaAsset,
  updateSponsorMediaMetadata
} from '../sponsor-media.repository.js';
import {
  clearSponsorshipLogoUrl,
  getAdminSponsorshipLogoUrl,
  updateSponsorshipLogoUrl
} from '../fund-contributions.repository.js';
import { sponsorLogoPublicUrlForFilename } from '../business-helpers/media-exposure.js';
import { insertAdminAuditLog } from '../fund-admin.repository.js';
import {
  SPONSOR_MEDIA_ALT_TEXT_MAX_LENGTH,
  isValidAdminExpectedVersion,
  isValidUuid
} from '../business-helpers/request-validation.js';

import type {
  AdminHttpCompositionContext,
  AdminHttpHandlers,
  HttpHandler
} from './contracts.js';

export interface AdminSponsorshipMediaBindings {
  readonly handleAdminSponsorshipMediaRequest: AdminHttpHandlers['handleAdminSponsorshipMediaRequest'];
  readonly handleSandboxFixture: HttpHandler;
}

/** Bind logo, upload, analysis, review, workspace, export and sandbox media routes. */
export function createAdminSponsorshipMediaComposition(
  context: AdminHttpCompositionContext
): AdminSponsorshipMediaBindings {
  const {
    sandboxFlowEnabled = false,
    dbPool,
    publicBaseOrigin,
    sponsorMediaMaxBytes,
    sponsorMediaMaxSupportingImages,
    sponsorLogoMaxBytes,
    ensureAdminAccess,
    getAdminAuditActor,
    readBody,
    readBodyBuffer,
    writeJson,
    writeBinary,
    routeAssetId,
    sponsorMediaStorage,
    sponsorMediaPublicUrl,
    deleteSponsorMediaObjects,
    writeSponsorMediaMutationFailure,
    sponsorLogoStorage,
    getSponsorLogoFilenameFromUrl,
    deleteControlledSponsorLogoFile,
    writeSponsorshipMutationFailure,
    adminIdentity,
    resolveAdminAuthorization
  } = context;

  const handleAdminMediaUsage = createSponsorMediaUsageHttpHandler({
    mode: 'admin',
    pool: dbPool,
    publicBaseOrigin,
    readBody,
    writeJson,
    ensureAdminAccess,
    getAdminAuditActor,
    reportFailure: (message, error) => console.error(message, error)
  });
  const handleAdminMedia = createAdminSponsorshipMediaHttpHandler({
    publicBaseOrigin,
    sponsorMediaMaxBytes,
    sponsorMediaMaxSupportingImages,
    SPONSOR_MEDIA_ALT_TEXT_MAX_LENGTH,
    ensureAdminAccess,
    getAdminAuditActor,
    getSponsorMediaPreference: (id) => getSponsorMediaPreference(dbPool, id),
    readBody,
    writeJson,
    writeBinary,
    isValidUuid,
    isValidAdminExpectedVersion,
    routeAssetId,
    listSponsorMediaAssets: (id) => listSponsorMediaAssets(dbPool, id),
    getSponsorMediaStorageRecord: (id) =>
      getSponsorMediaStorageRecord(dbPool, id),
    reviewSponsorMediaAsset: (input) => reviewSponsorMediaAsset(dbPool, input),
    updateSponsorMediaMetadata: (input) =>
      updateSponsorMediaMetadata(dbPool, input),
    deleteSponsorMediaAsset: (input) => deleteSponsorMediaAsset(dbPool, input),
    sponsorMediaStorage,
    sponsorMediaPublicUrl,
    deleteSponsorMediaObjects,
    writeSponsorMediaMutationFailure,
    insertAdminAuditLog: (input) => insertAdminAuditLog(dbPool, input),
    reportFailure: (message, error) => console.error(message, error)
  });
  const handleAdminLogo = createAdminSponsorshipLogoHttpHandler({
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
    getAdminSponsorshipLogoUrl: (id) => getAdminSponsorshipLogoUrl(dbPool, id),
    clearSponsorshipLogoUrl: (input) => clearSponsorshipLogoUrl(dbPool, input),
    updateSponsorshipLogoUrl: (input) =>
      updateSponsorshipLogoUrl(dbPool, input),
    sponsorLogoStorage,
    getSponsorLogoFilenameFromUrl,
    sponsorLogoPublicUrlForFilename,
    deleteControlledSponsorLogoFile,
    writeSponsorshipMutationFailure,
    insertAdminAuditLog: (input) => insertAdminAuditLog(dbPool, input),
    reportFailure: (message, error) => console.error(message, error)
  });

  const canReviewMedia = (request: Parameters<typeof ensureAdminAccess>[0]) =>
    adminIdentity
      ? ['operator', 'owner'].includes(
          adminIdentity.identity(request)?.role ?? ''
        )
      : Boolean(resolveAdminAuthorization(request));
  const handleMediaWorkspace = createSponsorMediaWorkspaceHttpHandler({
    publicBaseOrigin,
    pool: dbPool,
    service: dbPool
      ? new SponsorMediaWorkspaceService(dbPool, sponsorMediaStorage)
      : null,
    ensureAdminAccess,
    canReview: canReviewMedia,
    getAdminAuditActor,
    readBody,
    writeJson
  });
  const handleMediaAnalysis = createSponsorMediaAnalysisHttpHandler({
    publicBaseOrigin,
    ensureAdminAccess,
    canReview: canReviewMedia,
    getAdminAuditActor,
    readBody,
    writeJson,
    mediaAnalysis: dbPool
      ? new SponsorMediaAnalysisService(dbPool, sponsorMediaStorage)
      : null
  });
  const nativeMediaUpload = dbPool
    ? new SponsorMediaUploadService(dbPool, sponsorMediaStorage, {
        maxUploadBytes: sponsorMediaMaxBytes,
        maxSupportingImages: sponsorMediaMaxSupportingImages,
        sandboxFixturesEnabled:
          sandboxFlowEnabled && sponsorMediaStorage.driver === 'local'
      })
    : null;
  const handleMediaUpload = createSponsorMediaUploadHttpHandler({
    publicBaseOrigin,
    ensureAdminAccess,
    canReview: canReviewMedia,
    getAdminAuditActor,
    readBodyBuffer,
    writeJson,
    sponsorMediaMaxBytes,
    mediaUpload: nativeMediaUpload
  });
  const handleSandboxFixture =
    sandboxFlowEnabled &&
    dbPool &&
    nativeMediaUpload &&
    sponsorMediaStorage.driver === 'local'
      ? createSandboxFixtureHttpHandler({
          publicBaseOrigin,
          ensureAdminAccess,
          isOwner: (request) =>
            adminIdentity
              ? adminIdentity.identity(request)?.role === 'owner'
              : resolveAdminAuthorization(request)?.source === 'session',
          actor: getAdminAuditActor,
          readBody,
          writeJson,
          service: new SandboxFixtureService(dbPool, nativeMediaUpload)
        })
      : async () => false;
  const handleMediaExport = createSponsorMediaExportHttpHandler({
    publicBaseOrigin,
    service: dbPool
      ? new SponsorMediaExportService(dbPool, sponsorMediaStorage)
      : null,
    ensureAdminAccess,
    canReview: canReviewMedia,
    getAdminAuditActor,
    readBody,
    writeJson,
    writeBinary
  });
  const handleAdminSponsorshipMediaRequest: AdminHttpHandlers['handleAdminSponsorshipMediaRequest'] =
    async (request, response) =>
      (await handleMediaExport(request, response)) ||
      (await handleMediaWorkspace(request, response)) ||
      (await handleMediaAnalysis(request, response)) ||
      (await handleMediaUpload(request, response)) ||
      (await handleAdminMediaUsage(request, response)) ||
      (await handleAdminMedia(request, response)) ||
      (await handleAdminLogo(request, response));

  return { handleAdminSponsorshipMediaRequest, handleSandboxFixture };
}
