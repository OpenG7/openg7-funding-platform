import type { SponsorshipPublicationFormat } from './sponsorship-publication-formats.js';
import type { PublicationReliability } from './publication-reliability.js';
export type {
  PublicationReliability,
  PublicationReliabilityIncident,
  PublicationReliabilityIncidentCode
} from './publication-reliability.js';

export interface PublicationPhotoSelection {
  readonly contributionId: string;
  readonly assetId: string;
  readonly assetVersion: string;
}

export type PublicationFeedId =
  | 'openg7:facebook'
  | 'openg7:linkedin'
  | 'openg20:facebook'
  | 'openg20:linkedin';
/** Public timetable only. A social message and its sources stay private. */
export interface PublicPublicationSchedule {
  readonly available: boolean;
  readonly entries: readonly {
    readonly feed: PublicationFeedId;
    readonly startsAt: string;
    readonly flow: 'continuous' | 'planned';
    readonly kind: PublicationDelivery['kind'];
    readonly simulated: boolean;
  }[];
}
/** Global Funding process observations; not evidence of a provider delivery. */
export interface PublicationWorkerActivity {
  readonly available: boolean;
  readonly lastSeenAt: string | null;
  readonly lastCycleStartedAt: string | null;
  readonly lastCycleCompletedAt: string | null;
  readonly lastPausedAt: string | null;
  readonly lastErrorAt: string | null;
  readonly lastErrorCode: 'WORKER_CYCLE_FAILED' | null;
}
export type PublicationDeliveryStatus =
  | 'draft'
  | 'approved'
  | 'publishing'
  | 'published'
  | 'blocked'
  | 'uncertain'
  | 'rejected'
  | 'cancelled';
export interface PublicationFeedSettings {
  id: PublicationFeedId;
  paused: boolean;
  autoPrepare: boolean;
  timezone: string;
  weekdays: number[];
  localTime: string;
  capacity: number;
  horizonDays: number;
  /** 0 disables continuous proposals. Older clients use the six-minute default. */
  continuousIntervalMinutes?: number;
}
/** Safe diagnostic codes only; provider bodies, URLs and tokens are never public. */
export const PUBLICATION_CONNECTION_FAILURE_CODES = [
  'DISABLED',
  'CONNECTION_REQUIRED',
  'TOKEN_EXPIRED',
  'ACCOUNT_MISMATCH',
  'ACCOUNT_PERMISSION',
  'PROVIDER_HTTP_401',
  'PROVIDER_HTTP_403',
  'PROVIDER_HTTP_429',
  'PROVIDER_UNAVAILABLE',
  'PROVIDER_UNREACHABLE',
  'PROVIDER_INVALID_RESPONSE',
  'PROVIDER_REJECTED',
  'CHECK_FAILED'
] as const;
export type PublicationConnectionFailureCode =
  (typeof PUBLICATION_CONNECTION_FAILURE_CODES)[number];
export function isPublicationConnectionFailureCode(
  value: unknown
): value is PublicationConnectionFailureCode {
  return (
    typeof value === 'string' &&
    PUBLICATION_CONNECTION_FAILURE_CODES.some((code) => code === value)
  );
}

export type PublicationLocale = 'fr-CA' | 'en';

