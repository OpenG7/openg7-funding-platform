import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
  signal
} from '@angular/core';

import { FundingI18nService } from '../../services/funding-i18n.service.js';
import {
  AdminIconComponent,
  type AdminIconName
} from '../admin-ui/admin-icon.component.js';
import { EngineMotorComponent } from '../admin-ui/engine-motor.component.js';
import {
  AdminStatusLightComponent,
  type AdminStatusLightTone
} from '../admin-ui/admin-status-light.component.js';

import type {
  EngineDiagnosticAction,
  EngineDiagnosticIssue,
  EngineSupervision
} from './engine-supervision.js';

/** Presentation only: the existing supervision model owns every recommendation and action. */
@Component({
  selector: 'openg7-engine-next-action-console',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    AdminIconComponent,
    AdminStatusLightComponent,
    EngineMotorComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-template #identity>
      <section
        class="console-engine-identity"
        data-og7="engine-console-identity"
        [attr.aria-label]="rt('inspector')"
      >
        <div class="motor-compartment" aria-hidden="true">
          <openg7-engine-motor
            data-og7="engine-console-miniature"
            [attr.data-symbol]="symbol()"
            [symbol]="symbol()"
            [selectionRevision]="selectionRevision()"
            [state]="motorState()"
          />
        </div>
        <div class="identity-copy">
          @if (!collapsed()) {
            <p class="identity-label">{{ rt('inspector') }}</p>
          }
          <h2 aria-live="polite">{{ context() }}</h2>
          <p class="identity-state">
            <openg7-status-light [tone]="stateTone()" />{{ stateLabel() }}
          </p>
          @if (collapsed() && model().issues[0]; as issue) {
            <small class="compact-recommendation">{{
              t('issues.' + issue.id + '.title')
            }}</small>
          }
          @if (!collapsed() && !externalTabs()) {
            <div
              class="inspector-switch"
              role="group"
              [attr.aria-label]="rt('inspectionView')"
            >
              <button
                type="button"
                [attr.aria-pressed]="view() === 'overview'"
                aria-controls="room-inspector"
                (click)="viewChange.emit('overview')"
                data-og7="engine-overview-tab"
              >
                {{ rt('overviewTab') }}
              </button>
              <button
                type="button"
                [attr.aria-pressed]="view() === 'diagnostic'"
                aria-controls="room-inspector"
                (click)="viewChange.emit('diagnostic')"
                data-og7="engine-diagnostic-tab"
              >
                {{ rt('diagnosticTab') }}
              </button>
            </div>
          }
        </div>
      </section>
    </ng-template>
    <section
      class="guidance-panel"
      [class.collapsed]="collapsed()"
      [attr.data-tone]="model().issues[0]?.tone ?? 'unknown'"
      data-og7="engine-guidance"
      [attr.aria-label]="t('guidanceTitle')"
    >
      <svg
        class="console-chassis"
        data-og7="engine-console-chassis"
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 1000 260"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="console-metal" x2="0" y2="1">
            <stop stop-color="#9bafb6" />
            <stop offset="0.12" stop-color="#45616f" />
            <stop offset="0.65" stop-color="#142b3a" />
            <stop offset="1" stop-color="#6c8490" />
          </linearGradient>
          <linearGradient id="console-surface" x2="0" y2="1">
            <stop stop-color="#173544" />
            <stop offset="1" stop-color="#081d2a" />
          </linearGradient>
        </defs>
        <path
          d="M30 4H970L996 28V232L970 256H30L4 232V28Z"
          fill="url(#console-metal)"
          stroke="#7b98a7"
          vector-effect="non-scaling-stroke"
        />
        <path
          d="M33 13H967L986 32V228L967 247H33L14 228V32Z"
          fill="url(#console-surface)"
          stroke="#d6ad58"
          vector-effect="non-scaling-stroke"
        />
        <path
          d="M76 24H924"
          fill="none"
          stroke="#63cce3"
          vector-effect="non-scaling-stroke"
        />
        <path
          d="M380 252H620"
          fill="none"
          stroke="#f6c86c"
          stroke-width="3"
          stroke-linecap="round"
          vector-effect="non-scaling-stroke"
        />
      </svg>
      <header class="console-header">
        <h3>
          <svg
            class="title-plate"
            aria-hidden="true"
            focusable="false"
            viewBox="0 0 300 52"
            preserveAspectRatio="none"
          >
            <path
              d="M22 2H278L298 26L278 50H22L2 26Z"
              fill="url(#console-metal)"
              stroke="#e6bb61"
              vector-effect="non-scaling-stroke"
            />
            <path
              d="M24 7H276L291 26L276 45H24L9 26Z"
              fill="#102a3a"
              stroke="#658593"
              vector-effect="non-scaling-stroke"
            />
          </svg>
          <openg7-admin-icon name="arrow" />{{ t('guidanceTitle') }}
        </h3>

        <button
          type="button"
          class="console-toggle"
          data-og7="engine-console-toggle"
          [attr.aria-expanded]="!collapsed()"
          aria-controls="engine-console-body"
          [attr.aria-label]="
            t(collapsed() ? 'console.expand' : 'console.collapse')
          "
          (click)="collapsed.set(!collapsed())"
        >
          <openg7-admin-icon [name]="collapsed() ? 'dockTop' : 'minimize'" />
        </button>
        @if (collapsed()) {
          <ng-container [ngTemplateOutlet]="identity" />
        }
      </header>
      <div id="engine-console-body" class="console-body" [hidden]="collapsed()">
        <div class="console-content">
          @if (!collapsed()) {
            <ng-container [ngTemplateOutlet]="identity" />
          }
          @if (model().issues[0]; as issue) {
            <article
              [attr.data-tone]="issue.tone"
              data-og7="engine-guidance-primary"
              [attr.data-og7-id]="issue.id"
            >
              <div class="console-next-action">
                <div class="intervention-symbol" aria-hidden="true">
                  <openg7-admin-icon [name]="icon(issue)" />
                </div>
                <div class="diagnostic-copy">
                  <h3>
                    <openg7-status-light [tone]="issue.tone" />{{
                      t('issues.' + issue.id + '.title')
                    }}
                  </h3>
                  <p>{{ t('issues.' + issue.id + '.impact') }}</p>
                  <p class="next-step">
                    {{ t('issues.' + issue.id + '.next') }}
                  </p>
                </div>
              </div>
              <div class="command-compartment">
                <button
                  type="button"
                  data-og7="engine-guidance-action"
                  (click)="action.emit(issue.action)"
                >
                  {{ actionLabel(issue) }}<openg7-admin-icon name="arrow" />
                </button>
              </div>
            </article>
          }
        </div>
        <footer class="console-secondary-rail">
          @if (model().issues.length > 1) {
            <details data-og7="engine-guidance-more">
              <summary>
                {{ t('otherObservations') }} ({{ model().issues.length - 1 }})
              </summary>
              @for (issue of model().issues.slice(1); track issue.id) {
                <article
                  [attr.data-tone]="issue.tone"
                  [attr.data-og7-id]="issue.id"
                >
                  <h4>{{ t('issues.' + issue.id + '.title') }}</h4>
                  <p>{{ t('issues.' + issue.id + '.impact') }}</p>
                  <p>{{ t('issues.' + issue.id + '.next') }}</p>
                  <button type="button" (click)="action.emit(issue.action)">
                    {{ actionLabel(issue) }}<openg7-admin-icon name="arrow" />
                  </button>
                </article>
              }
            </details>
          }
        </footer>
      </div>
    </section>
  `,
  styleUrl: './engine-next-action-console.component.css',
  host: {
    'data-og7': 'engine-action-console',
    '[class.embedded]': 'embedded()'
  }
})
export class EngineNextActionConsoleComponent {
  readonly externalTabs = input(false);
  readonly embedded = input(false);
  readonly model = input.required<EngineSupervision>();
  readonly context = input.required<string>();
  readonly symbol = input.required<string>();
  readonly selectionRevision = input(0);
  readonly motorState = input.required<
    'off' | 'attention' | 'error' | 'verified' | 'running' | 'unknown'
  >();
  readonly stateTone = input.required<AdminStatusLightTone>();
  readonly stateLabel = input.required<string>();
  readonly view = input.required<'overview' | 'diagnostic'>();
  readonly viewChange = output<'overview' | 'diagnostic'>();
  readonly action = output<EngineDiagnosticAction>();
  readonly collapsed = signal(false);
  private readonly i18n = inject(FundingI18nService);
  readonly rt = (key: string) => this.i18n.t('admin.engineRoom.' + key);
  readonly t = (key: string) => this.i18n.t('admin.engineRoom.cockpit.' + key);
  icon(issue: EngineDiagnosticIssue): AdminIconName {
    const action = issue.action;
    return action.kind === 'refresh'
      ? 'refresh'
      : action.kind === 'configure'
        ? action.section === 'access'
          ? 'audit'
          : 'settings'
        : action.kind === 'preflight'
          ? action.section === 'relay'
            ? 'clock'
            : 'globe'
          : action.kind === 'workspace'
            ? 'publications'
            : 'settings';
  }
  actionLabel(issue: EngineDiagnosticIssue): string {
    const action = issue.action;
    return this.t(
      'actions.' +
        (action.kind === 'configure' || action.kind === 'preflight'
          ? action.section
          : action.kind === 'workspace'
            ? action.workspace
            : action.kind)
    );
  }
}
