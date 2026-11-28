import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output
} from '@angular/core';

import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';
import { AdminStatusLightComponent } from '../admin-ui/admin-status-light.component.js';

import type {
  EngineDiagnosticAction,
  EngineDiagnosticIssue,
  EngineSupervision
} from './engine-supervision.js';

/** Funding presentation organism: explains observed facts and emits explicit next-step intentions. */
@Component({
  selector: 'openg7-engine-supervision',
  standalone: true,
  imports: [AdminIconComponent, AdminStatusLightComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="evidence-panel"
      data-og7="engine-evidence"
      [attr.aria-label]="t('evidenceTitle')"
    >
      <h3><openg7-admin-icon name="audit" />{{ t('evidenceTitle') }}</h3>
      <dl>
        @for (fact of model().observations; track fact.id) {
          <div
            [attr.data-tone]="fact.tone"
            data-og7="engine-observation"
            [attr.data-og7-id]="fact.id"
          >
            <dt>{{ t('dimensions.' + fact.id) }}</dt>
            <dd>
              <span class="fact-state"
                ><openg7-status-light [tone]="fact.tone" />{{
                  t('states.' + fact.state)
                }}</span
              >
              @if (fact.at) {
                <small
                  >{{ timeLabel(fact.id) }}
                  <time [attr.datetime]="fact.at">{{
                    date(fact.at)
                  }}</time></small
                >
              } @else {
                <small>{{ t('noMeasurement') }}</small>
              }
            </dd>
          </div>
        }
      </dl>
      <details>
        <summary>{{ t('evidenceLimitTitle') }}</summary>
        <p>{{ t('evidenceLimit') }}</p>
      </details>
    </section>
    <section
      class="guidance-panel"
      data-og7="engine-guidance"
      [attr.aria-label]="t('guidanceTitle')"
    >
      <h3><openg7-admin-icon name="settings" />{{ t('guidanceTitle') }}</h3>
      @if (model().issues[0]; as issue) {
        <article
          [attr.data-tone]="issue.tone"
          data-og7="engine-guidance-primary"
          [attr.data-og7-id]="issue.id"
        >
          <h4>{{ t('issues.' + issue.id + '.title') }}</h4>
          <p>{{ t('issues.' + issue.id + '.impact') }}</p>
          <p class="next-step">{{ t('issues.' + issue.id + '.next') }}</p>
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
    </section>
  `,
  styleUrl: './engine-supervision.component.css'
})
export class EngineSupervisionComponent {
  readonly model = input.required<EngineSupervision>();
  readonly action = output<EngineDiagnosticAction>();
  private readonly i18n = inject(FundingI18nService);
  readonly t = (key: string) => this.i18n.t('admin.engineRoom.cockpit.' + key);
  timeLabel(id: string): string {
    return this.i18n.t(
      id === 'verification'
        ? 'admin.destinationSettings.checkedAt'
        : id === 'relay'
          ? 'admin.engineRoom.lastRelaySeen'
          : 'admin.engineRoom.observedAt'
    );
  }
  date(value: string): string {
    return new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(new Date(value));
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
