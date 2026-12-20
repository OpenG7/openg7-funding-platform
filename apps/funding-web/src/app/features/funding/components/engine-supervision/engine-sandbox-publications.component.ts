import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  untracked
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type {
  AdminCampaignItem,
  EngineRoomSnapshot,
  SandboxAiProvider,
  PreflightRuntimeStatus
} from '@openg7/funding-core';

import en from '../../../../../assets/i18n/admin-publication-monitor.en.json' with { type: 'json' };
import fr from '../../../../../assets/i18n/admin-publication-monitor.fr-CA.json' with { type: 'json' };
import { publicationWarningCodes } from '../../models/admin-publication-warning-presentation.js';
import {
  publicationMonitor,
  type PublicationMonitorRow
} from '../../models/admin-sponsorship-publication-monitor.js';
import { publicHttpsUrl } from '../../models/public-sponsors.utils.js';
import type { SandboxControl } from '../../models/sandbox-workshop.js';
import { AdminPublicationMonitorController } from '../../services/admin-publication-monitor.controller.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';
import { expiredCalendarProposal } from '../admin-sponsors/publication-calendar-cards.js';
import {
  AdminPublicationChainComponent,
  type PublicationChainMotors
} from '../admin-sponsors/admin-publication-chain.component.js';
import {
  AdminStatusLightComponent,
  type AdminStatusLightTone
} from '../admin-ui/admin-status-light.component.js';

import { heartbeatState } from './engine-room-view.js';
import {
  calendarMotorState,
  matchesCalendarProvider,
  publicationsMotorState
} from './sandbox-publication-motors.js';

export interface SandboxPublicationTiming {
  label: string;
  at: string;
  date: string;
  time: string;
}

export interface SandboxApprovalItem extends Pick<
  AdminCampaignItem,
  'id' | 'channel' | 'target' | 'ordinal' | 'format'
> {
  readonly label: string;
}

export type SandboxPublicationTarget = { contributionId: string } & (
  | {
      kind: 'control';
      control: SandboxControl;
      obligationId: string | null;
      fromWorkshop: boolean;
    }
  | { kind: 'workshop'; obligationId: string | null }
  | {
      kind: 'examination';
      obligationId: string;
      focusConsent?: boolean;
      approveOnOpen?: boolean;
    }
  | {
      kind: 'approveAll';
      obligationId: null;
      services: readonly SandboxApprovalItem[];
    }
  | { kind: 'calendar'; obligationId: string }
  | {
      kind: 'delivery';
      obligationId: string;
      deliveryId: string;
      feedId: string;
    }
);

export interface SandboxPublicationRequest {
  target: SandboxPublicationTarget;
  opener: HTMLElement;
}

