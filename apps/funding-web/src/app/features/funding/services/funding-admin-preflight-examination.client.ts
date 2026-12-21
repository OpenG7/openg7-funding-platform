import type {
  AdminServiceApprovalBatch,
  AdminServiceApprovalBatchResult,
  AdminServicePreparationDecision,
  AdminServicePreparationDecisionRequest,
  AdminServicePreparationReceipt
} from '@openg7/funding-core';

import {
  AdminDashboardRequestError,
  type FundingAdminSession
} from './funding-admin-session.js';
import { fundingAdminIdentityKey } from './funding-admin-identity-key.js';

/** An equivalent concurrent decision can have a different request id. */
export function matchesDraft(
  receipt: AdminServicePreparationReceipt,
  decision: AdminServicePreparationDecision | null,
  kind: AdminServicePreparationDecision['decision'] = 'approved'
) {
  return (
    decision?.decision === kind &&
    decision.contributionId === receipt.contributionId &&
    decision.obligationId === receipt.service.id &&
    decision.contentVersion === receipt.contentVersion &&
    decision.draftId === receipt.draft?.id &&
    decision.draftVersion === receipt.draft.version
  );
}

/** The existing preparation owner records private, versioned service decisions. */
export class FundingAdminPreflightExaminationClient {
  // Keep only identifiers and versions across panel changes in the same login.
  private readonly pending = new Map<
    string,
    AdminServiceApprovalBatch['services']
  >();
  private pendingIdentity?: string;

  pendingApproval(contributionId: string) {
    const identity = fundingAdminIdentityKey(this.session);
    if (this.pendingIdentity !== identity) {
      this.pending.clear();
      this.pendingIdentity = identity;
    }
    return this.pending.get(contributionId);
  }

  forgetApproval(
    contributionId: string,
    services: AdminServiceApprovalBatch['services']
  ) {
    if (this.pendingApproval(contributionId) === services)
      this.pending.delete(contributionId);
  }

  constructor(
    private readonly session: FundingAdminSession,
    private readonly clearSession: () => void
  ) {}

  async read(
    contributionId: string,
    obligationId: string,
    signal?: AbortSignal,
    context?: 'sandbox'
  ): Promise<AdminServicePreparationReceipt> {
    const params = new URLSearchParams({
      sponsorshipId: contributionId,
      obligationId
    });
    if (context) params.set('context', context);
    return this.request(
      `/admin/sponsorships/preparation/service?${params}`,
      contributionId,
      obligationId,
      undefined,
      signal
    );
  }

  async decide(
    payload: AdminServicePreparationDecisionRequest,
    context?: 'sandbox'
  ): Promise<AdminServicePreparationReceipt> {
    return this.request(
      '/admin/sponsorships/preparation/service/decision' +
        (context ? '?context=sandbox' : ''),
      payload.contributionId,
      payload.obligationId,
      payload
    );
  }

  async approveAll(
    payload: AdminServiceApprovalBatch,
    context?: 'sandbox'
  ): Promise<AdminServiceApprovalBatchResult> {
    const previous = this.pendingApproval(payload.contributionId);
    if (previous && previous !== payload.services)
      throw new AdminDashboardRequestError(
        409,
        undefined,
        'PREPARATION_REQUEST_CONFLICT'
      );
    this.pending.set(payload.contributionId, payload.services);
    const response = await this.send(
      '/admin/sponsorships/preparation/service/approve-all' +
        (context ? '?context=sandbox' : ''),
      payload
    );
    const result = (await response.json()) as AdminServiceApprovalBatchResult;
    if (
      result?.contributionId !== payload.contributionId ||
      !Array.isArray(result.decisions) ||
      result.decisions.length !== payload.services.length ||
      !payload.services.every(({ requestId, obligationId }, index) => {
        const decision = result.decisions[index];
        return (
          decision?.contributionId === payload.contributionId &&
          decision.obligationId === obligationId &&
          decision.requestId === requestId &&
          decision.decision === 'approved'
        );
      })
    )
      throw new AdminDashboardRequestError(
        502,
        undefined,
        'PREPARATION_RESPONSE_MISMATCH'
      );
    return result;
  }

  private async send(
    path: string,
    payload?:
      AdminServicePreparationDecisionRequest | AdminServiceApprovalBatch,
    signal?: AbortSignal
  ) {
    const identity = fundingAdminIdentityKey(this.session);
    const cancellation = signal
      ? AbortSignal.any([signal, AbortSignal.timeout(20000)])
      : AbortSignal.timeout(20000);
    const response = await this.session.requestAdminJson(path, {
      auth: 'saved',
      cache: 'no-store',
      signal: cancellation,
      ...(payload
        ? {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload
          }
        : { abortBeforeFetch: true })
    });
    if (!response.ok) {
      if (
        response.status === 401 &&
        identity === fundingAdminIdentityKey(this.session)
      )
        this.clearSession();
      const error = (await response.json().catch(() => null)) as {
        code?: unknown;
      } | null;
      throw new AdminDashboardRequestError(
        response.status,
        undefined,
        typeof error?.code === 'string' ? error.code : undefined
      );
    }
    return response;
  }

  private async request(
    path: string,
    contributionId: string,
    obligationId: string,
    payload?: AdminServicePreparationDecisionRequest,
    signal?: AbortSignal
  ): Promise<AdminServicePreparationReceipt> {
    const response = await this.send(path, payload, signal);
    const receipt = (await response.json()) as AdminServicePreparationReceipt;
    if (
      receipt?.context !== 'service' ||
      receipt.contributionId !== contributionId ||
      receipt.service?.id !== obligationId ||
      receipt.service.contributionId !== contributionId ||
      !/^[a-f0-9]{64}$/.test(receipt.version) ||
      !Array.isArray(receipt.siblings) ||
      receipt.siblings.some(
        (service) => service.contributionId !== contributionId
      ) ||
      !receipt.siblings.some((service) => service.id === obligationId) ||
      !Array.isArray(receipt.checks) ||
      !Array.isArray(receipt.history) ||
      !Array.isArray(receipt.blockers) ||
      !Number.isFinite(Date.parse(receipt.generatedAt))
    )
      throw new AdminDashboardRequestError(
        502,
        undefined,
        'PREPARATION_RESPONSE_MISMATCH'
      );
    return receipt;
  }
}
