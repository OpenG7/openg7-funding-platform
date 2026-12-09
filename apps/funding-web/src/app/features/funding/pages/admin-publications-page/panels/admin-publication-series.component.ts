import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import type {
  PublicationSeriesRequest,
  PublicationSeriesResult
} from '@openg7/funding-core';

import { FundingAdminService } from '../../../services/funding-admin.service.js';
import { FundingI18nService } from '../../../services/funding-i18n.service.js';
import { publicationDateLabel } from '../publication-panels.helpers.js';

@Component({
  selector: 'openg7-admin-publication-series',
  standalone: true,
  imports: [FormsModule, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-publication-series.component.html',
  styleUrls: [
    '../../../components/admin-ui/admin-forms.css',
    '../admin-publications-panels.css'
  ]
})
export class AdminPublicationSeriesComponent {
  readonly token = input.required<string>();
  readonly reserved = output<void>();
  private readonly api = inject(FundingAdminService);
  private readonly i18n = inject(FundingI18nService);
  readonly busy = signal(false);
  readonly result = signal<PublicationSeriesResult | null>(null);
  readonly error = signal(false);
  readonly complete = signal(false);
  draft: Omit<PublicationSeriesRequest, 'requestId'> = {
    feedTarget: 'openg7',
    channel: 'facebook',
    startDate: '',
    endDate: '',
    localTime: '18:00',
    timezone: 'America/Toronto',
    capacity: 1
  };
  private prepared: PublicationSeriesRequest | null = null;
  reset(): void {
    this.result.set(null);
    this.prepared = null;
    this.complete.set(false);
    this.error.set(false);
  }
  label(value: string): string {
    return publicationDateLabel(this.i18n, value, this.draft.timezone);
  }
  async run(preview: boolean): Promise<void> {
    if (this.busy()) return;
    if (preview)
      this.prepared ??= {
        ...this.draft,
        requestId: globalThis.crypto.randomUUID()
      };
    if (!this.prepared) return;
    this.busy.set(true);
    this.error.set(false);
    try {
      const result = await this.api.publicationSeries(
        this.token(),
        this.prepared,
        preview
      );
      this.result.set(result);
      if (result.seriesId) {
        this.complete.set(true);
        this.reserved.emit();
      }
    } catch {
      this.error.set(true);
    } finally {
      this.busy.set(false);
    }
  }
}
