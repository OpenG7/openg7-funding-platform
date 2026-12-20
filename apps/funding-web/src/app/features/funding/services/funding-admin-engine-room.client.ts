import {
  AdminDashboardRequestError,
  type FundingAdminSession
} from './funding-admin-session.js';
import { errorDetailsFromResponse } from './funding-admin-response.js';

/** Engine room, preflight runtime and synthetic sandbox endpoints. */
export class FundingAdminEngineRoomClient {
  constructor(private readonly session: FundingAdminSession) {}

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
    for (const key of ['sponsorshipId', 'deliveryId'] as const) {
      const value = scope[key];
      if (value === undefined) continue;
      if (!value.trim())
        throw new AdminDashboardRequestError(400, 'INVALID_ENGINE_ROOM_SCOPE');
      query.set(key, value);
    }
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
}
