import type { IncomingMessage, ServerResponse } from 'node:http';

import type { SandboxFixtureRequest } from '@openg7/funding-core';

import type { createHttpTransport } from './http-transport.js';
import { isValidUuid } from './business-helpers/request-validation.js';
import {
  SandboxFixtureError,
  type SandboxFixtureService
} from './sandbox-fixture.service.js';

interface Ports {
  publicBaseOrigin: string;
  ensureAdminAccess(req: IncomingMessage, res: ServerResponse): boolean;
  isOwner(req: IncomingMessage): boolean;
  actor(req: IncomingMessage): string;
  readBody(req: IncomingMessage, maxBytes: number): Promise<string>;
  writeJson: ReturnType<typeof createHttpTransport>['writeJson'];
  service: Pick<SandboxFixtureService, 'observe' | 'fill'>;
}
/** Mounted only when the private, strictly isolated sandbox flag was validated at startup. */
export function createSandboxFixtureHttpHandler(ports: Ports) {
  return async (
    req: IncomingMessage,
    res: ServerResponse
  ): Promise<boolean> => {
    const url = new URL(req.url ?? '/', ports.publicBaseOrigin);
    if (
      ![
        '/api/admin/engine-room/sandbox-fixture',
        '/admin/engine-room/sandbox-fixture'
      ].includes(url.pathname)
    )
      return false;
    res.setHeader('Cache-Control', 'private, no-store');
    if (!ports.ensureAdminAccess(req, res)) return true;
    const send = (status: number, code: string) =>
      ports.writeJson(req, res, status, { code });
    if (!ports.isOwner(req)) {
      send(403, 'OWNER_REQUIRED');
      return true;
    }
    try {
      if (req.method === 'GET') {
        const id = url.searchParams.get('contributionId');
        const requestId = url.searchParams.get('requestId');
        if (
          !isValidUuid(id) ||
          (requestId !== null && !isValidUuid(requestId)) ||
          [...url.searchParams.keys()].some(
            (key) =>
              !['contributionId', 'requestId'].includes(key) ||
              url.searchParams.getAll(key).length !== 1
          )
        )
          throw new SandboxFixtureError('INVALID_SANDBOX_FIXTURE_REQUEST', 400);
        ports.writeJson(
          req,
          res,
          200,
          await ports.service.observe(
            id.toLowerCase(),
            ports.actor(req),
            requestId?.toLowerCase()
          )
        );
      } else if (req.method === 'POST') {
        if (req.headers.origin !== ports.publicBaseOrigin) {
          send(403, 'ORIGIN_REQUIRED');
          return true;
        }
        if (
          url.search ||
          !req.headers['content-type']
            ?.toLowerCase()
            .startsWith('application/json')
        )
          throw new SandboxFixtureError('INVALID_SANDBOX_FIXTURE_REQUEST', 400);
        const input: SandboxFixtureRequest = JSON.parse(
          await ports.readBody(req, 4096)
        );
        if (
          !input ||
          typeof input !== 'object' ||
          Array.isArray(input) ||
          Object.keys(input).some(
            (key) =>
              ![
                'contributionId',
                'requestId',
                'expectedVersion',
                'confirmation'
              ].includes(key)
          ) ||
          !isValidUuid(input.contributionId) ||
          !isValidUuid(input.requestId) ||
          input.confirmation !== input.contributionId ||
          typeof input.expectedVersion !== 'string' ||
          !input.expectedVersion.trim() ||
          input.expectedVersion.length > 128
        )
          throw new SandboxFixtureError('INVALID_SANDBOX_FIXTURE_REQUEST', 400);
        ports.writeJson(
          req,
          res,
          200,
          await ports.service.fill(
            {
              ...input,
              contributionId: input.contributionId.toLowerCase(),
              requestId: input.requestId.toLowerCase(),
              confirmation: input.confirmation.toLowerCase()
            },
            ports.actor(req)
          )
        );
      } else {
        res.setHeader('Allow', 'GET, POST');
        send(405, 'METHOD_NOT_ALLOWED');
      }
    } catch (error) {
      send(
        error instanceof SandboxFixtureError
          ? error.status
          : error instanceof SyntaxError
            ? 400
            : 503,
        error instanceof SandboxFixtureError
          ? error.code
          : 'SANDBOX_FIXTURE_UNAVAILABLE'
      );
    }
    return true;
  };
}