export interface PublicationFeed extends PublicationFeedSettings {
  /** Server-provided preview copy for an external Sandbox destination only. */
  readonly sandboxSignatures?: Readonly<Record<PublicationLocale, string>>;
  /** Default publication language for automatic proposals and new drafts. */
  readonly sandboxLocale?: PublicationLocale;
  mode: 'disabled' | 'mock' | 'live';
  accountId: string | null;
  configured: boolean;
  expiresAt: string | null;
  connection: 'unchecked' | 'ready' | 'expired' | 'error';
  checkedAt: string | null;
  /** Absent with older APIs; null when no failure applies to the current credentials. */
  connectionFailureCode?: PublicationConnectionFailureCode | null;
}
/** Only editable settings participate; provider credentials and observations never do. */
export function publicationFeedSettingsSnapshot(
  feed: PublicationFeedSettings
): PublicationFeedSettings {
  return {
    id: feed.id,
    paused: feed.paused,
    autoPrepare: feed.autoPrepare,
    timezone: feed.timezone,
    weekdays: [...feed.weekdays].sort((a, b) => a - b),
    localTime: feed.localTime,
    capacity: feed.capacity,
    horizonDays: feed.horizonDays,
    ...(feed.continuousIntervalMinutes === undefined ||
    feed.continuousIntervalMinutes === 6
      ? {}
      : { continuousIntervalMinutes: feed.continuousIntervalMinutes })
  };
}
export function samePublicationFeedSettings(
  a: PublicationFeedSettings,
  b: PublicationFeedSettings
): boolean {
  return (
    JSON.stringify(publicationFeedSettingsSnapshot(a)) ===
    JSON.stringify(publicationFeedSettingsSnapshot(b))
  );
}
export interface PublicationDelivery {
  /** The saved message is authoritative. Editors change only the original copy. */
  readonly sandboxPublication?: {
    readonly locale: PublicationLocale;
    readonly editorialMessage: string;
  };
  readonly publicationFormat?: SponsorshipPublicationFormat;
  readonly photoSelections?: readonly PublicationPhotoSelection[];
  id: string;
  feedId: PublicationFeedId;
  kind: 'sponsorship' | 'news' | 'achievement' | 'campaign';
  batchId: string | null;
  message: string;
  scheduledAt: string;
  mediaId: string | null;
  mediaUrl: string | null;
  mediaAlt: string | null;
  readonly mediaDerivedHash?: string | null;
  readonly mediaTransform?: string | null;
  /** Exact private JPEG previews, in the approved collection order. */
  readonly mediaImages?: readonly {
    readonly alt: string;
    readonly sha256: string;
    readonly width: number;
    readonly height: number;
  }[];
  accountId: string;
  mode: 'disabled' | 'mock' | 'live';
  autoManaged: boolean;
  sponsors: {
    id: string;
    name: string;
    version: string;
    reviewStatus: 'pending_review' | 'approved' | 'rejected';
    /** Current payment fact; optional for compatibility with older API responses. */
    paymentStatus?: string;
    presentationApproved: boolean;
  }[];
  version: number;
  status: PublicationDeliveryStatus;
  attempts: number;
  nextAttemptAt: string | null;
  externalPostId: string | null;
  externalPostUrl: string | null;
  errorCode: string | null;
  /** Private admin diagnostic: an account outcome still requires human reconciliation. */
  accountRecoveryRequired?: boolean;
  approvedAt: string | null;
  publishedAt: string | null;
}
/** Private, scoped image catalogue. No storage keys or authorization evidence. */
export interface PublicationMediaOption {
  readonly id: string;
  readonly url: string;
  readonly alt: string;
  readonly company: string;
  readonly credit?: string | null;
  readonly contributionId?: string;
  readonly version?: string;
  readonly kind?: string;
  readonly transformations?: readonly string[];
}
export interface PublicationAutomationState {
  workerEnabled: boolean;
  workerVersion: number;
  feeds: PublicationFeed[];
  deliveries: PublicationDelivery[];
  /** Private preparation facts; absent on older API responses. Never authorizes sending. */
  queue?: PublicationPreparationQueue;
  /** Scoped, unmaterialized obligations. No draft, reservation or authorization is created. */
  readonly preparationCandidates?: readonly PublicationPreparationCandidate[];
  /** Complete persisted scope, independent of filters/pages; no publication authorization. */
  reliability?: PublicationReliability;
  summary: {
    awaitingApproval: number;
    scheduled: number;
    exceptions: number;
    publishedToday: number;
  };
}
export type PublicationPreparationReason =
  | 'AWAITING_PREPARATION'
  | 'NO_SLOT_IN_HORIZON'
  | 'INDIVIDUAL_TEXT_TOO_LONG'
  | 'INVALID_SOURCE_CONTENT'
  | 'EXISTING_BATCH_INVALID'
  | 'MANUAL_RESERVATION'
  | 'PREPARATION_FAILED'
  | 'MODERATION_REVIEW_REQUIRED'
  | 'AWAITING_APPROVAL';
export interface PublicationPreparationEntry {
  /** Private simulation preview. A previous reservation does not authorize a new slot. */
  readonly simulation?: {
    readonly text?: string;
    readonly collective?: {
      readonly participants: number;
      readonly rolloverUntil: string | null;
    };
    readonly reservedAt: string | null;
    readonly cohereSlot?: true;
    readonly obligationId?: string;
  };
  readonly minimumParticipants?: number;
  draftId: string;
  sponsorshipId: string;
  name: string;
  feedId: PublicationFeedId;
  status: 'retained' | 'deferred' | 'needs_correction';
  reason: PublicationPreparationReason;
  /** Length of the complete individual recognition block, in UTF-16 code units. */
  renderedLength: number;
  budget: number;
  createdAt: string;
  scheduledAt: string | null;
  batchId: string | null;
  deliveryId: string | null;
  deliveryStatus: PublicationDeliveryStatus | null;
  readonly publicationFormat?: SponsorshipPublicationFormat;
  /** Private possibility evaluated from a snapshot, never an allocation or authorization. */
  readonly nextOpportunity?: PublicationPreparationOpportunity;
}
/** A possible first private preparation, distinct from a persisted source draft. */
export interface PublicationPreparationCandidate {
  readonly minimumParticipants?: number;
  readonly obligationId: string;
  readonly sponsorshipId: string;
  readonly name: string;
  readonly feedId: PublicationFeedId;
  readonly publicationFormat: SponsorshipPublicationFormat;
  readonly status: 'deferred' | 'needs_correction';
  readonly reason: PublicationPreparationReason;
  readonly renderedLength: number;
  readonly budget: number;
  readonly nextOpportunity: PublicationPreparationOpportunity;
}
export type PublicationOpportunityReason =
  | 'EXISTING_PROPOSAL'
  | 'EXISTING_DATE_OUTSIDE_SEARCH'
  | 'AVAILABLE_IN_HORIZON'
  | 'AVAILABLE_AFTER_HORIZON'
  | 'SOURCE_CORRECTION_REQUIRED'
  | 'MODERATION_REVIEW_REQUIRED'
  | 'MANUAL_RESERVATION'
  | 'PROPOSAL_REPAIR_REQUIRED'
  | 'ACCOUNT_CONNECTION_REQUIRED'
  | 'ACCOUNT_RECONCILIATION_REQUIRED'
  | 'FEED_PAUSED'
  | 'FORMAT_UNAVAILABLE'
  | 'GROUP_PARTICIPANTS_REQUIRED'
  | 'CAPACITY_INSUFFICIENT'
  | 'NO_COMPATIBLE_RECURRENCE';
