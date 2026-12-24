import type {
  AdminPreparationCheck,
  AdminServicePreparationReceipt
} from '@openg7/funding-core';

import type { SandboxControl } from '../../models/sandbox-workshop.js';

export type PreflightExaminationTranslate = (key: string) => string;

export type PreflightApprovalGuidance =
  | 'readonly'
  | 'busy'
  | 'unavailable'
  | 'uncertain'
  | 'session-inactive'
  | 'stale'
  | 'dirty'
  | 'buffer-readonly'
  | 'recorded'
  | 'missing-draft'
  | 'incomplete'
  | 'closed';

export interface PreflightApprovalGuidanceInput {
  readonly canApprove: boolean;
  readonly readOnly: boolean;
  readonly busy: boolean;
  readonly ready: boolean;
  readonly uncertain: boolean;
  readonly sessionInactive: boolean;
  readonly stale: boolean;
  readonly draftDirty: boolean;
  readonly socialEditable: boolean;
  readonly hasDecision: boolean;
  readonly hasDraft: boolean;
  readonly serviceClosed: boolean;
  readonly hasBlockers: boolean;
  readonly canDecide: boolean;
}

/** Explain the component's existing approval guards; this does not grant authority. */
export function preflightApprovalGuidance(
  input: PreflightApprovalGuidanceInput
): PreflightApprovalGuidance | null {
  if (input.canApprove) return null;
  if (input.readOnly) return 'readonly';
  if (input.busy) return 'busy';
  if (!input.ready) return 'unavailable';
  if (input.uncertain) return 'uncertain';
  if (input.sessionInactive) return 'session-inactive';
  if (input.stale) return 'stale';
  if (input.draftDirty)
    return input.socialEditable ? 'dirty' : 'buffer-readonly';
  if (input.hasDecision) return 'recorded';
  if (!input.hasDraft) return 'missing-draft';
  if (input.serviceClosed) return 'closed';
  if (input.hasBlockers) return 'incomplete';
  return input.canDecide ? 'incomplete' : 'closed';
}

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
  'website_draft_outdated',
  'recognition_hidden',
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
  code: string,
  receipt?: AdminServicePreparationReceipt | null
): string {
  if (
    code === 'service_draft_missing' &&
    receipt?.service.channel === 'website'
  ) {
    const { service, siblings, dossier } = receipt;
    if (
      siblings.some(
        (other) =>
          other.channel === 'website' &&
          other.target === service.target &&
          other.ordinal < service.ordinal &&
          !['fulfilled', 'adjusted'].includes(other.obligationState)
      )
    )
      return translate('blockerReasons.website_previous');
    switch (dossier?.websitePreparationState) {
      case 'worker_stopped':
        return translate('blockerReasons.website_stopped');
      case 'unavailable':
        return translate('blockerReasons.website_unavailable');
      case 'ineligible':
        return translate('blockerReasons.website_ineligible');
      default:
        return translate('blockerReasons.website_pending');
    }
  }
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

export function preflightControl(
  code: string,
  website: boolean
): SandboxControl | null {
  if (
    code === 'sponsor_review_required' ||
    code === 'moderation_review_required'
  )
    return 'review';
  if (
    code === 'commitment_needs_confirmation' ||
    code === 'obligation_unverified'
  )
    return 'agreement';
  switch (guidedCheckKey(blockerOwnerCode(code))) {
    case 'dossierReview':
      return 'review';
    case 'media':
      return 'media';
    case 'identity':
      return 'identity';
    case 'payment':
      return 'payment';
    case 'agreement':
      return 'agreement';
    case 'draft':
    case 'textReview':
      return website ? 'website' : null;
    case 'content':
      return 'website';
    default:
      return null;
  }
}

export type InterventionAction =
  SandboxControl | 'consent' | 'textReview' | 'workshop' | 'text' | 'details';

export interface Intervention {
  action: InterventionAction;
  codes: string[];
  checks: AdminPreparationCheck[];
}

/** Group by the in-room action, preserving every original reason and check. */
export function preflightInterventions(
  receipt: AdminServicePreparationReceipt,
  blockers: readonly string[]
) {
  const website = receipt.service.channel === 'website';
  const groups = new Map<InterventionAction, Intervention>();
  function add(action: InterventionAction, code: string): void {
    const group = groups.get(action);
    if (group) group.codes.push(code);
    else groups.set(action, { action, codes: [code], checks: [] });
  }
  const missing = (code: string) =>
    receipt.checks.some(
      (check) => check.code === code && check.state === 'missing'
    );
  for (const code of new Set(blockers)) {
    // Funding can report one moderation blocker for two distinct reviews.
    if (
      code === 'moderation_review_required' &&
      receipt.draft?.kind === 'publication' &&
      missing('draft_moderation_review')
    ) {
      add('textReview', code);
      if (!missing('moderation_review')) continue;
    }
    if (code === 'public_consent_missing') add('consent', code);
    else if (
      code === 'service_draft_missing' ||
      code === 'service_draft_ambiguous'
    )
      add(website ? 'website' : 'workshop', code);
    else if (code === 'publication_draft_incomplete')
      add(website ? 'website' : 'text', code);
    else add(preflightControl(code, website) ?? 'details', code);
  }
  const remaining = receipt.checks.filter((check) => {
    if (check.state !== 'missing') return true;
    const key = guidedCheckKey(check.code);
    const action =
      key === 'consent'
        ? 'consent'
        : !website && key === 'textReview'
          ? 'textReview'
          : !website && key === 'draft'
            ? 'workshop'
            : preflightControl(check.code, website);
    const group = action && groups.get(action);
    if (!group) return true;
    group.checks.push(check);
    return false;
  });
  const order: InterventionAction[] = [
    'identity',
    'website',
    'payment',
    'consent',
    'media',
    'review',
    'agreement',
    'workshop',
    'text',
    'textReview',
    'details'
  ];
  return {
    groups: [...groups.values()].sort(
      (a, b) => order.indexOf(a.action) - order.indexOf(b.action)
    ),
    remaining
  };
}
