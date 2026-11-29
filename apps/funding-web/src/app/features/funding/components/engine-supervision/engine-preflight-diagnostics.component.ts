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
import type { PreflightConfigurationSection } from '../engine-configuration-ring/engine-configuration-ring.component.js';

import {
  engineSupervision,
  type EngineDiagnosticAction
} from './engine-supervision.js';

/** Read-only Funding diagnostic. No provider client, credential editor or execution control. */
@Component({
  selector: 'openg7-engine-preflight-diagnostics',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      data-og7="engine-preflight-diagnostics"
      [attr.data-og7-id]="section()"
    >
      <p class="eyebrow">{{ t('diagnosticOnly') }}</p>
      <p>{{ t('preflight.' + section() + '.description') }}</p>
      <dl>
        <div>
          <dt>{{ t('dimensions.' + section()) }}</dt>
          <dd data-og7="preflight-observed-state">
            {{ t('states.' + (observation()?.state ?? 'unknown')) }}
          </dd>
        </div>
        <div>
          <dt>{{ t('preflight.observedAt') }}</dt>
          <dd>
            <time [attr.datetime]="snapshot().observedAt">{{
              date(snapshot().observedAt)
            }}</time>
          </dd>
        </div>
        @if (section() === 'relay') {
          <div>
            <dt>{{ et('lastRelaySeen') }}</dt>
            <dd data-og7="preflight-relay-date">
              {{
                observation()?.at ? date(observation()!.at!) : et('notObserved')
              }}
            </dd>
          </div>
          <div>
            <dt>{{ et('pendingGlobal') }}</dt>
            <dd data-og7="preflight-pending">
              {{ count(snapshot().preflight.pending) }}
            </dd>
          </div>
          <div>
            <dt>{{ et('quarantinedGlobal') }}</dt>
            <dd data-og7="preflight-quarantined">
              {{ count(snapshot().preflight.quarantined) }}
            </dd>
          </div>
        }
      </dl>
      <p class="limit">{{ t('preflight.' + section() + '.limit') }}</p>
      @if (section() === 'relay') {
        <p class="limit">{{ t('preflight.scope') }}</p>
      }
      <section class="procedure">
        <h3>{{ t('preflight.procedureTitle') }}</h3>
        <p>{{ t('preflight.notWritable') }}</p>
        <p>
          {{
            t(
              section() === 'connector'
                ? 'preflight.connectorProcedure'
                : 'preflight.procedure'
            )
          }}
        </p>
      </section>
      <div class="actions">
        @if (section() === 'connector') {
          <button
            type="button"
            data-og7="preflight-open-connector-control"
            (click)="action.emit({ kind: 'connector-control' })"
          >
            {{ t('preflight.manageConnector') }}
          </button>
        }
        <button
          type="button"
          [disabled]="busy()"
          data-og7="preflight-reread"
          (click)="action.emit({ kind: 'refresh' })"
        >
          {{ t('actions.refresh') }}
        </button>
        <button
          type="button"
          data-og7="preflight-open-workspace"
          (click)="
            action.emit({
              kind: 'workspace',
              workspace: 'preflight',
              view: section() === 'relay' ? 'proposals' : 'desk'
            })
          "
        >
          {{ t('actions.preflight') }}
        </button>
      </div>
    </section>
  `,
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
