import type { IncomingMessage, ServerResponse } from 'node:http';

import type { Pool } from 'pg';

import type { SponsorMediaStorage } from '../sponsor-media-storage.js';
import { isValidFollowupToken } from '../business-helpers/sponsorship-followup.js';
import {
  isValidUuid,
  hasOnlyKeys
} from '../business-helpers/request-validation.js';
import { createRouteMatcher, isJsonContentType } from '../http-routing.js';
import type { createHttpTransport, readBody } from '../http-transport.js';
import { SponsorshipAccessError } from '../sponsorship-access.service.js';

import { listLibrary, readLibraryImage } from './library.js';
import { requestOrganizationAccess } from './access.js';
import { organizationWorkspace, requireOrganization } from './identity.js';

interface Ports {
  storage: Pick<SponsorMediaStorage, 'readPrivateObject'>;
  maxBytes: number;
  writeBinary: ReturnType<typeof createHttpTransport>['writeBinary'];
  pool: Pool | null;
  origin: string;
  ttlDays: number;
  readBody: typeof readBody;
  writeJson: ReturnType<typeof createHttpTransport>['writeJson'];
}
export function createOrganizationHandler(ports: Ports) {
  const { routeMatches } = createRouteMatcher(ports.origin);
  const path = '/sponsorship-followup/organization';
  return async (request: IncomingMessage, response: ServerResponse) => {
    const access = routeMatches(
      request.url,
      path + '/access',
      '/api' + path + '/access'
    );
    if (!access && !routeMatches(request.url, path, '/api' + path))
      return false;
    const reply = (status: number, body: unknown) =>
      ports.writeJson(request, response, status, body, {
        'Cache-Control': 'private, no-store'
      });
    try {
      requireOrganization(request.method === 'POST', 405);
      requireOrganization(
        isJsonContentType(request.headers['content-type']),
        415
      );
      const pool = ports.pool;
      requireOrganization(pool, 503);
      const payload: unknown = JSON.parse(await ports.readBody(request, 4096));
      requireOrganization(
        payload && typeof payload === 'object' && !Array.isArray(payload),
        400
      );
      const {
        token,
        action,
        sourceId,
        confirmed,
        locale,
        expectedOrganizationId
      } = payload as Record<string, unknown>;
      requireOrganization(isValidFollowupToken(token), 400);
      if (access) {
        requireOrganization(
          hasOnlyKeys(payload, ['token', 'locale']) &&
            (locale === 'en' || locale === 'fr-CA'),
          400
        );
        await requestOrganizationAccess(
          pool,
          token,
          ports.origin,
          ports.ttlDays,
          locale
        );
        reply(202, { requested: true });
      } else if (action === 'images' || action === 'content') {
        requireOrganization(isValidUuid(sourceId), 400);
        if (action === 'images') {
          requireOrganization(
            hasOnlyKeys(payload, ['token', 'action', 'sourceId']),
            400
          );
          reply(200, await listLibrary(pool, token, sourceId, ports.maxBytes));
        } else {
          const { assetId, version } = payload as Record<string, unknown>;
          requireOrganization(
            isValidUuid(assetId) &&
              typeof version === 'string' &&
              version.length <= 128 &&
              hasOnlyKeys(payload, [
                'token',
                'action',
                'sourceId',
                'assetId',
                'version'
              ]),
            400
          );
          const bytes = await readLibraryImage(
            pool,
            ports.storage,
            token,
            sourceId,
            ports.maxBytes,
            assetId,
            version
          );
          ports.writeBinary(request, response, 200, bytes, 'image/webp', {
            'Cache-Control': 'private, no-store'
          });
        }
      } else if (action === 'read') {
        requireOrganization(hasOnlyKeys(payload, ['action', 'token']), 400);
        reply(200, await organizationWorkspace(pool, { action, token }));
      } else {
        requireOrganization(
          action === 'link' &&
            confirmed === true &&
            isValidUuid(sourceId) &&
            (expectedOrganizationId === null ||
              isValidUuid(expectedOrganizationId)) &&
            hasOnlyKeys(payload, [
              'token',
              'action',
              'sourceId',
              'confirmed',
              'expectedOrganizationId'
            ]),
          400
        );
        reply(
          200,
          await organizationWorkspace(pool, {
            action,
            token,
            sourceId,
            confirmed,
            expectedOrganizationId
          })
        );
      }
    } catch (error) {
      const status =
        error instanceof SponsorshipAccessError
          ? error.status
          : error instanceof SyntaxError
            ? 400
            : error instanceof Error &&
                error.message === 'Request body is too large.'
              ? 413
              : 503;
      reply(status, { code: 'ORGANIZATION_UNAVAILABLE' });
    }
    return true;
  };
}
