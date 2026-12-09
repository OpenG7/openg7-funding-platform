import type { PoolClient } from 'pg';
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
  await db.query(
    `INSERT INTO calendar_ai_jobs(tenant_id,parent_mission_id,contribution_id,source_version,source_digest,origin) VALUES($1,$2::uuid,$3::uuid,$4,$5,$6) ON CONFLICT(tenant_id,parent_mission_id) DO NOTHING`,
    [
      input.tenantId,
      input.parentMissionId,
      input.contributionId,
      input.sourceVersion,
      input.sourceDigest,
      input.origin
    ]
  );
}
