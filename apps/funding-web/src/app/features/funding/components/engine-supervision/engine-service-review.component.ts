import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild
} from '@angular/core';
import type { AdminServicePreparationReceipt } from '@openg7/funding-core';

import type { PublicationMonitorRow } from '../../models/admin-sponsorship-publication-monitor.js';
import { AdminPreflightWorkSessionCoordinator } from '../../services/admin-preflight-work-session-coordinator.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminDashboardRequestError } from '../../services/funding-admin-session.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';
import type { MediaReviewWorkspaceController } from '../media-review/media-review-workspace.controller.js';

import type { SessionBlock } from './engine-service-approvals.component.js';
import {
  EngineServiceGalleryComponent,
  type ServicePhotos
} from './engine-service-gallery.component.js';

/** One keyed service. Selection never starts a work session or transfers a proposal. */
@Component({
  selector: 'openg7-engine-service-review',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AdminIconComponent, EngineServiceGalleryComponent],
  providers: [AdminPreflightWorkSessionCoordinator],
  templateUrl: './engine-service-review.component.html',
  styleUrls: [
    '../admin-ui/admin-controls.css',
    './engine-service-review.component.css'
  ]
})
export class EngineServiceReviewComponent {
  readonly row = input.required<PublicationMonitorRow>();
  readonly action = input.required<string>();
  readonly warning = input<string | null>(null);
  readonly reviewable = input.required<boolean>();
  readonly eligible = input.required<boolean>();
  readonly sessionBlock = input.required<SessionBlock | null>();
  readonly receipt = input<AdminServicePreparationReceipt>();
  readonly photos = input<ServicePhotos | null>();
  readonly media = input.required<MediaReviewWorkspaceController>();
  readonly blocked = input(false);
  readonly detailsBlocked = input.required<boolean>();
  readonly failed = input(false);
  readonly checking = input(false);
  readonly approvalError = input(false);
  readonly approve = output<AdminServicePreparationReceipt>();
  readonly details = output<HTMLElement>();
  readonly library = output<HTMLElement>();
  readonly changed = output<void>();
  readonly accessDenied = output<void>();
  readonly refresh = output<void>();
  private readonly work = inject(AdminPreflightWorkSessionCoordinator);
  private readonly destroy = inject(DestroyRef);
  private readonly identity = this.work.identityKey();
  private readonly i18n = inject(FundingI18nService);
  private readonly gallery = viewChild(EngineServiceGalleryComponent);
  readonly editing = signal<AdminServicePreparationReceipt | null>(null);
  readonly saving = signal(false);
  readonly confirmation = signal<AdminServicePreparationReceipt | null>(null);
  readonly notice = signal('');
  readonly limits = { title: 160, body: 2500, disclosure: 300 } as const;
  readonly denied = computed(
    () =>
      this.work.identityKey() !== this.identity ||
      !this.work.admin.hasValidAdminSession()
  );
  readonly locked = computed(
    () => !!(this.editing() || this.saving() || this.confirmation())
  );
  readonly mediaLocked = computed(
    () =>
      !!(this.media().busy() || this.media().uncertain() || this.media().plan())
  );
  readonly draft = computed(() => this.receipt()?.draft);
  readonly proposal = computed(() => this.receipt()?.sandboxProposal);
  readonly content = computed(
    () =>
      this.draft() ??
      this.proposal() ??
      this.row().queueService?.content ??
      this.row().variant
  );
  readonly canEdit = computed(() => {
    const draft = this.draft();
    return (
      this.reviewable() &&
      !this.sessionBlock() &&
      this.work.permitted() &&
      (!!this.proposal() ||
        (draft?.kind === 'publication' &&
          ['draft', 'pending_review'].includes(draft.status)))
    );
  });
  readonly canApprove = computed(() => {
    const item = this.receipt(),
      photos = this.photos();
    return (
      this.eligible() &&
      this.work.permitted() &&
      !!item &&
      !this.blocked() &&
      !this.mediaLocked() &&
      !this.approvalError() &&
      !this.saving() &&
      !this.editing() &&
      (!photos?.previewAssets.length || this.gallery()?.loaded() === true) &&
      (!this.confirmation() || this.isCurrent(this.confirmation()!))
    );
  });
  readonly showGallery = computed(() => {
    const photos = this.photos();
    return (
      photos !== null &&
      (!photos ||
        photos.requiresAssignment ||
        photos.prepared.length > 0 ||
        photos.previewAssets.length > 0 ||
        !!this.media().error())
    );
  });
  readonly hint = computed(() => {
    const photos = this.photos();
    if (this.notice() && this.notice() !== 'saved')
      return this.t(this.notice());
    if (this.confirmation())
      return this.t(this.canApprove() ? 'confirmHelp' : 'changed');
    if (
      this.row().queueService?.preparation.serviceDecision?.decision ===
        'approved' ||
      this.receipt()?.decision?.decision === 'approved'
    )
      return this.t('approved');
    if (this.failed()) return this.t('readFailed');
    const block = this.sessionBlock();
    if (block) return this.t(block.reason);
    if (this.notice() === 'saved') return this.t('saved');
    if (!this.reviewable()) return this.warning();
    if (this.checking()) return this.t('checking');
    if (photos?.unverified) return this.t('photoError');
    if (photos?.requiresAssignment) return this.t('assign');
    if (photos?.prepared.some((p) => p.stale)) return this.t('stale');
    if (photos?.pending)
      return this.t(photos.pending === 1 ? 'onePending' : 'pending', {
        count: photos.pending
      });
    if (!this.draft() && !this.proposal())
      return this.warning() || this.t('unavailable');
    if (this.proposal() && this.canApprove())
      return this.receipt()?.sandboxSponsorReviewSkipped
        ? this.t('automatic') + ' ' + this.t('skipped')
        : this.t('automatic');
    if (this.receipt()?.sandboxSponsorReviewSkipped && this.canApprove())
      return this.t('skipped');
    if (this.canApprove()) return this.t('private');
    return this.warning() || this.t('checks');
  });
  private isCurrent(snapshot: AdminServicePreparationReceipt): boolean {
    const live = this.receipt();
    return (
      live?.version === snapshot.version &&
      live.sandboxProposal?.version === snapshot.sandboxProposal?.version
    );
  }
  t(key: string, params?: Record<string, number>): string {
    return this.i18n.t(
      'admin.engineRoom.cockpit.simulation.publications.review.' + key,
      params
    );
  }
  edit(): void {
    if (
      this.canEdit() &&
      !this.blocked() &&
      !this.locked() &&
      !this.mediaLocked()
    ) {
      this.notice.set('');
      this.editing.set(this.receipt()!);
    }
  }
  /** Only the explicit action acknowledges the version just shown. Never clear a pending decision. */
  async revisit(): Promise<void> {
    const block = this.sessionBlock();
    const receipt = this.receipt();
    if (
      !receipt ||
      block?.reason !== 'staleSession' ||
      this.locked() ||
      this.blocked() ||
      this.denied() ||
      this.mediaLocked() ||
      this.approvalError()
    )
      return;
    this.saving.set(true);
    this.notice.set('');
    try {
      const loaded = await this.work.load(undefined, true);
      if (this.destroy.destroyed || this.denied()) return;
      const session = this.work.current();
      const visit = this.work.item(receipt.contributionId, receipt.service.id);
      if (
        !loaded ||
        this.work.unresolved() ||
        this.blocked() ||
        session?.id !== block.id ||
        session.revision !== block.revision ||
        session.status !== 'active' ||
        !visit ||
        visit.checkpoint.pendingDecision ||
        this.receipt()?.version !== receipt.version ||
        !(await this.work.command('visit', {
          contributionId: receipt.contributionId,
          obligationId: receipt.service.id,
          observedVersion: receipt.version
        }))
      ) {
        if (this.destroy.destroyed) return;
        if (
          this.work.state() === 'forbidden' ||
          this.work.error() === 'forbidden'
        ) {
          this.accessDenied.emit();
          return;
        }
        this.notice.set(this.work.unresolved() ? 'uncertain' : 'session');
      }
      if (!this.destroy.destroyed) this.refresh.emit();
    } finally {
      this.saving.set(false);
    }
  }
  clearValidation(): void {
    if (['invalid', 'required'].includes(this.notice())) this.notice.set('');
  }
  async save(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const item = this.editing();
    if (
      !item ||
      this.saving() ||
      this.notice() === 'uncertain' ||
      this.notice() === 'changed' ||
      this.blocked() ||
      this.denied() ||
      !this.canEdit()
    )
      return;
    if (!this.isCurrent(item)) {
      this.notice.set('changed');
      return;
    }
    const fields = new FormData(event.target as HTMLFormElement);
    const title = String(fields.get('title') ?? '').trim(),
      body = String(fields.get('body') ?? '').trim(),
      disclosureText = String(fields.get('disclosure') ?? '').trim();
    if (!title || !body || !disclosureText) {
      this.notice.set('required');
      return;
    }
    if (
      title.length > this.limits.title ||
      body.length > this.limits.body ||
      disclosureText.length > this.limits.disclosure
    ) {
      this.notice.set('invalid');
      return;
    }
    if (
      title === item.draft?.title &&
      body === item.draft.body &&
      disclosureText === item.draft.disclosureText
    ) {
      this.cancel();
      return;
    }
    this.saving.set(true);
    this.notice.set('');
    try {
      if (
        !(await this.work.load(undefined, true)) ||
        this.denied() ||
        this.destroy.destroyed ||
        this.blocked() ||
        !(await this.work.ensureItem(item, {}))
      ) {
        if (
          this.work.state() === 'forbidden' ||
          this.work.error() === 'forbidden'
        ) {
          this.editing.set(null);
          this.accessDenied.emit();
        } else this.notice.set('session');
        return;
      }
      const session = this.work.current(),
        visit = this.work.item(item.contributionId, item.service.id);
      if (
        !session ||
        !visit ||
        visit.observedVersion !== item.version ||
        visit.checkpoint.pendingDecision ||
        this.destroy.destroyed ||
        this.denied() ||
        this.blocked() ||
        !this.isCurrent(item)
      ) {
        this.notice.set('changed');
        return;
      }
      const saved = await this.work.admin.preflightWorkSessions.saveDraft({
        requestId: crypto.randomUUID(),
        contributionId: item.contributionId,
        obligationId: item.service.id,
        expectedVersion: item.version,
        ...(item.sandboxProposal && {
          proposalVersion: item.sandboxProposal.version
        }),
        workSessionId: session.id,
        expectedSessionRevision: session.revision,
        title,
        body,
        disclosureText
      });
      if (this.destroy.destroyed || this.denied()) return;
      const draft = saved.receipt.draft;
      if (
        !draft ||
        (item.sandboxProposal
          ? !draft.id ||
            draft.kind !== 'publication' ||
            draft.channel !== item.service.channel ||
            draft.target !== item.service.target
          : draft.id !== item.draft?.id) ||
        draft.title !== title ||
        draft.body !== body ||
        draft.disclosureText !== disclosureText
      )
        throw new Error('DRAFT_MISMATCH');
      this.work.adopt(saved.session);
      this.editing.set(null);
      this.notice.set('saved');
      this.changed.emit();
    } catch (error) {
      if (this.destroy.destroyed || this.denied()) return;
      const status =
        error instanceof AdminDashboardRequestError ? error.status : 0;
      if (status === 401 || status === 403) {
        this.editing.set(null);
        this.accessDenied.emit();
        return;
      }
      if (status === 400 || status === 422) {
        this.notice.set('invalid');
        return;
      }
      this.notice.set(status === 409 ? 'changed' : 'uncertain');
      this.refresh.emit();
    } finally {
      this.saving.set(false);
    }
  }
  escape(event: Event): void {
    if (!this.locked()) return;
    event.preventDefault();
    event.stopPropagation();
    this.cancel();
  }
  cancel(): void {
    if (!this.saving()) {
      this.editing.set(null);
      this.confirmation.set(null);
      this.notice.set('');
    }
  }
  decide(): void {
    if (!this.canApprove()) return;
    this.notice.set('');
    const reviewed = this.confirmation();
    if (!reviewed) {
      this.confirmation.set(this.receipt()!);
      return;
    }
    this.confirmation.set(null);
    this.approve.emit(reviewed);
  }
}
