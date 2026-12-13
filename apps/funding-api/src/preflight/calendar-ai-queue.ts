import type { PoolClient } from 'pg';

import { calendarSourceBasis, calendarBasisDigest } from './calendar-basis.js';
import { loadWorkshopSource } from './workshop-source.js';
/** The import transaction owns this durable handoff. It is not an approval or reservation. */
export async function enqueueCalendarAi(
  db: Pick<PoolClient, 'query'>,
  input: {
    tenantId: string;
    parentMissionId: string;
    contributionId: string;
    sourceVersion: number;
    sourceDigest: string;
    origin: 'connector' | 'workshop';
  }
): Promise<void> {
  const source = await loadWorkshopSource(db, input.contributionId);
  await db.query(
    `INSERT INTO calendar_ai_jobs(tenant_id,parent_mission_id,contribution_id,source_version,source_digest,origin,source_basis,basis_digest,requires_confirmation) VALUES($1,$2::uuid,$3::uuid,$4,$5,$6,$7::jsonb,$8,TRUE) ON CONFLICT(tenant_id,parent_mission_id) DO NOTHING`,
    [
      input.tenantId,
      input.parentMissionId,
      input.contributionId,
      input.sourceVersion,
      input.sourceDigest,
      input.origin,
      JSON.stringify(calendarSourceBasis(source)),
      calendarBasisDigest(source)
    ]
  );
}
