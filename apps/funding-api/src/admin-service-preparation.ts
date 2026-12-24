import type {
  AdminDossierPreparationReceipt,
  AdminCampaignsResponse,
  AdminServiceApprovalBatch,
  AdminServicePreparationDecision,
  AdminServicePreparationDecisionKind,
  AdminServicePreparationDecisionRequest,
  AdminServicePreparationReceipt
} from '@openg7/funding-core';
import type { PoolClient } from 'pg';

import { AdminAutomaticRunError } from './admin-automatic-run-error.js';
import { loadAdminCampaignsOnClient } from './admin-campaigns.service.js';
import {
  workRevision,
  workVersion
} from './admin-preflight-work-sessions.commands.js';
import { preparationDigest } from './admin-preparation.projection.js';
import {
  loadServicePreparationFacts,
  serviceDraftCandidates,
  servicePreparationScope
} from './admin-service-preparation-scope.js';
import { isValidUuid } from './business-helpers/request-validation.js';
import {
  canSkipSandboxSponsorReview,
  isInitialSponsorReview
} from './sandbox-flow-capability.js';

export interface ServicePreparationDecisionRow {
  id: string;
  contribution_id: string;
  obligation_id: string;
  draft_id: string;
  draft_version: string;
  content_version: string;
  expected_version: string;
  decision: AdminServicePreparationDecisionKind;
  reason: string | null;
  actor: string;
  request_id: string;
  request_hash: string;
  audit_reference: string;
  created_at: Date;
}

export const servicePreparationDecision = (
  row: ServicePreparationDecisionRow
): AdminServicePreparationDecision => ({
  id: row.id,
  contributionId: row.contribution_id,
  obligationId: row.obligation_id,
  draftId: row.draft_id,
  draftVersion: row.draft_version,
  contentVersion: row.content_version,
  decision: row.decision,
  reason: row.reason,
  actor: row.actor,
  requestId: row.request_id,
  auditReference: row.audit_reference,
  createdAt: row.created_at.toISOString()
});

export function parseServicePreparationDecision(
  raw: unknown
): AdminServicePreparationDecisionRequest {
  const input = raw as AdminServicePreparationDecisionRequest;
  if (
    !raw ||
    typeof raw !== 'object' ||
    Array.isArray(raw) ||
    Object.keys(raw).some(
      (key) =>
        ![
          'contributionId',
          'obligationId',
          'expectedVersion',
          'requestId',
          'confirmed',
          'decision',
          'reason'
        ].includes(key)
    ) ||
    !isValidUuid(input.contributionId) ||
    !isValidUuid(input.obligationId) ||
    !isValidUuid(input.requestId) ||
    input.confirmed !== true ||
    typeof input.expectedVersion !== 'string' ||
    !/^[a-f0-9]{64}$/.test(input.expectedVersion) ||
    !['approved', 'correction_requested', 'rejected'].includes(
      input.decision
    ) ||
    (input.reason !== undefined &&
      (typeof input.reason !== 'string' || input.reason.length > 2000)) ||
    (input.decision !== 'approved' && (input.reason?.trim().length ?? 0) < 10)
  )
    throw new AdminAutomaticRunError('RUN_INVALID_REQUEST', 400);
  return {
    ...input,
    contributionId: input.contributionId.toLowerCase(),
    obligationId: input.obligationId.toLowerCase(),
    ...(input.reason === undefined ? {} : { reason: input.reason.trim() })
  };
}

export function parseServiceApprovalBatch(raw: unknown) {
  const input = raw as AdminServiceApprovalBatch;
  const invalid = () => new AdminAutomaticRunError('RUN_INVALID_REQUEST', 400);
  if (
    !raw ||
    typeof raw !== 'object' ||
    Array.isArray(raw) ||
    Object.keys(raw).some(
      (key) =>
        !['contributionId', 'confirmed', 'services', 'workSession'].includes(
          key
        )
    ) ||
    input.confirmed !== true ||
    !isValidUuid(input.contributionId) ||
    !Array.isArray(input.services) ||
    !input.services.length ||
    input.services.length > 100
  )
    throw invalid();
  const session = input.workSession;
  if (
    session != null &&
    (typeof session !== 'object' ||
      Array.isArray(session) ||
      Object.keys(session).some((key) => !['id', 'revision'].includes(key)) ||
      !isValidUuid(session.id) ||
      !workRevision(session.revision))
  )
    throw invalid();
  const obligations = new Set<string>();
  const requests = new Set<string>();
  const commands = input.services.map((item) => {
    if (
      !item ||
      typeof item !== 'object' ||
      Array.isArray(item) ||
      Object.keys(item).some(
        (key) =>
          ![
            'obligationId',
            'expectedVersion',
            'requestId',
            'proposalVersion'
          ].includes(key)
      ) ||
      (item.proposalVersion !== undefined &&
        (!workVersion(item.proposalVersion) || session === undefined))
    )
      throw invalid();
    const command = parseServicePreparationDecision({
      // Keep the original Web field order for existing idempotency hashes.
      obligationId: item.obligationId,
      expectedVersion: item.expectedVersion,
      requestId: item.requestId,
      contributionId: input.contributionId,
      confirmed: true,
      decision: 'approved'
    });
    const requestId = command.requestId.toLowerCase();
    if (obligations.has(command.obligationId) || requests.has(requestId))
      throw invalid();
    obligations.add(command.obligationId);
    requests.add(requestId);
    return {
      ...command,
      requestId,
      ...(item.proposalVersion && { proposalVersion: item.proposalVersion })
    };
  });
  return {
    commands,
    workSession: session && {
      id: session.id.toLowerCase(),
      revision: session.revision
    }
  };
}

