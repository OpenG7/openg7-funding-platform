import { signal } from '@angular/core';
import type {
  AdminWorkQueueQuery,
  AdminWorkQueueResponse
} from '@openg7/funding-core';

import {
  AdminDashboardRequestError,
  type FundingAdminSession
} from './funding-admin-session.js';

/** Owns authenticated work-queue reads and discards stale session responses. */
export class FundingAdminWorkQueueClient {
  readonly state = signal<AdminWorkQueueResponse | null>(null);
  private generation = 0;

  constructor(private readonly session: () => FundingAdminSession) {}

  sessionCleared(): void {
    this.generation++;
    this.state.set(null);
  }

  sessionSaved(): void {
    this.state.set(null);
  }

  async refresh(): Promise<void> {
    const token = this.session().getSavedAdminToken();
    if (!token) return;
    try {
      await this.read(token, { pageSize: 1 });
    } catch {
      /* Count is unknown after a failed refresh. */
    }
  }

  async read(
    token: string,
    query: AdminWorkQueueQuery = {}
  ): Promise<AdminWorkQueueResponse> {
    const generation = ++this.generation;
    const session = this.session();
    const sessionGeneration = session.sessionGeneration();
    const identity = session.identity();
    const actor = `${identity?.id ?? 'token'}:${identity?.sessionId ?? 'token'}:${identity?.role ?? 'token'}`;
    const current = () => {
      const profile = session.identity();
      return (
        generation === this.generation &&
        sessionGeneration === session.sessionGeneration() &&
        actor ===
          `${profile?.id ?? 'token'}:${profile?.sessionId ?? 'token'}:${profile?.role ?? 'token'}`
      );
    };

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
