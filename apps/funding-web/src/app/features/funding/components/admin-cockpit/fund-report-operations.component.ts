import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import type {
  AdminDashboardOverview,
  AdminWorkQueueResponse
} from '@openg7/funding-core';

import { FundingI18nService } from '../../services/funding-i18n.service.js';

import { FundReportCardComponent } from './fund-report-card.component.js';

interface Reading {
  label: string;
  value: number | null;
  tone: string;
}
function distribution(total: number, readings: Reading[]) {
  if (
    !Number.isSafeInteger(total) ||
    total <= 0 ||
    readings.some(
      ({ value }) => value === null || !Number.isSafeInteger(value) || value < 0
    )
  )
    return false;
  return readings.reduce((sum, reading) => sum + reading.value!, 0) === total;
}

@Component({
  selector: 'openg7-fund-report-operations',
  standalone: true,
  imports: [RouterLink, TranslatePipe, FundReportCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (data(); as overview) {
      <section
        class="operations"
        [attr.aria-label]="'admin.dashboard.operations' | translate"
      >
        @for (card of cards(); track card.id) {
          <openg7-fund-report-card
            role="article"
            [attr.data-og7-id]="card.id"
            [icon]="card.icon"
            [heading]="card.heading | translate"
            [destination]="card.destination"
            [queryParams]="card.query"
            [linkLabel]="card.link | translate"
          >
            @if (card.id === 'review') {
              <div class="stage-readings">
                @for (stage of stageReadings(); track stage.label) {
                  <section>
                    <dl>
                      <div>
                        <dt>
                          <a
                            routerLink="/admin/fundraiser/attention"
                            [queryParams]="{ type: stage.filter }"
                            >{{ stage.label | translate }}</a
                          >
                        </dt>
                        <dd>{{ number(stage.data?.waiting ?? null) }}</dd>
                      </div>
                    </dl>
                    @if (stage.data; as timing) {
                      @if (timing.oldestDays !== null) {
                        <p>
                          {{
                            'admin.fundReport.oldestWait'
                              | translate: { days: number(timing.oldestDays) }
                          }}
                        </p>
                      }
                      @if (timing.unknownAge > 0) {
                        <p>
                          {{
                            'admin.fundReport.unknownAge'
                              | translate: { count: timing.unknownAge }
                          }}
                        </p>
                      }
                      @if (timing.medianCompletedDays !== null) {
                        <p>
                          {{
                            'admin.fundReport.completedMedian'
                              | translate
                                : {
                                    days: number(timing.medianCompletedDays),
                                    count: timing.completedSamples
                                  }
                          }}
                        </p>
                      }
                    }
                  </section>
                }
              </div>
            }
            <dl>
              @for (reading of card.readings; track reading.label) {
                <div [attr.data-tone]="reading.tone">
                  <dt>{{ reading.label | translate }}</dt>
                  <dd>{{ number(reading.value) }}</dd>
                </div>
              }
            </dl>
            @if (card.distributed) {
              <div
                class="distribution"
                aria-hidden="true"
                data-og7="operation-distribution"
              >
                @for (reading of card.readings; track reading.label) {
                  <span
                    [attr.data-tone]="reading.tone"
                    [style.flex-grow]="reading.value"
                  ></span>
                }
              </div>
            } @else if (card.empty) {
              <p>{{ card.emptyLabel | translate }}</p>
            }
            @if (card.id !== 'review' && !card.distributed && !card.empty) {
              <p>{{ 'admin.fundReport.noDistribution' | translate }}</p>
            }
            @if (card.id === 'review') {
              <p>{{ 'admin.dashboard.reviewHelp' | translate }}</p>
            } @else {
              <p>
                {{
                  'admin.dashboard.activePublications'
                    | translate
                      : { count: number(overview.feed_publication.active) }
                }}
              </p>
            }
            <a cardLink [routerLink]="card.register">{{
              card.registerLabel | translate
            }}</a>
          </openg7-fund-report-card>
        }
      </section>
    }
    @if (message()) {
      <p role="status">{{ message() | translate }}</p>
    }
    @if (stale()) {
      <p role="status">{{ 'admin.cockpit.stale' | translate }}</p>
    }
  `,
  styles: `
    :host {
      display: block;
      container: operations / inline-size;
    }
    .operations {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 1rem;
    }
    dl {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.4rem;
      margin: 0.4rem 0;
    }
    dl div {
      display: flex;
      flex-direction: column-reverse;
      justify-content: flex-end;
      min-width: 0;
    }
    .stage-readings {
      display: grid;
      gap: 0.65rem;
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .stage-readings dl {
      display: block;
    }
    @container operations (max-width: 28rem) {
      .stage-readings {
        grid-template-columns: 1fr;
      }
    }
    dt a {
      color: var(--admin-accent);
    }
    dt,
    p {
      color: var(--admin-muted);
      font-size: 0.85rem;
      line-height: 1.4;
    }
    dt,
    dd {
      overflow-wrap: anywhere;
    }
    dd {
      margin: 0;
      font-size: clamp(1.6rem, 4vw, 2.25rem);
      line-height: 1.2;
      font-weight: 650;
      font-variant-numeric: tabular-nums;
    }
    [data-tone='gold'] {
      color: var(--admin-gold);
    }
    [data-tone='success'] {
      color: var(--og7-fund-report-success, var(--admin-success));
    }
    [data-tone='danger'] {
      color: var(--og7-fund-report-danger, var(--admin-danger));
    }
    [data-tone='accent'] {
      color: var(--admin-accent);
    }
    .distribution {
      display: flex;
      height: 0.32rem;
      margin: 0.75rem 0;
      border-radius: 0.3rem;
      overflow: hidden;
    }
    .distribution span {
      flex-basis: 0;
      background: currentColor;
    }
    p {
      margin: 0.5rem 0;
    }
    [cardLink] {
      color: var(--admin-accent);
      font-size: 0.85rem;
      min-height: 1.75rem;
      align-content: center;
    }
    a:focus-visible {
      outline: 2px solid var(--admin-focus);
    }
    @container operations (max-width: 40rem) {
      .operations {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `
})
export class FundReportOperationsComponent {
  readonly data = input.required<AdminDashboardOverview | null>();
  readonly stages = input<AdminWorkQueueResponse['sponsorshipStages']>();
  readonly message = input.required<string>();
  readonly stale = input.required<boolean>();
  private readonly i18n = inject(FundingI18nService);
  readonly stageReadings = computed(() => [
    {
      label: 'admin.fundReport.formWait',
      filter: 'awaiting_sponsor_form',
      data: this.stages()?.form
    },
    {
      label: 'admin.fundReport.reviewWait',
      filter: 'sponsorship_needs_review',
      data: this.stages()?.review
    }
  ]);
  readonly cards = computed(() => {
    const data = this.data();
    if (!data) return [];
    const review = data.sponsorship_review;
    const publication = data.feed_publication;
    const reviewReadings = [
      {
        label: 'admin.dashboard.approved',
        value: review.approved,
        tone: 'success'
      },
      {
        label: 'admin.dashboard.rejected',
        value: review.rejected,
        tone: 'danger'
      }
    ];
    const publicationReadings = [
      {
        label: 'admin.dashboard.drafted',
        value: publication.drafted,
        tone: 'accent'
      },
      {
        label: 'admin.dashboard.plannedStatus',
        value: publication.planned,
        tone: 'gold'
      },
      {
        label: 'admin.dashboard.published',
        value: publication.published,
        tone: 'success'
      }
    ];
    return [
      {
        id: 'review',
        heading: 'admin.dashboard.review',
        icon: 'sponsors',
        readings: reviewReadings,
        distributed: false,
        empty: review.total === 0 && reviewReadings.every((r) => r.value === 0),
        emptyLabel: 'admin.fundReport.noReviews',
        destination: '/admin/fundraiser/pilotage',
        link: 'admin.fundMap.open.pilotage',
        register: '/admin/fundraiser/sponsors',
        registerLabel: 'admin.dashboard.viewFiles',
        query: undefined
      },
      {
        id: 'publications',
        heading: 'admin.dashboard.publicationTitle',
        icon: 'publications',
        readings: publicationReadings,
        distributed: distribution(publication.active, publicationReadings),
        empty:
          publication.active === 0 &&
          publicationReadings.every((r) => r.value === 0),
        emptyLabel: 'admin.fundReport.noPublications',
        destination: '/admin/fundraiser/engine-room',
        link: 'admin.fundMap.open.engineRoom',
        register: '/admin/fundraiser/publications',
        registerLabel: 'admin.fundMap.open.publications',
        query: { engine: 'publications' }
      }
    ] as const;
  });
  number(value: number | null): string {
    return value == null
      ? this.i18n.t('admin.dashboard.notAvailable')
      : new Intl.NumberFormat(this.i18n.currentLanguage(), {
          maximumFractionDigits: 1
        }).format(value);
  }
}