/** Extends the existing dossier receipt. It has no mutation or dispatch port. */
export async function projectServicePreparation(
  db: PoolClient,
  dossier: AdminDossierPreparationReceipt,
  obligationId: string,
  campaigns?: Pick<AdminCampaignsResponse, 'items' | 'generatedAt'>,
  context?: 'sandbox'
): Promise<AdminServicePreparationReceipt> {
  const result =
    campaigns ??
    (await loadAdminCampaignsOnClient(
      db,
      {
        page: 1,
        pageSize: 100,
        sponsorshipId: dossier.contributionId,
        sort: 'paid_at',
        direction: 'desc'
      },
      new Date(),
      undefined,
      'snapshot'
    ));
  const service = result.items.find((item) => item.id === obligationId);
  if (!service) throw new AdminAutomaticRunError('PREPARATION_NOT_FOUND', 404);
  const [matchingDraft] = serviceDraftCandidates(dossier, service);
  const facts = await loadServicePreparationFacts(
    db,
    dossier.contributionId,
    service,
    matchingDraft?.id ?? null
  );
  const {
    draft,
    active,
    blockers,
    checks,
    contentVersion,
    sandboxSponsorReviewSkipped
  } = servicePreparationScope(
    dossier,
    service,
    facts,
    context === 'sandbox' &&
      isInitialSponsorReview(facts.source?.sponsor_review_status) &&
      (await canSkipSandboxSponsorReview(
        db,
        dossier.contributionId,
        obligationId
      ))
  );
  const rows = (
    await db.query<ServicePreparationDecisionRow>(
      'SELECT * FROM admin_service_preparation_decisions WHERE contribution_id=$1::uuid AND obligation_id=$2::uuid ORDER BY created_at DESC,id DESC',
      [dossier.contributionId, obligationId]
    )
  ).rows;
  const history = rows.map(servicePreparationDecision);
  const decision =
    history[0]?.contentVersion === contentVersion ? history[0] : null;
  const base = `/admin/fundraiser/sponsors?sponsorshipId=${dossier.contributionId}`;
  let preparedAt: string | null = null;
  if (draft) {
    const timestamp = (
      await db.query<{ prepared_at: Date }>(
        draft.kind === 'website'
          ? 'SELECT updated_at AS prepared_at FROM contribution_activity WHERE id::text=$1 AND contribution_id=$2::uuid'
          : 'SELECT updated_at AS prepared_at FROM sponsor_publication_drafts WHERE id::text=$1 AND contribution_id=$2::uuid',
        [draft.id, dossier.contributionId]
      )
    ).rows[0]?.prepared_at;
    preparedAt = timestamp?.toISOString() ?? null;
  }
  return {
    context: 'service',
    generatedAt: result.generatedAt,
    contributionId: dossier.contributionId,
    reference: dossier.reference,
    companyName: service.companyName,
    version: preparationDigest({
      contentVersion,
      latestDecisionId: history[0]?.id ?? null
    }),
    contentVersion,
    status:
      decision?.decision ??
      (!draft
        ? 'not_ready'
        : blockers.length
          ? 'blocked'
          : history.length
            ? 'review_required'
            : 'ready'),
    service,
    siblings: result.items,
    draft,
    dossier,
    checks,
    blockers,
    ...(sandboxSponsorReviewSkipped && { sandboxSponsorReviewSkipped }),
    canApprove: !!draft && active && blockers.length === 0 && !decision,
    canDecide: !!draft && active && !decision,
    decision,
    history,
    provenance: { origin: 'funding', preflightLink: 'unverified', preparedAt },
    links: {
      dossier: base,
      media: base + '&tab=media',
      edit: draft?.adminUrl ?? null,
      delivery: service.workflow.deliveryId
        ? `/admin/fundraiser/publications/automation?sponsorshipId=${dossier.contributionId}&deliveryId=${service.workflow.deliveryId}`
        : base + '&tab=publication',
      evidence: `/admin/fundraiser/campaigns?sponsorshipId=${dossier.contributionId}&obligationId=${obligationId}`
    }
  };
}
