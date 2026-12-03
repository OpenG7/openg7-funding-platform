import type { ContributionType } from '@openg7/funding-core';

import { OPENG7_FUNDING_CONFIG } from '../../config/openg7-funding.config.js';

export interface SimulationResourceOption {
  readonly kind: ContributionType;
  readonly amounts: readonly number[];
  readonly consents: readonly boolean[];
}
export interface SimulationConfiguration {
  readonly kind: ContributionType;
  readonly amount: number;
  readonly publicConsent: boolean;
}

/** Presentation choices use the same project presets as AdminSandboxService.choose. */
export const simulationResourceOptions: readonly SimulationResourceOption[] = [
  {
    kind: 'personal_support',
    amounts: OPENG7_FUNDING_CONFIG.contributionAmounts,
    consents: OPENG7_FUNDING_CONFIG.publicContributorsEnabled
      ? [false, true]
      : [false]
  },
  ...(OPENG7_FUNDING_CONFIG.sponsorship
    ? [
        {
          kind: 'sponsorship_interest' as const,
          amounts: OPENG7_FUNDING_CONFIG.sponsorship.presetAmounts,
          consents: [false, true]
        }
      ]
    : [])
];

/** Pick a complete admissible configuration; never grants the operator's launch confirmation. */
export function randomSimulationConfiguration(
  options: readonly SimulationResourceOption[],
  current: SimulationConfiguration,
  draw: number
): SimulationConfiguration | null {
  const choices = options.flatMap((option) =>
    option.amounts.flatMap((amount) =>
      option.consents.map((publicConsent) => ({
        kind: option.kind,
        amount,
        publicConsent
      }))
    )
  );
  const different = choices.filter(
    (choice) =>
      choice.kind !== current.kind ||
      choice.amount !== current.amount ||
      choice.publicConsent !== current.publicConsent
  );
  const candidates = different.length ? different : choices;
  if (!candidates.length) return null;
  const bounded = Number.isFinite(draw) ? Math.max(0, Math.min(1, draw)) : 0;
  return candidates[
    Math.min(candidates.length - 1, Math.floor(bounded * candidates.length))
  ]!;
}
