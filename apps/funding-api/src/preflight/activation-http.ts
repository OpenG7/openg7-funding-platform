import type { IncomingMessage, ServerResponse } from 'node:http';

import type { PreflightConnectorControlRequest } from '@openg7/funding-core';

import { isValidUuid } from '../business-helpers/request-validation.js';
import type { createHttpTransport } from '../http-transport.js';

import {
  ConnectorControlError,
  type createConnectorControl
} from './activation.js';

interface Ports {
  publicBaseOrigin: string;
  ensureAdminAccess(req: IncomingMessage, res: ServerResponse): boolean;
  isOwner(req: IncomingMessage): boolean;
  actor(req: IncomingMessage): string;
  readBody(req: IncomingMessage, maxBytes: number): Promise<string>;
  writeJson: ReturnType<typeof createHttpTransport>['writeJson'];
  control: ReturnType<typeof createConnectorControl>;
}
export function createConnectorControlHttpHandler(ports: Ports) {
  return async (
    req: IncomingMessage,
    res: ServerResponse
  ): Promise<boolean> => {
    const url = new URL(req.url ?? '/', ports.publicBaseOrigin);
    if (
      ![
        '/admin/engine-room/preflight-connector',
        '/api/admin/engine-room/preflight-connector'
      ].includes(url.pathname)
    )
      return false;
    res.setHeader('Cache-Control', 'private, no-store');
    if (!ports.ensureAdminAccess(req, res)) return true;
    const send = (status: number, code: string) =>
      ports.writeJson(req, res, status, { code });
    if (!['GET', 'POST'].includes(req.method ?? '')) {
      res.setHeader('Allow', 'GET, POST');
      send(405, 'METHOD_NOT_ALLOWED');
      return true;
    }
    try {
      if (req.method === 'GET') {
        if (
          [...url.searchParams.keys()].some((key) => key !== 'requestId') ||
          url.searchParams.getAll('requestId').length > 1 ||
          (url.searchParams.has('requestId') &&
            !isValidUuid(url.searchParams.get('requestId')))
        ) {
          send(400, 'INVALID_PREFLIGHT_CONTROL_REQUEST');
          return true;
        }
        const status = await ports.control.read(
          url.searchParams.get('requestId') ?? undefined,
          ports.actor(req)
        );
        ports.writeJson(req, res, 200, {
          ...status,
          canChange: status.canChange && ports.isOwner(req)
        });
      } else {
        if (!ports.isOwner(req)) {
          send(403, 'OWNER_REQUIRED');
          return true;
        }
        if (req.headers.origin !== ports.publicBaseOrigin) {
          send(403, 'ORIGIN_FORBIDDEN');
          return true;
        }
        if (
          req.headers['content-type']?.split(';')[0].trim().toLowerCase() !==
          'application/json'
        ) {
          send(415, 'INVALID_PREFLIGHT_CONTROL_REQUEST');
          return true;
        }
        let input: PreflightConnectorControlRequest;
        try {
          input = JSON.parse(await ports.readBody(req, 2048));
          if (
            !input ||
            Array.isArray(input) ||
            url.search ||
            Object.keys(input).sort().join(',') !==
              'confirmation,enabled,expectedVersion,requestId,target' ||
            !isValidUuid(input.requestId) ||
            typeof input.target !== 'string' ||
            !input.target ||
            input.target.length > 128 ||
            typeof input.enabled !== 'boolean' ||
            !Number.isSafeInteger(input.expectedVersion) ||
            input.expectedVersion < 0 ||
            input.expectedVersion >= 2147483647 ||
            input.confirmation !==
              (input.enabled
                ? 'ACTIVATE_PREFLIGHT_CONNECTOR'
                : 'SUSPEND_PREFLIGHT_CONNECTOR')
          )
            throw new Error();
        } catch {
          send(400, 'INVALID_PREFLIGHT_CONTROL_REQUEST');
          return true;
        }
        const receipt = await ports.control.change(input, ports.actor(req));
        ports.writeJson(req, res, 200, { receipt });
      }
    } catch (error) {
      if (error instanceof ConnectorControlError)
        send(error.status, error.code);
      else send(503, 'PREFLIGHT_CONTROL_UNAVAILABLE');
    }
    return true;
  };
}
