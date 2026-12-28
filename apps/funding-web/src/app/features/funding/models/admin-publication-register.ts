import type {
  AdminSponsorshipProgress,
  PublicationDelivery
} from '@openg7/funding-core';

import { qualifiedPublicationEvidence } from './admin-sponsorship-workspace.js';

export function hasPublicationIncident(item: PublicationDelivery): boolean {
  return (
    item.status === 'blocked' ||
    item.status === 'uncertain' ||
    !!item.accountRecoveryRequired ||
    !!item.errorCode
  );
}

function searchable(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export function publicationRegisterRows(
  deliveries: readonly PublicationDelivery[],
  filters: { search: string; feed: string; state: string; mode: string }
) {
  const needle = searchable(filters.search.trim());
  const time = (item: PublicationDelivery) =>
    Date.parse(item.publishedAt || item.scheduledAt) || 0;
  return deliveries
    .filter(
      (item) =>
        (!filters.feed || item.feedId === filters.feed) &&
        (!filters.mode || item.mode === filters.mode) &&
        (!filters.state ||
          (filters.state === 'incidents'
            ? hasPublicationIncident(item)
            : item.status === filters.state)) &&
        (!needle ||
          [
            item.id,
            item.accountId,
            item.message,
            item.externalPostId,
            item.batchId,
            ...item.sponsors.flatMap((sponsor) => [sponsor.name, sponsor.id])
          ].some((value) => value && searchable(value).includes(needle)))
    )
    .sort((a, b) => time(b) - time(a) || a.id.localeCompare(b.id));
}

/** A provider result is not proof for every passage in a collective delivery. */
export function deliveryEvidence(
  item: PublicationDelivery,
  sponsorId: string,
  dossier: AdminSponsorshipProgress
) {
  if (
    item.mode !== 'live' ||
    item.status !== 'published' ||
    dossier.contributionId !== sponsorId ||
    !item.sponsors.some((sponsor) => sponsor.id === sponsorId)
  )
    return [];
  return (dossier.commitment?.obligations ?? []).flatMap((obligation) => {
    const evidence = qualifiedPublicationEvidence(dossier, obligation.id);
    return evidence &&
      evidence.deliveryId === item.id &&
      evidence.target + ':' + evidence.channel === item.feedId
      ? [evidence]
      : [];
  });
}
