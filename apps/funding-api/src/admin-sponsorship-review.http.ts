import type { IncomingMessage, ServerResponse } from 'node:http';

import type {
  AdminSponsorshipRejectionRefundHandling,
  AdminSponsorshipReviewRequest,
  AdminSponsorshipReviewResult,
  SponsorshipReviewStatus
} from '@openg7/funding-core';

import { createRouteMatcher } from './http-routing.js';
import { ModerationError } from './moderation/policy.js';
import type { AdminSponsorshipReviewHttpDependencies } from './admin-sponsorship-decision-contracts.js';

type ApiRequest = IncomingMessage;
type ApiResponse = ServerResponse<IncomingMessage>;

const allowedSponsorshipRejectionRefundHandling =
  new Set<AdminSponsorshipRejectionRefundHandling>([
    'none',
    'manual_required',
    'manual_completed'
  ]);

const isAllowedSponsorshipRejectionRefundHandling = (
  value: unknown
): value is AdminSponsorshipRejectionRefundHandling =>
  typeof value === 'string' &&
  allowedSponsorshipRejectionRefundHandling.has(
    value as AdminSponsorshipRejectionRefundHandling
  );

/** Record a review decision and its rejection follow-up through audited ports. */
export const createAdminSponsorshipReviewHttpHandler = ({
  publicBaseOrigin,
  ensureAdminAccess,
  getAdminAuditActor,
  readBody,
  writeJson,
  writeSponsorshipMutationFailure,
  adminReviewNoteMaxLength: ADMIN_REVIEW_NOTE_MAX_LENGTH,
  sponsorMessageMaxLength: SPONSOR_MESSAGE_MAX_LENGTH,
  isValidOptionalBoundedText,
  isValidSponsorEmail,
  isValidAdminExpectedVersion,
  allowedSponsorshipReviewStatuses,
  updateSponsorshipReview,
  updateSponsorshipRefundWorkflowStatus,
  getAdminSponsorshipById,
  queueSponsorshipRejectionEmail,
  insertAdminAuditLog,
  reportFailure
}: AdminSponsorshipReviewHttpDependencies) => {
  const { routeMatches } = createRouteMatcher(publicBaseOrigin);
  const isAllowedSponsorshipReviewStatus = (
    value: unknown
  ): value is SponsorshipReviewStatus =>
    typeof value === 'string' &&
    allowedSponsorshipReviewStatuses.has(value as SponsorshipReviewStatus);

  return async (
    request: ApiRequest,
    response: ApiResponse
  ): Promise<boolean> => {
    if (
      request.method === 'POST' &&
      routeMatches(
        request.url,
        '/admin/sponsorships/review',
        '/api/admin/sponsorships/review'
      )
    ) {
      if (!ensureAdminAccess(request, response)) {
        return true;
      }

      let parsed: AdminSponsorshipReviewRequest;
      try {
        const body = await readBody(request);
        parsed = JSON.parse(body) as AdminSponsorshipReviewRequest;
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
          throw new Error('Invalid request object.');
      } catch {
        writeJson(request, response, 400, {
          error: 'Invalid sponsorship review request body.'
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

      if (!isAllowedSponsorshipReviewStatus(parsed.reviewStatus)) {
        writeJson(request, response, 400, {
          error: 'Invalid sponsorship review status.'
        });
        return true;
      }

      const reviewNote =
        typeof parsed.reviewNote === 'string' ? parsed.reviewNote.trim() : '';
      const isRejection = parsed.reviewStatus === 'rejected';
      // Structured decisions reserve their external-only notification atomically.
      const notifySponsor =
        isRejection &&
        !parsed.moderationDecision &&
        parsed.notifySponsor !== false;
      const notificationEmail =
        typeof parsed.notificationEmail === 'string'
          ? parsed.notificationEmail.trim()
          : '';
      const sponsorMessage =
        typeof parsed.sponsorMessage === 'string'
          ? parsed.sponsorMessage.trim()
          : '';
      const refundHandling: AdminSponsorshipRejectionRefundHandling =
        isRejection ? (parsed.refundHandling ?? 'none') : 'none';
      const refundNote =
        typeof parsed.refundNote === 'string' ? parsed.refundNote.trim() : '';

      if (
        !isValidOptionalBoundedText(
          parsed.reviewNote,
          ADMIN_REVIEW_NOTE_MAX_LENGTH
        )
      ) {
        writeJson(request, response, 400, {
          error: 'Review note is too long.'
        });
        return true;
      }

      if (isRejection && !reviewNote && !parsed.moderationDecision) {
        writeJson(request, response, 400, {
          error: 'A rejection reason is required.'
        });
        return true;
      }

      if (
        !isValidOptionalBoundedText(
          parsed.sponsorMessage,
          SPONSOR_MESSAGE_MAX_LENGTH
        )
      ) {
        writeJson(request, response, 400, {
          error: 'Sponsor notification message is too long.'
        });
        return true;
      }

      if (
        !isValidOptionalBoundedText(
          parsed.refundNote,
          ADMIN_REVIEW_NOTE_MAX_LENGTH
        )
      ) {
        writeJson(request, response, 400, {
          error: 'Refund note is too long.'
        });
        return true;
      }

      if (
        isRejection &&
        !isAllowedSponsorshipRejectionRefundHandling(refundHandling)
      ) {
        writeJson(request, response, 400, {
          error: 'Invalid rejection refund handling.'
        });
        return true;
      }

      if (notifySponsor && !isValidSponsorEmail(notificationEmail)) {
        writeJson(request, response, 400, {
          error: 'A valid sponsor notification email is required.'
        });
        return true;
      }

      if (notifySponsor && !sponsorMessage) {
        writeJson(request, response, 400, {
          error: 'A sponsor-facing rejection message is required.'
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
        const updated = await updateSponsorshipReview({
          contributionId: parsed.contributionId,
          reviewStatus: parsed.reviewStatus,
          reviewNote: reviewNote || null,
          expectedVersion: parsed.expectedVersion,
          moderationDecision: parsed.moderationDecision,
          confirmation: parsed.confirmation,
          actor: getAdminAuditActor(request)
        });

        if (!updated.updated) {
          writeSponsorshipMutationFailure(request, response, updated.status, {
            currentVersion: updated.currentVersion,
            paymentStatus: updated.paymentStatus
          });
          return true;
        }

        const finalizedRejection =
          isRejection &&
          updated.decisionState !== 'pending_independent_review' &&
          (updated.reviewStatus ?? parsed.reviewStatus) === 'rejected';
        const refundWorkflowStatus =
          finalizedRejection && refundHandling === 'manual_required'
            ? 'requested'
            : finalizedRejection && refundHandling === 'manual_completed'
              ? 'completed'
              : undefined;
        if (refundWorkflowStatus) {
          await updateSponsorshipRefundWorkflowStatus({
            contributionId: parsed.contributionId,
            refundStatus: refundWorkflowStatus,
            refundNote: refundNote || null
          });
        }

        const updatedSponsorship = finalizedRejection
          ? await getAdminSponsorshipById(parsed.contributionId)
          : null;
        const notificationResult =
          notifySponsor && updatedSponsorship
            ? await queueSponsorshipRejectionEmail({
                to: notificationEmail,
                contributionId: parsed.contributionId,
                publicReference: updatedSponsorship.public_reference,
                sponsorName:
                  updatedSponsorship.sponsor_company_name ??
                  updatedSponsorship.public_name ??
                  'commanditaire',
                amount: updatedSponsorship.amount,
                currency: updatedSponsorship.currency,
                sponsorMessage,
                refundHandling,
                refundNote: refundNote || undefined,
                idempotencyKey: `sponsorship-rejection:${parsed.contributionId}:${updated.currentVersion}`
              })
            : null;

        const result: AdminSponsorshipReviewResult = {
          updated: updated.updated,
          reviewStatus: updated.reviewStatus ?? parsed.reviewStatus,
          ...(updated.decisionState
            ? { decisionState: updated.decisionState }
            : {}),
          ...(isRejection ? { refundHandling } : {}),
          ...(refundWorkflowStatus ? { refundWorkflowStatus } : {}),
          ...(notificationResult
            ? {
                notification: {
                  queued: notificationResult.queued,
                  attempted: notificationResult.attempted,
                  sent: notificationResult.sent,
                  messageId: notificationResult.messageId,
                  error: notificationResult.error
                }
              }
            : {})
        };
        if (!updated.decisionState)
          await insertAdminAuditLog({
            actor: getAdminAuditActor(request),
            action: `sponsorship_review.${updated.reviewStatus ?? parsed.reviewStatus}`,
            entityType: 'sponsorship',
            entityId: parsed.contributionId,
            summary: 'Sponsorship review decision recorded.',
            metadata: {
              reviewStatus: updated.reviewStatus ?? parsed.reviewStatus,
              decisionState: updated.decisionState ?? null,
              hasReviewNote: Boolean(reviewNote),
              ...(isRejection
                ? {
                    notifySponsor,
                    notificationEmail: notifySponsor ? notificationEmail : null,
                    notificationMessageId:
                      notificationResult?.messageId ?? null,
                    notificationSent: notificationResult?.sent ?? false,
                    notificationError: notificationResult?.error ?? null,
                    refundHandling,
                    refundWorkflowStatus: refundWorkflowStatus ?? null,
                    hasRefundNote: Boolean(refundNote)
                  }
                : {})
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
        reportFailure('Failed to update sponsorship review.', error);
        writeJson(request, response, 502, {
          error: 'Sponsorship review could not be updated.'
        });
      }
      return true;
    }
    return false;
  };
};
