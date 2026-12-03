import { randomUUID } from 'node:crypto';

import type { PoolClient } from 'pg';

import { readConnectorSetting } from './activation-settings.js';
import type { ProducerSettings } from './source.js';
import {
  buildWorkshopMission,
  requireWorkshop,
  type WorkshopSourceSnapshot
} from './workshop-source.js';

/** One source revision authority for both legacy history and connector editorial requests.
 * The contribution lock serializes automatic events and human preparation commands.
 * No remote operation occurs in this transaction.
 */
export async function enqueueWorkshopMission(
  db: Pick<PoolClient, 'query'>,
  source: WorkshopSourceSnapshot,
  settings: ProducerSettings,
  force = false
): Promise<string | null> {
  requireWorkshop(settings.enabled, 'PUBLICATION_WORKSHOP_DISABLED');
  await db.query(
    'SELECT id FROM fund_contributions WHERE id=$1::uuid FOR UPDATE',
    [source.contributionId]
  );
  if (settings.editorialConnector)
    requireWorkshop(
      (await readConnectorSetting(db, settings, true)).enabled,
      'PUBLICATION_WORKSHOP_CONNECTOR_SUSPENDED'
    );
  const canonical = (
    await db.query<{
      source_version: number;
      source_hash: string;
      snapshot: { preparationMode?: string };
    }>(
      'SELECT source_version,source_hash,snapshot FROM preflight_sources WHERE tenant_id=$1 AND commitment_id=$2::uuid FOR UPDATE',
      [settings.tenantId, source.commitmentId]
    )
  ).rows[0];
  requireWorkshop(
    settings.editorialConnector ||
      canonical?.snapshot.preparationMode !== 'connector-editorial',
    'PUBLICATION_WORKSHOP_TRANSPORT_CONFLICT'
  );
  const previous = (
    await db.query<{
      id: string;
      source_version: number;
      snapshot_digest: string;
      mission_status: string;
    }>(
      `SELECT id,source_version,snapshot_digest,mission_status FROM preflight_workshop_missions
    WHERE tenant_id=$1 AND contribution_id=$2::uuid ORDER BY source_version DESC LIMIT 1`,
      [settings.tenantId, source.contributionId]
    )
  ).rows[0];
  if (
    previous?.snapshot_digest === source.digest &&
    (!canonical || previous.source_version === canonical.source_version) &&
    (!canonical || canonical.source_hash === source.digest) &&
    (!force ||
      ![
        'review_ready',
        'completed',
        'failed',
        'cancelled',
        'superseded'
      ].includes(previous.mission_status))
  ) {
    await db.query(
      `INSERT INTO preflight_sources(tenant_id,commitment_id,contribution_id,source_version,source_hash,eligible,snapshot)
      VALUES($1,$2::uuid,$3::uuid,$4,$5,$6,$7::jsonb) ON CONFLICT(tenant_id,commitment_id) DO UPDATE SET checked_at=NOW(),snapshot=EXCLUDED.snapshot`,
      [
        settings.tenantId,
        source.commitmentId,
        source.contributionId,
        previous.source_version,
        source.digest,
        source.active,
        JSON.stringify({
          preparationMode: settings.editorialConnector
            ? 'connector-editorial'
            : 'workshop'
        })
      ]
    );
    return previous.id;
  }
  if (
    !previous &&
    !canonical &&
    (!source.active || !source.destinations.length)
  )
    return null;
  const version =
    Math.max(previous?.source_version ?? 0, canonical?.source_version ?? 0) + 1;
  requireWorkshop(
    version < 2147483647,
    'PUBLICATION_WORKSHOP_VERSION_EXHAUSTED'
  );
  const id = randomUUID(),
    eventId = randomUUID();
  const payload = buildWorkshopMission(
    settings,
    source,
    version,
    id,
    randomUUID()
  );
  await db.query(
    `INSERT INTO preflight_sources(tenant_id,commitment_id,contribution_id,source_version,source_hash,eligible,snapshot)
    VALUES($1,$2::uuid,$3::uuid,$4,$5,$6,$7::jsonb) ON CONFLICT(tenant_id,commitment_id) DO UPDATE SET
    source_version=EXCLUDED.source_version,source_hash=EXCLUDED.source_hash,eligible=EXCLUDED.eligible,snapshot=EXCLUDED.snapshot,checked_at=NOW()`,
    [
      settings.tenantId,
      source.commitmentId,
      source.contributionId,
      version,
      source.digest,
      source.active,
      JSON.stringify({
        preparationMode: settings.editorialConnector
          ? 'connector-editorial'
          : 'workshop'
      })
    ]
  );
  // Previous connector requests remain auditable. Pending submissions are superseded;
  // an already running request may finish, but cannot become the current preparation.
  await db.query(
    'UPDATE preflight_missions SET current=FALSE,updated_at=NOW() WHERE tenant_id=$1 AND commitment_id=$2::uuid',
    [settings.tenantId, source.commitmentId]
  );
  await db.query(
    'UPDATE preflight_preparations SET obsolete=TRUE WHERE tenant_id=$1 AND commitment_id=$2::uuid',
    [settings.tenantId, source.commitmentId]
  );
  await db.query(
    `UPDATE preflight_outbox SET status='superseded',claim_token=NULL,lease_until=NULL
    WHERE tenant_id=$1 AND commitment_id=$2::uuid AND status='pending'`,
    [settings.tenantId, source.commitmentId]
  );
  await db.query(
    `UPDATE preflight_workshop_missions SET delivery='failed',mission_status='superseded',error_code='SOURCE_UPDATED',updated_at=NOW()
    WHERE tenant_id=$1 AND contribution_id=$2::uuid AND mission_status NOT IN ('completed','failed','cancelled','superseded')`,
    [settings.tenantId, source.contributionId]
  );
  await db.query(
    `INSERT INTO preflight_workshop_missions(id,event_id,contribution_id,tenant_id,source_version,snapshot_digest,payload,draft_baseline,mission_status)
    VALUES($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9)`,
    [
      id,
      eventId,
      source.contributionId,
      settings.tenantId,
      version,
      source.digest,
      JSON.stringify(payload),
      JSON.stringify(source.draftBaseline),
      source.active && source.destinations.length ? 'queued' : 'invalidate_only'
    ]
  );
  return id;
}
