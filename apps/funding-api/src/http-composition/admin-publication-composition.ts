import { createAdminPublicationAutomationHttpHandler } from '../admin-publication-automation.http.js';
import { createAdminPublicationBatchesHttpHandler } from '../admin-publication-batches.http.js';
import { createAdminPublicationDraftsHttpHandler } from '../admin-publication-drafts.http.js';
import { reservePublicationSeries } from '../publication-series.repository.js';
import { createAdminPublicationSlotsHttpHandler } from '../admin-publication-slots.http.js';
import { queuePublicationBatchFullNotification } from '../email-notification.service.js';
import {
  allowedPublicationDraftStatuses,
  assignBatchToPublicationSlot,
  assignDraftToPublicationBatch,
  assignDraftToPublicationSlot,
  cancelAdminPublicationBatch,
  cancelAdminPublicationSlot,
  createAdminPublicationBatch,
  createAdminPublicationDraft,
  createAdminPublicationSlot,
  getPublicationBatchById,
  insertAdminAuditLog,
  listAdminPublicationBatches,
  listAdminPublicationDrafts,
  listAdminPublicationSlots,
  listAdminSocialPublicationJobs,
  publishAdminPublicationBatch,
  publishAdminPublicationSlot,
  scheduleAdminPublicationBatch,
  unassignDraftFromPublicationBatch,
  updateAdminPublicationDraft,
  updateAdminPublicationSlot
} from '../fund-admin.repository.js';
import {
  isAllowedSponsorFeedChannel,
  isAllowedSponsorFeedTarget,
  isValidOptionalBoundedText,
  isValidOptionalHttpsUrl,
  isValidOptionalIsoDate,
  isValidOptionalNonEmptyBoundedText,
  isValidUuid
} from '../business-helpers/request-validation.js';
import { PublicationAutomationError } from '../publication-automation/policy.js';

import type {
  AdminHttpCompositionContext,
  AdminHttpHandlers
} from './contracts.js';

type AdminPublicationHandlers = Pick<
  AdminHttpHandlers,
  | 'handleAdminPublicationDraftsRequest'
  | 'handleAdminPublicationSlotsRequest'
  | 'handleAdminPublicationBatchesRequest'
  | 'handleAdminPublicationAutomationRequest'
>;

/** Bind publication endpoints to their existing validation and repository ports. */
export const createAdminPublicationComposition = (
  context: AdminHttpCompositionContext
): AdminPublicationHandlers => {
  const {
    dbPool,
    publicBaseOrigin,
    ensureAdminAccess,
    getAdminAuditActor,
    readBody,
    writeJson,
    writeBinary,
    socialPublicationRuntime,
    publicationAutomation
  } = context;

  const handleAdminPublicationDraftsRequest =
    createAdminPublicationDraftsHttpHandler({
      publicBaseOrigin,
      ensureAdminAccess,
      getAdminAuditActor,
      readBody,
      writeJson,
      isValidUuid,
      isAllowedSponsorFeedChannel,
      isValidOptionalBoundedText,
      reportFailure: (message, error) => console.error(message, error),
      allowedPublicationDraftStatuses,
      isValidOptionalNonEmptyBoundedText,
      isValidOptionalHttpsUrl,
      isValidOptionalIsoDate,
      listAdminPublicationDrafts: (input) =>
        listAdminPublicationDrafts(dbPool, input),
      createAdminPublicationDraft: (input, actor) =>
        createAdminPublicationDraft(dbPool, input, actor),
      updateAdminPublicationDraft: (input, actor) =>
        updateAdminPublicationDraft(dbPool, input, actor),
      insertAdminAuditLog: (input) => insertAdminAuditLog(dbPool, input)
    });

  const handleAdminPublicationSlotsRequest =
    createAdminPublicationSlotsHttpHandler({
      reservePublicationSeries: (input, actor, preview) =>
        reservePublicationSeries(dbPool, input, actor, preview),
      publicBaseOrigin,
      ensureAdminAccess,
      getAdminAuditActor,
      readBody,
      writeJson,
      isValidUuid,
      isAllowedSponsorFeedChannel,
      isValidOptionalBoundedText,
      reportFailure: (message, error) => console.error(message, error),
      isAllowedSponsorFeedTarget,
      listAdminPublicationSlots: (input) =>
        listAdminPublicationSlots(dbPool, input),
      createAdminPublicationSlot: (input) =>
        createAdminPublicationSlot(dbPool, input),
      updateAdminPublicationSlot: (input, actor) =>
        updateAdminPublicationSlot(dbPool, input, actor),
      assignBatchToPublicationSlot: (input) =>
        assignBatchToPublicationSlot(dbPool, input),
      assignDraftToPublicationSlot: (input) =>
        assignDraftToPublicationSlot(dbPool, input),
      publishAdminPublicationSlot: (input) =>
        publishAdminPublicationSlot(dbPool, input),
      cancelAdminPublicationSlot: (input) =>
        cancelAdminPublicationSlot(dbPool, input),
      insertAdminAuditLog: (input) => insertAdminAuditLog(dbPool, input)
    });

  const handleAdminPublicationBatchesRequest =
    createAdminPublicationBatchesHttpHandler({
      publicBaseOrigin,
      ensureAdminAccess,
      getAdminAuditActor,
      readBody,
      writeJson,
      isValidUuid,
      isAllowedSponsorFeedChannel,
      isValidOptionalBoundedText,
      reportFailure: (message, error) => console.error(message, error),
      socialPublicationRuntime,
      reportWarning: (message, error) => console.warn(message, error),
      listAdminPublicationBatches: (input) =>
        listAdminPublicationBatches(dbPool, input),
      createAdminPublicationBatch: (input) =>
        createAdminPublicationBatch(dbPool, input),
      assignDraftToPublicationBatch: (input) =>
        assignDraftToPublicationBatch(dbPool, input),
      unassignDraftFromPublicationBatch: (input) =>
        unassignDraftFromPublicationBatch(dbPool, input),
      scheduleAdminPublicationBatch: (input) =>
        scheduleAdminPublicationBatch(dbPool, input),
      publishAdminPublicationBatch: (input) =>
        publishAdminPublicationBatch(dbPool, input),
      cancelAdminPublicationBatch: (input) =>
        cancelAdminPublicationBatch(dbPool, input),
      listAdminSocialPublicationJobs: (input) =>
        listAdminSocialPublicationJobs(dbPool, input),
      getPublicationBatchById: (input) =>
        getPublicationBatchById(dbPool, input),
      insertAdminAuditLog: (input) => insertAdminAuditLog(dbPool, input),
      queuePublicationBatchFullNotification: (input) =>
        queuePublicationBatchFullNotification(dbPool, input)
    });

  const handleAdminPublicationAutomationRequest =
    createAdminPublicationAutomationHttpHandler({
      publicBaseOrigin,
      ensureAdminAccess,
      getAdminAuditActor,
      readBody,
      writeJson,
      writeBinary,
      publicationAutomation,
      PublicationAutomationError
    });

  return {
    handleAdminPublicationDraftsRequest,
    handleAdminPublicationSlotsRequest,
    handleAdminPublicationBatchesRequest,
    handleAdminPublicationAutomationRequest
  };
};
