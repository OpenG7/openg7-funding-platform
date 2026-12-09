import type {
  PublicationSeriesRequest,
  PublicationSeriesResult,
  PublicationAutomationState,
  PublicationAutomationCommand,
  AdminPublicationBatchAssignRequest,
  AdminPublicationBatchCreateRequest,
  AdminPublicationBatchLifecycleRequest,
  AdminPublicationBatchMutationResult,
  AdminPublicationBatchScheduleRequest,
  AdminPublicationBatchUnassignRequest,
  AdminPublicationBatchesResponse,
  AdminPublicationDraftCreateRequest,
  AdminPublicationDraftMutationResult,
  AdminPublicationDraftUpdateRequest,
  AdminPublicationDraftsResponse,
  AdminPublicationSlotAssignBatchRequest,
  AdminPublicationSlotAssignDraftRequest,
  AdminPublicationSlotCreateRequest,
  AdminPublicationSlotLifecycleRequest,
  AdminPublicationSlotMutationResult,
  AdminPublicationSlotsResponse,
  AdminPublicationSlotUpdateRequest,
  AdminSocialPublicationBatchPublishRequest,
  AdminSocialPublicationBatchPublishResult,
  AdminSocialPublicationJobsResponse
} from '@openg7/funding-core';

import {
  AdminDashboardRequestError,
  type FundingAdminSession
} from './funding-admin-session.js';
import {
  errorDetailsFromResponse,
  errorMessageFromResponse
} from './funding-admin-response.js';

/** Funding admin publication preparation and delivery endpoints; authentication belongs to the shared session. */
export class FundingAdminPublicationsClient {
  async publicationSeries(
    token: string,
    payload: PublicationSeriesRequest,
    preview: boolean
  ): Promise<PublicationSeriesResult> {
    const response = await this.session.requestAdminJson(
      '/admin/publication-series',
      {
        auth: { token },
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: { ...payload, preview }
      }
    );
    if (!response.ok && response.status !== 409)
      throw new Error('SERIES_UNAVAILABLE');
    const result = await response.json();
    if (!Array.isArray(result.occurrences))
      throw new Error('SERIES_REQUEST_CONFLICT');
    return result as PublicationSeriesResult;
  }

  async sandboxFixture(
    contributionId: string,
    requestId?: string
  ): Promise<import('@openg7/funding-core').SandboxFixtureObservation> {
    return this.session.requestAdminData(
      '/admin/engine-room/sandbox-fixture?' +
        new URLSearchParams({
          contributionId,
          ...(requestId ? { requestId } : {})
        }),
      { auth: 'saved', cache: 'no-store' }
    );
  }
  async fillSandboxFixture(
    input: import('@openg7/funding-core').SandboxFixtureRequest
  ): Promise<import('@openg7/funding-core').SandboxFixtureReceipt> {
    const response = await this.session.requestAdminJson(
      '/admin/engine-room/sandbox-fixture',
      {
        auth: 'saved',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: input
      }
    );
    if (!response.ok) {
      const { code } = await errorDetailsFromResponse(response);
      throw new AdminDashboardRequestError(response.status, undefined, code);
    }
    return response.json();
  }
  async sandboxFlowCapability(
    contributionId?: string
  ): Promise<import('@openg7/funding-core').SandboxFlowCapability> {
    const response = await this.session.requestAdminJson(
      '/admin/engine-room/sandbox-flow' +
        (contributionId ? '?' + new URLSearchParams({ contributionId }) : ''),
      { auth: 'saved', cache: 'no-store' }
    );
    if (!response.ok)
      throw new AdminDashboardRequestError(
        response.status,
        undefined,
        'SANDBOX_FLOW_UNAVAILABLE'
      );
    return response.json();
  }
  async preflightRepair(
    input?: { requestId: string; confirmation: 'PREPARE_REPAIR_DIAGNOSIS' },
    requestId?: string
  ): Promise<
    | import('@openg7/funding-core').PreflightRepairCapability
    | import('@openg7/funding-core').PreflightRepairPreparation
  > {
    const response = await this.session.requestAdminJson(
      '/admin/engine-room/preflight-repair' +
        (requestId ? '?requestId=' + encodeURIComponent(requestId) : ''),
      {
        auth: 'saved',
        cache: 'no-store',
        ...(input
          ? {
              method: 'POST' as const,
              headers: { 'Content-Type': 'application/json' },
              body: input
            }
          : {})
      }
    );
    if (!response.ok) {
      const { code } = await errorDetailsFromResponse(response);
      throw new AdminDashboardRequestError(
        response.status,
        code ?? 'PREFLIGHT_REPAIR_UNAVAILABLE'
      );
    }
    return await response.json();
  }
  constructor(private readonly session: FundingAdminSession) {}

