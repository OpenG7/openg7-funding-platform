import type {
  AdminServicePreparationReceipt,
  AdminServiceProposal
} from '@openg7/funding-core';
import type { PoolClient } from 'pg';

import { AdminAutomaticRunError } from '../admin-automatic-run-error.js';
import { defaultDisclosureText } from '../fund-publication-content.js';
import { createAdminPublicationDraftOnConnection } from '../fund-publication-drafts.repository.js';

import type { PublicationWorkshopService } from './workshop.js';
import { workshopDigest } from './workshop-source.js';

/** Read all requested variants from the same snapshot, before inserting any draft. */
export async function sandboxServiceProposals(
  db: PoolClient,
  workshop:
    Pick<PublicationWorkshopService, 'readOnConnection'> | null | undefined,
  receipts: readonly AdminServicePreparationReceipt[]
) {
  const candidates = new Map<string, AdminServiceProposal>();
  const missing = receipts.filter(
    ({ service, draft, decision, blockers }) =>
      service.channel !== 'website' &&
      !draft &&
      !service.content &&
      !decision &&
      !service.workflow.deliveryId &&
      !service.proof &&
      blockers.includes('service_draft_missing') &&
      blockers.every((code) =>
        [
          'service_draft_missing',
          'required_media_missing',
          'prepared_media_unavailable',
          'prepared_media_stale'
        ].includes(code)
      )
  );
  const id = missing[0]?.contributionId;
  if (!workshop || !id) return candidates;
  const state = await workshop.readOnConnection(db, id, 'sandbox');
  const proposal = state.proposal;
  if (
    !state.canSaveSandboxSocialDraft ||
    !proposal ||
    proposal.sourceVersion !== state.sourceVersion ||
    proposal.missionId !== state.mission?.id ||
    proposal.obsolete ||
    proposal.adoptedAt ||
    proposal.editorialPreparation.sourceSnapshotDigest !==
      state.sourceSnapshotDigest
  )
    return candidates;
  for (const {
    service,
    contributionId,
    version,
    blockers,
    dossier
  } of missing) {
    const obligation = dossier.balance?.obligations.find(
      (item) => item.id === service.id
    );
    const variant = proposal.editorialPreparation.variants.find(
      (item) =>
        item.obligationId === service.id &&
        item.destination === service.channel &&
        item.obligationVersion === obligation?.version
    );
    if (contributionId !== id || !variant?.title.trim() || !variant.body.trim())
      continue;
    const text = {
      proposalId: proposal.id,
      missionId: proposal.missionId,
      title: variant.title.trim(),
      body: variant.body.trim(),
      disclosureText: defaultDisclosureText
    };
    candidates.set(service.id, {
      ...text,
      canApprove: blockers.length === 1,
      version: workshopDigest({
        ...text,
        version,
        sourceVersion: proposal.sourceVersion,
        obligationId: service.id
      })
    });
  }
  return candidates;
}

/** Creation only. A concurrent draft, even with identical copy, requires a new review. */
export async function createSandboxServiceDraft(
  db: PoolClient,
  actor: string,
  receipt: AdminServicePreparationReceipt,
  command: { requestId: string; proposalVersion?: string },
  proposal: AdminServiceProposal | undefined,
  edit?: Pick<AdminServiceProposal, 'title' | 'body' | 'disclosureText'>
) {
  const { service, contributionId, sandboxSponsorReviewSkipped } = receipt;
  if (
    !proposal ||
    proposal.version !== command.proposalVersion ||
    service.channel === 'website' ||
    (!edit && !proposal.canApprove)
  )
    throw new AdminAutomaticRunError('PREPARATION_VERSION_CONFLICT');
  const copy = edit ?? proposal;
  const created = await createAdminPublicationDraftOnConnection(
    db,
    {
      contributionId,
      channel: service.channel,
      feedTarget: service.target
    },
    actor,
    {
      requestId: command.requestId,
      runId: proposal.missionId,
      expectedObligationId: service.id,
      sandboxSponsorReviewSkipped,
      preserveExistingDeliveries: true,
      proposal: {
        ...proposal,
        title: copy.title,
        body: copy.body,
        disclosureText: copy.disclosureText
      }
    }
  );
  if (
    !created.created ||
    !created.draft ||
    created.draft.obligation_id !== service.id ||
    created.draft.title !== copy.title ||
    created.draft.body !== copy.body ||
    created.draft.disclosure_text !== copy.disclosureText
  )
    throw new AdminAutomaticRunError('PREPARATION_VERSION_CONFLICT');
  return created.draft.id;
}
