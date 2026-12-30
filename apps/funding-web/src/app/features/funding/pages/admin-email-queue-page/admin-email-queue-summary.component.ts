import {
  ChangeDetectionStrategy,
  Component,
  input,
  output
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import type {
  AdminEmailQueueResponse,
  AdminEmailQueueMessageStatus
} from '@openg7/funding-core';

import { AdminMetricFilterComponent } from '../../components/admin-ui/admin-metric-filter.component.js';

import type { EmailQueueStatusFilter } from './admin-email-queue-presentation.js';

type QueueMetric = {
  [S in AdminEmailQueueMessageStatus]: {
    status: S;
    count: `${S}_count`;
    label: string;
  };
}[AdminEmailQueueMessageStatus];

const metrics = [
  {
    status: 'queued',
    count: 'queued_count',
    label: 'admin.legacy.en_file'
  },
  {
    status: 'sending',
    count: 'sending_count',
    label: 'admin.legacy.envoi'
  },
  {
    status: 'sent',
    count: 'sent_count',
    label: 'admin.legacy.envoyes'
  },
  {
    status: 'failed',
    count: 'failed_count',
    label: 'admin.legacy.echecs'
  },
  {
    status: 'uncertain',
    count: 'uncertain_count',
    label: 'admin.emailDelivery.uncertain'
  }
] as const satisfies readonly QueueMetric[];

/** Admin summary: presents the server snapshot, independently of list filters. */
@Component({
  selector: 'openg7-admin-email-queue-summary',
  standalone: true,
  imports: [TranslatePipe, AdminMetricFilterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-email-queue-summary.component.html',
  styleUrls: [
    '../../components/admin-ui/admin-theme.css',
    '../../components/admin-ui/admin-controls.css',
    '../../components/admin-ui/admin-forms.css',
    './admin-email-queue-summary.component.css'
  ]
})
export class AdminEmailQueueSummaryComponent {
  readonly metrics = metrics;
  readonly status = input.required<EmailQueueStatusFilter>();
  readonly targeted = input.required<boolean>();
  readonly statusChange = output<EmailQueueStatusFilter>();
  readonly summary = input.required<AdminEmailQueueResponse['summary']>();
  readonly updatedAtLabel = input.required<string>();
}
