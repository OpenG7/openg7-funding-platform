import type {
  AdminPreparationCheck,
  AdminServicePreparationReceipt
} from '@openg7/funding-core';

export type PreflightExaminationTranslate = (key: string) => string;

const knownChecks = [
  'payment_confirmed',
  'accepted_offer',
  'company',
  'consent',
  'consent_public',
  'website',
  'website_content',
  'publication_draft',
  'media',
  'publication_content',
  'source',
  'draft',
  'agreement',
  'content',
  'media_rights',
  'editorial_review',
  'public_consent',
  'sponsor_review',
  'moderation_review',
  'service_draft_identified',
  'draft_moderation_review'
] as const;

const knownBlockers = [
  'public_consent_missing',
  'sponsor_review_required',
  'moderation_review_required',
  'company_missing',
  'presentation_missing',
  'required_media_missing',
  'prepared_media_stale',
  'prepared_media_unavailable',
  'service_draft_missing',
  'obligation_blocked',
  'service_closed'
] as const;

export function preflightCheckLabel(
  translate: PreflightExaminationTranslate,
  check: AdminPreparationCheck
): string {
  return translate(
    `checks.${knownChecks.includes(check.code as (typeof knownChecks)[number]) ? check.code : 'other'}`
  );
}

export function preflightCheckState(
  translate: PreflightExaminationTranslate,
  check: AdminPreparationCheck
): string {
  return translate(`checkStates.${check.state}`);
}

export function preflightBlockerLabel(
  translate: PreflightExaminationTranslate,
  code: string
): string {
  if (knownBlockers.includes(code as (typeof knownBlockers)[number]))
    return translate('blockerReasons.' + code);
  const family = /payment|refund/.test(code)
    ? 'payment'
    : /consent/.test(code)
      ? 'consent'
      : /media|image|logo/.test(code)
        ? 'media'
        : /draft|content|preparation/.test(code)
          ? 'content'
          : /offer|commitment|agreement/.test(code)
            ? 'agreement'
            : /review|moderation/.test(code)
              ? 'review'
              : 'other';
  return translate(`blockers.${family}`);
}

export function preflightOwnerUrl(
  url: string | null | undefined
): string | null {
  return url &&
    /^\/admin\/fundraiser\/(?:sponsors|campaigns|publications)(?:[/?]|$)/.test(
      url
    ) &&
    !/[\\\x00-\x20]/.test(url)
    ? url
    : null;
}

export function guidedCheckKey(code: string): string {
  if (/payment|refund/.test(code)) return 'payment';
  if (/offer|agreement/.test(code)) return 'agreement';
  if (/consent/.test(code)) return 'consent';
  if (code === 'sponsor_review' || code === 'moderation_review')
    return 'dossierReview';
  if (/media|image|logo/.test(code)) return 'media';
  if (code === 'draft_moderation_review' || code === 'editorial_review')
    return 'textReview';
  if (
    code === 'service_draft_identified' ||
    code === 'publication_draft' ||
    code === 'draft'
  )
    return 'draft';
  if (/company|identity/.test(code)) return 'identity';
  if (/content|website/.test(code)) return 'content';
  return 'other';
}

export function guidedOwnerUrl(
  receipt: AdminServicePreparationReceipt | null,
  code: string
): string | null {
  if (!receipt) return null;
  if (guidedCheckKey(code) === 'draft')
    return (
      preflightOwnerUrl(receipt.links.edit) ??
      `/admin/fundraiser/preflight?view=publication&workshopSponsorshipId=${receipt.contributionId}&publicationReturn=${receipt.contributionId}`
    );
  const targets: Record<string, readonly string[]> = {
    payment: ['billing', 'dossier-billing'],
    agreement: ['publication', 'dossier-agreement'],
    dossierReview: ['publication', 'dossier-review'],
    media: ['media', 'dossier-media-gallery'],
    identity: ['identity', 'dossier-identity'],
    content: ['media', 'dossier-website-settings'],
    textReview: ['media', 'dossier-website-settings'],
    other: ['publication', 'dossier-review']
  };
  const target = targets[guidedCheckKey(code)];
  return target
    ? `/admin/fundraiser/sponsors?sponsorshipId=${receipt.contributionId}&tab=${target[0]}#${target[1]}`
    : null;
}

export function blockerOwnerCode(code: string): string {
  if (code === 'company_missing') return 'company';
  if (code === 'presentation_missing') return 'publication_content';
  if (code === 'obligation_blocked' || code === 'service_closed')
    return 'accepted_offer';
  return code;
}
