import type {
  AdminAttentionItem,
  AdminAttentionItemType,
  AdminAttentionSeverity,
  AdminWorkQueueQuery,
  AdminWorkQueueResponse
} from '@openg7/funding-core';

import {
  DAY,
  WORK_QUEUE_PRIORITIES,
  WORK_QUEUE_TYPES,
  localDay
} from './contracts.js';

export function workQueueActionCounts(
  items: readonly AdminAttentionItem[]
): Record<AdminAttentionItemType, number> {
  const counts = Object.fromEntries(
    WORK_QUEUE_TYPES.map((type) => [type, 0])
  ) as Record<AdminAttentionItemType, number>;
  for (const item of items)
    if (item.severity !== 'informational') counts[item.type]++;
  return counts;
}

export const paginateWorkQueue = (
  items: readonly AdminAttentionItem[],
  now: Date,
  query: AdminWorkQueueQuery = {},
  missingSources: readonly string[] = [],
  pendingDossierCount: number | null = null
): AdminWorkQueueResponse => {
  const inScope = items.filter(
    (item) =>
      (!query.sponsorshipId ||
        item.contributionId === query.sponsorshipId ||
        item.sponsorshipId === query.sponsorshipId ||
        item.relatedContributionIds?.includes(query.sponsorshipId)) &&
      (!query.deliveryId ||
        item.publicationId === query.deliveryId ||
        item.relatedDeliveryIds?.includes(query.deliveryId))
  );
  items = inScope;
  if (query.sponsorshipId || query.deliveryId) {
    const dossiers = new Set(
      items
        .filter((item) => item.severity !== 'informational')
        .flatMap(
          (item) =>
            item.relatedContributionIds ??
            [item.contributionId ?? item.sponsorshipId].filter(
              (id): id is string => !!id
            )
        )
        .filter((id) => !query.sponsorshipId || id === query.sponsorshipId)
    );
    pendingDossierCount = missingSources.length ? null : dossiers.size;
  }
  const counts = Object.fromEntries(
    WORK_QUEUE_PRIORITIES.map((priority) => [
      priority,
      items.filter((item) => item.severity === priority).length
    ])
  ) as Record<AdminAttentionSeverity, number>;
  const typeCounts = Object.fromEntries(
    WORK_QUEUE_TYPES.map((type) => [
      type,
      items.filter((item) => item.type === type).length
    ])
  ) as Record<AdminAttentionItemType, number>;
  const today = localDay(now.toISOString());
  const todayItem = (item: AdminAttentionItem): boolean =>
    item.intervention?.responsibility !== 'platform' &&
    (item.severity === 'urgent' ||
      item.severity === 'today' ||
      Boolean(item.dueAt && localDay(item.dueAt) <= today));
  const filtered = items.filter((item) => {
    if (query.itemId && item.id !== query.itemId) return false;
    if (query.type === 'awaiting_sponsor_form') {
      if (
        item.type !== 'sponsorship_needs_info' ||
        item.facts['awaitingSponsorForm'] !== true
      )
        return false;
    } else if (query.type && item.type !== query.type) return false;
    if (query.priority && item.severity !== query.priority) return false;
    if (
      (query.emailTemplate || query.emailError) &&
      item.type !== 'email_delivery_failed'
    )
      return false;
    if (
      query.emailTemplate &&
      item.facts['templateKey'] !== query.emailTemplate
    )
      return false;
    if (query.emailError && item.facts['errorCategory'] !== query.emailError)
      return false;
    if (query.due === 'today') return todayItem(item);
    if (query.due === 'overdue')
      return Boolean(item.dueAt && Date.parse(item.dueAt) < now.getTime());
    if (query.due === 'this_week')
      return Boolean(
        item.dueAt &&
        localDay(item.dueAt) >= today &&
        localDay(item.dueAt) <=
          localDay(new Date(now.getTime() + 7 * DAY).toISOString())
      );
    if (query.due === 'undated') return !item.dueAt;
    return true;
  });
  const pageSize = Math.max(1, Math.min(100, query.pageSize ?? 25));
  const page = Math.max(
    1,
    Math.min(
      query.page ?? 1,
      Math.max(1, Math.ceil(filtered.length / pageSize))
    )
  );
  const recommendations: AdminAttentionItem[] = [];
  const emailGroups = new Map<
    string,
    { template: string; error: string; count: number }
  >();
  if (query.overview) {
    for (const item of items) {
      if (
        recommendations.length < 3 &&
        item.severity !== 'informational' &&
        !recommendations.some((candidate) => candidate.type === item.type)
      )
        recommendations.push(item);
      if (
        item.type !== 'email_delivery_failed' ||
        (query.priority && item.severity !== query.priority)
      )
        continue;
      const template = String(item.facts['templateKey'] ?? '');
      const error = String(item.facts['errorCategory'] ?? 'inconnue');
      const key = JSON.stringify([template, error]);
      const group = emailGroups.get(key) ?? { template, error, count: 0 };
      group.count++;
      emailGroups.set(key, group);
    }
  }
  return {
    available: missingSources.length === 0,
    coverage: missingSources.length ? 'unavailable' : 'complete',
    missingSources,
    pendingDossierCount: missingSources.length ? null : pendingDossierCount,
    generatedAt: now.toISOString(),
    timezone: 'America/Toronto',
    total: items.length,
    humanTotal: missingSources.length
      ? null
      : items.filter(
          (item) =>
            item.severity !== 'informational' &&
            item.intervention?.responsibility !== 'platform'
        ).length,
    platformTotal: missingSources.length
      ? null
      : items.filter((item) => item.intervention?.responsibility === 'platform')
          .length,
    filteredTotal: filtered.length,
    todayTotal: items.filter(todayItem).length,
    counts,
    typeCounts,
    actionCounts: workQueueActionCounts(items),
    page,
    pageSize,
    items: filtered.slice((page - 1) * pageSize, page * pageSize),
    firstSponsorshipId:
      items.find(
        (item) => item.sponsorshipId && item.severity !== 'informational'
      )?.sponsorshipId ?? null,
    ...(query.overview
      ? {
          overview: {
            recommendations,
            emailGroups: [...emailGroups.values()].sort(
              (a, b) =>
                b.count - a.count ||
                a.template.localeCompare(b.template) ||
                a.error.localeCompare(b.error)
            )
          }
        }
      : {})
  };
};
