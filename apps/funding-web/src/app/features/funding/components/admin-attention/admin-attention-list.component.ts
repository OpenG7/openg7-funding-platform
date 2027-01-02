import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  signal
} from '@angular/core';
import { Router, RouterLink, type UrlTree } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import type { AdminAttentionItem } from '@openg7/funding-core';

import {
  workItemLink,
  workItemUrl
} from '../../models/admin-work-queue-navigation.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminInspectionService } from '../../services/admin-inspection.service.js';
import {
  AdminBadgeComponent,
  type AdminBadgeTone
} from '../admin-ui/admin-badge.component.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';

/** Funding organism: presents deterministic tasks and links, without mutations. */
@Component({
  selector: 'openg7-admin-attention-list',
  standalone: true,
  imports: [RouterLink, TranslatePipe, AdminBadgeComponent, AdminIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul
      class="tasks"
      data-og7="attention-items"
      [class.watch-list]="preview()"
      [class.expanded]="expanded()"
    >
      @for (item of items(); track item.id) {
        <li [attr.data-og7-id]="item.id">
          @if (preview()) {
            <a class="watch-item" [routerLink]="destination(item)">
              <openg7-admin-icon
                [name]="
                  item.type === 'email_delivery_failed'
                    ? 'email'
                    : 'publications'
                "
              />
              <span
                ><b>{{ titleKey(item) | translate }}</b>
                <small>{{
                  item.facts['reference'] ||
                    item.emailQueueId ||
                    item.sponsorshipId ||
                    (reasonKey(item) | translate)
                }}</small></span
              >
              <openg7-admin-badge [tone]="tone(item)">{{
                'admin.attention.priority.' + item.severity | translate
              }}</openg7-admin-badge>
            </a>
          } @else {
            <div class="task-main">
              <div class="task-title">
                <openg7-admin-badge [tone]="tone(item)">{{
                  'admin.attention.priority.' + item.severity | translate
                }}</openg7-admin-badge>
                <h3>{{ titleKey(item) | translate }}</h3>
              </div>
              <p>{{ reasonKey(item) | translate }}</p>
              @if (mediaCount(item, 'reviewCount'); as count) {
                <small data-og7="attention-media-review-count">{{
                  'admin.attention.mediaReview.reviewCount'
                    | translate: { count }
                }}</small>
              }
              @if (mediaCount(item, 'authorizationRequiredCount'); as count) {
                <small data-og7="attention-media-authorization-count">{{
                  'admin.attention.mediaReview.authorizationCount'
                    | translate: { count }
                }}</small>
              }
              @if (mediaCount(item, 'missingAltCount'); as count) {
                <small data-og7="attention-media-missing-alt">{{
                  'admin.attention.mediaReview.missingAlt'
                    | translate: { count }
                }}</small>
              }
              <small
                >{{
                  item.facts['reference'] ||
                    item.emailQueueId ||
                    item.sponsorshipId ||
                    ''
                }}
                @if (item.facts['channel']) {
                  · {{ item.facts['channel'] }}
                }
                @if (item.facts['eventType']) {
                  · {{ item.facts['eventType'] }}
                }
              </small>
              @if (item.dueAt) {
                <small
                  >{{ 'admin.attention.dueLabel' | translate }}
                  <time [attr.datetime]="item.dueAt">{{
                    date(item.dueAt)
                  }}</time></small
                >
              }
              @if (item.facts['receivedAt']; as receivedAt) {
                <small
                  >{{ 'admin.attention.receivedAt' | translate }}
                  {{ date('' + receivedAt) }}</small
                >
              }
              @if (
                item.type === 'sponsorship_media_review' &&
                  item.facts['changedAt'];
                as changedAt
              ) {
                <small data-og7="attention-media-changed-at"
                  >{{ 'admin.attention.mediaReview.since' | translate }}
                  {{ date('' + changedAt) }}</small
                >
              }
            </div>
            <div class="task-actions">
              @if (
                item.type === 'stripe_event_failed' ||
                item.type === 'stripe_event_stalled'
              ) {
                <button
                  class="admin-button"
                  type="button"
                  data-og7="attention-stripe-inspect"
                  (click)="inspectStripe(item)"
                >
                  {{ 'admin.inspector.kinds.stripe' | translate }}
                </button>
              }
              @if (showLink() || hasDestination(item)) {
                <a
                  class="admin-button"
                  [routerLink]="destination(item)"
                  [attr.aria-label]="
                    ((decision(item)
                      ? 'admin.attention.examineDecision'
                      : 'admin.attention.open'
                    ) | translate) +
                    ' · ' +
                    (titleKey(item) | translate) +
                    ' · ' +
                    (item.facts['reference'] ||
                      item.emailQueueId ||
                      item.sponsorshipId ||
                      '')
                  "
                >
                  {{
                    (decision(item)
                      ? 'admin.attention.examineDecision'
                      : 'admin.attention.open'
                    ) | translate
                  }}<openg7-admin-icon name="arrow" />
                </a>
              }
            </div>
          }
        </li>
      }
    </ul>
    @if (preview() && items().length > 1) {
      <button
        type="button"
        class="watch-more"
        [attr.aria-expanded]="expanded()"
        (click)="expanded.set(!expanded())"
      >
        {{
          (expanded() ? 'admin.overview.less' : 'admin.overview.more')
            | translate: { count: items().length - 1 }
        }}
      </button>
    }
  `,
  styleUrls: [
    '../admin-ui/admin-theme.css',
    '../admin-ui/admin-controls.css',
    './admin-attention.css'
  ]
})
export class AdminAttentionListComponent {
  readonly inspection = inject(AdminInspectionService);
  inspectStripe(item: AdminAttentionItem): void {
    this.inspection.stripe(
      String(item.facts['reference'] ?? ''),
      item.adminUrl ?? '/admin/fundraiser/attention'
    );
  }
  readonly items = input.required<readonly AdminAttentionItem[]>();
  readonly preview = input(false);
  readonly expanded = signal(false);
  readonly showLink = input(true);
  readonly returnTo = input('/admin/fundraiser/attention');
  private readonly router = inject(Router);
  private readonly i18n = inject(FundingI18nService);
  titleKey(item: AdminAttentionItem): string {
    if (
      item.type === 'sponsorship_needs_info' &&
      item.severity === 'informational'
    )
      return 'admin.attention.awaitingForm';
    return item.type === 'sponsorship_media_review'
      ? item.facts['phase'] === 'waiting'
        ? 'admin.attention.mediaReview.waitingTitle'
        : 'admin.attention.mediaReview.reviewTitle'
      : 'admin.attention.types.' + item.type;
  }
  reasonKey(item: AdminAttentionItem): string {
    if (
      item.type === 'sponsorship_needs_info' &&
      item.severity === 'informational'
    )
      return 'admin.dossier.reasons.sponsor_form_awaited';
    return item.type === 'sponsorship_media_review' &&
      item.facts['phase'] === 'waiting'
      ? 'admin.attention.mediaReview.waitingReason'
      : 'admin.attention.reasons.' + item.type;
  }
  mediaCount(
    item: AdminAttentionItem,
    key: 'reviewCount' | 'authorizationRequiredCount' | 'missingAltCount'
  ): number {
    const count = item.facts[key];
    return item.type === 'sponsorship_media_review' &&
      typeof count === 'number' &&
      Number.isSafeInteger(count) &&
      count > 0
      ? count
      : 0;
  }
  tone(item: AdminAttentionItem): AdminBadgeTone {
    return item.severity === 'urgent'
      ? 'danger'
      : item.severity === 'today'
        ? 'warning'
        : 'neutral';
  }
  date(value: string): string {
    return Number.isFinite(Date.parse(value))
      ? new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
          timeZone: 'America/Toronto',
          dateStyle: 'medium',
          timeStyle: 'short'
        }).format(new Date(value))
      : '';
  }
  decision(item: AdminAttentionItem): boolean {
    return (
      item.type === 'sponsorship_needs_review' ||
      item.type === 'email_delivery_failed'
    );
  }
  hasDestination(item: AdminAttentionItem): boolean {
    return (
      this.decision(item) ||
      !workItemUrl(item).startsWith('/admin/fundraiser/attention')
    );
  }
  destination(item: AdminAttentionItem): UrlTree {
    if (this.decision(item))
      return this.router.createUrlTree(['/admin/fundraiser/pilotage'], {
        queryParams: {
          decisionId: item.id,
          returnTo: this.returnTo(),
          dossier: workItemUrl(item)
        }
      });
    return workItemLink(this.router, item, this.returnTo());
  }
}
