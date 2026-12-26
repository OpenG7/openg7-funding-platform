export interface CalendarAiOption {
  readonly id: string;
  readonly startsAt: string;
  readonly feedId:
    | 'openg7:facebook'
    | 'openg7:linkedin'
    | 'openg20:facebook'
    | 'openg20:linkedin';
  readonly timezone: string;
}
export interface CalendarAiContext {
  readonly items: readonly {
    readonly id: string;
    readonly options: readonly CalendarAiOption[];
    readonly cadence?: {
      readonly intervalMinutes: number;
      readonly notBefore: string;
      readonly lastPublishedAt: string | null;
    };
  }[];
}
export interface CalendarAiPlan {
  readonly selections: readonly {
    readonly itemId: string;
    readonly optionId: string;
    readonly reason: string;
  }[];
}
export interface CalendarAiProvenance {
  readonly simulated: boolean | null;
  readonly provider?: string | null;
  readonly model?: string | null;
  readonly estimatedCostUsd?: number | null;
}
export interface CalendarAiJobView extends CalendarAiProvenance {
  readonly id: string;
  readonly contributionId: string;
  readonly parentMissionId?: string;
  /** Scoped to approved passages independently of subsequent editorial imports. */
  readonly approvalScoped?: true;
  readonly sourceVersion?: number;
  readonly observedAt?: string;
  readonly planDigest?: string | null;
  readonly requiresConfirmation?: boolean;
  readonly obligationIds?: readonly string[];
  /** Only the named obligation is changing while the shared plan is locked. */
  readonly replanObligationId?: string;
  readonly state:
    | 'queued'
    | 'processing'
    | 'waiting'
    | 'review_ready'
    | 'blocked'
    | 'obsolete';
  readonly errorCode: string | null;
  readonly slots: readonly (CalendarAiOption & {
    readonly reason: string;
    /** Facts about the options sent to the provider, for localized presentation. */
    readonly selectionContext?: 'only' | 'earliest' | 'other';
    readonly obligationId?: string;
    readonly obsolete?: boolean;
    readonly canReplan?: boolean;
    /** An expired continuous choice is available for explicit replanning only. */
    readonly expired?: boolean;
    readonly publicationFormat?: import('./sponsorship-publication-formats.js').SponsorshipPublicationFormat;
    readonly reservation?: {
      /** Owner decision on this mock slot. Never a delivery receipt or a live approval. */
      readonly sandboxDispatchRecorded?: true;
      readonly provenance?: CalendarAiProvenance;
      readonly slotId: string;
      readonly batchId: string;
      readonly confirmedAt: string;
      readonly startsAt: string;
    } | null;
  })[];
}

/** Reservation only unless the isolated sandbox owner explicitly approved the proposed schedule. */
export interface CalendarAiConfirmRequest {
  readonly authorizeSandboxDispatch?: true;
  /** Only for mock collective text. One optional replacement within 24 hours. */
  readonly sandboxCollective?: 'solo' | 'solo24h';
  readonly contributionId: string;
  readonly jobId: string;
  readonly obligationId: string;
  readonly optionId: string;
  readonly planDigest: string;
  readonly requestId: string;
  readonly confirmed: true;
}

/** Requests a fresh private proposal for one obligation. It never moves a reservation. */
export type CalendarAiReplanRequest = Omit<
  CalendarAiConfirmRequest,
  'authorizeSandboxDispatch' | 'sandboxCollective'
>;

export interface CalendarAiObligationState {
  readonly state:
    | 'waiting'
    | 'processing'
    | 'ready'
    | 'reserved'
    | 'blocked'
    | 'obsolete'
    | 'unavailable';
  readonly job: CalendarAiJobView | null;
  readonly slot: CalendarAiJobView['slots'][number] | null;
}
/** Matches recorded obligations, never guesses membership from a destination or an array index. */
export function calendarAiObligationState(
  observation: CalendarAiObservation | null | undefined,
  obligationId: string
): CalendarAiObligationState {
  if (!observation?.available)
    return { state: 'unavailable', job: null, slot: null };
  const matches = observation.jobs.filter(
    (j) =>
      j.obligationIds?.includes(obligationId) ||
      j.slots.some((s) => s.obligationId === obligationId)
  );
  const reserved = matches.find(
    (j) =>
      j.state !== 'obsolete' &&
      j.slots.some(
        (s) => s.obligationId === obligationId && s.reservation && !s.obsolete
      )
  );
  const job = reserved ?? matches[0] ?? null;
  const slot = job?.slots.find((s) => s.obligationId === obligationId) ?? null;
  const state = !job
    ? observation.partial
      ? 'unavailable'
      : 'waiting'
    : job.state === 'obsolete' || slot?.obsolete
      ? 'obsolete'
      : slot?.reservation
        ? 'reserved'
        : job.state === 'review_ready'
          ? 'ready'
          : job.state === 'processing'
            ? 'processing'
            : job.state === 'blocked'
              ? 'blocked'
              : 'waiting';
  return { state, job, slot };
}
export interface CalendarAiObservation {
  readonly available: boolean;
  readonly jobs: readonly CalendarAiJobView[];
  readonly partial: boolean;
}
