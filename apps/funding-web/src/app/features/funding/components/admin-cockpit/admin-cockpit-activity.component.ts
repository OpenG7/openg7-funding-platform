import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import type { CockpitActivityKind } from '@openg7/funding-core';

import {
  AdminIconComponent,
  type AdminIconName
} from '../admin-ui/admin-icon.component.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';

import { AdminCockpitStatusComponent } from './admin-cockpit-status.component.js';
import { formatCockpitDateTime } from './admin-cockpit-date-time.js';
import { createCockpitBlock } from './cockpit-block.js';

@Component({
  selector: 'openg7-admin-cockpit-activity',
  standalone: true,
  imports: [
    AdminIconComponent,
    TranslatePipe,
    RouterLink,
    AdminCockpitStatusComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./admin-cockpit.css', './admin-cockpit-activity.component.css'],
  template: `
    <section
      class="panel"
      [class.journal]="showContributionsLink()"
      [attr.data-og7]="
        showContributionsLink() ? 'cockpit-activity-feed' : 'cockpit-activity'
      "
      aria-labelledby="cockpit-activity-title"
    >
      <header class="heading">
        <h2 id="cockpit-activity-title">
          {{ 'admin.cockpit.activity' | translate }}
        </h2>
        @if (showContributionsLink()) {
          <a routerLink="/admin/fundraiser/contributions">{{
            'admin.nav.contributions' | translate
          }}</a>
        }
        @if (!showContributionsLink()) {
          <openg7-admin-cockpit-status
            [state]="block.state()"
            [stale]="block.stale()"
            [refreshLabel]="refreshLabel()"
            (refresh)="block.load()"
          />
        }
      </header>
      @if (showContributionsLink()) {
        @if (block.state() !== 'ready') {
          <p
            class="notice"
            [attr.role]="block.state() === 'loading' ? 'status' : 'alert'"
          >
            {{ 'admin.cockpit.state.' + block.state() | translate }}
          </p>
        }
        @if (block.data() && block.stale()) {
          <p class="notice" role="status">
            {{ 'admin.cockpit.stale' | translate }}
          </p>
        }
      }
      @if (block.data(); as data) {
        @if (!showContributionsLink()) {
          <p class="meta">
            {{ 'admin.cockpit.today' | translate }} · {{ data.today }} ·
            America/Toronto
          </p>
        }
        <dl class="today">
          @for (kind of kinds; track kind) {
            <div>
              <dt>
                @if (showContributionsLink()) {
                  <openg7-admin-icon [name]="icons[kind]" />
                }
                {{ 'admin.cockpit.todayKind.' + kind | translate }}
              </dt>
              <dd>
                {{
                  data.todayCounts[kind] ??
                    (showContributionsLink()
                      ? ('admin.dashboard.notAvailable' | translate)
                      : '—')
                }}
              </dd>
            </div>
          }
        </dl>
        @if (data.missingSources.length) {
          <p class="notice" role="status">
            {{ 'admin.cockpit.partialActivity' | translate }}
          </p>
        }
        @if (showContributionsLink()) {
          @if (emptyDay()) {
            <p class="notice">
              {{
                (currentDay()
                  ? 'admin.fundReport.emptyDay'
                  : 'admin.fundReport.emptyObservedDay'
                ) | translate: { day: data.today }
              }}
            </p>
          }
          @if (data.items.length) {
            <h3>{{ 'admin.fundReport.latestEvents' | translate }}</h3>
          }
        }
        <ul>
          @for (item of data.items; track item.id) {
            <li>
              <a [routerLink]="router.parseUrl(item.adminUrl)"
                ><span
                  ><strong>{{
                    'admin.cockpit.kind.' + item.kind | translate
                  }}</strong
                  ><small>{{ item.reference }}</small></span
                >
                <small
                  ><time [attr.datetime]="item.occurredAt">{{
                    date(item.occurredAt)
                  }}</time></small
                ></a
              >
            </li>
          }
        </ul>
        @if (!data.items.length && (!showContributionsLink() || !emptyDay())) {
          <p class="notice">
            {{
              (showContributionsLink()
                ? 'admin.fundReport.noEvents'
                : 'admin.cockpit.noActivity'
              ) | translate
            }}
          </p>
        }
        @if (!showContributionsLink()) {
          <p class="meta">
            {{ 'admin.cockpit.asOf' | translate }}
            <time [attr.datetime]="data.generatedAt">{{
              date(data.generatedAt)
            }}</time>
          </p>
        }
      }
    </section>
  `
})
export class AdminCockpitActivityComponent {
  readonly refreshKey = input(0);
  readonly refreshLabel = input<string | null>(null);
  readonly showContributionsLink = input(false);
  readonly block = createCockpitBlock('activity', this.refreshKey);
  readonly router = inject(Router);
  readonly i18n = inject(FundingI18nService);
  readonly kinds = [
    'payment',
    'invoice',
    'publication',
    'review',
    'information',
    'refund'
  ] as const;
  readonly icons = {
    payment: 'contributions',
    invoice: 'invoices',
    publication: 'publications',
    review: 'shieldCheck',
    information: 'email',
    refund: 'expenses'
  } as const satisfies Record<CockpitActivityKind, AdminIconName>;
  private readonly torontoDay = new Intl.DateTimeFormat('fr-CA', {
    timeZone: 'America/Toronto',
    dateStyle: 'short'
  });
  readonly currentDay = computed(() => {
    const data = this.block.data();
    return (
      !!data &&
      !this.block.stale() &&
      this.torontoDay.format(this.block.clock()) ===
        this.torontoDay.format(Date.parse(data.generatedAt))
    );
  });
  readonly emptyDay = computed(() => {
    const data = this.block.data();
    return (
      !!data &&
      data.missingSources.length === 0 &&
      this.kinds.every((kind) => data.todayCounts[kind] === 0)
    );
  });
  date(value: string): string {
    return formatCockpitDateTime(value, this.i18n.currentLanguage());
  }
}
