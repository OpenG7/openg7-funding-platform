import type { AdminWorkQueueResponse } from '@openg7/funding-core';

import type en from '../../../../../assets/i18n/admin-base.en.json';
import type fr from '../../../../../assets/i18n/admin-base.fr-CA.json';
import { campaignsPath } from '../../models/admin-campaigns-navigation.js';
import { preflightWorkspacePath } from '../../models/admin-preflight-workspace.js';
import { queuePath } from '../../models/admin-work-queue-navigation.js';
import type { AdminIconName } from '../admin-ui/admin-icon.component.js';

type NavLabel = keyof typeof fr.admin.nav & keyof typeof en.admin.nav;
type AdminPath = '/admin/fundraiser' | `/admin/fundraiser/${string}`;
export type NavigationBadge =
  'attention' | 'sponsors' | 'invoices' | 'publications' | 'email';
export type NavigationVisibility =
  'session' | 'ownerActions' | 'identifiedOwner';

export interface AdminNavigationLink {
  readonly key: NavLabel | 'engineRoom' | 'sponsorsQuality' | 'access';
  readonly url: AdminPath;
  readonly icon: AdminIconName;
  readonly labelKey?:
    | 'admin.engineRoom.title'
    | 'admin.sponsorsQuality.nav'
    | 'admin.access.title';
  readonly workspacePaths?: readonly AdminPath[];
  readonly includeChildren?: boolean;
  readonly badgeKey?: NavigationBadge;
  readonly visibility: NavigationVisibility;
}

interface AdminNavigationGroup {
  readonly key: NavLabel;
  readonly links: readonly AdminNavigationLink[];
}

export function navigationCount(
  key: NavigationBadge,
  counts: AdminWorkQueueResponse['actionCounts'] | null
): number {
  if (!counts) return 0;
  if (key === 'attention')
    return Object.values(counts).reduce((sum, n) => sum + (n ?? 0), 0);
  if (key === 'sponsors')
    return (
      (counts.sponsorship_needs_info ?? 0) +
      (counts.sponsorship_needs_commitment ?? 0) +
      (counts.sponsorship_needs_review ?? 0) +
      (counts.sponsorship_media_review ?? 0) +
      (counts.sponsorship_needs_fulfilment ?? 0) +
      (counts.sponsorship_refund_followup ?? 0) +
      (counts.sponsorship_credit_missing ?? 0) +
      (counts.sponsorship_timing_review ?? 0)
    );
  if (key === 'email') return counts.email_delivery_failed ?? 0;
  if (key === 'invoices')
    return (
      (counts.invoice_missing ?? 0) + (counts.sponsorship_credit_missing ?? 0)
    );
  if (key === 'publications')
    return (
      (counts.publication_needs_preparation ?? 0) +
      (counts.publication_late ?? 0) +
      (counts.publication_ready ?? 0) +
      (counts.publication_slot_upcoming ?? 0) +
      (counts.publication_reliability_incident ?? 0)
    );
  return 0;
}

const dashboard = {
  key: 'dashboard',
  url: '/admin/fundraiser',
  icon: 'dashboard',
  visibility: 'session'
} as const satisfies AdminNavigationLink;
const audit = {
  key: 'audit',
  url: '/admin/fundraiser/audit',
  icon: 'clock',
  visibility: 'session'
} as const satisfies AdminNavigationLink;
const access = {
  key: 'access',
  labelKey: 'admin.access.title',
  url: '/admin/fundraiser/access',
  icon: 'shieldCheck',
  visibility: 'identifiedOwner'
} as const satisfies AdminNavigationLink;
const settings = {
  key: 'settings',
  url: '/admin/fundraiser/setup',
  icon: 'settings',
  visibility: 'ownerActions'
} as const satisfies AdminNavigationLink;

export interface GovernanceDestination {
  readonly id: keyof typeof fr.admin.citadel.destinations &
    keyof typeof en.admin.citadel.destinations;
  readonly entry: AdminNavigationLink;
  readonly section?: 'readiness' | 'env';
  readonly fragment?: 'systems';
  readonly icon?: AdminIconName;
}

// The shortcuts inherit visibility and paths from the existing workspaces.
export const governanceDestinations: readonly GovernanceDestination[] = [
  { id: 'audit', entry: audit },
  { id: 'integrations', entry: settings, section: 'readiness', icon: 'plug' },
  { id: 'access', entry: access },
  { id: 'configuration', entry: settings, section: 'env' },
  { id: 'health', entry: dashboard, fragment: 'systems', icon: 'cloud' }
];

// Presentation only. Session restoration, route guards and server policies stay with their owners.
// Keep direct entries for historical tools until the destination covers all of their actions.
export const adminNavigation: readonly AdminNavigationGroup[] = [
  {
    key: 'intelligence',
    links: [
      dashboard,
      {
        key: 'assistant',
        url: '/admin/fundraiser/assistant',
        icon: 'assistant',
        visibility: 'session'
      },
      {
        key: 'engineRoom',
        labelKey: 'admin.engineRoom.title',
        url: '/admin/fundraiser/engine-room',
        workspacePaths: [preflightWorkspacePath],
        icon: 'shuffle',
        visibility: 'session'
      },
      {
        key: 'pilotage',
        url: '/admin/fundraiser/pilotage',
        workspacePaths: [queuePath, campaignsPath],
        icon: 'check',
        badgeKey: 'attention',
        visibility: 'session'
      },
      {
        key: 'transparency',
        url: '/admin/fundraiser/transparency',
        icon: 'transparency',
        visibility: 'session'
      }
    ]
  },
  {
    key: 'registers',
    links: [
      {
        key: 'sponsors',
        url: '/admin/fundraiser/sponsors',
        icon: 'sponsors',
        badgeKey: 'sponsors',
        visibility: 'session'
      },
      {
        key: 'sponsorsQuality',
        labelKey: 'admin.sponsorsQuality.nav',
        url: '/admin/fundraiser/sponsors/quality',
        icon: 'tag',
        visibility: 'ownerActions'
      },
      {
        key: 'contributions',
        url: '/admin/fundraiser/contributions',
        icon: 'contributions',
        visibility: 'session'
      },
      {
        key: 'invoices',
        url: '/admin/fundraiser/invoices',
        icon: 'invoices',
        badgeKey: 'invoices',
        visibility: 'session'
      },
      {
        key: 'expenses',
        url: '/admin/fundraiser/expenses',
        icon: 'expenses',
        visibility: 'session'
      },
      {
        key: 'publications',
        url: '/admin/fundraiser/publications',
        icon: 'publications',
        includeChildren: true,
        badgeKey: 'publications',
        visibility: 'session'
      },
      {
        key: 'email',
        url: '/admin/fundraiser/email-queue',
        icon: 'email',
        badgeKey: 'email',
        visibility: 'session'
      }
    ]
  },
  {
    key: 'governance',
    links: [audit, access, settings]
  }
];
