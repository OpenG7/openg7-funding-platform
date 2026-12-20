import {
  matchesSandboxAi,
  type PublicationWorkshopState,
  type SandboxAiProvider
} from '@openg7/funding-core';

export type SandboxControl =
  'identity' | 'review' | 'media' | 'website' | 'payment' | 'agreement';

/** The server selects the next passage per destination. Never substitute a sibling. */
export function sandboxWorkshopStatus(
  state: PublicationWorkshopState | null,
  contributionId: string,
  obligationId: string | null,
  provider: SandboxAiProvider
) {
  if (!state || state.contributionId !== contributionId || !state.enabled)
    return 'unavailable';
  const proposal = state.proposal;
  if (
    !proposal ||
    proposal.obsolete ||
    proposal.sourceVersion !== state.sourceVersion
  )
    return 'prepare';
  if (!matchesSandboxAi(provider, proposal.provenance)) return 'wrongProvider';
  if (
    obligationId !== null &&
    !proposal.editorialPreparation.variants.some(
      (variant) => variant.obligationId === obligationId
    )
  )
    return 'otherPassage';
  if (proposal.adoptedAt) return 'adopted';
  return state.canAdopt ? 'ready' : 'controls';
}
