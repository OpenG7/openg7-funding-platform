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
import { AdminStatusLightComponent } from '../admin-ui/admin-status-light.component.js';

import type {
  EngineDiagnosticAction,
  EngineDiagnosticIssue,
  EngineSupervision
} from './engine-supervision.js';

/** Presentation only: the existing supervision model owns every recommendation and action. */
@Component({
  selector: 'openg7-engine-next-action-console',
  standalone: true,
  imports: [AdminIconComponent, AdminStatusLightComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="guidance-panel"
      [class.collapsed]="collapsed()"
      data-og7="engine-guidance"
      [attr.aria-label]="t('guidanceTitle')"
    >
      <header class="console-header">
        <h3><openg7-admin-icon name="arrow" />{{ t('guidanceTitle') }}</h3>
        <span class="console-context" aria-live="polite">{{ context() }}</span>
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
      </header>
      <div id="engine-console-body" class="console-body" [hidden]="collapsed()">
        @if (model().issues[0]; as issue) {
          <article
            [attr.data-tone]="issue.tone"
            data-og7="engine-guidance-primary"
            [attr.data-og7-id]="issue.id"
          >
            <div class="intervention-symbol" aria-hidden="true">
              <openg7-admin-icon [name]="icon(issue)" />
            </div>
            <div class="diagnostic-copy">
              <h4>
                <openg7-status-light [tone]="issue.tone" />{{
                  t('issues.' + issue.id + '.title')
                }}
              </h4>
              <p>{{ t('issues.' + issue.id + '.impact') }}</p>
              <p class="next-step">{{ t('issues.' + issue.id + '.next') }}</p>
            </div>
            <button
              type="button"
              data-og7="engine-guidance-action"
              (click)="action.emit(issue.action)"
            >
              {{ actionLabel(issue) }}<openg7-admin-icon name="arrow" />
            </button>
          </article>
        }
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
      </div>
    </section>
  `,
  styleUrls: [
    './engine-supervision.component.css',
    './engine-next-action-console.component.css'
  ],
  host: { 'data-og7': 'engine-action-console' }
})
export class EngineNextActionConsoleComponent {
  readonly model = input.required<EngineSupervision>();
  readonly context = input.required<string>();
  readonly action = output<EngineDiagnosticAction>();
  readonly collapsed = signal(false);
  private readonly i18n = inject(FundingI18nService);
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
