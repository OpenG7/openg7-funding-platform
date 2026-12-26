import type {
  PublicationFeedId,
  PublicationPreparationQueue,
  PublicationRecognitionSource,
  SponsorshipPublicationFormat
} from '@openg7/funding-core';

import { selectPublicationRecognitionSources } from '../../../../packages/funding-core/src/index.js';

export interface CollectiveCandidate {
  feedId: PublicationFeedId;
  publicationFormat: SponsorshipPublicationFormat;
  source: PublicationRecognitionSource;
  obligationId: string;
  capacity: number;
  minimum: number;
  budget: number;
}

/** Oldest first. These are editorial candidates, never a reservation or a delivery. */
export function collectivePlans(candidates: readonly CollectiveCandidate[]) {
  type Plan = NonNullable<
    PublicationPreparationQueue['collectivePlans']
  >[number];
  const plans: Plan[] = [];
  const pools = new Map<string, CollectiveCandidate[]>();
  for (const item of candidates) {
    const key = item.feedId + '/' + item.publicationFormat;
    const pool = pools.get(key) ?? [];
    pool.push(item);
    pools.set(key, pool);
  }
  for (const pool of pools.values()) {
    while (pool.length >= 2) {
      const first = pool.shift()!;
      const { feedId, publicationFormat, capacity, budget } = first;
      if (first.minimum > capacity) continue;
      const group = [first];
      const partners = new Set([first.source.contributionId]);
      for (const item of pool) {
        if (group.length >= capacity) break;
        if (partners.has(item.source.contributionId) || item.minimum > capacity)
          continue;
        const selection = selectPublicationRecognitionSources({
          existingSources: group.map((m) => m.source),
          candidates: [item.source],
          capacity,
          budget
        });
        if (selection.retained.length !== group.length + 1) continue;
        group.push(item);
        partners.add(item.source.contributionId);
      }
      const minimum = Math.max(...group.map((m) => m.minimum));
      if (group.length < minimum) continue;
      // Six compatible partners with capacity five should form 4 + 2.
      if (pool.length === group.length && group.length > minimum) group.pop();
      for (const member of group.slice(1)) pool.splice(pool.indexOf(member), 1);
      plans.push({
        feedId,
        publicationFormat,
        members: group.map((m) => ({
          draftId: m.source.id,
          obligationId: m.obligationId
        }))
      });
    }
  }
  return plans;
}
