import type { SponsorshipAttentionRecord } from './fund-contributions.repository.js';

// Read-only eligibility shared by attention, reminders and dossier preparation.
// These checks grant neither review approval nor publication authorization.
export const isActionableSponsorship = (
  record: SponsorshipAttentionRecord
): boolean =>
  record.paymentStatus === 'paid' && record.refundStatus === 'not_requested';

export const isApprovedActionableSponsorship = (
  record: SponsorshipAttentionRecord
): boolean =>
  isActionableSponsorship(record) && record.reviewStatus === 'approved';

/** Sponsor edits remain separate from review and publication eligibility. */
export const isEditableSponsorship = (record: {
  readonly paymentStatus: string;
  readonly reviewStatus: string | null;
}): boolean =>
  ['paid', 'refunded', 'disputed'].includes(record.paymentStatus) &&
  record.reviewStatus !== 'rejected';

export const reviewReadyAt = (
  record: SponsorshipAttentionRecord
): string | null =>
  record.detailsSubmittedAt ?? record.detailsAdminCompletedAt ?? null;

export const missingFicheFields = (
  record: SponsorshipAttentionRecord
): readonly string[] => {
  const missing: string[] = [];
  if (reviewReadyAt(record) === null) {
    missing.push('formulaire_non_soumis');
  }
  if (!record.hasCompanyName) {
    missing.push('nom_entreprise');
  }
  if (!record.hasContactEmail) {
    missing.push('courriel_contact');
  }
  return missing;
};

export const hasCompleteFiche = (record: SponsorshipAttentionRecord): boolean =>
  missingFicheFields(record).length === 0;

export const needsSponsorshipInformation = (
  record: SponsorshipAttentionRecord
): boolean =>
  isActionableSponsorship(record) &&
  record.reviewStatus !== 'rejected' &&
  !hasCompleteFiche(record);

export interface SponsorshipInformationRequestSource {
  readonly record: SponsorshipAttentionRecord;
  readonly recipient: string | null;
}

export const canRequestSponsorshipInformation = (
  source: SponsorshipInformationRequestSource
): boolean =>
  needsSponsorshipInformation(source.record) &&
  Boolean(
    source.recipient && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(source.recipient)
  );

/** Contacting the sponsor never records an agreement or grants visibility. */
export const canRequestSponsorshipConsent = (
  source: SponsorshipInformationRequestSource & { readonly consent: boolean }
): boolean =>
  source.consent === false &&
  isActionableSponsorship(source.record) &&
  source.record.reviewStatus !== 'rejected' &&
  Boolean(
    source.recipient && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(source.recipient)
  );

/** The private dossier link goes only to the payment address, independently of profile consent. */
export const canRequestSponsorshipMediaConsent = (
  source: {
    readonly record: SponsorshipAttentionRecord;
    readonly accessRecipient: string | null;
  },
  mediaCount: number
): boolean =>
  mediaCount > 0 &&
  mediaCount <= 100 &&
  isActionableSponsorship(source.record) &&
  source.record.reviewStatus !== 'rejected' &&
  Boolean(
    source.accessRecipient &&
    source.accessRecipient.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(source.accessRecipient)
  );

export const isSponsorshipAwaitingReview = (
  record: SponsorshipAttentionRecord
): boolean =>
  isActionableSponsorship(record) &&
  hasCompleteFiche(record) &&
  record.reviewStatus === 'pending_review';
