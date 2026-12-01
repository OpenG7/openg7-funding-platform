import type { Pool, PoolClient } from 'pg';

import type { ProducerSettings } from './source.js';

export async function readConnectorSetting(
  db: Pick<Pool | PoolClient, 'query'>,
  settings: ProducerSettings,
  lock = false
): Promise<{ enabled: boolean; version: number }> {
  if (!settings.administrativeControl)
    return { enabled: settings.enabled, version: 0 };
  if (lock)
    await db.query(
      "SELECT pg_advisory_xact_lock_shared(hashtextextended('preflight-control:' || $1,0))",
      [settings.tenantId]
    );
  const row = (
    await db.query<{ enabled: boolean; version: number }>(
      'SELECT enabled,version FROM preflight_connector_settings WHERE tenant_id=$1',
      [settings.tenantId]
    )
  ).rows[0];
  return row ?? { enabled: settings.initiallyEnabled === true, version: 0 };
}
