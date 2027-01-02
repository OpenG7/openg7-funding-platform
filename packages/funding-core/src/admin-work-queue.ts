import type {
  AdminAttentionItem,
  AdminAttentionItemType,
  AdminAttentionSeverity
} from './admin-assistant.js';

export const WORK_QUEUE_TYPES: readonly AdminAttentionItemType[] = [
  'sponsorship_needs_info',
  'sponsorship_needs_review',
  'sponsorship_media_review',
  'sponsorship_needs_commitment',
  'sponsorship_needs_fulfilment',
  'sponsorship_refund_followup',
  'sponsorship_credit_missing',
  'sponsorship_timing_review',
  'publication_reliability_incident',
  'publication_needs_preparation',
  'publication_late',
  'email_delivery_failed',
  'financial_data_warning',
  'invoice_missing',
  'stripe_event_failed',
  'stripe_event_stalled',
  'publication_ready',
  'publication_slot_upcoming'
];

export const WORK_QUEUE_PRIORITIES: readonly AdminAttentionSeverity[] = [
  'urgent',
  'today',
  'this_week',
  'informational'
];

type AdminWorkQueueSortKey = Pick<AdminAttentionItem, 'id' | 'severity'> & {
  readonly dueAt?: string | null;
};

/** Keep undated items after dated ones, with an ID tie-break for stable paging. */
export const compareAdminWorkQueueItems = (
  first: AdminWorkQueueSortKey,
  second: AdminWorkQueueSortKey
): number =>
  WORK_QUEUE_PRIORITIES.indexOf(first.severity) -
    WORK_QUEUE_PRIORITIES.indexOf(second.severity) ||
  (first.dueAt ?? '9999').localeCompare(second.dueAt ?? '9999') ||
  first.id.localeCompare(second.id);

export type AdminAttentionDueFilter =
  'all' | 'today' | 'overdue' | 'this_week' | 'undated';

export interface AdminWorkQueueQuery {
  readonly sponsorshipId?: string;
  readonly deliveryId?: string;
  readonly page?: number;
  readonly pageSize?: number;
  readonly type?: AdminAttentionItemType | 'awaiting_sponsor_form';
  readonly priority?: AdminAttentionSeverity;
  readonly due?: AdminAttentionDueFilter;
  readonly itemId?: string;
  /** Optional assistant overview, computed before pagination. */
  readonly overview?: boolean;
  readonly emailTemplate?: string;
  readonly emailError?: string;
}

export interface AdminWorkQueueOverview {
  /** One actionable item per type, in the existing priority order (maximum three). */
  readonly recommendations: readonly AdminAttentionItem[];
  readonly emailGroups: readonly {
    readonly template: string;
    readonly error: string;
    readonly count: number;
  }[];
}

export interface SponsorshipStageTiming {
  readonly waiting: number;
  readonly oldestDays: number | null;
  readonly unknownAge: number;
  readonly medianCompletedDays: number | null;
  readonly completedSamples: number;
}

export interface AdminWorkQueueResponse {
  /** Portfolio-wide, before filters or pagination. Absent when unavailable. */
  readonly sponsorshipStages?: {
    readonly form: SponsorshipStageTiming;
    readonly review: SponsorshipStageTiming;
  };
  /** Global register sizes and decisions visible in unfiltered Pilotage. Missing means unknown. */
  readonly navigationCounts?: {
    readonly sponsors: number | null;
    readonly invoices: number | null;
    readonly decisions: number | null;
  };
  readonly available: boolean;
  readonly coverage: 'complete' | 'unavailable';
  readonly missingSources: readonly string[];
  readonly generatedAt: string;
  readonly timezone: 'America/Toronto';
  readonly total: number;
  readonly filteredTotal: number;
  readonly todayTotal: number;
  /** Complete selected scope before pagination; not a count of delivered obligations. */
  readonly humanTotal?: number | null;
  readonly platformTotal?: number | null;
  /** Distinct dossiers with a required action before filters/pages; absent or null means unknown. */
  readonly pendingDossierCount?: number | null;
  readonly counts: Readonly<Record<AdminAttentionSeverity, number>>;
  readonly typeCounts: Readonly<Record<AdminAttentionItemType, number>>;
  /** Counts of required actions only, excluding informational entries. */
  readonly actionCounts?: Readonly<
    Partial<Record<AdminAttentionItemType, number>>
  >;
  readonly page: number;
  readonly pageSize: number;
  readonly items: readonly AdminAttentionItem[];
  /** First actionable sponsorship across the complete queue, before filters/pagination. */
  readonly firstSponsorshipId?: string | null;
  readonly overview?: AdminWorkQueueOverview;
}
