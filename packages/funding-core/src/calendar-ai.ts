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
  readonly state:
    | 'queued'
    | 'processing'
    | 'waiting'
    | 'review_ready'
    | 'blocked'
    | 'obsolete';
  readonly errorCode: string | null;
  readonly simulated: boolean | null;
  readonly slots: readonly (CalendarAiOption & { readonly reason: string })[];
}
export interface CalendarAiObservation {
  readonly available: boolean;
  readonly jobs: readonly CalendarAiJobView[];
  readonly partial: boolean;
}
