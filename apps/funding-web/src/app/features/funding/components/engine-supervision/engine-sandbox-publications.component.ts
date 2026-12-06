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
  AdminStatusLightComponent,
  type AdminStatusLightTone
} from '../admin-ui/admin-status-light.component.js';

/** Read-only sandbox organism: shortcuts to recorded services, not another publication editor. */
@Component({
  selector: 'openg7-engine-sandbox-publications',
  standalone: true,
  imports: [RouterLink, AdminIconComponent, AdminStatusLightComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './engine-sandbox-publications.component.html',
  styleUrls: [
    '../admin-ui/admin-controls.css',
    './engine-sandbox-publications.component.css'
  ]
})
export class EngineSandboxPublicationsComponent {
  readonly contributionId = input.required<string>();
  readonly reference = input.required<string>();
  readonly refreshToken = input<unknown>();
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
    return {
      ...publicationExaminationParams(this.contributionId(), row.obligation.id),
      simulationReturn: '1'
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
  status(row: PublicationMonitorRow): string {
    return row.status === 'collective_review' ||
      (row.status === 'waiting' && row.action === 'review')
      ? this.m('state.adopted')
      : this.m('state.' + row.status);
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
      row.workflow?.state === 'error' ||
      row.workflow?.state === 'uncertain' ||
      row.publication?.deliveryStatus === 'failed'
    )
      return 'error';
    if (['delivered', 'approved', 'simulated'].includes(row.status))
      return 'ready';
    if (['scheduled', 'preparing', 'publishing'].includes(row.status))
      return 'running';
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
