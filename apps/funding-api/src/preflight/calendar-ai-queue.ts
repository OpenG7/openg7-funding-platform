import type { AdminServicePreparationDecision } from '@openg7/funding-core';
import type { PoolClient } from 'pg';

import { isSandboxSponsorship } from '../sandbox-flow-capability.js';

import {
  calendarSourceBasis,
  calendarBasisDigest,
  loadCalendarSource,
  calendarObligationMatches,
  type CalendarSourceBasis
} from './calendar-basis.js';
/** Each transaction records one durable request, never a reservation. */
export async function enqueueCalendarAi(
  db: Pick<PoolClient, 'query'>,
  input: {
    tenantId: string;
    parentMissionId: string;
    contributionId: string;
    sourceVersion: number;
    sourceDigest: string;
    origin: 'connector' | 'workshop';
    approval?: { editorialMissionId: string; obligationIds: Set<string> };
  }
): Promise<void> {
  const source = await loadCalendarSource(db, input.contributionId);
  const approval = input.approval;
  if (approval) {
    const basis = calendarSourceBasis(source);
    const existing = await db.query<{ source_basis: CalendarSourceBasis }>(
      `SELECT source_basis FROM calendar_ai_jobs
       WHERE tenant_id=$1 AND contribution_id=$2 AND state IN ('queued','processing','waiting','review_ready')
         AND (provider IS NULL OR provider='cohere')`,
      [input.tenantId, input.contributionId]
    );
    source.destinations = source.destinations.filter(
      (d) =>
        approval.obligationIds.has(d.obligationId) &&
        !existing.rows.some((row) =>
          calendarObligationMatches(row.source_basis, basis, d.obligationId)
        )
    );
    if (!source.active || !source.publicConsent || !source.destinations.length)
      return;
  }
  await db.query(
    `INSERT INTO calendar_ai_jobs(tenant_id,parent_mission_id,contribution_id,source_version,source_digest,origin,source_basis,basis_digest,requires_confirmation) VALUES($1,$2::uuid,$3::uuid,$4,$5,$6,$7::jsonb,$8,TRUE) ON CONFLICT(tenant_id,parent_mission_id) DO NOTHING`,
    [
      input.tenantId,
      input.parentMissionId,
      input.contributionId,
      input.sourceVersion,
      input.sourceDigest,
      input.origin,
      JSON.stringify({
        ...calendarSourceBasis(source),
        editorialMissionId: approval?.editorialMissionId
      }),
      calendarBasisDigest(source)
    ]
  );
}

/** Called under the dossier lock after the exact service decisions and their audits. */
export async function enqueueApprovedSandboxCalendar(
  db: PoolClient,
  tenantId: string,
  decisions: readonly AdminServicePreparationDecision[]
) {
  const first = decisions[0];
  if (!first || !(await isSandboxSponsorship(db, first.contributionId))) return;
  const parent = (
    await db.query<{
      mission_id: string;
      source_version: number;
      snapshot_digest: string;
      provider: string;
      simulated: boolean;
    }>(
      `SELECT mission_id,source_version,snapshot_digest,proposal #>> '{provenance,provider}' AS provider,
      (proposal #>> '{provenance,simulated}')::boolean AS simulated
     FROM preflight_workshop_proposals WHERE tenant_id=$1 AND contribution_id=$2
     ORDER BY source_version DESC,created_at DESC,id LIMIT 1`,
      [tenantId, first.contributionId]
    )
  ).rows[0];
  if (parent?.provider !== 'cohere' || parent.simulated !== false) return;
  // Separate approvals for one import must also be distinct subjects at Preflight.
  await enqueueCalendarAi(db, {
    tenantId,
    parentMissionId: first.id,
    contributionId: first.contributionId,
    sourceVersion: parent.source_version,
    sourceDigest: parent.snapshot_digest,
    origin: 'workshop',
    approval: {
      editorialMissionId: parent.mission_id,
      obligationIds: new Set(decisions.map((d) => d.obligationId))
    }
  });
}
