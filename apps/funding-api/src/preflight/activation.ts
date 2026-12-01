import type { Pool } from 'pg';
import type {
  PreflightConnectorControlRequest,
  PreflightConnectorControlStatus
} from '@openg7/funding-core';

import { insertAdminAuditLog } from '../fund-admin-audit.repository.js';

import { readConnectorSetting } from './activation-settings.js';
import type { PreflightConfig } from './config.js';
import { assertPreflightSchema, preflightTransaction } from './repository.js';

export class ConnectorControlError extends Error {
  constructor(
    readonly status: number,
    readonly code: string
  ) {
    super(code);
  }
}
interface ReceiptRow {
  actor: string;
  tenant_id: string;
  enabled: boolean;
  expected_version: number;
  result: NonNullable<PreflightConnectorControlStatus['receipt']>;
}
export function createConnectorControl(
  pool: Pool | null,
  config: PreflightConfig,
  verifyConnection: () => Promise<unknown>,
  now = () => new Date()
) {
  const settings = config.enabled
    ? { ...config, enabled: true }
    : { enabled: false, tenantId: '', maxCostUsd: 0 };
  async function schema() {
    if (!pool)
      throw new ConnectorControlError(503, 'PREFLIGHT_CONTROL_UNAVAILABLE');
    await assertPreflightSchema(pool);
    const ready = await pool.query<{ ok: boolean }>(
      `SELECT bool_and(has_table_privilege(relation,permission)) AS ok
       FROM (VALUES ('preflight_connector_settings','SELECT'), ('preflight_connector_settings','INSERT'), ('preflight_connector_settings','UPDATE'), ('preflight_connector_commands','SELECT'), ('preflight_connector_commands','INSERT'), ('admin_audit_log','SELECT'), ('admin_audit_log','INSERT')) AS permissions(relation,permission)`
    );
    if (!ready.rows[0]?.ok)
      throw new ConnectorControlError(503, 'PREFLIGHT_CONTROL_UNAVAILABLE');
  }
  async function read(
    requestId?: string,
    actor?: string
  ): Promise<PreflightConnectorControlStatus> {
    const base = {
      enabled: config.enabled && config.initiallyEnabled !== false,
      version: 0,
      target: config.enabled ? config.tenantId : null,
      observedAt: now().toISOString(),
      canChange: false,
      receipt: null
    };
    if (!config.enabled || !config.administrativeControl)
      return { ...base, blockers: ['not_configured'] };
    try {
      await schema();
    } catch {
      return { ...base, enabled: null, blockers: ['schema_required'] };
    }
    const state = await readConnectorSetting(pool!, settings);
    const relay = await pool!.query<{ healthy: boolean }>(
      "SELECT EXISTS(SELECT 1 FROM preflight_worker_heartbeats WHERE tenant_id=$1 AND administrative_control AND seen_at>NOW()-INTERVAL '45 seconds') AS healthy",
      [config.tenantId]
    );
    const receipt = requestId
      ? (
          await pool!.query<ReceiptRow>(
            'SELECT actor,tenant_id,enabled,expected_version,result FROM preflight_connector_commands WHERE request_id=$1',
            [requestId]
          )
        ).rows[0]
      : null;
    if (
      receipt &&
      (receipt.actor !== actor || receipt.tenant_id !== config.tenantId)
    )
      throw new ConnectorControlError(409, 'PREFLIGHT_CONTROL_CONFLICT');
    return {
      ...base,
      ...state,
      canChange: true,
      blockers: relay.rows[0]?.healthy ? [] : ['relay_unavailable'],
      receipt: receipt?.result ?? null
    };
  }
  async function change(
    input: PreflightConnectorControlRequest,
    actor: string
  ) {
    if (!pool || !config.enabled || !config.administrativeControl)
      throw new ConnectorControlError(503, 'PREFLIGHT_CONTROL_NOT_CONFIGURED');
    await schema();
    const match = (row: ReceiptRow) => {
      if (
        row.actor !== actor ||
        row.tenant_id !== input.target ||
        row.enabled !== input.enabled ||
        row.expected_version !== input.expectedVersion
      )
        throw new ConnectorControlError(409, 'PREFLIGHT_CONTROL_CONFLICT');
      return row.result;
    };
    if (input.target !== config.tenantId)
      throw new ConnectorControlError(409, 'PREFLIGHT_CONTROL_CONFLICT');
    const prior = (
      await pool.query<ReceiptRow>(
        'SELECT * FROM preflight_connector_commands WHERE request_id=$1',
        [input.requestId]
      )
    ).rows[0];
    if (prior) return match(prior);
    if (input.enabled) {
      const status = await read();
      if (status.blockers.length)
        throw new ConnectorControlError(
          409,
          'PREFLIGHT_CONTROL_RELAY_UNAVAILABLE'
        );
      // Bounded, authenticated read, outside the database transaction; never submits a mission.
      try {
        await verifyConnection();
      } catch {
        throw new ConnectorControlError(
          503,
          'PREFLIGHT_CONTROL_CONNECTION_UNAVAILABLE'
        );
      }
    }
    return preflightTransaction(pool, async (db) => {
      await db.query(
        "SELECT pg_advisory_xact_lock(hashtextextended('preflight-command:' || $1,0))",
        [input.requestId]
      );
      await db.query(
        "SELECT pg_advisory_xact_lock(hashtextextended('preflight-control:' || $1,0))",
        [config.tenantId]
      );
      const existing = (
        await db.query<ReceiptRow>(
          'SELECT * FROM preflight_connector_commands WHERE request_id=$1',
          [input.requestId]
        )
      ).rows[0];
      if (existing) return match(existing);
      const current = await readConnectorSetting(db, settings);
      if (current.version !== input.expectedVersion)
        throw new ConnectorControlError(
          409,
          'PREFLIGHT_CONTROL_VERSION_CONFLICT'
        );
      const version = current.version + 1;
      await db.query(
        `INSERT INTO preflight_connector_settings(tenant_id,enabled,version) VALUES($1,$2,$3)
        ON CONFLICT(tenant_id) DO UPDATE SET enabled=EXCLUDED.enabled,version=EXCLUDED.version,updated_at=NOW()`,
        [config.tenantId, input.enabled, version]
      );
      const result = {
        requestId: input.requestId,
        enabled: input.enabled,
        version
      };
      if (
        !(await insertAdminAuditLog(db, {
          actor,
          action: input.enabled
            ? 'preflight.connector.activated'
            : 'preflight.connector.suspended',
          entityType: 'preflight_connector',
          entityId: config.tenantId,
          summary: 'Preflight connector activation changed',
          metadata: { ...result, result: 'succeeded' }
        }))
      )
        throw new ConnectorControlError(
          503,
          'PREFLIGHT_CONTROL_AUDIT_UNAVAILABLE'
        );
      await db.query(
        `INSERT INTO preflight_connector_commands(request_id,actor,tenant_id,enabled,expected_version,result) VALUES($1,$2,$3,$4,$5,$6::jsonb)`,
        [
          input.requestId,
          actor,
          config.tenantId,
          input.enabled,
          input.expectedVersion,
          JSON.stringify(result)
        ]
      );
      return result;
    });
  }
  return {
    read,
    change,
    enabled: async () =>
      !!pool &&
      config.enabled &&
      (await readConnectorSetting(pool, settings)).enabled
  };
}
