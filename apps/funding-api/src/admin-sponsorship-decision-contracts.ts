import type { IncomingMessage, ServerResponse } from 'node:http';

import type {
  SponsorFeedChannel,
  SponsorFeedStatus,
  SponsorFeedTarget,
  SponsorshipReviewStatus,
  SponsorshipWebsiteVisibilityRequest
} from '@openg7/funding-core';

import type { queueSponsorshipRejectionEmail } from './email-notification.service.js';
import type { AdminAuditLogInput } from './fund-admin.repository.js';
import type {
  getAdminSponsorshipById,
  SponsorshipMutationStatus,
  updateSponsorshipPublication,
  updateSponsorshipRefundWorkflowStatus,
  updateSponsorshipReview
} from './fund-contributions.repository.js';
import type { createHttpTransport } from './http-transport.js';
import type {
  isSponsorshipWebsiteVisibilityRequest,
  setSponsorshipWebsiteVisibility
} from './sponsorship-website.service.js';

type ApiRequest = IncomingMessage;
type ApiResponse = ServerResponse<IncomingMessage>;

export interface AdminSponsorshipDecisionCommonDependencies {
  readonly publicBaseOrigin: string;
  readonly ensureAdminAccess: (
    request: ApiRequest,
    response: ApiResponse
  ) => boolean;
  readonly getAdminAuditActor: (request: ApiRequest) => string;
  readonly readBody: (
    request: ApiRequest,
    maxBytes?: number
  ) => Promise<string>;
  readonly writeJson: ReturnType<typeof createHttpTransport>['writeJson'];
}

export interface AdminSponsorshipMutationDecisionDependencies extends AdminSponsorshipDecisionCommonDependencies {
  readonly writeSponsorshipMutationFailure: (
    request: ApiRequest,
    response: ApiResponse,
    status: SponsorshipMutationStatus,
    details?: {
      readonly currentVersion?: string | null;
      readonly paymentStatus?: string | null;
    }
  ) => void;
  readonly isValidOptionalBoundedText: (
    value: unknown,
    maxLength: number
  ) => boolean;
  readonly isValidAdminExpectedVersion: (value: unknown) => value is string;
  readonly insertAdminAuditLog: (input: AdminAuditLogInput) => Promise<unknown>;
  readonly reportFailure: (message: string, error: unknown) => void;
}

export interface AdminSponsorshipReviewHttpDependencies extends AdminSponsorshipMutationDecisionDependencies {
  readonly adminReviewNoteMaxLength: number;
  readonly sponsorMessageMaxLength: number;
  readonly isValidSponsorEmail: (value: unknown) => value is string;
  readonly allowedSponsorshipReviewStatuses: ReadonlySet<SponsorshipReviewStatus>;
  readonly updateSponsorshipReview: (
    input: Parameters<typeof updateSponsorshipReview>[1]
  ) => ReturnType<typeof updateSponsorshipReview>;
  readonly updateSponsorshipRefundWorkflowStatus: (
    input: Parameters<typeof updateSponsorshipRefundWorkflowStatus>[1]
  ) => ReturnType<typeof updateSponsorshipRefundWorkflowStatus>;
  readonly getAdminSponsorshipById: (
    contributionId: string
  ) => ReturnType<typeof getAdminSponsorshipById>;
  readonly queueSponsorshipRejectionEmail: (
    input: Parameters<typeof queueSponsorshipRejectionEmail>[1]
  ) => ReturnType<typeof queueSponsorshipRejectionEmail>;
}

export interface AdminSponsorshipWebsiteVisibilityHttpDependencies extends AdminSponsorshipDecisionCommonDependencies {
  readonly databaseAvailable: () => boolean;
  readonly isSponsorshipWebsiteVisibilityRequest: typeof isSponsorshipWebsiteVisibilityRequest;
  readonly setSponsorshipWebsiteVisibility: (
    input: SponsorshipWebsiteVisibilityRequest,
    actor: string
  ) => ReturnType<typeof setSponsorshipWebsiteVisibility>;
}

export interface AdminSponsorshipPublicationHttpDependencies extends AdminSponsorshipMutationDecisionDependencies {
  readonly isValidOptionalHttpsUrl: (value: unknown) => boolean;
  readonly isAllowedSponsorFeedTarget: (
    value: unknown
  ) => value is SponsorFeedTarget | null;
  readonly allowedSponsorFeedStatuses: ReadonlySet<SponsorFeedStatus>;
  readonly allowedSponsorFeedChannels: ReadonlySet<SponsorFeedChannel>;
  readonly updateSponsorshipPublication: (
    input: Parameters<typeof updateSponsorshipPublication>[1]
  ) => ReturnType<typeof updateSponsorshipPublication>;
}

export interface AdminSponsorshipDecisionsHttpDependencies
  extends
    AdminSponsorshipReviewHttpDependencies,
    AdminSponsorshipWebsiteVisibilityHttpDependencies,
    AdminSponsorshipPublicationHttpDependencies {}
