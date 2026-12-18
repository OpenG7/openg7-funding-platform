import {
  ChangeDetectionStrategy,
  Component,
  input,
  output
} from '@angular/core';
import type { SponsorMediaWorkspaceAsset } from '@openg7/funding-core';

import { AdminDrawerComponent } from '../admin-ui/admin-drawer.component.js';

import type { MediaReviewApproveAll } from './media-review-approve-all.js';

export interface MediaReviewApproveAllPanelLabels {
  translate(key: string, params?: Record<string, unknown>): string;
  reasonLabel(reason: string): string;
  usageSummary(asset: Pick<SponsorMediaWorkspaceAsset, 'usage'>): string;
}

/** Confirmation and receipt drawer for the server-planned media review batch. */
@Component({
  selector: 'openg7-media-review-approve-all-panel',
  standalone: true,
  imports: [AdminDrawerComponent],
  templateUrl: './media-review-approve-all-panel.component.html',
  styleUrls: [
    '../admin-ui/admin-controls.css',
    '../admin-ui/admin-forms.css',
    './media-review-common.css',
    './media-review-approve-all-panel.component.css'
  ],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MediaReviewApproveAllPanelComponent {
  readonly workflow = input.required<MediaReviewApproveAll>();
  readonly approvalShortcut = input(false);
  readonly contributionId = input.required<string>();
  readonly labels = input.required<MediaReviewApproveAllPanelLabels>();
  readonly closeRequested = output<void>();
  readonly previewOpenRequested = output<SponsorMediaWorkspaceAsset>();
  readonly previewCloseRequested = output<void>();

  t(key: string, params?: Record<string, unknown>): string {
    return this.labels().translate(key, params);
  }

  reasonLabel(reason: string): string {
    return this.labels().reasonLabel(reason);
  }

  usageSummary(asset: Pick<SponsorMediaWorkspaceAsset, 'usage'>): string {
    return this.labels().usageSummary(asset);
  }
}
