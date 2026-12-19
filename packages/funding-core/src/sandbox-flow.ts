export type SandboxAiProvider = 'mock' | 'cohere';

export function matchesSandboxAi(
  expected: SandboxAiProvider,
  result: {
    readonly provider?: string | null;
    readonly simulated: boolean | null;
  }
): boolean {
  return expected === 'cohere'
    ? result.provider === 'cohere' && result.simulated === false
    : result.simulated === true && (result.provider ?? 'mock') === 'mock';
}

/** Server-attested capability for the disposable, human-supervised text delivery recipe. */
export interface SandboxFlowCapability {
  readonly enabled: boolean;
  readonly canRun: boolean;
  readonly scenario: 'sponsorship_text_v1';
  readonly amountMinor: 1500;
  readonly currency: 'CAD';
  readonly feeds: readonly ['openg7:facebook', 'openg7:linkedin'];
  /** Fresh native moderation decision for the requested source, never inferred from its legacy review flag. */
  readonly reviewCurrent?: boolean;
}
