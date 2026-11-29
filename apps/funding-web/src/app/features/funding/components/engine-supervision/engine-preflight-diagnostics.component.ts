import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output
} from '@angular/core';
import type { EngineRoomSnapshot } from '@openg7/funding-core';

import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';
import type { AdminStatusLightTone } from '../admin-ui/admin-status-light.component.js';
import type { PreflightConfigurationSection } from '../engine-configuration-ring/engine-configuration-ring.component.js';

import {
  engineSupervision,
  type EngineDiagnosticAction
} from './engine-supervision.js';

/** Read-only Funding diagnostic. No provider client, credential editor or execution control. */
@Component({
  selector: 'openg7-engine-preflight-diagnostics',
  standalone: true,
  imports: [AdminIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './engine-preflight-diagnostics.component.html',
  styleUrl: './engine-preflight-diagnostics.component.css'
})
export class EnginePreflightDiagnosticsComponent {
  readonly snapshot = input.required<EngineRoomSnapshot>();
  readonly section = input.required<PreflightConfigurationSection>();
  readonly now = input.required<number>();
  readonly busy = input(false);
  readonly action = output<EngineDiagnosticAction>();
  private readonly i18n = inject(FundingI18nService);
  readonly t = (key: string) => this.i18n.t('admin.engineRoom.cockpit.' + key);
  readonly et = (key: string) => this.i18n.t('admin.engineRoom.' + key);
  readonly observation = computed(() =>
    engineSupervision(
      this.snapshot(),
      'preflight',
      null,
      this.now()
    ).observations.find((fact) => fact.id === this.section())
  );
  readonly connectorTone = computed<AdminStatusLightTone>(() => {
    if (this.busy()) return 'attention';
    const state = this.observation()?.state;
    return state === 'recorded'
      ? 'configured'
      : state === 'disabled'
        ? 'off'
        : 'unknown';
  });
  count(value: number | null): string {
    return value === null
      ? this.et('unknownValue')
      : new Intl.NumberFormat(this.i18n.currentLanguage()).format(value);
  }
  date(value: string): string {
    return Number.isFinite(Date.parse(value))
      ? new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
          dateStyle: 'medium',
          timeStyle: 'short'
        }).format(new Date(value))
      : this.et('notObserved');
  }
}
