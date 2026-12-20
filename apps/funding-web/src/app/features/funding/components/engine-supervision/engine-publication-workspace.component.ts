import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterRenderEffect,
  computed,
  type OnInit,
  inject,
  input,
  output,
  signal,
  viewChild
} from '@angular/core';
import type {
  AdminSponsorshipProgress,
  PublicationWorkshopState,
  SandboxAiProvider
} from '@openg7/funding-core';

import { AdminConfirmationService } from '../../services/admin-confirmation.service.js';
import { AdminPreflightWorkSessionCoordinator } from '../../services/admin-preflight-work-session-coordinator.js';
import { AdminSponsorSchedulingController } from '../../services/admin-sponsor-scheduling-controller.js';
import type { SandboxControl } from '../../models/sandbox-workshop.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { FundingModerationService } from '../../services/funding-moderation.service.js';
import { AdminPreflightExaminationComponent } from '../admin-preflight-examination/admin-preflight-examination.component.js';
import { PublicationDeliveryDrawerComponent } from '../admin-publications/publication-delivery-drawer.component.js';
import { AdminPublicationChainComponent } from '../admin-sponsors/admin-publication-chain.component.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';

import type {
  SandboxPublicationTarget,
  SandboxPublicationTiming
} from './engine-sandbox-publications.component.js';

/** One service inside the simulation drawer. Each owner retains its own commands and guards. */
@Component({
  selector: 'openg7-engine-publication-workspace',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [AdminPreflightWorkSessionCoordinator],
  imports: [
    AdminIconComponent,
    AdminPreflightExaminationComponent,
    AdminPublicationChainComponent,
    PublicationDeliveryDrawerComponent
  ],
  templateUrl: './engine-publication-workspace.component.html',
  styleUrls: ['../admin-ui/admin-controls.css'],
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
      }
      .notice {
        padding: 1rem;
      }
      .service-time {
        display: flex;
        align-items: center;
        gap: 0.4rem 0.65rem;
        flex-wrap: wrap;
        margin: 0.8rem 0;
        padding: 0.65rem 0.9rem;
        background: #092935;
        border: 1px solid #346372;
        border-radius: 0.7rem;
        color: #bad7e1;
      }
      .service-time openg7-admin-icon {
        color: #78e7f5;
      }
      time {
        color: #fff;
        font-weight: 700;
      }
    `
  ]
})
export class EnginePublicationWorkspaceComponent implements OnInit {
  readonly target = input.required<SandboxPublicationTarget>();
  readonly trackingInterrupted = input(false);
  readonly timing = input<SandboxPublicationTiming | null>(null);
  readonly workshop = input.required<PublicationWorkshopState | null>();
  readonly dossier = input.required<AdminSponsorshipProgress | null>();
  readonly provider = input.required<SandboxAiProvider>();
  readonly changed = output<PublicationWorkshopState>();
  readonly siblingRequested = output<string>();
  readonly workshopRequested = output<void>();
  readonly controlRequested = output<SandboxControl>();
  readonly returnRequested = output<void>();
  readonly examination = viewChild(AdminPreflightExaminationComponent);
  readonly calendar = viewChild(AdminPublicationChainComponent);
  private readonly admin = inject(FundingAdminService);
  private readonly work = inject(AdminPreflightWorkSessionCoordinator);
  private readonly confirmation = inject(AdminConfirmationService);
  private readonly moderation = inject(FundingModerationService);
  readonly i18n = inject(FundingI18nService);
  readonly scheduling = new AdminSponsorSchedulingController({
    admin: this.admin,
    i18n: this.i18n,
    moderate: (subject, level, initial) =>
      this.moderation.requestDecision(subject, level, initial),
    confirm: (message, title) => this.confirmation.confirm(message, title),
    acceptsDelivery: (job) => {
      const target = this.target();
      return (
        target.kind === 'delivery' &&
        job.mode === 'mock' &&
        job.id === target.deliveryId &&
        job.feedId === target.feedId
      );
    },
    changed: () => this.deliveryChanged.emit()
  });
  readonly deliveryChanged = output<void>();
  readonly loading = signal(false);
  readonly busy = computed(
    () =>
      !!(
        this.calendar()?.busy() ||
        this.scheduling.busy() ||
        this.examination()?.continuationBlocked()
      )
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.scheduling.dispose());
    // Only the initial read may open the existing confirmation. A refresh or
    // a draft transfer must never trigger a decision on the user's behalf.
    let prompted = false;
    afterRenderEffect(() => {
      const target = this.target();
      const exam = this.examination();
      if (
        prompted ||
        target.kind !== 'examination' ||
        !target.approveOnOpen ||
        !exam ||
        exam.state() === 'loading' ||
        this.work.state() === 'loading'
      )
        return;
      prompted = true;
      if (
        this.work.state() === 'ready' &&
        !exam.pendingDecision() &&
        !exam.sourceChanged() &&
        exam.canApprove() &&
        exam.receipt()?.service.id === target.obligationId &&
        exam.receipt()?.contributionId === target.contributionId
      ) {
        exam.startDecision('approved');
      }
    });
  }

  ngOnInit(): void {
    const target = this.target();
    if (target.kind === 'delivery') void this.loadDelivery();
    if (target.kind === 'examination' && this.work.permitted())
      void this.work.load();
  }

  async loadDelivery(): Promise<void> {
    const target = this.target();
    if (target.kind !== 'delivery' || this.loading()) return;
    this.loading.set(true);
    try {
      if (await this.scheduling.load(target.contributionId))
        await this.scheduling.open(target.deliveryId);
    } finally {
      this.loading.set(false);
    }
  }

  canLeave(): boolean | Promise<boolean> {
    if (this.busy()) return false;
    return (
      this.examination()?.canLeave() ??
      this.scheduling.delivery.requestDiscardChanges()
    );
  }

  t(key: string): string {
    return this.i18n.t(
      'admin.engineRoom.cockpit.simulation.publications.' + key
    );
  }
}
