import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild
} from '@angular/core';
import type {
  AdminSponsorshipProgress,
  AdminSponsorshipRecord,
  ModerationContent,
  ModerationDecisionInput,
  ModerationSubject,
  ModerationLevel,
  PublicationDelivery,
  SponsorMediaApproveAllPlan,
  PilotReceipt
} from '@openg7/funding-core';
import { MODERATION_POLICY_VERSION } from '@openg7/funding-core';

import { FundingAdminService } from '../../services/funding-admin.service.js';
import { AdminDashboardRequestError } from '../../services/funding-admin-session.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import {
  FundingModerationService,
  type ModerationRequest
} from '../../services/funding-moderation.service.js';
import { AdminConfirmationService } from '../../services/admin-confirmation.service.js';
import { AdminSandboxFlowService } from '../../services/admin-sandbox-flow.service.js';
import { AdminSponsorSchedulingController } from '../../services/admin-sponsor-scheduling-controller.js';
import { AdminPublicationWorkshopComponent } from '../admin-sponsors/admin-publication-workshop.component.js';
import { AdminPublicationChainComponent } from '../admin-sponsors/admin-publication-chain.component.js';
import { MediaPreviewCollection } from '../media-review/media-preview-collection.js';

import type { SandboxPublicationRequest } from './engine-sandbox-publications.component.js';

