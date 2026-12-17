import { signal } from '@angular/core';
import type {
  SponsorMediaExportRequest,
  SponsorMediaWorkspaceAsset
} from '@openg7/funding-core';

import type { FundingAdminService } from '../../services/funding-admin.service.js';
import { AdminDashboardRequestError } from '../../services/funding-admin-session.js';

import type { MediaReviewWorkspaceController } from './media-review-workspace.controller.js';

type ExportItemState =
  'waiting' | 'received' | 'failed' | 'uncertain' | 'not_processed';

interface MediaReviewExportPorts {
  readonly admin: Pick<FundingAdminService, 'mediaExport'>;
  readonly controller: Pick<
    MediaReviewWorkspaceController,
    | 'canWrite'
    | 'reconcile'
    | 'load'
    | 'uncertainRequest'
    | 'uncertain'
    | 'error'
  >;
  contributionId(): string;
  browser(): boolean;
  alive(): boolean;
  save(blob: Blob, filename: string): void;
}

/** Confirmed sequential export with explicit receipt reconciliation after uncertainty. */
export class MediaReviewExport {
  readonly open = signal(false);
  readonly confirmed = signal(false);
  readonly busy = signal(false);
  readonly started = signal(false);
  readonly manifest = signal<readonly SponsorMediaWorkspaceAsset[]>([]);
  readonly items = signal<
    readonly { id: string; name: string; state: ExportItemState }[]
  >([]);
  readonly pending = signal<SponsorMediaExportRequest | null>(null);
  readonly recoverable = signal<SponsorMediaExportRequest | null>(null);
  private epoch = 0;

  constructor(private readonly ports: MediaReviewExportPorts) {}

  reset(): void {
    this.epoch++;
    this.open.set(false);
    this.busy.set(false);
    this.confirmed.set(false);
    this.started.set(false);
    this.manifest.set([]);
    this.items.set([]);
    this.pending.set(null);
    this.recoverable.set(null);
  }

  show(selected: readonly SponsorMediaWorkspaceAsset[]): void {
    if (this.pending() || this.recoverable()) {
      this.open.set(true);
      return;
    }
    if (!this.ports.controller.canWrite() || !selected.length) return;
    this.manifest.set([...selected]);
    this.items.set(
      selected.map((asset) => ({
        id: asset.id,
        name: asset.originalFilename,
        state: 'waiting'
      }))
    );
    this.confirmed.set(false);
    this.started.set(false);
    this.open.set(true);
  }

  close(): void {
    if (!this.busy()) this.open.set(false);
  }

  setConfirmed(confirmed: boolean): void {
    if (!this.busy() && !this.started()) this.confirmed.set(confirmed);
  }

  async reconcile(): Promise<boolean> {
    const request = this.pending();
    if (!request) return false;
    await this.ports.controller.reconcile();
    if (
      !this.ports.controller.uncertain() &&
      request.contributionId === this.ports.contributionId()
    ) {
      this.pending.set(null);
      this.recoverable.set(request);
      this.open.set(true);
    }
    return true;
  }

  async exportFiles(): Promise<void> {
    if (
      !this.ports.browser() ||
      !this.ports.controller.canWrite() ||
      !this.confirmed() ||
      this.started() ||
      this.pending() ||
      this.recoverable()
    )
      return;
    const epoch = this.epoch;
    const contributionId = this.ports.contributionId();
    this.busy.set(true);
    this.started.set(true);
    try {
      for (const asset of this.manifest()) {
        if (!this.current(epoch)) return;
        const result = await this.exportOne(
          {
            requestId: crypto.randomUUID(),
            contributionId,
            assetId: asset.id,
            expectedVersion: asset.version,
            confirmation: asset.id
          },
          epoch
        );
        if (!this.current(epoch)) return;
        this.items.update((items) =>
          items.map((item) =>
            item.id === asset.id ? { ...item, state: result } : item
          )
        );
        if (result !== 'received') {
          this.items.update((items) =>
            items.map((item) =>
              item.state === 'waiting'
                ? { ...item, state: 'not_processed' }
                : item
            )
          );
          break;
        }
      }
    } finally {
      if (this.current(epoch)) this.busy.set(false);
    }
  }

  async recover(): Promise<void> {
    const request = this.recoverable();
    if (
      !request ||
      !this.ports.controller.canWrite() ||
      request.contributionId !== this.ports.contributionId()
    )
      return;
    const epoch = this.epoch;
    this.busy.set(true);
    try {
      const result = await this.exportOne(request, epoch);
      if (!this.current(epoch)) return;
      this.items.update((items) =>
        items.map((item) =>
          item.id === request.assetId ? { ...item, state: result } : item
        )
      );
      if (result !== 'uncertain') this.recoverable.set(null);
    } finally {
      if (this.current(epoch)) this.busy.set(false);
    }
  }

  private current(epoch: number): boolean {
    return this.ports.alive() && epoch === this.epoch;
  }

  private async exportOne(
    request: SponsorMediaExportRequest,
    epoch: number
  ): Promise<'received' | 'failed' | 'uncertain'> {
    try {
      const blob = await this.ports.admin.mediaExport(request);
      if (
        !this.current(epoch) ||
        request.contributionId !== this.ports.contributionId()
      )
        return 'failed';
      this.ports.save(
        blob,
        'media-' + request.assetId.replace(/[^a-zA-Z0-9-]/g, '') + '.webp'
      );
      return 'received';
    } catch (error) {
      if (!this.current(epoch)) return 'failed';
      if (
        !(error instanceof AdminDashboardRequestError) ||
        error.status >= 500
      ) {
        this.pending.set(request);
        this.recoverable.set(null);
        this.ports.controller.uncertainRequest.set(request.requestId);
        this.ports.controller.uncertain.set(true);
        this.ports.controller.error.set('uncertain');
        return 'uncertain';
      }
      this.ports.controller.error.set(
        error.status === 401
          ? 'unauthorized'
          : error.status === 403
            ? 'forbidden'
            : 'changed'
      );
      if (error.status === 401 || error.status === 409)
        await this.ports.controller.load();
      return 'failed';
    }
  }
}