  async preflightConnector(
    input?: import('@openg7/funding-core').PreflightConnectorControlRequest,
    requestId?: string
  ): Promise<
    | import('@openg7/funding-core').PreflightConnectorControlStatus
    | {
        receipt: NonNullable<
          import('@openg7/funding-core').PreflightConnectorControlStatus['receipt']
        >;
      }
  > {
    const response = await this.session.requestAdminJson(
      '/admin/engine-room/preflight-connector' +
        (requestId ? '?requestId=' + encodeURIComponent(requestId) : ''),
      {
        auth: 'saved',
        cache: 'no-store',
        ...(input
          ? {
              method: 'POST' as const,
              headers: { 'Content-Type': 'application/json' },
              body: input
            }
          : {})
      }
    );
    if (!response.ok) {
      const { code } = await errorDetailsFromResponse(response);
      throw new AdminDashboardRequestError(
        response.status,
        code ?? 'PREFLIGHT_CONTROL_UNAVAILABLE',
        code
      );
    }
    return response.json();
  }

  async preflightRuntime(
    input?: import('@openg7/funding-core').PreflightRuntimeStartRequest,
    requestId?: string
  ): Promise<import('@openg7/funding-core').PreflightRuntimeStatus> {
    const response = await this.session.requestAdminJson(
      '/admin/engine-room/preflight-runtime' +
        (requestId ? '?requestId=' + encodeURIComponent(requestId) : ''),
      {
        auth: 'saved',
        cache: 'no-store',
        ...(input
          ? {
              method: 'POST' as const,
              headers: { 'Content-Type': 'application/json' },
              body: input
            }
          : {})
      }
    );
    if (!response.ok) {
      const { code } = await errorDetailsFromResponse(response);
      throw new AdminDashboardRequestError(
        response.status,
        code ?? 'PREFLIGHT_RUNTIME_UNAVAILABLE',
        code
      );
    }
    return response.json();
  }

  async engineRoom(
    scope: import('@openg7/funding-core').EngineRoomScope = {}
  ): Promise<import('@openg7/funding-core').EngineRoomSnapshot> {
    const query = new URLSearchParams();
    if (scope.sponsorshipId) query.set('sponsorshipId', scope.sponsorshipId);
    if (scope.deliveryId) query.set('deliveryId', scope.deliveryId);
    const response = await this.session.requestAdminJson(
      `/admin/engine-room${query.size ? '?' + query : ''}`,
      { auth: 'saved', cache: 'no-store' }
    );
    if (!response.ok)
      throw new AdminDashboardRequestError(
        response.status,
        'ENGINE_ROOM_UNAVAILABLE'
      );
    return response.json();
  }