/** One human decision in the isolated recipe. Native review/adoption/authorization remain authoritative. */
@Component({
  selector: 'openg7-engine-sandbox-decision',
  standalone: true,
  imports: [AdminPublicationWorkshopComponent, AdminPublicationChainComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './engine-sandbox-decision.component.html',
  styleUrls: [
    '../admin-ui/admin-controls.css',
    './engine-sandbox-decision.component.css'
  ]
})
export class EngineSandboxDecisionComponent {
  readonly openRequested = output<SandboxPublicationRequest>();
  readonly reviewContributionId = input('');
  readonly disabled = input(false);
  readonly refreshToken = input<unknown>();
  readonly flow = inject(AdminSandboxFlowService);
  private readonly admin = inject(FundingAdminService);
  private readonly i18n = inject(FundingI18nService);
  private readonly moderation = inject(FundingModerationService);
  private readonly confirmation = inject(AdminConfirmationService);
  private readonly document = inject(DOCUMENT);
  readonly mediaPlan = signal<SponsorMediaApproveAllPlan | null>(null);
  readonly mediaPreviews = new MediaPreviewCollection((id, version) =>
    this.admin.mediaThumbnail(id, version)
  );
  readonly displayedMedia = signal<readonly string[]>([]);
  readonly pendingApproval = signal<string | null>(null);
  readonly mediaReady = computed(() => {
    const plan = this.mediaPlan();
    return (
      !!plan &&
      !plan.summary.blocked &&
      !plan.summary.notProcessable &&
      plan.candidates.every(({ asset }) =>
        this.reviewContributionId()
          ? asset.reviewStatus === 'approved'
          : this.displayedMedia().includes(
              this.mediaPreviews.key(asset.id, asset.version)
            )
      )
    );
  });
  readonly record = signal<AdminSponsorshipRecord | null>(null);
  readonly dossier = signal<AdminSponsorshipProgress | null>(null);
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly error = signal(false);
  readonly uncertain = signal(false);
  readonly reviewFailure = signal<'changed' | 'failed' | ''>('');
  private deliveryReview: {
    job: PublicationDelivery;
    content: ModerationContent;
  } | null = null;
  private revision = 0;
  private disposed = false;
  private pendingReview: ModerationRequest | null = null;
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  readonly delivery = computed(
    () => this.flow.deliveries().find((job) => job.status === 'draft') ?? null
  );
  readonly stage = computed(() =>
    this.reviewContributionId()
      ? this.flow.sandbox.available() &&
        !this.flow.sandbox.trackingFailed() &&
        !this.flow.active()
        ? 'review'
        : null
      : this.flow.decisionPhase()
  );
  private readonly context = computed(() =>
    JSON.stringify([
      this.stage(),
      this.reviewContributionId() || this.flow.checkpoint()?.contributionId,
      this.admin.sessionGeneration(),
      this.admin.identity()?.id,
      this.admin.identity()?.role,
      this.stage() === 'authorization'
        ? [this.delivery()?.id, this.delivery()?.version]
        : null
    ])
  );
  readonly canAct = computed(
    () =>
      !!this.stage() &&
      !this.disabled() &&
      !this.loading() &&
      !this.busy() &&
      !this.flow.busy() &&
      !this.flow.humanBusy() &&
      !this.error() &&
      !this.uncertain() &&
      !this.pendingApproval() &&
      this.admin.identity()?.role === 'owner'
  );
  readonly canReviewInline = computed(
    () =>
      this.flow.sandbox.available() &&
      this.stage() === 'review' &&
      this.canAct() &&
      !!this.record() &&
      (this.record()?.sponsor_review_status === 'approved' ||
        (!!this.mediaPlan() &&
          !this.mediaPlan()!.summary.blocked &&
          !this.mediaPlan()!.summary.notProcessable &&
          this.mediaPlan()!.candidates.every(
            ({ asset }) => asset.reviewStatus === 'approved'
          )))
  );
  readonly scheduling = new AdminSponsorSchedulingController({
    admin: this.admin,
    i18n: this.i18n,
    acceptsDelivery: (job) => job.mode === 'mock',
    moderate: async (subject, level) => {
      // A pending sponsor still requires a separate review of their dossier.
      if (subject.type !== 'publication_delivery' || level !== 'N0')
        return this.ask(subject, level);
      const review = this.deliveryReview;
      if (
        !this.busy() ||
        !review ||
        review.job.id !== subject.id ||
        !this.currentDelivery(review.job)
      )
        return null;
      return this.approvalDecision(review.content);
    },
    confirm: (message, title) => this.confirmation.confirm(message, title),
    changed: () => {
      void this.flow.advance();
    }
  });

  constructor() {
    effect(() => {
      const context = this.context();
      this.refreshToken();
      untracked(() => {
        ++this.revision;
        this.cancelReview();
        this.scheduling.reset();
        this.record.set(null);
        this.mediaPlan.set(null);
        this.mediaPreviews.clear();
        this.displayedMedia.set([]);
        this.pendingApproval.set(null);
        this.dossier.set(null);
        this.deliveryReview = null;
        this.uncertain.set(false);
        this.error.set(false);
        this.reviewFailure.set('');
        this.busy.set(false);
        this.flow.humanBusy.set(false);
        if (this.stage()) void this.load(context);
        else this.loading.set(false);
      });
    });
    inject(DestroyRef).onDestroy(() => {
      this.disposed = true;
      ++this.revision;
      this.cancelReview();
      this.scheduling.dispose();
      this.mediaPreviews.dispose();
      this.flow.humanBusy.set(false);
    });
  }
  private cancelReview(): void {
    if (this.pendingReview && this.moderation.pending() === this.pendingReview)
      this.moderation.answer(null);
    this.pendingReview = null;
  }
  private current(context: string, revision = this.revision): boolean {
    return (
      !this.disposed &&
      context === this.context() &&
      revision === this.revision &&
      !!this.stage()
    );
  }
  private async ask(subject: ModerationSubject, level: ModerationLevel) {
    const context = this.context();
    const revision = this.revision;
    if (!this.current(context, revision) || this.moderation.pending())
      return null;
    const result = this.moderation.requestDecision(subject, level);
    this.pendingReview = this.moderation.pending();
    const decision = await result;
    this.pendingReview = null;
    return this.current(context, revision) ? decision : null;
  }
  async load(context = this.context()): Promise<void> {
    if (!this.stage() || this.busy()) return;
    const revision = this.revision;
    const id =
      this.reviewContributionId() || this.flow.checkpoint()!.contributionId;
    this.loading.set(true);
    this.error.set(false);
    this.reviewFailure.set('');
    this.deliveryReview = null;
    try {
      if (this.stage() === 'review') {
        const pending = this.document.defaultView?.sessionStorage.getItem(
          this.approvalStorageKey(id)
        );
        if (pending) {
          this.pendingApproval.set(pending);
          const receipt = await this.admin.pilotageReceipt(pending);
          if (!this.current(context, revision)) return;
          if (!this.settleApproval(receipt, id, pending)) return;
        }
      }
      const capability = await this.admin.sandboxFlowCapability(id);
      if (!this.current(context, revision)) return;
      if (!capability.enabled || !capability.canRun)
        throw new Error('UNAVAILABLE');
      if (this.stage() === 'authorization') {
        const target = this.delivery();
        if (!target) throw new Error('UNAVAILABLE');
        const loaded = await this.scheduling.load(id);
        if (!this.current(context, revision)) return;
        if (!loaded) throw new Error('UNAVAILABLE');
        await this.scheduling.open(target.id);
        if (!this.current(context, revision)) return;
        const job = this.scheduling.delivery.selected();
        if (!job || job.id !== target.id || !this.flow.currentDraft(job))
          throw new Error('UNAVAILABLE');
        // Load the moderation version before presenting the final copy. The
        // approval command validates this fingerprint and the delivery version.
        const content = await this.admin.moderationContent({
          type: 'publication_delivery',
          id: job.id
        });
        if (!this.current(context, revision)) return;
        if (
          content.subject.type !== 'publication_delivery' ||
          content.subject.id !== job.id ||
          content.snapshot['mode'] !== 'mock' ||
          content.snapshot['feedId'] !== job.feedId ||
          content.snapshot['accountId'] !== job.accountId ||
          content.snapshot['message'] !== job.message ||
          content.contributionIds.length !== job.sponsors.length ||
          !job.sponsors.every((sponsor) =>
            content.contributionIds.includes(sponsor.id)
          ) ||
          !this.flow.currentDraft(job)
        )
          throw new Error('UNAVAILABLE');
        this.deliveryReview = { job, content };
        this.uncertain.set(false);
      } else {
        const token = this.admin.getSavedAdminToken();
        if (this.stage() === 'review') {
          const records = await this.admin.getSponsorships(token, {
            search: id,
            page: 1,
            pageSize: 10
          });
          if (!this.current(context, revision)) return;
          const record = records.items.find((row) => row.id === id);
          if (!record || record.payment_status !== 'paid')
            throw new Error('UNAVAILABLE');
          this.record.set(record);
          if (record.sponsor_review_status !== 'approved') {
            this.uncertain.set(false);
            const workspace = await this.admin.mediaWorkspace(id);
            if (!this.current(context, revision)) return;
            const plan = await this.admin.mediaApproveAllPlan({
              requestId: this.document.defaultView!.crypto.randomUUID(),
              contributionId: id,
              expectedRevision: workspace.revision
            });
            if (!this.current(context, revision)) return;
            if (
              plan.contributionId !== id ||
              plan.revision !== workspace.revision ||
              plan.kind !== 'approve_all'
            )
              throw new Error('UNAVAILABLE');
            this.mediaPlan.set(plan);
            this.displayedMedia.set([]);
            this.mediaPreviews.clear();
            if (!this.reviewContributionId())
              for (const { asset } of plan.candidates)
                this.mediaPreviews.request(asset.id, asset.version);
          }
          if (
            capability.reviewCurrent &&
            record.sponsor_review_status === 'approved'
          ) {
            this.uncertain.set(false);
            if (!this.reviewContributionId() || this.flow.active())
              await this.flow.advance();
          }
        } else {
          const result = await this.admin.getSponsorshipProgress(token, id);
          if (!this.current(context, revision)) return;
          if (result.status !== 'ok' || result.dossier?.contributionId !== id)
            throw new Error('UNAVAILABLE');
          this.dossier.set(result.dossier);
        }
      }
    } catch {
      if (this.current(context, revision)) {
        this.record.set(null);
        this.dossier.set(null);
        this.scheduling.reset();
        this.error.set(true);
      }
    } finally {
      if (this.current(context, revision)) this.loading.set(false);
    }
  }
  private approvalDecision(
    content: ModerationContent
  ): ModerationDecisionInput {
    return {
      requestId: this.document.defaultView!.crypto.randomUUID(),
      policyVersion: MODERATION_POLICY_VERSION,
      contentVersion: content.contentVersion,
      contentFingerprint: content.fingerprint,
      expectedDecisionId: content.currentDecisionId,
      confirmation: content.subject.id,
      level: 'N0'
    };
  }
  async review(singleClick = false): Promise<void> {
    if (singleClick && !this.canReviewInline()) return;
    const record = this.record();
    if (!record || this.stage() !== 'review' || !this.canAct()) return;
    const plan = this.mediaPlan();
    if (
      record.sponsor_review_status !== 'approved' &&
      (!plan ||
        (!singleClick && !this.mediaReady()) ||
        Date.parse(plan.expiresAt) <= Date.now())
    ) {
      this.error.set(true);
      return;
    }
    const context = this.context();
    const revision = this.revision;
    this.busy.set(true);
    this.flow.humanBusy.set(true);
    let attempted = false;
    try {
      const subject = { type: 'sponsorship', id: record.id } as const;
      const content =
        this.reviewContributionId() || singleClick
          ? await this.admin.moderationContent(subject)
          : null;
      if (!this.current(context, revision)) return;
      if (
        content &&
        (content.subject.type !== subject.type ||
          content.subject.id !== record.id)
      )
        throw new Error('UNAVAILABLE');
      const decision = content
        ? this.approvalDecision(content)
        : await this.ask(subject, 'N0');
      if (!decision || !this.current(context, revision)) return;
      attempted = true;
      if (record.sponsor_review_status === 'approved')
        await this.admin.moderationDecision(
          { type: 'sponsorship', id: record.id },
          decision
        );
      else {
        const requestId = this.document.defaultView!.crypto.randomUUID();
        this.document.defaultView!.sessionStorage.setItem(
          this.approvalStorageKey(record.id),
          requestId
        );
        this.pendingApproval.set(requestId);
        const receipt = await this.admin.pilotageCommand({
          requestId,
          action: 'sponsor.approve',
          targetId: record.id,
          version: record.version,
          confirmation: record.id,
          payload: {
            moderationDecision: decision,
            approveMediaPlanId: plan!.id
          }
        });
        if (this.current(context, revision))
          this.settleApproval(receipt, record.id, requestId);
      }
    } catch (error) {
      if (this.current(context, revision)) {
        if (
          error instanceof AdminDashboardRequestError &&
          [400, 401, 403, 409].includes(error.status)
        ) {
          this.document.defaultView?.sessionStorage.removeItem(
            this.approvalStorageKey(record.id)
          );
          this.pendingApproval.set(null);
        }
        this.uncertain.set(attempted);
        if (!attempted) this.error.set(true);
      }
    } finally {
      if (this.current(context, revision)) {
        this.busy.set(false);
        this.flow.humanBusy.set(false);
        if (attempted && !this.reviewFailure()) {
          await this.load();
          if (
            this.reviewContributionId() &&
            this.current(context, revision) &&
            !this.error() &&
            !this.uncertain()
          )
            await this.flow.sandbox.refreshJourney();
          if (
            !this.reviewContributionId() &&
            this.current(context, revision) &&
            record.sponsor_review_status === 'approved' &&
            !this.flow.capability()?.reviewCurrent
          )
            this.uncertain.set(true);
        }
      }
    }
  }
  private approvalStorageKey(id: string): string {
    return 'og7-sandbox-review:' + this.admin.identity()?.id + ':' + id;
  }
  reviewErrorMessage(): string {
    return this.t(
      this.reviewFailure() === 'changed'
        ? 'reviewChanged'
        : this.reviewFailure()
          ? 'reviewFailed'
          : this.uncertain()
            ? 'uncertain'
            : 'unavailable'
    );
  }
  private settleApproval(
    receipt: PilotReceipt,
    id: string,
    requestId: string
  ): boolean {
    if (
      receipt.requestId !== requestId ||
      receipt.targetId !== id ||
      receipt.action !== 'sponsor.approve'
    )
      throw new Error('UNAVAILABLE');
    if (receipt.status !== 'completed' && receipt.status !== 'failed') {
      this.uncertain.set(true);
      return false;
    }
    this.document.defaultView?.sessionStorage.removeItem(
      this.approvalStorageKey(id)
    );
    this.pendingApproval.set(null);
    if (receipt.status === 'failed') {
      this.reviewFailure.set(
        receipt.code === 'VERSION_CONFLICT' ? 'changed' : 'failed'
      );
      throw new Error('APPROVAL_FAILED');
    }
    this.uncertain.set(false);
    return true;
  }
  mediaLoaded(id: string, version: string): void {
    const key = this.mediaPreviews.key(id, version);
    if (this.mediaPreviews.previews()[key]?.url)
      this.displayedMedia.update((keys) =>
        keys.includes(key) ? keys : [...keys, key]
      );
  }
  mediaFailed(id: string, version: string): void {
    const key = this.mediaPreviews.key(id, version);
    const preview = this.mediaPreviews.previews()[key];
    if (preview?.url) URL.revokeObjectURL(preview.url);
    this.mediaPreviews.previews.update((items) => ({
      ...items,
      [key]: { url: '', failed: true }
    }));
    this.displayedMedia.update((keys) => keys.filter((item) => item !== key));
  }
  expired(job: PublicationDelivery): boolean {
    return !(Date.parse(job.scheduledAt) > Date.now());
  }
  private currentDelivery(job: PublicationDelivery): boolean {
    return (
      this.stage() === 'authorization' &&
      this.deliveryReview?.job === job &&
      this.scheduling.delivery.selected() === job &&
      this.delivery()?.id === job.id &&
      !this.expired(job) &&
      this.flow.currentDraft(job)
    );
  }
  async approve(job: PublicationDelivery): Promise<void> {
    if (!this.canAct() || this.moderation.pending()) return;
    if (!this.currentDelivery(job)) {
      this.error.set(true);
      return;
    }
    const context = this.context();
    const revision = this.revision;
    this.busy.set(true);
    this.flow.humanBusy.set(true);
    this.scheduling.delivery.approved = true;
    try {
      await this.scheduling.delivery.approve();
      if (this.current(context, revision) && this.scheduling.error())
        this.uncertain.set(true);
    } catch {
      if (this.current(context, revision)) this.uncertain.set(true);
    } finally {
      if (this.current(context, revision)) {
        this.scheduling.delivery.approved = false;
        this.busy.set(false);
        this.flow.humanBusy.set(false);
        await this.flow.advance();
      }
    }
  }
  changed(): void {
    void this.flow.advance();
  }
  focus(): void {
    const panel = this.panel()?.nativeElement;
    panel?.focus({ preventScroll: true });
    panel?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  date(value: string): string {
    return new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short'
    }).format(new Date(value));
  }
  t(key: string): string {
    return this.i18n.t('admin.engineRoom.cockpit.simulation.decision.' + key);
  }
}
