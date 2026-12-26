import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import {
  publicSponsorshipObligations,
  type SponsorOrganizationDossier,
  type SponsorshipFollowupResponse
} from '@openg7/funding-core';

import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { publicHttpsUrl } from '../../models/public-sponsors.utils.js';
import { SponsorshipOfferSummaryComponent } from '../sponsorship-offer-summary/sponsorship-offer-summary.component.js';

@Component({
  selector: 'openg7-sponsorship-followup-status',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    TranslatePipe,
    SponsorshipOfferSummaryComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sponsorship-followup-status.component.html',
  styleUrls: [
    './sponsorship-followup.css',
    './sponsorship-followup-status.component.css'
  ]
})
export class SponsorshipFollowupStatusComponent {
  readonly history = input<readonly SponsorOrganizationDossier[]>([]);
  historyAmount(item: SponsorOrganizationDossier) {
    const formatter = new Intl.NumberFormat(this.i18n.currentLanguage(), {
      style: 'currency',
      currencyDisplay: 'code',
      currency: item.currency
    });
    return formatter.format(
      item.amountMinor /
        10 ** (formatter.resolvedOptions().maximumFractionDigits ?? 2)
    );
  }
  readonly evidenceUrl = publicHttpsUrl;
  evidenceAnchor(id: string): string {
    return 'sponsorship-evidence-' + id;
  }
  focusEvidence(panel: HTMLDetailsElement, id: string): void {
    const target = Array.from(panel.querySelectorAll('li')).find(
      (element) => element.id === this.evidenceAnchor(id)
    );
    if (!target) return;
    panel.open = true;
    target.focus();
  }

  dateLabel(value: string): string {
    const date = new Date(value);
    return Number.isFinite(date.getTime())
      ? new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
          dateStyle: 'medium',
          timeStyle: 'short'
        }).format(date)
      : this.i18n.t('funding.followup.status.unavailable');
  }
  readonly followup = input.required<SponsorshipFollowupResponse>();
  readonly i18n = inject(FundingI18nService);
  readonly benefits = computed(() => {
    const { commitment, fulfilmentEvidence } = this.followup();
    if (commitment?.state !== 'active' || !commitment.offer) return [];
    const proofs = new Map(
      fulfilmentEvidence?.map((proof) => [proof.id, proof])
    );
    return publicSponsorshipObligations(commitment.obligations ?? []).map(
      (item) => {
        const proof =
          item.fulfilmentEvidenceId && proofs.get(item.fulfilmentEvidenceId);
        let status: typeof item.state | 'unverified' | 'review' = item.state;
        if (
          status === 'fulfilled' &&
          (!proof ||
            proof.obligationId !== item.id ||
            proof.channel !== item.channel ||
            proof.target !== item.target)
        ) {
          status = 'unverified';
        } else if (
          status === 'blocked' &&
          item.blockedReason === 'review_pending_review'
        ) {
          status = 'review';
        }
        return {
          id: item.id,
          channel: item.channel,
          target: item.target,
          ordinal: item.ordinal,
          evidenceId: status === 'fulfilled' ? item.fulfilmentEvidenceId : null,
          reason: status === 'blocked' ? item.blockedReason : null,
          status
        };
      }
    );
  });
  readonly progress = computed(() => {
    const active = this.benefits().filter((item) => item.status !== 'adjusted');
    const done = active.filter((item) => item.status === 'fulfilled').length;
    return {
      done,
      total: active.length,
      complete: active.length > 0 && done === active.length
    };
  });
  readonly paymentKey = computed(() => {
    const status = this.followup().paymentStatus;
    return [
      'paid',
      'pending',
      'failed',
      'expired',
      'refunded',
      'disputed'
    ].includes(status)
      ? status
      : 'unknown';
  });
  readonly amount = computed(() =>
    new Intl.NumberFormat(this.i18n.currentLanguage(), {
      style: 'currency',
      currency: this.followup().currency
    }).format(this.followup().amount)
  );
  readonly reviewedAt = computed(() => {
    const value = this.followup().reviewedAt;
    if (!value || Number.isNaN(Date.parse(value)))
      return this.i18n.t('funding.followup.status.unavailable');
    return new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(new Date(value));
  });
}
