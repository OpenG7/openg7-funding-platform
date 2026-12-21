import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injectable,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked
} from '@angular/core';
import type { SponsorMediaWorkspaceAsset } from '@openg7/funding-core';

import { BlobPreviewResource } from '../../services/blob-preview-resource.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';
import { AdminDashboardRequestError } from '../../services/funding-admin-session.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import type { PreparedServiceMedia } from '../admin-preflight-examination/preflight-service-media.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';
import { MediaPreviewCollection } from '../media-review/media-preview-collection.js';
import { MediaReviewThumbnailComponent } from '../media-review/media-review-thumbnail.component.js';
import type { MediaReviewWorkspaceController } from '../media-review/media-review-workspace.controller.js';

export interface ServicePhotos {
  readonly prepared: readonly PreparedServiceMedia[];
  readonly previewAssets: readonly SponsorMediaWorkspaceAsset[];
  readonly unverified: boolean;
  readonly pending: number;
  readonly requiresAssignment: boolean;
}

/** Shared by the passages of one order, including after the gallery changes selection. */
@Injectable()
export class ServicePhotoChecks {
  private readonly rejected = signal(new Map<string, string>());
  reset(): void {
    this.rejected.set(new Map());
  }
  failed(asset: SponsorMediaWorkspaceAsset): boolean {
    return this.rejected().get(asset.id) === asset.version;
  }
  record(asset: SponsorMediaWorkspaceAsset, valid: boolean): void {
    const wasRejected = this.failed(asset);
    if ((valid && !wasRejected) || (!valid && wasRejected)) return;
    const result = new Map(this.rejected());
    if (valid) result.delete(asset.id);
    else result.set(asset.id, asset.version);
    this.rejected.set(result);
  }
}

