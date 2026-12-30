import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import type { EmailDeliveryDetail } from '../../models/admin-email-delivery.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';

/** Read-only message facts within the existing inspector. The queue owns all actions. */
@Component({
  selector: 'openg7-admin-email-delivery',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AdminIconComponent, TranslatePipe],
  templateUrl: './admin-email-delivery.component.html',
  styleUrl: './admin-email-delivery.component.css'
})
export class AdminEmailDeliveryComponent {
  readonly detail = input.required<EmailDeliveryDetail>();
  private readonly i18n = inject(FundingI18nService);
  readonly dateFormat = computed(
    () =>
      new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
        dateStyle: 'medium',
        timeStyle: 'long'
      })
  );
  readonly dates = computed(() => {
    const { created, updated, sent, guidance } = this.detail();
    return [
      { key: 'queuedAt', value: created },
      ...(guidance === 'sent' ? [{ key: 'sentAt', value: sent }] : []),
      { key: 'updatedAt', value: updated }
    ];
  });

  dateTime(value: string): string {
    return this.dateFormat().format(new Date(value));
  }
}
