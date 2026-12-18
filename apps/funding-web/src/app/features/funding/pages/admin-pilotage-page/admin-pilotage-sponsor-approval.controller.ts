import { signal } from '@angular/core';
import type { SponsorMediaApproveAllPlan } from '@openg7/funding-core';

import { MediaPreviewCollection } from '../../components/media-review/media-preview-collection.js';
import type { FundingAdminService } from '../../services/funding-admin.service.js';
import { AdminDashboardRequestError } from '../../services/funding-admin-session.js';

interface AdminPilotageSponsorApprovalPorts {
  readonly admin: Pick<
    FundingAdminService,
    'mediaThumbnail' | 'mediaWorkspace' | 'mediaApproveAllPlan'
  >;
  context(): string;
  selectedDecisionId(): string | null;
  requestId(): string;
  setBusy(busy: boolean): void;
  setError(error: string): void;
  clearAdminSession(): void;
}

/** Owns the private, session-scoped approval plan and its media previews. */
export class AdminPilotageSponsorApprovalController {
  readonly plan = signal<SponsorMediaApproveAllPlan | null>(null);
  readonly previews: MediaPreviewCollection;

  constructor(private readonly ports: AdminPilotageSponsorApprovalPorts) {
    this.previews = new MediaPreviewCollection(async (id, version) => {
      try {
        return await this.ports.admin.mediaThumbnail(id, version);
      } catch (error) {
        if (
          error instanceof AdminDashboardRequestError &&
          [401, 403].includes(error.status)
        ) {
          this.clear();
          this.ports.setError('READ_ONLY');
          if (error.status === 401) this.ports.clearAdminSession();
        }
        throw error;
      }
    });
  }

  clear(): void {
    this.plan.set(null);
    this.previews.clear();
  }

  dispose(): void {
    this.previews.dispose();
  }

  async prepare(input: {
    decisionId: string;
    contributionId: string;
    context: string;
  }): Promise<boolean> {
    this.ports.setBusy(true);
    try {
      const workspace = await this.ports.admin.mediaWorkspace(
        input.contributionId
      );
      const plan = await this.ports.admin.mediaApproveAllPlan({
        requestId: this.ports.requestId(),
        contributionId: input.contributionId,
        expectedRevision: workspace.revision
      });
      if (
        this.ports.selectedDecisionId() !== input.decisionId ||
        this.ports.context() !== input.context
      )
        return false;
      this.plan.set(plan);
      return true;
    } catch {
      this.ports.setError('MEDIA_APPROVAL_UNAVAILABLE');
      return false;
    } finally {
      this.ports.setBusy(false);
    }
  }
}