/** Private previews, restricted to the active passage. Never infer a social attachment from the library. */
@Component({
  selector: 'openg7-engine-service-gallery',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MediaReviewThumbnailComponent, AdminIconComponent],
  templateUrl: './engine-service-gallery.component.html',
  styleUrls: [
    '../admin-ui/admin-controls.css',
    './engine-service-gallery.component.css'
  ]
})
export class EngineServiceGalleryComponent {
  readonly photos = input<ServicePhotos>();
  readonly media = input.required<MediaReviewWorkspaceController>();
  readonly obligationId = input.required<string>();
  readonly reviewable = input(false);
  readonly blocked = input(false);
  readonly library = output<HTMLElement>();
  private readonly admin = inject(FundingAdminService);
  private readonly checks = inject(ServicePhotoChecks);
  private readonly i18n = inject(FundingI18nService);
  private readonly destroy = inject(DestroyRef);
  private readonly resource = new BlobPreviewResource();
  readonly source = this.resource.url;
  readonly loaded = signal(false);
  readonly failed = signal(false);
  private readonly retry = signal(0);
  readonly thumbnails = new MediaPreviewCollection((id, version) =>
    this.admin.mediaThumbnail(id, version)
  );
  readonly assets = computed(() => {
    const photos = this.photos();
    return photos?.prepared.length
      ? photos.prepared.flatMap((p) => (p.asset ? [p.asset] : []))
      : (photos?.previewAssets ?? []);
  });
  readonly selected = signal('');
  readonly index = computed(() =>
    Math.max(
      0,
      this.assets().findIndex((asset) => asset.id === this.selected())
    )
  );
  readonly asset = computed(() => this.assets()[this.index()]);
  readonly unavailable = computed(
    () => !!this.asset() && (!this.loaded() || !!this.media().error())
  );
  private readonly imageKey = computed(() => {
    const a = this.asset();
    return a ? this.thumbnails.key(a.id, a.version) : '';
  });
  readonly assignment = computed(() =>
    this.photos()?.prepared.find((p) => p.asset?.id === this.asset()?.id)
  );
  readonly operation = computed(() => {
    const asset = this.asset(),
      item = this.assignment();
    if (
      !this.reviewable() ||
      !item ||
      !asset ||
      asset.kind !== 'supporting_image' ||
      item.eligible ||
      this.unavailable() ||
      !this.media().canWrite()
    )
      return null;
    if (item.stale && asset.reviewStatus === 'approved')
      return 'preparation_assign';
    return !item.stale && asset.reviewStatus === 'pending_review'
      ? 'approve'
      : null;
  });
  readonly locked = computed(
    () =>
      this.blocked() ||
      this.media().busy() ||
      !!this.media().plan() ||
      this.media().uncertain()
  );
  constructor() {
    effect(() => {
      this.imageKey();
      this.retry();
      const asset = untracked(this.asset);
      untracked(() => {
        this.loaded.set(false);
        this.failed.set(false);
        void this.resource.load(
          asset ? () => this.admin.mediaPreview(asset.id, asset.version) : null,
          (error) => this.previewFailed(error)
        );
      });
    });
    effect(() => {
      const keys = this.assets().map((asset) =>
        this.thumbnails.key(asset.id, asset.version)
      );
      untracked(() => this.thumbnails.retain(keys));
    });
    this.destroy.onDestroy(() => {
      // The controller outlives this passage. Only discard an unsubmitted plan.
      const media = this.media();
      if (!media.pending() && !media.uncertain()) media.plan.set(null);
      this.resource.dispose();
      this.thumbnails.dispose();
    });
  }
  previewLoaded(): void {
    const asset = this.asset();
    if (asset) this.checks.record(asset, true);
    this.loaded.set(true);
  }
  async retryPreview(): Promise<void> {
    const key = this.imageKey();
    await this.media().load();
    if (
      !this.destroy.destroyed &&
      key === this.imageKey() &&
      !this.media().error()
    )
      this.retry.update((n) => n + 1);
  }
  previewFailed(error?: unknown): void {
    const denied =
      error instanceof AdminDashboardRequestError &&
      (error.status === 401 || error.status === 403);
    if (denied) {
      this.media().data.set(null);
      this.media().error.set('forbidden');
      if (error.status === 401) this.admin.clearAdminSession();
      return;
    }
    this.resource.clear();
    this.failed.set(true);
    const asset = this.asset();
    if (asset) this.checks.record(asset, false);
  }
  t(key: string, params?: Record<string, number>) {
    return this.i18n.t(
      'admin.engineRoom.cockpit.simulation.publications.review.' + key,
      params
    );
  }
  select(index: number): void {
    if (this.locked()) return;
    const items = this.assets();
    if (items.length)
      this.selected.set(items[(index + items.length) % items.length]!.id);
  }
  private matchesPlan(): boolean {
    const c = this.media(),
      plan = c.plan(),
      asset = this.asset(),
      candidate = plan?.assets[0],
      data = c.data();
    if (
      !plan ||
      !data ||
      !asset ||
      !candidate ||
      plan.assets.length !== 1 ||
      plan.blocked.length > 0 ||
      plan.action !== this.operation() ||
      plan.contributionId !== data.contributionId ||
      plan.revision !== data.revision ||
      !(Date.parse(plan.expiresAt) > Date.now()) ||
      candidate.id !== asset.id ||
      candidate.version !== asset.version ||
      candidate.altText !== asset.altText ||
      JSON.stringify(candidate.usage) !== JSON.stringify(asset.usage) ||
      candidate.usageAcceptance?.id !== asset.usageAcceptance?.id
    )
      return false;
    return (
      plan.action === 'approve' ||
      (plan.preparationTarget?.id === this.obligationId() &&
        plan.preparationTarget.version ===
          data.preparationObligations?.find(
            (item) => item.id === this.obligationId()
          )?.version)
    );
  }
  async prepare(): Promise<void> {
    const asset = this.asset(),
      action = this.operation(),
      c = this.media();
    if (!asset || !action || this.locked()) return;
    const target = c
      .data()
      ?.preparationObligations?.find((item) => item.id === this.obligationId());
    if (!target?.acceptsMedia) return;
    await c.prepare(
      action,
      action === 'approve'
        ? {}
        : {
            targetObligationId: target.id,
            targetObligationVersion: target.version
          },
      asset
    );
    if (!c.plan()) return;
    if (this.destroy.destroyed) {
      if (
        !c.pending() &&
        !c.uncertain() &&
        c.plan()?.assets[0]?.id === asset.id
      )
        c.plan.set(null);
      return;
    }
    if (!this.matchesPlan()) {
      c.plan.set(null);
      c.error.set('changed');
    }
  }
  async confirm(): Promise<void> {
    const c = this.media();
    if (this.blocked() || c.busy() || c.uncertain()) return;
    if (!this.matchesPlan()) {
      c.plan.set(null);
      c.error.set('changed');
      return;
    }
    await c.execute();
  }
}
