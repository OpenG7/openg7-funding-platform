import type {
  AdminDashboardOverview,
  AdminWorkQueueResponse
} from '@openg7/funding-core';

import {
  adminNavigation,
  navigationCount,
  type AdminNavigationLink
} from '../admin-nav/admin-navigation.js';
import type { AdminIconName } from '../admin-ui/admin-icon.component.js';

import type { AdminCockpitMetricsComponent } from './admin-cockpit-metrics.component.js';
import type { AdminCockpitActivityComponent } from './admin-cockpit-activity.component.js';
import type { AdminCockpitObligationsComponent } from './admin-cockpit-obligations.component.js';
import type { CockpitBlockState } from './cockpit-block.js';

const sites = [
  { key: 'contributions', x: 8, y: 57 },
  { key: 'invoices', x: 25, y: 59 },
  { key: 'sponsors', x: 41, y: 65 },
  { key: 'engineRoom', x: 57, y: 62 },
  { key: 'pilotage', x: 74, y: 61 },
  { key: 'publications', x: 91, y: 64 }
] as const satisfies ReadonlyArray<{
  key: AdminNavigationLink['key'];
  x: number;
  y: number;
}>;

export type FundUnit = (typeof sites)[number]['key'];
const destinations = adminNavigation.flatMap((group) => group.links);
const stations = sites.flatMap((site) => {
  const link = destinations.find(
    (entry) => entry.key === site.key && entry.visibility === 'session'
  );
  return link ? [{ ...site, link }] : [];
});

export const productionTurbines = [
  { engine: 'preflight', icon: 'shieldCheck' },
  { engine: 'calendar', icon: 'calendar' },
  { engine: 'publications', icon: 'send' },
  { engine: 'groups', icon: 'shuffle' }
] as const satisfies ReadonlyArray<{ engine: string; icon: AdminIconName }>;

interface ReadingSource {
  readonly state: CockpitBlockState;
  readonly stale: boolean;
}
export interface FundReading extends ReadingSource {
  readonly label: string;
  readonly value: number | string | null;
  readonly scope?: string;
}
function reading(source: ReadingSource) {
  return (
    label: string,
    value: number | string | null | undefined,
    scope?: string
  ): FundReading => ({
    label,
    scope,
    value: value ?? null,
    ...source
  });
}

export function cockpitStationFacts(
  summary: AdminDashboardOverview | null,
  summarySource: ReadingSource,
  finance?: AdminCockpitMetricsComponent,
  obligations?: AdminCockpitObligationsComponent,
  activity?: AdminCockpitActivityComponent
) {
  const blockSource = (block?: {
    state(): CockpitBlockState;
    stale(): boolean;
  }) =>
    reading({
      state: block?.state() ?? 'loading',
      stale: block?.stale() ?? false
    });
  const dashboard = reading(summarySource);
  const money = blockSource(finance?.block);
  const delivery = blockSource(obligations?.block);
  const journal = blockSource(activity?.block);
  const currency = finance?.selected();
  const observed = activity?.block.data();
  const amount = (value?: number | null) =>
    finance && value != null ? finance.money(value) : null;
  const totals = obligations?.block.data()?.totals;
  const open = delivery('admin.dashboard.obligations.open', totals?.open);
  return {
    contributions: [
      dashboard('admin.chain.paid', summary?.totals?.paid_contributions_count),
      money(
        'admin.dashboard.received',
        amount(currency?.grossMinor),
        currency?.currency
      ),
      money(
        'admin.cockpit.net',
        amount(currency?.netReceivedMinor),
        currency?.currency
      ),
      dashboard(
        'admin.chain.stripeProcessing',
        summary?.stripe_events?.processing
      ),
      dashboard('admin.chain.stripeFailed', summary?.stripe_events?.failed)
    ],
    invoices: [
      journal(
        'admin.chain.invoicesToday',
        observed?.todayCounts?.invoice,
        observed?.today
      )
    ],
    sponsors: [
      dashboard('admin.chain.files', summary?.sponsorship_review?.total),
      open
    ],
    engineRoom: [],
    pilotage: [],
    publications: [
      dashboard('admin.chain.planned', summary?.feed_publication?.planned),
      dashboard('admin.chain.published', summary?.feed_publication?.published),
      journal(
        'admin.chain.deliveredDay',
        observed?.todayCounts?.publication,
        observed?.today
      ),
      delivery('admin.dashboard.obligations.qualified', totals?.qualified),
      open,
      delivery('admin.chain.overdue', totals?.overdue)
    ]
  } satisfies Record<FundUnit, FundReading[]>;
}

export function fundPlaces(
  facts: ReturnType<typeof cockpitStationFacts>,
  queue: AdminWorkQueueResponse | null,
  counts: AdminWorkQueueResponse['actionCounts'],
  source: ReadingSource
) {
  const queueFact = reading(source);
  // Current responses include confirmed zeroes. Older responses may omit a category.
  const actions = (key: keyof NonNullable<typeof counts>) =>
    counts?.[key] ?? null;
  const extras: Partial<Record<FundUnit, FundReading[]>> = {
    invoices: [
      queueFact('admin.chain.missingInvoice', actions('invoice_missing')),
      queueFact(
        'admin.chain.missingCredit',
        actions('sponsorship_credit_missing')
      ),
      queueFact('admin.chain.failedEmail', actions('email_delivery_failed'))
    ],
    sponsors: [
      queueFact(
        'admin.chain.pendingFiles',
        counts ? queue?.pendingDossierCount : null
      ),
      queueFact('admin.chain.incomplete', actions('sponsorship_needs_info')),
      queueFact(
        'admin.chain.commitments',
        actions('sponsorship_needs_commitment')
      )
    ],
    pilotage: [
      queueFact('admin.chain.review', actions('sponsorship_needs_review')),
      queueFact('admin.chain.human', counts ? queue?.humanTotal : null)
    ],
    publications: [
      queueFact('admin.chain.latePublications', actions('publication_late'))
    ]
  };
  return stations.map((site) => {
    const count =
      site.link.badgeKey && counts
        ? navigationCount(site.link.badgeKey, counts, queue?.navigationCounts)
        : null;
    const primary = site.link.badgeKey
      ? queueFact('admin.chain.actions.' + site.key, count)
      : facts[site.key][0];
    return {
      ...site,
      count,
      primary,
      title: 'admin.chain.names.' + site.key,
      description: 'admin.chain.descriptions.' + site.key,
      facts: [...facts[site.key], ...(extras[site.key] ?? [])]
    };
  });
}

export type FundPlace = ReturnType<typeof fundPlaces>[number];