export type PublicationOpportunityAction =
  | 'REVIEW_PROPOSAL'
  | 'PREPARE_FEED'
  | 'REVIEW_HORIZON'
  | 'CORRECT_SOURCE'
  | 'REVIEW_MODERATION'
  | 'REPAIR_PROPOSAL'
  | 'CONFIGURE_ACCOUNT'
  | 'RECONCILE_ACCOUNT'
  | 'REVIEW_FEED'
  | 'REVIEW_FORMAT'
  | 'WAIT_FOR_GROUP'
  | 'REVIEW_CALENDAR';
export interface PublicationPreparationOpportunity {
  readonly proposedAt: string | null;
  readonly withinHorizon: boolean;
  readonly reason: PublicationOpportunityReason;
  readonly action: PublicationOpportunityAction;
  readonly evaluatedAt: string;
  /** Search is bounded and does not alter the configured preparation horizon. */
  readonly searchUntil: string;
}
export interface PublicationPreparationCounts {
  readonly individual: number;
  readonly collective: number;
  readonly waitingForGroup: number;
}
export interface PublicationPreparationQueue {
  /** Read-only suggestions for the current mock queue page. No slot is held. */
  readonly collectivePlans?: readonly {
    readonly feedId: PublicationFeedId;
    readonly publicationFormat: SponsorshipPublicationFormat;
    readonly members: readonly {
      readonly draftId: string;
      readonly obligationId: string;
    }[];
  }[];
  /** Sources without a delivery, counted across all pages of the exact scope. */
  readonly lanes?: PublicationPreparationCounts & {
    readonly sponsorshipId: string | null;
  };
  entries: PublicationPreparationEntry[];
  /** Counts cover the entire confirmed scope, independently of this page. */
  summary: { retained: number; deferred: number; needsCorrection: number };
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
  scope: 'global' | 'filtered';
  evaluatedAt: string;
}
export interface PublicationAutomationFilter {
  readonly sponsorshipId?: string;
  readonly deliveryId?: string;
  /** Offset for the preparation queue only; pages are current facts, not a frozen snapshot. */
  readonly queueOffset?: number;
}
export type PublicationAutomationCommand =
  | {
      action: 'check-visibility';
      id: string;
      version: number;
      confirmation: string;
      requestId: string;
    }
  | {
      action: 'worker';
      enabled: boolean;
      version: number;
      confirmation: 'enable-worker' | 'disable-worker';
    }
  | {
      action: 'settings';
      settings: PublicationFeedSettings;
      expectedSettings: PublicationFeedSettings;
    }
  | { action: 'pause-all' }
  | { action: 'check'; feedId: PublicationFeedId }
  | { action: 'prepare'; feedId: PublicationFeedId }
  | {
      action: 'compose';
      publicationLocale?: PublicationLocale;
      publicationFormat?: SponsorshipPublicationFormat;
      photoSelections?: readonly PublicationPhotoSelection[];
      feedId: PublicationFeedId;
      kind: PublicationDelivery['kind'];
      batchId?: string;
      message?: string;
      scheduledAt?: string;
      mediaId?: string | null;
    }
  | {
      action: 'edit';
      publicationLocale?: PublicationLocale;
      publicationFormat?: SponsorshipPublicationFormat;
      photoSelections?: readonly PublicationPhotoSelection[];
      id: string;
      version: number;
      message: string;
      scheduledAt: string;
      mediaId: string | null;
    }
  | {
      action: 'approve';
      announceSchedule?: boolean;
      id: string;
      version: number;
      confirmation: string;
      moderationDecision?: import('./moderation.js').ModerationDecisionInput;
      approveSponsors?: {
        id: string;
        version: string;
        moderationDecision?: import('./moderation.js').ModerationDecisionInput;
      }[];
    }
  | {
      action: 'reject' | 'cancel';
      id: string;
      version: number;
      confirmation: string;
      moderationDecision?: import('./moderation.js').ModerationDecisionInput;
    }
  | {
      action: 'reconcile';
      id: string;
      version: number;
      confirmation: string;
      externalPostId: string;
    }
  | {
      action: 'confirm-absent';
      id: string;
      version: number;
      confirmation: string;
      reason: string;
    };
