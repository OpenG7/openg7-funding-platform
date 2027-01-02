import type { SponsorshipCommitmentRecord } from './sponsorship-commitments.js';
import type { SponsorshipFulfilmentEvidence } from './sponsorship-fulfilment.js';

export function isAwaitingSponsorForm(record: {
  readonly paymentStatus: string;
  readonly reviewStatus: string | null;
  readonly refundStatus: string;
  readonly detailsSubmittedAt: string | null;
  readonly detailsAdminCompletedAt?: string | null;
}): boolean {
  return (
    record.paymentStatus === 'paid' &&
    record.reviewStatus === 'pending_review' &&
    record.refundStatus === 'not_requested' &&
    record.detailsSubmittedAt === null &&
    !record.detailsAdminCompletedAt
  );
}

export type SponsorshipDossierTab =
  | 'overview'
  | 'identity'
  | 'media'
  | 'publication'
  | 'billing'
  | 'refund'
  | 'audit';
export type SponsorshipMilestoneId =
  'payment' | 'identity' | 'media' | 'review' | 'billing' | 'publication';
export type SponsorshipProgressState =
  | 'complete'
  | 'pending'
  | 'blocked'
  | 'error'
  | 'partial'
  | 'cancelled'
  | 'not_required';

export interface SponsorshipMilestone {
  readonly id: SponsorshipMilestoneId;
  readonly state: SponsorshipProgressState;
  readonly reason: string;
  readonly tab: SponsorshipDossierTab;
}
export interface SponsorshipProgressDocument {
  readonly id: string;
  readonly number: string;
  readonly kind: 'invoice' | 'credit_note';
  readonly amountMinor: number;
  readonly currency: string;
  readonly issuedAt: string;
}
export interface SponsorshipProgressPublication {
  readonly id: string;
  /** Exact promised passage; absent for legacy declarations. */
  readonly obligationId?: string | null;
  readonly channel: string;
  readonly target: string;
  readonly status: string;
  readonly batchStatus: string | null;
  readonly slotStatus: string | null;
  readonly deliveryStatus: string | null;
  readonly deliveryMode: 'disabled' | 'mock' | 'live' | null;
  /** Present for deliveries managed by the automatic publication engine. */
  readonly deliveryId?: string | null;
  readonly deliveryError?: string | null;
  readonly feedPaused?: boolean | null;
  readonly workerEnabled?: boolean | null;
  readonly nextAttemptAt?: string | null;
  readonly publicUrl?: string | null;
  readonly scheduledAt: string | null;
  readonly publishedAt: string | null;
}
export type SponsorshipPublicationWorkflowState =
  | 'waiting'
  | 'action_required'
  | 'blocked'
  | 'error'
  | 'uncertain'
  | 'complete';

/** Read-only operational projection; it grants no approval or delivery authority. */
export interface SponsorshipPublicationWorkflowStep {
  readonly state: SponsorshipPublicationWorkflowState;
  readonly responsibility: 'admin' | 'platform' | 'none';
  readonly reason: string;
}
export interface SponsorshipPublicationWorkflowObligation extends SponsorshipPublicationWorkflowStep {
  readonly obligationId: string;
  readonly channel: string;
  readonly target: string;
  readonly ordinal: number;
  readonly deliveryId: string | null;
  readonly scheduledAt: string | null;
}
export interface SponsorshipPublicationWorkflow extends SponsorshipPublicationWorkflowStep {
  readonly obligations: readonly SponsorshipPublicationWorkflowObligation[];
}
export interface AdminSponsorshipProgress {
  readonly calendarAi?: import('./calendar-ai.js').CalendarAiObservation;
  /** Qualified delivery-time evidence only; historical declarations remain separate. */
  readonly qualifiedFulfilmentEvidenceIds?: readonly string[];
  /** Absent on older servers; never infer platform work from a date alone. */
  readonly publicationWorkflow?: SponsorshipPublicationWorkflow;
  readonly fulfilmentEvidence?: readonly SponsorshipFulfilmentEvidence[];
  readonly commitment?: SponsorshipCommitmentRecord | null;
  /** Absent on older servers: never infer visibility from review or feed status. */
  readonly website?: {
    /** Exact open passage begun by the current visibility decision; absent on older APIs. */
    readonly refreshObligationId?: string | null;
    readonly visible: boolean;
    readonly held: boolean;
    readonly canPublish: boolean;
    readonly version: string;
    readonly blockers: readonly string[];
  };
  readonly publicationCompletion?: {
    readonly done: number;
    readonly total: number;
  };
  readonly preparationActivityId?: string | null;
  readonly contributionId: string;
  readonly reference: string;
  readonly companyName: string | null;
  readonly version: string;
  readonly amountMinor: number;
  readonly currency: string;
  readonly paymentStatus: string;
  readonly reviewStatus: string;
  readonly publicConsent: boolean;
  readonly publicEligible: boolean;
  readonly feedStatus: string;
  readonly publicationBlockers?: readonly string[];
  readonly milestones: readonly SponsorshipMilestone[];
  readonly next: {
    readonly reason: string;
    readonly tab: SponsorshipDossierTab;
    readonly adminUrl: string;
  };
  readonly documents: readonly SponsorshipProgressDocument[];
  readonly publications: readonly SponsorshipProgressPublication[];
  readonly refund: {
    readonly workflow: string;
    readonly state: SponsorshipProgressState;
    readonly confirmedAmountMinor: number;
    readonly creditMissing: boolean;
    readonly hasError: boolean;
  };
  readonly failedEmails: readonly {
    readonly id: string;
    readonly template: string;
    /** Delivery incidents include uncertain results. Absent on older servers means failed. */
    readonly status?: 'failed' | 'uncertain';
  }[];
  readonly failedStripeEvents: readonly {
    readonly id: string;
    readonly type: string;
  }[];
}
export interface SponsorshipWebsiteVisibilityRequest {
  /** Explicit reconciliation of the same open passage after later media selection. */
  readonly refresh?: {
    readonly requestId: string;
    readonly obligationId: string;
    readonly expectedVersion: number;
  };
  readonly contributionId: string;
  readonly expectedVersion: string;
  readonly visible: boolean;
  readonly confirmed: true;
}
export interface AdminSponsorshipProgressResponse {
  readonly status: 'ok' | 'empty' | 'not_found' | 'unavailable';
  readonly generatedAt: string;
  readonly dossier: AdminSponsorshipProgress | null;
}
