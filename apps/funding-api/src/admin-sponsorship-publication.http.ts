import type { IncomingMessage, ServerResponse } from 'node:http';

import type {
  AdminSponsorshipPublicationRequest,
  AdminSponsorshipPublicationResult,
  SponsorFeedChannel,
  SponsorFeedStatus
} from '@openg7/funding-core';

import { createRouteMatcher } from './http-routing.js';
import { ModerationError } from './moderation/policy.js';
import type { AdminSponsorshipPublicationHttpDependencies } from './admin-sponsorship-decision-contracts.js';

type ApiRequest = IncomingMessage;
type ApiResponse = ServerResponse<IncomingMessage>;

const SPONSOR_PUBLIC_SLUG_MAX_LENGTH = 120;
const SPONSOR_PUBLIC_SUMMARY_MAX_LENGTH = 500;
const SPONSOR_FEED_NOTES_MAX_LENGTH = 1000;

const isValidOptionalPublicSlug = (value: unknown): boolean =>
  value === undefined ||
  value === null ||
  value === '' ||
  (typeof value === 'string' &&
    value.trim().length <= SPONSOR_PUBLIC_SLUG_MAX_LENGTH &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value.trim()));

/** Update publication metadata and feed settings through audited ports. */
export const createAdminSponsorshipPublicationHttpHandler = ({
  publicBaseOrigin,
  ensureAdminAccess,
  getAdminAuditActor,
  readBody,
  writeJson,
  writeSponsorshipMutationFailure,
  isValidOptionalBoundedText,
  isValidAdminExpectedVersion,
  isValidOptionalHttpsUrl,
  isAllowedSponsorFeedTarget,
  allowedSponsorFeedStatuses,
  allowedSponsorFeedChannels,
  updateSponsorshipPublication,
  insertAdminAuditLog,
  reportFailure
}: AdminSponsorshipPublicationHttpDependencies) => {
  const { routeMatches } = createRouteMatcher(publicBaseOrigin);

  const isAllowedSponsorFeedStatus = (
    value: unknown
  ): value is SponsorFeedStatus =>
    typeof value === 'string' &&
    allowedSponsorFeedStatuses.has(value as SponsorFeedStatus);

  const parseSponsorFeedChannelsFromRequest = (
    value: unknown
  ): readonly SponsorFeedChannel[] | null => {
    if (!Array.isArray(value)) return null;
    const uniqueChannels = [...new Set(value)];
    if (
      uniqueChannels.some(
        (channel) =>
          typeof channel !== 'string' ||
          !allowedSponsorFeedChannels.has(channel as SponsorFeedChannel)
      )
    )
      return null;
    return uniqueChannels as readonly SponsorFeedChannel[];
  };

  return async (
    request: ApiRequest,
    response: ApiResponse
  ): Promise<boolean> => {
    if (
      request.method === 'POST' &&
      routeMatches(
        request.url,
        '/admin/sponsorships/publication',
        '/api/admin/sponsorships/publication'
      )
    ) {
      if (!ensureAdminAccess(request, response)) {
        return true;
      }

      let parsed: AdminSponsorshipPublicationRequest;
      try {
        const body = await readBody(request);
        parsed = JSON.parse(body) as AdminSponsorshipPublicationRequest;
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
          throw new Error('Invalid request object.');
      } catch {
        writeJson(request, response, 400, {
          error: 'Invalid sponsorship publication request body.'
        });
        return true;
      }

      if (
        typeof parsed.contributionId !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          parsed.contributionId
        )
      ) {
        writeJson(request, response, 400, {
          error: 'Invalid contribution id.'
        });
        return true;
      }

      if (!isValidOptionalPublicSlug(parsed.publicSlug)) {
        writeJson(request, response, 400, {
          error: 'Public slug must use lowercase letters, numbers, and hyphens.'
        });
        return true;
      }

      if (
        !isValidOptionalBoundedText(
          parsed.publicSummary,
          SPONSOR_PUBLIC_SUMMARY_MAX_LENGTH
        )
      ) {
        writeJson(request, response, 400, {
          error: 'Public summary is too long.'
        });
        return true;
      }

      if (!isAllowedSponsorFeedTarget(parsed.feedTarget)) {
        writeJson(request, response, 400, {
          error: 'Invalid sponsorship feed target.'
        });
        return true;
      }

      const feedChannels = parseSponsorFeedChannelsFromRequest(
        parsed.feedChannels
      );
      if (!feedChannels) {
        writeJson(request, response, 400, {
          error: 'Invalid sponsorship feed channels.'
        });
        return true;
      }

      if (!isAllowedSponsorFeedStatus(parsed.feedStatus)) {
        writeJson(request, response, 400, {
          error: 'Invalid sponsorship feed status.'
        });
        return true;
      }

      if (!isValidOptionalHttpsUrl(parsed.feedPublicUrl)) {
        writeJson(request, response, 400, {
          error: 'Feed public URL must be a valid https link.'
        });
        return true;
      }

      if (
        !isValidOptionalBoundedText(
          parsed.feedNotes,
          SPONSOR_FEED_NOTES_MAX_LENGTH
        )
      ) {
        writeJson(request, response, 400, {
          error: 'Feed notes are too long.'
        });
        return true;
      }

      if (!isValidAdminExpectedVersion(parsed.expectedVersion)) {
        writeJson(request, response, 400, {
          error: 'Sponsorship version is required.'
        });
        return true;
      }

      try {
        const publicationUpdate = await updateSponsorshipPublication({
          contributionId: parsed.contributionId,
          expectedVersion: parsed.expectedVersion,
          publicSlug:
            typeof parsed.publicSlug === 'string' &&
            parsed.publicSlug.trim().length > 0
              ? parsed.publicSlug.trim()
              : undefined,
          publicSummary:
            typeof parsed.publicSummary === 'string' &&
            parsed.publicSummary.trim().length > 0
              ? parsed.publicSummary.trim()
              : undefined,
          feedTarget:
            typeof parsed.feedTarget === 'string' &&
            parsed.feedTarget.trim().length > 0
              ? parsed.feedTarget
              : null,
          feedChannels,
          feedStatus: parsed.feedStatus,
          feedPublicUrl:
            typeof parsed.feedPublicUrl === 'string' &&
            parsed.feedPublicUrl.trim().length > 0
              ? parsed.feedPublicUrl.trim()
              : undefined,
          confirmation: parsed.confirmation,
          feedNotes:
            typeof parsed.feedNotes === 'string' &&
            parsed.feedNotes.trim().length > 0
              ? parsed.feedNotes.trim()
              : undefined
        });

        if (!publicationUpdate.updated) {
          writeSponsorshipMutationFailure(
            request,
            response,
            publicationUpdate.status,
            {
              currentVersion: publicationUpdate.currentVersion,
              paymentStatus: publicationUpdate.paymentStatus
            }
          );
          return true;
        }

        const result: AdminSponsorshipPublicationResult = {
          updated: publicationUpdate.updated,
          feedStatus: parsed.feedStatus
        };
        await insertAdminAuditLog({
          actor: getAdminAuditActor(request),
          action: 'sponsorship_publication.update',
          entityType: 'sponsorship',
          entityId: parsed.contributionId,
          summary: `Sponsorship publication metadata updated to ${parsed.feedStatus}.`,
          metadata: {
            feedTarget: parsed.feedTarget ?? null,
            feedChannels: publicationUpdate.feedChannels,
            feedStatus: parsed.feedStatus,
            hasPublicUrl: Boolean(parsed.feedPublicUrl?.trim())
          }
        });
        writeJson(request, response, 200, result);
      } catch (error) {
        if (error instanceof ModerationError) {
          writeJson(request, response, error.status, {
            code: error.code,
            error: error.code
          });
          return true;
        }
        reportFailure('Failed to update sponsorship publication.', error);
        writeJson(request, response, 502, {
          error: 'Sponsorship publication could not be updated.'
        });
      }
      return true;
    }
    return false;
  };
};
