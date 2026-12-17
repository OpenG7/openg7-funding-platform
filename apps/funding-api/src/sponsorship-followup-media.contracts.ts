import type { IncomingMessage, ServerResponse } from 'node:http';

import type {
  SponsorMediaAsset,
  SponsorMediaKind,
  SponsorMediaUploadResult
} from '@openg7/funding-core';

import type { AdminAuditLogInput } from './fund-admin.repository.js';
import type { SponsorshipFollowupLookup } from './fund-contributions.repository.js';
import type { createHttpTransport } from './http-transport.js';
import type {
  ProcessSponsorImageInput,
  ProcessedSponsorImage
} from './sponsor-image.service.js';
import type {
  checkSponsorMediaUpload as CheckSponsorMediaUpload,
  CreateSponsorMediaAssetInput,
  CreateSponsorMediaAssetResult,
  deleteSponsorMediaAsset as DeleteSponsorMediaAsset,
  SponsorMediaMutationResult,
  SponsorMediaStorageRecord
} from './sponsor-media.repository.js';
import type { SponsorMediaStorage } from './sponsor-media-storage.js';

type ApiRequest = IncomingMessage;
type ApiResponse = ServerResponse<IncomingMessage>;

/** Follow-up media ports keep payment refresh, persistence, and storage in composition. */
export interface SponsorshipFollowupMediaHttpDependencies {
  readonly readUploadReceipt: (
    contributionId: string,
    requestId: string,
    fingerprint?: string
  ) => Promise<SponsorMediaUploadResult | null>;
  readonly getSponsorMediaPreference?: (
    contributionId: string
  ) => Promise<import('@openg7/funding-core').SponsorMediaPreference>;
  readonly publicBaseOrigin: string;
  readonly databaseAvailable: () => boolean;
  readonly sponsorMediaMaxBytes: number;
  readonly sponsorMediaMaxSupportingImages: number;
  readonly SPONSOR_MEDIA_ALT_TEXT_MAX_LENGTH: number;
  readonly followupEditablePaymentStatuses: ReadonlySet<string>;
  readonly readBody: (request: ApiRequest, maxBytes: number) => Promise<string>;
  readonly readBodyBuffer: (
    request: ApiRequest,
    maxBytes: number
  ) => Promise<Buffer>;
  readonly writeJson: ReturnType<typeof createHttpTransport>['writeJson'];
  readonly writeBinary: ReturnType<typeof createHttpTransport>['writeBinary'];
  readonly isValidFollowupToken: (value: unknown) => value is string;
  readonly isValidUuid: (value: unknown) => value is string;
  readonly isValidAdminExpectedVersion: (value: unknown) => value is string;
  readonly hasOnlyKeys: (value: unknown, keys: readonly string[]) => boolean;
  readonly routeAssetId: (
    url: string | undefined,
    ...prefixes: readonly string[]
  ) => string | null;
  readonly getFreshSponsorshipFollowupByToken: (
    token: string
  ) => Promise<SponsorshipFollowupLookup | null>;
  readonly listSponsorMediaAssets: (
    contributionId: string
  ) => Promise<readonly SponsorMediaAsset[]>;
  readonly getSponsorMediaStorageRecord: (
    assetId: string
  ) => Promise<SponsorMediaStorageRecord | null>;
  readonly checkSponsorMediaUpload: (
    contributionId: string,
    kind: SponsorMediaKind,
    maxSupportingImages: number
  ) => ReturnType<typeof CheckSponsorMediaUpload>;
  readonly createSponsorMediaAsset: (
    input: CreateSponsorMediaAssetInput
  ) => Promise<CreateSponsorMediaAssetResult>;
  readonly deleteSponsorMediaAsset: (
    input: Parameters<typeof DeleteSponsorMediaAsset>[1]
  ) => Promise<SponsorMediaMutationResult>;
  readonly processSponsorImage: (
    input: ProcessSponsorImageInput
  ) => Promise<ProcessedSponsorImage>;
  readonly sponsorMediaStorage: Pick<
    SponsorMediaStorage,
    | 'driver'
    | 'readPrivateObject'
    | 'writePrivateObject'
    | 'deletePrivateObject'
  >;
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

export type SponsorshipFollowupMediaUploadHttpDependencies = Pick<
  SponsorshipFollowupMediaHttpDependencies,
  | 'publicBaseOrigin'
  | 'databaseAvailable'
  | 'sponsorMediaMaxBytes'
  | 'sponsorMediaMaxSupportingImages'
  | 'SPONSOR_MEDIA_ALT_TEXT_MAX_LENGTH'
  | 'followupEditablePaymentStatuses'
  | 'readBodyBuffer'
  | 'writeJson'
  | 'isValidFollowupToken'
  | 'isValidUuid'
  | 'getFreshSponsorshipFollowupByToken'
  | 'readUploadReceipt'
  | 'getSponsorMediaStorageRecord'
  | 'checkSponsorMediaUpload'
  | 'createSponsorMediaAsset'
  | 'processSponsorImage'
  | 'sponsorMediaStorage'
  | 'deleteSponsorMediaObjects'
  | 'reportFailure'
>;
