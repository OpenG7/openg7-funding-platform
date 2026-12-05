import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild
} from '@angular/core';
import type {
  AdminSponsorshipProgress,
  AdminSponsorshipRecord,
  ModerationSubject,
  ModerationLevel
} from '@openg7/funding-core';

import { FundingAdminService } from '../../services/funding-admin.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import {
  FundingModerationService,
  type ModerationRequest
} from '../../services/funding-moderation.service.js';
import { AdminConfirmationService } from '../../services/admin-confirmation.service.js';
import { AdminSandboxFlowService } from '../../services/admin-sandbox-flow.service.js';
import { AdminSponsorSchedulingController } from '../../services/admin-sponsor-scheduling-controller.js';
import { AdminPublicationWorkshopComponent } from '../admin-sponsors/admin-publication-workshop.component.js';

/** One human decision in the isolated recipe. Native review/adoption/authorization remain authoritative. */
@Component({
  selector: 'openg7-engine-sandbox-decision',
  standalone: true,
  imports: [AdminPublicationWorkshopComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './engine-sandbox-decision.component.html',
  styleUrls: [
    '../admin-ui/admin-controls.css',
    './engine-sandbox-decision.component.css'
  ]
})
export class EngineSandboxDecisionComponent {
  readonly flow = inject(AdminSandboxFlowService);
  private readonly admin = inject(FundingAdminService);
  private readonly i18n = inject(FundingI18nService);
  private readonly moderation = inject(FundingModerationService);
  private readonly confirmation = inject(AdminConfirmationService);
  readonly record = signal<AdminSponsorshipRecord | null>(null);
  readonly dossier = signal<AdminSponsorshipProgress | null>(null);
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly error = signal(false);
  readonly uncertain = signal(false);
  readonly confirmed = signal(false);
  private revision = 0;
  private disposed = false;
  private pendingReview: ModerationRequest | null = null;
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  readonly delivery = computed(
    () => this.flow.deliveries().find((job) => job.status === 'draft') ?? null
  );
  readonly stage = computed(() =>
    this.flow.bound() &&
    this.flow.active() &&
    this.flow.eligible() &&
    !this.flow.sandbox.trackingFailed() &&
    ['review', 'adoption', 'authorization'].includes(this.flow.phase())
      ? this.flow.phase()
      : null
  );
  private readonly context = computed(() =>
    JSON.stringify([
      this.stage(),
      this.flow.checkpoint()?.contributionId,
      this.admin.sessionGeneration(),
      this.admin.identity()?.id,
      this.admin.identity()?.role,
      this.stage() === 'authorization' ? this.delivery()?.id : null
    ])
  );
  readonly canAct = computed(
    () =>
      !!this.stage() &&
      !this.loading() &&
      !this.busy() &&
      !this.flow.busy() &&
      !this.error() &&
      !this.uncertain() &&
      this.admin.identity()?.role === 'owner'
  );
  readonly scheduling = new AdminSponsorSchedulingController({
    admin: this.admin,
    i18n: this.i18n,
    moderate: (subject, level) => this.ask(subject, level),
    confirm: (message, title) => this.confirmation.confirm(message, title),
    changed: () => {
      void this.flow.advance();
    }
  });

  constructor() {
    effect(() => {
      const context = this.context();
      untracked(() => {
        ++this.revision;
        this.cancelReview();
        this.scheduling.reset();
        this.record.set(null);
        this.dossier.set(null);
        this.confirmed.set(false);
        this.uncertain.set(false);
        this.error.set(false);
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
    const id = this.flow.checkpoint()!.contributionId;
    this.loading.set(true);
    this.error.set(false);
    this.confirmed.set(false);
    try {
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
        const job = this.scheduling.delivery.selected();
        if (
          !job ||
          job.mode !== 'mock' ||
          job.status !== 'draft' ||
          job.publicationFormat !== 'individual_text' ||
          job.sponsors.length !== 1 ||
          job.sponsors[0]?.id !== id
        )
          throw new Error('UNAVAILABLE');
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
          if (
            capability.reviewCurrent &&
            record.sponsor_review_status === 'approved'
          ) {
            this.uncertain.set(false);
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
  async review(): Promise<void> {
    const record = this.record();
    if (!record || this.stage() !== 'review' || !this.canAct()) return;
    const context = this.context();
    const revision = this.revision;
    this.busy.set(true);
    this.flow.humanBusy.set(true);
    let attempted = false;
    try {
      const decision = await this.ask(
        { type: 'sponsorship', id: record.id },
        'N0'
      );
      if (!decision || !this.current(context, revision)) return;
      attempted = true;
      if (record.sponsor_review_status === 'approved')
        await this.admin.moderationDecision(
          { type: 'sponsorship', id: record.id },
          decision
        );
      else
        await this.admin.reviewSponsorship(this.admin.getSavedAdminToken(), {
          contributionId: record.id,
          reviewStatus: 'approved',
          expectedVersion: record.version,
          confirmation: record.id,
          moderationDecision: decision
        });
    } catch {
      if (this.current(context, revision)) this.uncertain.set(attempted);
    } finally {
      if (this.current(context, revision)) {
        this.busy.set(false);
        this.flow.humanBusy.set(false);
        if (attempted) {
          await this.load();
          if (
            this.current(context, revision) &&
            !this.flow.capability()?.reviewCurrent
          )
            this.uncertain.set(true);
        }
      }
    }
  }
  async approve(): Promise<void> {
    if (!this.canAct() || !this.confirmed() || this.stage() !== 'authorization')
      return;
    const context = this.context();
    const revision = this.revision;
    this.busy.set(true);
    this.flow.humanBusy.set(true);
    this.scheduling.delivery.approved = true;
    try {
      await this.scheduling.delivery.approve();
    } finally {
      if (this.current(context, revision)) {
        this.confirmed.set(false);
        this.busy.set(false);
        this.flow.humanBusy.set(false);
        await this.flow.advance();
      }
    }
  }
  changed(): void {
    void this.flow.advance();
  }
  accept(event: Event): void {
    this.confirmed.set((event.target as HTMLInputElement).checked);
  }
  focus(): void {
    const panel = this.panel()?.nativeElement;
    panel?.focus({ preventScroll: true });
    panel?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  date(value: string): string {
    return new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(new Date(value));
  }
  t(key: string): string {
    return this.i18n.t('admin.engineRoom.cockpit.simulation.decision.' + key);
  }
}
