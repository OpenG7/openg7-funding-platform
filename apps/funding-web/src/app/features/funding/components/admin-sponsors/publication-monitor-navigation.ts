import { preflightWorkspacePath } from '../../models/admin-preflight-workspace.js';
import { publicationBlockerTab } from '../../models/admin-sponsorship-workspace.js';

/** Navigation identifiers only: never carry proposal contents or private contacts. */
export const publicationDeskPath = preflightWorkspacePath;
export const publicationMonitorSponsorsPath = '/admin/fundraiser/sponsors';

export function publicationExternalUrl(
  value: string | null | undefined
): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export interface PublicationBlockerNavigation {
  readonly path: string;
  readonly queryParams: Record<string, string>;
  readonly fragment: string | undefined;
}

export function publicationReturnId(
  value: string | null | undefined
): string | null {
  return value && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value)
    ? value
    : null;
}

export function publicationDeskParams(
  contributionId: string,
  reference: string,
  obligationId?: string | null
): Record<string, string | null> {
  return {
    view: 'desk',
    deskSearch: reference.slice(0, 120),
    deskPage: null,
    deskStatus: null,
    sponsorshipId: null,
    obligationId: null,
    workshopSponsorshipId: null,
    reviewReturn: obligationId ?? null,
    publicationReturn: contributionId
  };
}

export function publicationExaminationParams(
  contributionId: string,
  obligationId: string
): Record<string, string> {
  return {
    view: 'desk',
    sponsorshipId: contributionId,
    obligationId,
    publicationReturn: contributionId
  };
}

export function publicationWorkshopParams(
  contributionId: string
): Record<string, string> {
  return {
    view: 'publication',
    workshopSponsorshipId: contributionId,
    publicationReturn: contributionId
  };
}

/** Route a blocker to its owning dossier section or exact examination row. */
export function publicationBlockerNavigation(
  contributionId: string,
  code: string,
  unresolvedConsentObligationId: string | null
): PublicationBlockerNavigation {
  if (/consent/.test(code) && unresolvedConsentObligationId !== null)
    return {
      path: publicationDeskPath,
      queryParams: publicationExaminationParams(
        contributionId,
        unresolvedConsentObligationId
      ),
      fragment: undefined
    };

  const ownerTab = /media|presentation/.test(code)
    ? 'media'
    : /identity|company|organization|contact|public_name/.test(code)
      ? 'identity'
      : /commitment|^review(?:_|$)/.test(code)
        ? 'publication'
        : /payment|refund/.test(code)
          ? 'billing'
          : publicationBlockerTab(code);
  const fragment =
    code === 'presentation_missing' || code === 'public_presentation'
      ? 'dossier-website-settings'
      : /commitment/.test(code)
        ? 'dossier-agreement'
        : /^review(?:_|$)/.test(code)
          ? 'dossier-review'
          : /payment|refund/.test(code)
            ? 'dossier-payment'
            : 'dossier-' + ownerTab;

  return {
    path: publicationMonitorSponsorsPath,
    queryParams: { sponsorshipId: contributionId, tab: ownerTab },
    fragment
  };
}