  async publicationReliabilityIncidents(
    filter: import('@openg7/funding-core').PublicationReliabilityIncidentFilter = {}
  ): Promise<
    import('@openg7/funding-core').PublicationReliabilityIncidentPage
  > {
    const query = new URLSearchParams();
    if (filter.code !== undefined) query.set('code', filter.code);
    if (filter.subjectType !== undefined)
      query.set('subjectType', filter.subjectType);
    if (filter.cursor !== undefined) query.set('cursor', filter.cursor);
    const response = await this.session.requestAdminJson(
      `/admin/publication-automation/incidents${query.size ? `?${query}` : ''}`,
      { auth: 'saved', cache: 'no-store' }
    );
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as {
        code?: string;
      };
      throw new Error(data.code ?? 'RELIABILITY_UNAVAILABLE');
    }
    return response.json() as Promise<
      import('@openg7/funding-core').PublicationReliabilityIncidentPage
    >;
  }

  async publicationAutomation(
    command?: PublicationAutomationCommand,
    filter: import('@openg7/funding-core').PublicationAutomationFilter = {}
  ): Promise<PublicationAutomationState | { id?: string }> {
    const query = new URLSearchParams();
    if (!command && filter.sponsorshipId)
      query.set('sponsorshipId', filter.sponsorshipId);
    if (!command && filter.deliveryId)
      query.set('deliveryId', filter.deliveryId);
    if (!command && filter.queueOffset !== undefined)
      query.set('queueOffset', String(filter.queueOffset));
    const response = await this.session.requestAdminJson(
      `/admin/publication-automation${query.size ? `?${query}` : ''}`,
      {
        auth: 'saved',
        method: command ? 'POST' : 'GET',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        ...(command ? { body: command } : {})
      }
    );
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as {
        code?: string;
      };
      throw new AdminDashboardRequestError(
        response.status,
        data.code ?? 'AUTOMATION_UNAVAILABLE',
        data.code
      );
    }
    return response.json() as Promise<
      PublicationAutomationState | { id?: string }
    >;
  }

  async publicationMedia(
    deliveryId?: string
  ): Promise<import('@openg7/funding-core').PublicationMediaOption[]> {
    const query = new URLSearchParams();
    if (deliveryId !== undefined) query.set('deliveryId', deliveryId);
    const response = await this.session.requestAdminJson(
      `/admin/publication-automation/media${query.size ? `?${query}` : ''}`,
      { auth: 'saved', cache: 'no-store' }
    );
    if (!response.ok)
      throw new AdminDashboardRequestError(
        response.status,
        'AUTOMATION_UNAVAILABLE'
      );
    return response.json() as Promise<
      import('@openg7/funding-core').PublicationMediaOption[]
    >;
  }

  async publicationImagePreview(
    deliveryId: string,
    version: number,
    expectedHash: string,
    imageIndex?: number
  ): Promise<Blob> {
    const query = new URLSearchParams({ deliveryId, version: String(version) });
    if (imageIndex !== undefined) query.set('imageIndex', String(imageIndex));
    const response = await this.session.requestAdminJson(
      `/admin/publication-automation/image-preview?${query}`,
      {
        auth: 'saved',
        cache: 'no-store',
        headers: { Accept: 'image/jpeg' }
      }
    );
    if (!response.ok)
      throw new AdminDashboardRequestError(
        response.status,
        (await response.json().catch(() => ({}))).code ?? 'MEDIA_UNAVAILABLE'
      );
    const blob = await response.blob();
    const digest = await globalThis.crypto.subtle.digest(
      'SHA-256',
      await blob.arrayBuffer()
    );
    const hash = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, '0')
    ).join('');
    if (
      blob.type !== 'image/jpeg' ||
      !/^[a-f0-9]{64}$/.test(expectedHash) ||
      hash !== expectedHash ||
      response.headers.get('X-Content-SHA256') !== hash ||
      response.headers.get('X-Publication-Delivery-Version') !== String(version)
    )
      throw new Error('MEDIA_CHANGED');
    return blob;
  }

  async getPublicationDrafts(
    token: string,
    id?: string
  ): Promise<AdminPublicationDraftsResponse> {
    const response = await this.session.requestAdminJson(
      `/admin/publication-drafts${id ? '?draftId=' + encodeURIComponent(id) : ''}`,
      { auth: { token }, method: 'GET' }
    );

    if (!response.ok) {
      throw new Error('Admin publication drafts could not be loaded.');
    }

    return (await response.json()) as AdminPublicationDraftsResponse;
  }

  async createPublicationDraft(
    token: string,
    payload: AdminPublicationDraftCreateRequest
  ): Promise<AdminPublicationDraftMutationResult> {
    const response = await this.session.requestAdminJson(
      '/admin/publication-drafts',
      {
        auth: { token },
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload
      }
    );

    if (!response.ok) {
      throw new Error('Admin publication draft could not be created.');
    }

    return (await response.json()) as AdminPublicationDraftMutationResult;
  }

  async updatePublicationDraft(
    token: string,
    payload: AdminPublicationDraftUpdateRequest
  ): Promise<AdminPublicationDraftMutationResult> {
    const response = await this.session.requestAdminJson(
      '/admin/publication-drafts/update',
      {
        auth: { token },
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload
      }
    );

    if (!response.ok) {
      throw new Error('Admin publication draft could not be updated.');
    }

    return (await response.json()) as AdminPublicationDraftMutationResult;
  }

  async getPublicationBatches(
    token: string,
    id?: string
  ): Promise<AdminPublicationBatchesResponse> {
    const response = await this.session.requestAdminJson(
      `/admin/publication-batches${id ? '?batchId=' + encodeURIComponent(id) : ''}`,
      { auth: { token }, method: 'GET' }
    );

    if (!response.ok) {
      throw new Error('Admin publication batches could not be loaded.');
    }

    return (await response.json()) as AdminPublicationBatchesResponse;
  }

  async createPublicationBatch(
    token: string,
    payload: AdminPublicationBatchCreateRequest
  ): Promise<AdminPublicationBatchMutationResult> {
    const response = await this.session.requestAdminJson(
      '/admin/publication-batches',
      {
        auth: { token },
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload
      }
    );

    if (!response.ok) {
      throw new Error('Admin publication batch could not be created.');
    }

    return (await response.json()) as AdminPublicationBatchMutationResult;
  }

  async getPublicationSlots(
    token: string,
    id?: string
  ): Promise<AdminPublicationSlotsResponse> {
    const response = await this.session.requestAdminJson(
      `/admin/publication-slots${id ? '?slotId=' + encodeURIComponent(id) : ''}`,
      { auth: { token }, method: 'GET' }
    );

    if (!response.ok) {
      throw new Error('Admin publication slots could not be loaded.');
    }

    return (await response.json()) as AdminPublicationSlotsResponse;
  }

  async createPublicationSlot(
    token: string,
    payload: AdminPublicationSlotCreateRequest
  ): Promise<AdminPublicationSlotMutationResult> {
    const response = await this.session.requestAdminJson(
      '/admin/publication-slots',
      {
        auth: { token },
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload
      }
    );

    if (!response.ok) {
      throw new Error('Admin publication slot could not be created.');
    }

    return (await response.json()) as AdminPublicationSlotMutationResult;
  }

  async updatePublicationSlot(
    token: string,
    payload: AdminPublicationSlotUpdateRequest
  ): Promise<AdminPublicationSlotMutationResult> {
    const response = await this.session.requestAdminJson(
      '/admin/publication-slots/update',
      {
        auth: { token },
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload
      }
    );

    if (!response.ok) {
      throw new Error('Admin publication slot could not be updated.');
    }

    return (await response.json()) as AdminPublicationSlotMutationResult;
  }

  async assignBatchToPublicationSlot(
    token: string,
    payload: AdminPublicationSlotAssignBatchRequest
  ): Promise<AdminPublicationSlotMutationResult> {
    const response = await this.session.requestAdminJson(
      '/admin/publication-slots/assign-batch',
      {
        auth: { token },
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload
      }
    );

    if (!response.ok) {
      throw new Error('Batch could not be assigned to the publication slot.');
    }

    return (await response.json()) as AdminPublicationSlotMutationResult;
  }

  async assignDraftToPublicationSlot(
    token: string,
    payload: AdminPublicationSlotAssignDraftRequest
  ): Promise<AdminPublicationSlotMutationResult> {
    const response = await this.session.requestAdminJson(
      '/admin/publication-slots/assign-draft',
      {
        auth: { token },
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload
      }
    );

    if (!response.ok) {
      throw new Error('Draft could not be assigned to the publication slot.');
    }

    return (await response.json()) as AdminPublicationSlotMutationResult;
  }

  async publishPublicationSlot(
    token: string,
    payload: AdminPublicationSlotLifecycleRequest
  ): Promise<AdminPublicationSlotMutationResult> {
    const response = await this.session.requestAdminJson(
      '/admin/publication-slots/publish',
      {
        auth: { token },
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload
      }
    );

    if (!response.ok) {
      throw new Error('Publication slot could not be published.');
    }

    return (await response.json()) as AdminPublicationSlotMutationResult;
  }

  async cancelPublicationSlot(
    token: string,
    payload: AdminPublicationSlotLifecycleRequest
  ): Promise<AdminPublicationSlotMutationResult> {
    const response = await this.session.requestAdminJson(
      '/admin/publication-slots/cancel',
      {
        auth: { token },
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload
      }
    );

    if (!response.ok) {
      throw new Error('Publication slot could not be cancelled.');
    }

    return (await response.json()) as AdminPublicationSlotMutationResult;
  }

  async assignDraftToBatch(
    token: string,
    payload: AdminPublicationBatchAssignRequest
  ): Promise<AdminPublicationDraftMutationResult> {
    const response = await this.session.requestAdminJson(
      '/admin/publication-batches/assign',
      {
        auth: { token },
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload
      }
    );

    if (!response.ok) {
      throw new Error('Draft could not be assigned to the publication batch.');
    }

    return (await response.json()) as AdminPublicationDraftMutationResult;
  }

  async unassignDraftFromBatch(
    token: string,
    payload: AdminPublicationBatchUnassignRequest
  ): Promise<AdminPublicationDraftMutationResult> {
    const response = await this.session.requestAdminJson(
      '/admin/publication-batches/unassign',
      {
        auth: { token },
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload
      }
    );

    if (!response.ok) {
      throw new Error('Draft could not be removed from the publication batch.');
    }

    return (await response.json()) as AdminPublicationDraftMutationResult;
  }

  async schedulePublicationBatch(
    token: string,
    payload: AdminPublicationBatchScheduleRequest
  ): Promise<AdminPublicationBatchMutationResult> {
    const response = await this.session.requestAdminJson(
      '/admin/publication-batches/schedule',
      {
        auth: { token },
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload
      }
    );

    if (!response.ok) {
      throw new Error('Publication batch could not be scheduled.');
    }

    return (await response.json()) as AdminPublicationBatchMutationResult;
  }

  async publishPublicationBatch(
    token: string,
    payload: AdminPublicationBatchLifecycleRequest
  ): Promise<AdminPublicationBatchMutationResult> {
    const response = await this.session.requestAdminJson(
      '/admin/publication-batches/publish',
      {
        auth: { token },
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload
      }
    );

    if (!response.ok) {
      throw new Error('Publication batch could not be published.');
    }

    return (await response.json()) as AdminPublicationBatchMutationResult;
  }

  async getSocialPublicationJobs(
    token: string
  ): Promise<AdminSocialPublicationJobsResponse> {
    const response = await this.session.requestAdminJson(
      '/admin/social-publication-jobs',
      { auth: { token }, method: 'GET' }
    );

    if (!response.ok) {
      throw new Error('Admin social publication jobs could not be loaded.');
    }

    return (await response.json()) as AdminSocialPublicationJobsResponse;
  }

  async publishSocialPublicationBatch(
    token: string,
    payload: AdminSocialPublicationBatchPublishRequest
  ): Promise<AdminSocialPublicationBatchPublishResult> {
    const response = await this.session.requestAdminJson(
      '/admin/publication-batches/publish-social',
      {
        auth: { token },
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload
      }
    );

    if (!response.ok) {
      throw new Error(
        await errorMessageFromResponse(
          response,
          'Publication batch could not be sent to the social provider.'
        )
      );
    }

    return (await response.json()) as AdminSocialPublicationBatchPublishResult;
  }

  async cancelPublicationBatch(
    token: string,
    payload: AdminPublicationBatchLifecycleRequest
  ): Promise<AdminPublicationBatchMutationResult> {
    const response = await this.session.requestAdminJson(
      '/admin/publication-batches/cancel',
      {
        auth: { token },
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload
      }
    );

    if (!response.ok) {
      throw new Error('Publication batch could not be cancelled.');
    }

    return (await response.json()) as AdminPublicationBatchMutationResult;
  }
}
