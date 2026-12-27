import type { ParamMap, Router, UrlTree } from '@angular/router';
import type { AdminAttentionItem } from '@openg7/funding-core';

export const queuePath = '/admin/fundraiser/attention';

/** Keep the list position without forwarding unrelated parameters or nesting return links. */
export function workQueueReturn(
  router: Router,
  source: 'attention' | 'assistant',
  params: ParamMap | undefined
): string {
  const keys =
    source === 'attention'
      ? ['type', 'priority', 'due', 'page', 'itemId']
      : ['type', 'priority', 'page', 'selected', 'emailTemplate', 'emailError'];
  return router.serializeUrl(
    router.createUrlTree(['/admin/fundraiser/' + source], {
      queryParams: Object.fromEntries(
        keys
          .filter((key) => params?.has(key))
          .map((key) => [key, params?.get(key)])
      )
    })
  );
}

export function workItemUrl(item: AdminAttentionItem): string {
  const url = item.adminUrl;
  return url &&
    /^\/admin\/fundraiser(?:[/?#]|$)/.test(url) &&
    !url.includes('\\')
    ? url
    : queuePath;
}

export function workItemLink(
  router: Router,
  item: AdminAttentionItem,
  returnTo?: string
): UrlTree {
  const tree = router.parseUrl(workItemUrl(item));
  if (returnTo) tree.queryParams = { ...tree.queryParams, returnTo };
  return tree;
}