/** Read-only sandbox organism: shortcuts to recorded services, not another publication editor. */
@Component({
  selector: 'openg7-engine-sandbox-publications',
  standalone: true,
  imports: [
    RouterLink,
    AdminIconComponent,
    AdminStatusLightComponent,
    AdminPublicationChainComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './engine-sandbox-publications.component.html',
  styleUrls: [
    '../admin-ui/admin-controls.css',
    './engine-sandbox-publications.component.css'
  ]
})
export class EngineSandboxPublicationsComponent {
  readonly openRequested = output<SandboxPublicationRequest>();
  readonly sandboxProvider = input.required<SandboxAiProvider>();
  readonly contributionId = input.required<string>();
  readonly reference = input.required<string>();
  readonly refreshToken = input<unknown>();
  /** Already observed by the engine room; this view never starts or probes a service. */
  readonly engineSnapshot = input<EngineRoomSnapshot | null>(null);
  readonly now = input(Date.now());
  readonly runtime = input<PreflightRuntimeStatus | null>(null);
  private readonly admin = inject(FundingAdminService);
  private readonly i18n = inject(FundingI18nService);
  readonly tracking = new AdminPublicationMonitorController(this.admin, {
    poll: false
  });
  private context = '';
  readonly monitor = computed(() => {
    const dossier = this.tracking.progress();
    return dossier &&
      dossier.contributionId === this.contributionId() &&
      !this.tracking.error()
      ? publicationMonitor(
          dossier,
          this.tracking.workshop(),
          null,
          this.tracking.services()
        )
      : null;
  });
  readonly interventions = computed(
    () =>
      this.monitor()?.rows.filter(
        (row) =>
          row.workflow?.responsibility === 'admin' ||
          row.queueService?.stage === 'to_review'
      ).length ?? 0
  );
  readonly mechanicalIssue = computed(() => {
    const engine = this.engineSnapshot()?.preflight;
    if (engine && (!engine.available || engine.connection === 'unavailable'))
      return 'unavailable';
    if (engine && !engine.connectorEnabled && !engine.localPreparationEnabled)
      return 'unconfigured';
    if (
      this.runtime()?.target === 'preflight' &&
      this.runtime()?.state === 'stopped'
    )
      return 'stopped';
    return null;
  });
  readonly connectorState = computed(() => {
    const engine = this.engineSnapshot()?.preflight;
    if (!engine) return 'unknown';
    if (!engine.available || engine.connection === 'unavailable')
      return 'unavailable';
    if (engine.connectorEnabled) return 'enabled';
    return engine.localPreparationEnabled ? 'standalone' : 'disabled';
  });
  readonly productionActive = computed(() => {
    const mission = this.tracking.workshop()?.mission;
    const engine = this.engineSnapshot()?.preflight;
    return (
      !!engine?.available &&
      (engine.connectorEnabled || engine.localPreparationEnabled) &&
      !this.mechanicalIssue() &&
      !this.tracking.loading() &&
      !!this.monitor() &&
      this.runtime()?.target === 'preflight' &&
      this.runtime()?.state === 'running' &&
      !!mission &&
      !mission.errorCode &&
      ['running', 'processing', 'in_progress'].includes(mission.status) &&
      !!this.monitor()?.rows.some((row) => row.status === 'preparing')
    );
  });
  readonly motorState = computed(() => {
    if (this.mechanicalIssue()) return 'error';
    if (this.productionActive()) return 'running';
    const runtime = this.runtime();
    return runtime?.target === 'preflight' && runtime.state === 'running'
      ? 'verified'
      : 'unknown';
  });
  readonly chainMotors = computed<PublicationChainMotors>(() => {
    const snapshot = this.engineSnapshot();
    const workshop = this.tracking.workshop();
    const monitor = this.monitor();
    const now = Math.max(this.now(), Date.now());
    if (
      !snapshot ||
      !monitor ||
      !workshop ||
      workshop.contributionId !== this.contributionId() ||
      heartbeatState(this.tracking.checkedAt(), now) !== 'recent'
    )
      return {
        preflight: 'unknown',
        calendar: 'unknown',
        publications: 'unknown'
      };

    const stopped = this.mechanicalIssue() === 'stopped';
    return {
      preflight:
        stopped || this.mechanicalIssue() === 'unconfigured'
          ? 'off'
          : this.preparationFailure()
            ? 'error'
            : workshop.mission?.status === 'waiting_input'
              ? 'attention'
              : this.motorState(),
      calendar: stopped
        ? 'off'
        : calendarMotorState(
            snapshot,
            workshop,
            monitor.rows,
            this.sandboxProvider(),
            now
          ),
      publications: publicationsMotorState(snapshot, monitor.rows, now)
    };
  });
  readonly preparationFailure = computed(() => {
    const mission = this.tracking.workshop()?.mission;
    return !!(
      mission &&
      !['waiting_input', 'superseded'].includes(mission.status) &&
      !['SOURCE_UPDATED', 'preflight_source_obsolete'].includes(
        mission.errorCode ?? ''
      ) &&
      (mission.errorCode ||
        mission.status === 'failed' ||
        ['failed', 'uncertain'].includes(mission.delivery))
    );
  });
  readonly technicalFailure = computed(() => {
    return (
      this.mechanicalIssue() ??
      (this.preparationFailure() ||
      this.monitor()?.rows.some((row) => this.tone(row) === 'error')
        ? 'serviceError'
        : null)
    );
  });

  constructor() {
    effect(() => {
      const language = this.i18n.currentLanguage();
      untracked(() =>
        this.i18n.mergeTranslations(language, {
          admin: { publicationMonitor: language === 'en' ? en : fr }
        })
      );
    });
    effect(() => {
      const id = this.contributionId();
      const reference = this.reference();
      this.refreshToken();
      const identity = this.admin.identity();
      const context = `${id}:${this.admin.sessionGeneration()}:${identity?.id}:${identity?.sessionId}:${identity?.role}`;
      untracked(() => {
        if (this.context === context && this.tracking.loading()) return;
        this.context = context;
        void this.tracking.load(id, reference, context);
      });
    });
    inject(DestroyRef).onDestroy(() => this.tracking.dispose());
  }
  readonly cards = computed(() =>
    (this.monitor()?.rows ?? []).map((row) => {
      const calendar = this.currentCalendar(row);
      const draft = row.queueService?.content?.body?.trim();
      const preview = draft || row.variant?.body?.trim() || row.summary;
      return {
        row,
        ...this.shortcut(row, calendar),
        reviewable: this.canRequestApproval(row),
        authorized: this.authorized(row),
        status: this.status(row, calendar),
        tone: this.tone(row),
        timing: this.timing(row, calendar),
        warning: this.warning(row),
        preview: preview?.slice(0, 220),
        summary: !draft && row.summary !== preview ? row.summary : null,
        previewSource: draft
          ? this.t('draft')
          : row.proposal
            ? this.m('proposalVersion', {
                version: row.variant?.version ?? row.proposal.version
              })
            : null,
        publicUrl:
          row.status === 'delivered'
            ? publicHttpsUrl(row.evidence?.externalPostUrl)
            : null
      };
    })
  );

  private canRequestApproval(row: PublicationMonitorRow): boolean {
    return (
      this.admin.hasValidAdminSession() &&
      this.admin.identity()?.role !== 'reader' &&
      (row.obligation.state === 'pending' ||
        row.obligation.state === 'blocked') &&
      !row.evidence &&
      !row.delivery &&
      !row.publication?.deliveryId &&
      !row.queueService?.preparation.serviceDecision &&
      ![
        'approved',
        'delivered',
        'simulated',
        'scheduled',
        'publishing'
      ].includes(row.status)
    );
  }
  readonly approvalItems = computed(() =>
    this.cards()
      .filter((card) => card.reviewable)
      .map(({ row }) => ({
        id: row.obligation.id,
        channel: row.obligation.channel,
        target: row.obligation.target,
        format: row.obligation.format ?? null,
        ordinal: row.obligation.ordinal,
        label: this.label(row)
      }))
  );
  requestApproval(opener: HTMLElement, id?: string): void {
    const services = this.approvalItems();
    if (
      !services.length ||
      (id && !services.some((service) => service.id === id))
    )
      return;
    const contributionId = this.contributionId();
    this.openRequested.emit({
      opener,
      target: id
        ? {
            kind: 'examination',
            contributionId,
            obligationId: id,
            approveOnOpen: true
          }
        : { kind: 'approveAll', contributionId, obligationId: null, services }
    });
  }

  private currentCalendar(row: PublicationMonitorRow) {
    if (!row.calendar) return undefined;
    const { job, slot } = row.calendar;
    const workshop = this.tracking.workshop();
    if (
      !job ||
      job.contributionId !== this.contributionId() ||
      (job.sourceVersion != null &&
        workshop &&
        job.sourceVersion !== workshop.sourceVersion) ||
      (slot &&
        slot.feedId !== `${row.obligation.target}:${row.obligation.channel}`) ||
      !matchesCalendarProvider(this.sandboxProvider(), row.calendar)
    )
      return undefined;
    return row.calendar;
  }

  private shortcut(
    row: PublicationMonitorRow,
    calendar: PublicationMonitorRow['calendar']
  ): { target: SandboxPublicationTarget; action: string } {
    const service = {
      contributionId: this.contributionId(),
      obligationId: row.obligation.id
    };
    if (row.action === 'calendar' && calendar)
      return {
        target: { ...service, kind: 'calendar' },
        action:
          expiredCalendarProposal(calendar, this.now()) &&
          calendar.slot?.canReplan &&
          calendar.job?.planDigest &&
          this.admin.canManagePublicationCalendar()
            ? this.t('chooseAnotherSlot')
            : this.t('openCalendar')
      };
    const deliveryId = row.delivery?.id ?? row.publication?.deliveryId;
    if (deliveryId)
      return {
        target: {
          ...service,
          kind: 'delivery',
          deliveryId,
          feedId: `${row.obligation.target}:${row.obligation.channel}`
        },
        action: this.m('openDelivery')
      };
    return {
      target: { ...service, kind: 'examination' },
      action: this.t('examine')
    };
  }
  label(row: PublicationMonitorRow): string {
    return [
      this.channel(row),
      this.format(row),
      row.obligation.target === 'openg20' ? 'OpenG20' : 'OpenG7',
      this.m('passage', {
        number: row.obligation.ordinal,
        count: row.occurrenceCount
      }),
      ...(this.needsReference(row)
        ? [this.t('reference', { id: row.obligation.id })]
        : [])
    ].join(' · ');
  }
  needsReference(row: PublicationMonitorRow): boolean {
    return (
      (this.monitor()?.rows.filter(
        (other) =>
          other.obligation.channel === row.obligation.channel &&
          other.obligation.target === row.obligation.target &&
          other.obligation.format === row.obligation.format &&
          other.obligation.ordinal === row.obligation.ordinal
      ).length ?? 0) > 1
    );
  }
  channel(row: PublicationMonitorRow): string {
    return this.m('channel.' + row.obligation.channel);
  }
  private status(
    row: PublicationMonitorRow,
    calendar: PublicationMonitorRow['calendar']
  ): string {
    const reason = row.workflow?.reason;
    if (row.status === 'exception') return this.t('blocked');
    if (row.status === 'delivered') return this.m('state.delivered');
    if (row.status === 'simulated') return this.t('simulated');
    if (row.status === 'publishing') return this.m('state.publishing');
    if (row.status === 'scheduled')
      return reason === 'publication_retry_pending'
        ? this.t('retry')
        : this.m('state.scheduled');
    if (row.publication?.deliveryStatus === 'approved')
      return this.t(
        row.publication.deliveryMode === 'mock'
          ? 'simulationApproved'
          : 'authorized'
      );
    if (
      reason === 'publication_authorization_required' ||
      row.publication?.deliveryStatus === 'draft'
    )
      return this.t('authorization');
    if (reason === 'website_publication_required')
      return this.t('websiteReview');
    if (reason === 'duration_in_progress') return this.t('displaying');
    if (
      calendar &&
      !row.publication?.deliveryId &&
      !['obsolete', 'partial'].includes(row.status)
    ) {
      if (calendar.state === 'reserved') return this.t('reserved');
      if (expiredCalendarProposal(calendar, this.now()))
        return this.t('slotExpired');
      return this.i18n.t('admin.publicationChain.states.' + calendar.state);
    }
    return this.m('state.' + row.status);
  }

  private timing(
    row: PublicationMonitorRow,
    calendar: PublicationMonitorRow['calendar']
  ): SandboxPublicationTiming | null {
    const moment = (
      label: string,
      at?: string | null,
      timeZone = 'America/Toronto'
    ) => {
      if (!at || !Number.isFinite(Date.parse(at))) return null;
      try {
        const locale = this.i18n.currentLanguage();
        const instant = new Date(at);
        const date = new Intl.DateTimeFormat(locale, {
          timeZone,
          dateStyle: 'medium'
        }).format(instant);
        const time = new Intl.DateTimeFormat(locale, {
          timeZone,
          hour: 'numeric',
          minute: '2-digit',
          timeZoneName: 'short'
        }).format(instant);
        return { label: this.t(label), at, date, time };
      } catch {
        return null;
      }
    };
    if (row.evidence) return moment('deliveredAt', row.evidence.deliveredAt);
    if (row.status === 'simulated')
      return moment('simulatedAt', row.publication?.publishedAt);
    if (row.obligation.channel === 'website') return null;
    if (
      row.workflow?.reason === 'publication_retry_pending' &&
      row.publication?.nextAttemptAt
    )
      return moment('nextAttempt', row.publication.nextAttemptAt);
    const scheduled = row.workflow?.scheduledAt ?? row.publication?.scheduledAt;
    if (
      scheduled &&
      !['cancelled', 'rejected'].includes(row.publication?.status ?? '')
    )
      return moment('recorded', scheduled);
    const slot = calendar?.slot;
    if (slot && calendar.state === 'reserved')
      return moment('confirmed', slot.reservation?.startsAt, slot.timezone);
    if (slot && calendar.state === 'ready' && !row.publication?.deliveryId)
      return expiredCalendarProposal(calendar, this.now())
        ? null
        : moment('proposed', slot.startsAt, slot.timezone);
    return null;
  }
  format(row: PublicationMonitorRow): string {
    const format = row.obligation.format;
    return row.obligation.channel === 'website'
      ? this.t('websiteVisibility')
      : format
        ? this.t('formats.' + format)
        : this.t('formatUnknown');
  }
  private authorized(row: PublicationMonitorRow): boolean {
    return (
      row.status === 'scheduled' ||
      (row.status === 'approved' &&
        row.publication?.deliveryStatus === 'approved')
    );
  }
  tone(row: PublicationMonitorRow): AdminStatusLightTone {
    if (
      (this.preparationFailure() &&
        row.warnings.includes(
          this.tracking.workshop()?.mission?.errorCode ??
            'preparation_unavailable'
        )) ||
      row.workflow?.state === 'error' ||
      row.workflow?.state === 'uncertain' ||
      row.publication?.deliveryStatus === 'failed'
    )
      return 'error';
    if (row.status === 'delivered') return 'ready';
    if (row.status === 'exception') return 'attention';
    if (row.status === 'simulated') return 'configured';
    if (this.authorized(row)) return 'enabled';
    if (['preparing', 'publishing'].includes(row.status)) return 'running';
    if (row.status === 'unavailable') return 'unknown';
    if (row.status === 'disabled') return 'off';
    return 'attention';
  }
  private warning(row: PublicationMonitorRow): string | null {
    if (row.status !== 'exception' && row.status !== 'partial') return null;
    const codes = publicationWarningCodes(
      row.warnings.filter((code) => code !== 'preparation_simulated')
    );
    for (const code of codes) {
      const label = this.m('warning.' + code);
      if (label !== 'admin.publicationMonitor.warning.' + code) return label;
      const key = 'admin.engineRoom.cockpit.simulation.stepReasons.' + code;
      const reason = this.i18n.t(key);
      if (reason !== key) return reason;
    }
    return this.m('rowHelp.' + row.status);
  }
  m(key: string, params?: Record<string, string | number>): string {
    return this.i18n.t('admin.publicationMonitor.' + key, params);
  }
  t(key: string, params?: Record<string, string | number>): string {
    return this.i18n.t(
      'admin.engineRoom.cockpit.simulation.publications.' + key,
      params
    );
  }
}
