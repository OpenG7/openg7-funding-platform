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
  }[];
}
export interface CalendarAiPlan {
  readonly selections: readonly {
    readonly itemId: string;
    readonly optionId: string;
    readonly reason: string;
  }[];
}
export interface CalendarAiJobView {
  readonly id: string;
  readonly contributionId: string;
  readonly parentMissionId?: string;
  readonly sourceVersion?: number;
  readonly observedAt?: string;
  readonly planDigest?: string | null;
  readonly requiresConfirmation?: boolean;
  readonly obligationIds?: readonly string[];
  readonly state:
    | 'queued'
    | 'processing'
    | 'waiting'
    | 'review_ready'
    | 'blocked'
    | 'obsolete';
  readonly errorCode: string | null;
  readonly simulated: boolean | null;
  readonly slots: readonly (CalendarAiOption & {
    readonly reason: string;
    readonly obligationId?: string;
    readonly obsolete?: boolean;
    readonly publicationFormat?: import('./sponsorship-publication-formats.js').SponsorshipPublicationFormat;
    readonly reservation?: {
      readonly slotId: string;
      readonly batchId: string;
      readonly confirmedAt: string;
      readonly startsAt: string;
    } | null;
  })[];
}

/** Confirms one private scheduling proposal. It never approves content or sends a publication. */
export interface CalendarAiConfirmRequest {
  readonly contributionId: string;
  readonly jobId: string;
  readonly obligationId: string;
  readonly optionId: string;
  readonly planDigest: string;
  readonly requestId: string;
  readonly confirmed: true;
}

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
      j.state === 'review_ready' &&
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
