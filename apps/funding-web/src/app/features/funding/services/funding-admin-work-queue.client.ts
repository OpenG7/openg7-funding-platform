import { signal } from '@angular/core';
import type {
  AdminWorkQueueQuery,
  AdminWorkQueueResponse
} from '@openg7/funding-core';

import {
  AdminDashboardRequestError,
  type FundingAdminSession
} from './funding-admin-session.js';
import { fundingAdminIdentityKey } from './funding-admin-identity-key.js';

/** Owns authenticated work-queue reads and discards stale session responses. */
export class FundingAdminWorkQueueClient {
  readonly state = signal<AdminWorkQueueResponse | null>(null);
  private generation = 0;
  private pendingRefresh?: {
    key: string;
    generation: number;
    result: Promise<void>;
  };

  constructor(private readonly session: () => FundingAdminSession) {}

  sessionCleared(): void {
    this.generation++;
    this.state.set(null);
  }

  sessionSaved(): void {
    this.state.set(null);
  }

  async refresh(): Promise<void> {
    const session = this.session();
    const token = session.getSavedAdminToken();
    if (!token) return;
    // Navigation and the session observer may request the same badges together.
    const key = fundingAdminIdentityKey(session) + ':' + session.dataRevision();
    if (
      this.pendingRefresh?.key === key &&
      this.pendingRefresh.generation === this.generation
    )
      return this.pendingRefresh.result;
    const result = this.read(token, { pageSize: 1 }).then(
      () => undefined,
      () => undefined
    );
    this.pendingRefresh = { key, generation: this.generation, result };
    await result;
    if (this.pendingRefresh?.result === result) this.pendingRefresh = undefined;
  }

  async read(
    token: string,
    query: AdminWorkQueueQuery = {}
  ): Promise<AdminWorkQueueResponse> {
    const generation = ++this.generation;
    const session = this.session();
    const identity = fundingAdminIdentityKey(session);
    const current = () =>
      generation === this.generation &&
      identity === fundingAdminIdentityKey(session);

    try {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== '') params.set(key, String(value));
      }
      const data = await session.requestAdminData<AdminWorkQueueResponse>(
        `/admin/attention?${params.toString()}`,
        {
          auth: { token },
          method: 'GET',
          cache: 'no-store'
        }
      );
      if (current()) this.state.set(data.available ? data : null);
      return data;
    } catch (error) {
      if (current()) {
        if (
          error instanceof AdminDashboardRequestError &&
          error.status === 401
        ) {
          // A late refusal must not revoke a replacement or saved session.
          const savedToken = session.getSavedAdminToken();
          if (current() && token.trim() && savedToken === token.trim())
            session.clearAdminSession();
        } else this.state.set(null);
      }
      throw error;
    }
  }
}
