import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  untracked
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type {
  EngineRoomSnapshot,
  SandboxAiProvider,
  PreflightRuntimeStatus
} from '@openg7/funding-core';

import en from '../../../../../assets/i18n/admin-publication-monitor.en.json' with { type: 'json' };
import fr from '../../../../../assets/i18n/admin-publication-monitor.fr-CA.json' with { type: 'json' };
import {
  publicationMonitor,
  type PublicationMonitorRow
} from '../../models/admin-sponsorship-publication-monitor.js';
import { AdminPublicationMonitorController } from '../../services/admin-publication-monitor.controller.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import {
  publicationDeskPath,
  publicationExaminationParams,
  publicationWorkshopParams
} from '../admin-sponsors/publication-monitor-navigation.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';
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
  publicationsMotorState
} from './sandbox-publication-motors.js';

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
  readonly path = publicationDeskPath;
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
  readonly workshopParams = computed(() => ({
    ...publicationWorkshopParams(this.contributionId()),
    simulationReturn: '1'
  }));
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
  readonly motorLabel = computed(
    () =>
      this.mechanicalIssue() ??
      (this.productionActive()
        ? 'processing'
        : this.motorState() === 'verified'
          ? 'running'
          : 'unknown')
  );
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
  params(row: PublicationMonitorRow): Record<string, string> {
    if (row.action === 'calendar')
      return { sponsorshipId: this.contributionId(), simulationReturn: '1' };
    const deliveryId = row.delivery?.id ?? row.publication?.deliveryId;
    if (deliveryId)
      return {
        sponsorshipId: this.contributionId(),
        deliveryId,
        simulationReturn: '1'
      };
    return {
      ...publicationExaminationParams(this.contributionId(), row.obligation.id),
      simulationReturn: '1'
    };
  }
  destination(row: PublicationMonitorRow): string {
    return row.action === 'calendar'
      ? '/admin/fundraiser/publications/calendar'
      : (row.delivery?.id ?? row.publication?.deliveryId)
        ? '/admin/fundraiser/publications/automation'
        : this.path;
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
  status(row: PublicationMonitorRow): string {
    if (
      row.calendar?.job &&
      !['exception', 'obsolete', 'partial'].includes(row.status) &&
      !row.delivery &&
      !row.publication?.deliveryId &&
      !row.evidence
    )
      return this.i18n.t('admin.publicationChain.states.' + row.calendar.state);
    return this.m('state.' + row.status);
  }
  format(row: PublicationMonitorRow): string {
    const format = row.obligation.format;
    return row.obligation.channel === 'website'
      ? this.t('website')
      : format
        ? this.t('formats.' + format)
        : this.t('formatUnknown');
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
    if (['delivered', 'approved', 'simulated', 'adopted'].includes(row.status))
      return 'ready';
    if (['preparing', 'publishing'].includes(row.status)) return 'running';
    if (row.status === 'unavailable') return 'unknown';
    if (row.status === 'disabled') return 'off';
    return 'attention';
  }
  preview(row: PublicationMonitorRow): string | null {
    return (
      row.summary || row.queueService?.content?.body?.slice(0, 180) || null
    );
  }
  warning(row: PublicationMonitorRow): string | null {
    const code = row.warnings[0];
    if (!code) return null;
    const key = 'warning.' + code;
    const label = this.m(key);
    return label !== 'admin.publicationMonitor.' + key
      ? label
      : this.m('help.exception');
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
