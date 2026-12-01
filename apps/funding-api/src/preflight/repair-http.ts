import type { IncomingMessage, ServerResponse } from 'node:http';

import type {
  PreflightConnectorControlStatus,
  PreflightRepairPreparation
} from '@openg7/funding-core';

import { isValidUuid } from '../business-helpers/request-validation.js';
import { isJsonContentType, firstHeaderValue } from '../http-routing.js';

import type { PreflightConfig } from './config.js';
import { PreflightClient } from './client.js';

interface Ports {
  publicBaseOrigin: string;
  ensureAdminAccess: (req: IncomingMessage, res: ServerResponse) => boolean;
  isOwner: (req: IncomingMessage) => boolean;
  readBody: (req: IncomingMessage, limit: number) => Promise<string>;
  writeJson: (
    req: IncomingMessage,
    res: ServerResponse,
    status: number,
    value: unknown
  ) => void;
  readStatus: () => Promise<PreflightConnectorControlStatus>;
  audit: (
    req: IncomingMessage,
    requestId: string,
    result: string
  ) => Promise<boolean>;
}
export function repairPreparationConfiguration(
  env: NodeJS.ProcessEnv,
  connection: PreflightConfig,
  consoleUrl: string | null
) {
  const enabled = env.PREFLIGHT_REPAIR_ENABLED;
  if (enabled !== undefined && !['true', 'false'].includes(enabled))
    throw new Error('PREFLIGHT_REPAIR_CONFIGURATION_INVALID');
  if (enabled !== 'true') return null;
  if (
    !connection.enabled ||
    !/^[a-f0-9]{40}$/.test(env.PREFLIGHT_REPAIR_SOURCE_REVISION ?? '')
  )
    throw new Error('PREFLIGHT_REPAIR_CONFIGURATION_REQUIRED');
  let navigation: string | null = null;
  if (consoleUrl) {
    const url = new URL(consoleUrl);
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    )
      throw new Error('PREFLIGHT_REPAIR_CONFIGURATION_INVALID');
    url.hash = 'repairs';
    navigation = url.href;
  }
  return {
    connection,
    sourceRevision: env.PREFLIGHT_REPAIR_SOURCE_REVISION!,
    consoleUrl: navigation
  };
}
export function createPreflightRepairHttpHandler(
  ports: Ports,
  config: ReturnType<typeof repairPreparationConfiguration>,
  client = config ? new PreflightClient(config.connection) : null
) {
  return async (
    req: IncomingMessage,
    res: ServerResponse
  ): Promise<boolean> => {
    const url = new URL(req.url ?? '/', ports.publicBaseOrigin);
    if (
      ![
        '/api/admin/engine-room/preflight-repair',
        '/admin/engine-room/preflight-repair'
      ].includes(url.pathname)
    )
      return false;
    res.setHeader('Cache-Control', 'private, no-store');
    if (!ports.ensureAdminAccess(req, res)) return true;
    if (req.method === 'GET' && !url.search) {
      ports.writeJson(req, res, 200, {
        available: Boolean(config),
        canPrepare: Boolean(config) && ports.isOwner(req),
        consoleUrl: config?.consoleUrl ?? null
      });
      return true;
    }
    if (
      req.method === 'GET' &&
      url.searchParams.size === 1 &&
      url.searchParams.getAll('requestId').length === 1
    ) {
      const id = url.searchParams.get('requestId');
      if (!ports.isOwner(req) || !id || !isValidUuid(id)) {
        ports.writeJson(req, res, 403, { code: 'PREFLIGHT_REPAIR_FORBIDDEN' });
        return true;
      }
      try {
        if (!client || !config) throw new Error('unavailable');
        const receipt = await client.repairObservationReceipt(id);
        ports.writeJson(req, res, 200, {
          schemaVersion: '1.0',
          caseId: receipt.id,
          state: receipt.state,
          consoleUrl: config.consoleUrl
        });
      } catch {
        ports.writeJson(req, res, 503, {
          code: 'PREFLIGHT_REPAIR_RESULT_UNCERTAIN'
        });
      }
      return true;
    }
    let requestId = '';
    try {
      if (req.method !== 'POST' || url.search) {
        ports.writeJson(req, res, 405, { code: 'METHOD_NOT_ALLOWED' });
        return true;
      }
      if (
        !ports.isOwner(req) ||
        req.headers.origin !== ports.publicBaseOrigin
      ) {
        ports.writeJson(req, res, 403, { code: 'PREFLIGHT_REPAIR_FORBIDDEN' });
        return true;
      }
      if (
        !isJsonContentType(
          firstHeaderValue(req.headers['content-type']) ?? undefined
        )
      ) {
        ports.writeJson(req, res, 415, { code: 'JSON_REQUIRED' });
        return true;
      }
      const input = JSON.parse(await ports.readBody(req, 2048)) as unknown;
      if (
        !input ||
        typeof input !== 'object' ||
        Object.keys(input).sort().join(',') !== 'confirmation,requestId'
      )
        throw new Error('invalid');
      const body = input as { requestId: unknown; confirmation: unknown };
      if (
        typeof body.requestId !== 'string' ||
        !isValidUuid(body.requestId) ||
        body.confirmation !== 'PREPARE_REPAIR_DIAGNOSIS'
      )
        throw new Error('invalid');
      requestId = body.requestId;
      if (!config || !client) {
        ports.writeJson(req, res, 503, {
          code: 'PREFLIGHT_REPAIR_UNAVAILABLE'
        });
        return true;
      }
      if (!(await ports.audit(req, requestId, 'requested'))) {
        ports.writeJson(req, res, 503, {
          code: 'PREFLIGHT_REPAIR_AUDIT_UNAVAILABLE'
        });
        return true;
      }
      const status = await ports.readStatus();
      let code:
        | 'not_configured'
        | 'schema_required'
        | 'relay_unavailable'
        | 'connection_unavailable'
        | undefined = status.blockers[0];
      if (!code) {
        try {
          await client.listProposals(1, 1);
        } catch {
          code = 'connection_unavailable';
        }
      }
      if (!code) {
        ports.writeJson(req, res, 409, {
          code: 'PREFLIGHT_REPAIR_NO_OBSERVED_ISSUE'
        });
        return true;
      }
      const modules = {
        not_configured: 'configuration',
        schema_required: 'database',
        relay_unavailable: 'relay',
        connection_unavailable: 'connection'
      } as const;
      const remote = await client.observeRepair({
        schemaVersion: '1.0',
        requestId,
        application: 'funding-platform',
        module: modules[code],
        codes: [code],
        sourceRevision: config.sourceRevision
      });
      await ports.audit(req, requestId, 'prepared');
      const result: PreflightRepairPreparation = {
        schemaVersion: '1.0',
        caseId: remote.id,
        state: remote.state,
        consoleUrl: config.consoleUrl
      };
      ports.writeJson(req, res, 200, result);
    } catch {
      if (requestId)
        await ports.audit(req, requestId, 'uncertain').catch(() => false);
      ports.writeJson(req, res, requestId ? 503 : 400, {
        code: requestId
          ? 'PREFLIGHT_REPAIR_RESULT_UNCERTAIN'
          : 'PREFLIGHT_REPAIR_INVALID_REQUEST'
      });
    }
    return true;
  };
}
