import type { IncomingMessage, ServerResponse } from 'node:http';

import type { EngineRoomScope, EngineRoomSnapshot } from '@openg7/funding-core';

import type { createHttpTransport } from './http-transport.js';
import { isValidUuid } from './business-helpers/request-validation.js';

export interface EngineRoomHttpPorts {
  readonly publicBaseOrigin: string;
  readonly ensureAdminAccess: (
    req: IncomingMessage,
    res: ServerResponse
  ) => boolean;
  readonly writeJson: ReturnType<typeof createHttpTransport>['writeJson'];
  readonly read: (scope: EngineRoomScope) => Promise<EngineRoomSnapshot>;
  readonly sandboxFlow?: (
    request: IncomingMessage,
    contributionId?: string
  ) => Promise<import('@openg7/funding-core').SandboxFlowCapability>;
}
export function createAdminEngineRoomHttpHandler(ports: EngineRoomHttpPorts) {
  return async (
    req: IncomingMessage,
    res: ServerResponse
  ): Promise<boolean> => {
    const url = new URL(req.url ?? '/', ports.publicBaseOrigin);
    if (
      [
        '/admin/engine-room/sandbox-flow',
        '/api/admin/engine-room/sandbox-flow'
      ].includes(url.pathname) &&
      ports.sandboxFlow
    ) {
      if (!ports.ensureAdminAccess(req, res)) return true;
      const headers = { 'Cache-Control': 'private, no-store' };
      const contributionId = url.searchParams.get('contributionId');
      if (
        req.method !== 'GET' ||
        [...url.searchParams.keys()].some((key) => key !== 'contributionId') ||
        (contributionId !== null &&
          (url.searchParams.getAll('contributionId').length !== 1 ||
            !isValidUuid(contributionId)))
      ) {
        ports.writeJson(
          req,
          res,
          req.method === 'GET' ? 400 : 405,
          { code: 'INVALID_SANDBOX_FLOW_REQUEST' },
          { ...headers, Allow: 'GET' }
        );
        return true;
      }
      try {
        ports.writeJson(
          req,
          res,
          200,
          await ports.sandboxFlow(req, contributionId ?? undefined),
          headers
        );
      } catch {
        ports.writeJson(
          req,
          res,
          503,
          { code: 'SANDBOX_FLOW_UNAVAILABLE' },
          headers
        );
      }
      return true;
    }
    if (
      !['/admin/engine-room', '/api/admin/engine-room'].includes(url.pathname)
    )
      return false;
    if (!ports.ensureAdminAccess(req, res)) return true;
    const headers = { 'Cache-Control': 'private, no-store' };
    if (req.method !== 'GET') {
      ports.writeJson(
        req,
        res,
        405,
        { code: 'METHOD_NOT_ALLOWED' },
        { ...headers, Allow: 'GET' }
      );
      return true;
    }
    const params = url.searchParams;
    if (
      [...params.keys()].some(
        (key) =>
          !['sponsorshipId', 'deliveryId'].includes(key) ||
          params.getAll(key).length !== 1 ||
          !isValidUuid(params.get(key))
      )
    ) {
      ports.writeJson(req, res, 400, { code: 'INVALID_ENGINE_SCOPE' }, headers);
      return true;
    }
    const scope: EngineRoomScope = {
      ...(params.has('sponsorshipId')
        ? { sponsorshipId: params.get('sponsorshipId')! }
        : {}),
      ...(params.has('deliveryId')
        ? { deliveryId: params.get('deliveryId')! }
        : {})
    };
    try {
      ports.writeJson(req, res, 200, await ports.read(scope), headers);
    } catch {
      ports.writeJson(
        req,
        res,
        503,
        { code: 'ENGINE_ROOM_UNAVAILABLE' },
        headers
      );
    }
    return true;
  };
}
