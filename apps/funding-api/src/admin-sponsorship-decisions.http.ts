import type { IncomingMessage, ServerResponse } from 'node:http';

import type { AdminSponsorshipDecisionsHttpDependencies } from './admin-sponsorship-decision-contracts.js';
import { createAdminSponsorshipPublicationHttpHandler } from './admin-sponsorship-publication.http.js';
import { createAdminSponsorshipReviewHttpHandler } from './admin-sponsorship-review.http.js';
import { createAdminSponsorshipWebsiteVisibilityHttpHandler } from './admin-sponsorship-website-visibility.http.js';

export type { AdminSponsorshipDecisionsHttpDependencies } from './admin-sponsorship-decision-contracts.js';

type ApiRequest = IncomingMessage;
type ApiResponse = ServerResponse<IncomingMessage>;

/** Compose separate review, visibility and publication routes in their existing order. */
export const createAdminSponsorshipDecisionsHttpHandler = (
  dependencies: AdminSponsorshipDecisionsHttpDependencies
) => {
  const handleReview = createAdminSponsorshipReviewHttpHandler(dependencies);
  const handleWebsiteVisibility =
    createAdminSponsorshipWebsiteVisibilityHttpHandler(dependencies);
  const handlePublication =
    createAdminSponsorshipPublicationHttpHandler(dependencies);

  return async (request: ApiRequest, response: ApiResponse): Promise<boolean> =>
    (await handleReview(request, response)) ||
    (await handleWebsiteVisibility(request, response)) ||
    (await handlePublication(request, response));
};
