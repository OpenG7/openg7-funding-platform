import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import type { AdminPublicationBatchRecord } from '@openg7/funding-core';

import { AdminBadgeComponent } from '../../../components/admin-ui/admin-badge.component.js';
import { FundingI18nService } from '../../../services/funding-i18n.service.js';
import {
  publicationBatchStatusLabel,
  publicationChannelLabel,
  publicationDateLabel
} from '../publication-panels.helpers.js';

/** Read only the closed batches in this overview. A scheduled date is never proof of publication. */
@Component({
  selector: 'openg7-admin-publication-register',
  imports: [AdminBadgeComponent, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-publication-register.component.html',
  styleUrl: './admin-publication-register.component.css'
})
export class AdminPublicationRegisterComponent {
  private readonly i18n = inject(FundingI18nService);
  readonly batches = input.required<readonly AdminPublicationBatchRecord[]>();
  readonly expanded = signal(false);
  readonly statuses = ['published', 'cancelled'] as const;
  readonly status = signal('');
  readonly query = signal('');
  readonly records = computed(() =>
    this.batches()
      .flatMap((batch) => {
        if (batch.status !== 'published' && batch.status !== 'cancelled')
          return [];
        const date =
          batch.status === 'published' ? batch.publishedAt : batch.updatedAt;
        return [
          {
            id: batch.id,
            channel: publicationChannelLabel(this.i18n, batch.channel),
            status: batch.status,
            date: date && Number.isFinite(Date.parse(date)) ? date : null,
            updated: Date.parse(batch.updatedAt) || 0
          }
        ];
      })
      .sort((a, b) => b.updated - a.updated || a.id.localeCompare(b.id))
  );
  readonly matches = computed(() => {
    const status = this.status();
    const text = this.query().trim().toLowerCase();
    return this.records().filter(
      (record) =>
        (!status || record.status === status) &&
        (!text ||
          record.id.toLowerCase().includes(text) ||
          record.channel.toLowerCase().includes(text))
    );
  });

  statusLabel(status: (typeof this.statuses)[number]): string {
    return publicationBatchStatusLabel(this.i18n, status);
  }
  dateLabel(date: string): string {
    return publicationDateLabel(this.i18n, date);
  }
}
