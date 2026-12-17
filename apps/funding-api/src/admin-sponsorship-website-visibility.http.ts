import type { IncomingMessage, ServerResponse } from 'node:http';

import { createRouteMatcher, isJsonContentType } from './http-routing.js';
import { ModerationError } from './moderation/policy.js';
import type { AdminSponsorshipWebsiteVisibilityHttpDependencies } from './admin-sponsorship-decision-contracts.js';

type ApiRequest = IncomingMessage;
type ApiResponse = ServerResponse<IncomingMessage>;

/** Keep website visibility changes behind their explicit, audited endpoint. */
export const createAdminSponsorshipWebsiteVisibilityHttpHandler = ({
  publicBaseOrigin,
  databaseAvailable,
  ensureAdminAccess,
  getAdminAuditActor,
  readBody,
  writeJson,
  isSponsorshipWebsiteVisibilityRequest,
  setSponsorshipWebsiteVisibility
}: AdminSponsorshipWebsiteVisibilityHttpDependencies) => {
  const { routeMatches } = createRouteMatcher(publicBaseOrigin);

  return async (
    request: ApiRequest,
    response: ApiResponse
  ): Promise<boolean> => {
    if (
      request.method === 'POST' &&
      routeMatches(
        request.url,
        '/admin/sponsorships/website-visibility',
        '/api/admin/sponsorships/website-visibility'
      )
    ) {
      if (!ensureAdminAccess(request, response) || !databaseAvailable())
        return true;
      if (!isJsonContentType(request.headers['content-type'])) {
        writeJson(request, response, 415, {
          code: 'WEBSITE_VISIBILITY_CONTENT_TYPE',
          error: 'JSON content type required.'
        });
        return true;
      }
      let input: unknown;
      try {
        input = JSON.parse(await readBody(request));
      } catch {
        input = null;
      }
      if (!isSponsorshipWebsiteVisibilityRequest(input)) {
        writeJson(request, response, 400, {
          error: 'Invalid or unconfirmed website visibility decision.',
          code: 'WEBSITE_VISIBILITY_INVALID'
        });
        return true;
      }
      try {
        const outcome = await setSponsorshipWebsiteVisibility(
          input,
          getAdminAuditActor(request)
        );
        const status =
          outcome === 'not_found'
            ? 404
            : ['conflict', 'blocked'].includes(outcome)
              ? 409
              : 200;
        writeJson(request, response, status, {
          outcome,
          code: `WEBSITE_VISIBILITY_${outcome.toUpperCase()}`,
          ...(input.refresh && status === 200
            ? {
                updated: true,
                refresh: {
                  requestId: input.refresh.requestId,
                  obligationId: input.refresh.obligationId,
                  expectedVersion: input.refresh.expectedVersion
                }
              }
            : {})
        });
      } catch (error) {
        if (error instanceof ModerationError) {
          writeJson(request, response, error.status, {
            code: error.code,
            error: error.code
          });
          return true;
        }
        writeJson(request, response, 503, {
          error: 'Website visibility could not be updated.',
          code: 'WEBSITE_VISIBILITY_UNAVAILABLE'
        });
      }
      return true;
    }
    return false;
  };
};
