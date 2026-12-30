import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input
} from '@angular/core';
import { Router, RouterLink, type UrlTree } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import type { CockpitSystem, CockpitSystemState } from '@openg7/funding-core';

import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';

import { AdminCockpitStatusComponent } from './admin-cockpit-status.component.js';
import { formatCockpitDateTime } from './admin-cockpit-date-time.js';
import { createCockpitBlock } from './cockpit-block.js';
import { systemExpired, systemState } from './system-state.js';
import { AdminStripeStatusComponent } from './admin-stripe-status.component.js';

@Component({
  selector: 'openg7-admin-cockpit-systems',
  standalone: true,
  imports: [
    TranslatePipe,
    RouterLink,
    AdminCockpitStatusComponent,
    AdminStripeStatusComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./admin-cockpit.css', './admin-system-status.css'],
  template: `
    <section
      class="panel"
      data-og7="cockpit-systems"
      aria-labelledby="cockpit-systems-title"
    >
      <header class="heading">
        <h2 id="cockpit-systems-title">
          {{ 'admin.cockpit.systems' | translate }}
        </h2>
        <openg7-admin-cockpit-status
          [state]="block.state()"
          [stale]="block.stale()"
          (refresh)="block.load()"
        />
      </header>
      @if (block.data(); as data) {
        @if (data.systems.length) {
          @if (validDate(data.generatedAt)) {
            <p class="notice" data-og7="systems-source">
              {{ 'admin.citadel.snapshot' | translate }}
              <time [attr.datetime]="data.generatedAt">{{
                date(data.generatedAt)
              }}</time>
            </p>
          }
          <ul>
            @for (system of data.systems; track system.id) {
              <li [attr.data-og7-id]="system.id">
                <a [routerLink]="destination(system)">
                  <span class="service">
                    <span class="service-title">
                      <strong>
                        {{ 'admin.cockpit.system.' + system.id | translate }} ·
                        {{ system.provider }}
                      </strong>
                      @if (system.id !== 'stripe') {
                        <span
                          class="status"
                          [attr.data-state]="state(system)"
                          >{{
                            'admin.cockpit.health.' + state(system) | translate
                          }}</span
                        >
                      }
                    </span>
                    @if (system.id === 'stripe') {
                      <openg7-admin-stripe-status
                        [system]="system"
                        [now]="block.clock()"
                        [failed]="block.failed()"
                      />
                    } @else {
                      <small>{{
                        'admin.cockpit.evidence.' +
                          (expired(system) ? 'expired' : system.evidence)
                          | translate
                      }}</small>
                      @if (system.observedAt && validDate(system.observedAt)) {
                        <small
                          >{{ 'admin.cockpit.observed' | translate }}
                          <time [attr.datetime]="system.observedAt">{{
                            date(system.observedAt)
                          }}</time></small
                        >
                      }
                      <small>
                        {{ 'admin.cockpit.checked' | translate }}
                        @if (validDate(system.checkedAt)) {
                          <time [attr.datetime]="system.checkedAt">{{
                            date(system.checkedAt)
                          }}</time>
                        } @else {
                          {{ 'admin.dashboard.notAvailable' | translate }}
                        }
                      </small>
                    }
                  </span>
                </a>
              </li>
            }
          </ul>
        } @else {
          <p class="notice" role="status">
            {{ 'admin.citadel.noObservations' | translate }}
          </p>
        }
        <p class="notice">{{ 'admin.cockpit.healthScope' | translate }}</p>
      }
    </section>
  `
})
export class AdminCockpitSystemsComponent {
  readonly refreshKey = input(0);
  readonly block = createCockpitBlock('systems', this.refreshKey);
  private readonly router = inject(Router);
  private readonly canConfigure =
    inject(FundingAdminService).canUseOwnerActions;
  readonly i18n = inject(FundingI18nService);
  destination(system: CockpitSystem): UrlTree | null {
    if (system.adminUrl !== '/admin/fundraiser/setup')
      return this.router.parseUrl(system.adminUrl);
    return this.canConfigure()
      ? this.router.createUrlTree([system.adminUrl], {
          queryParams: { section: system.id }
        })
      : null;
  }
  expired(system: CockpitSystem): boolean {
    return systemExpired(system, this.block.clock(), this.block.failed());
  }
  state(system: CockpitSystem): CockpitSystemState {
    return systemState(system, this.block.clock(), this.block.failed());
  }
  validDate(value: string): boolean {
    return Number.isFinite(Date.parse(value));
  }
  date(value: string): string {
    return formatCockpitDateTime(value, this.i18n.currentLanguage());
  }
}
