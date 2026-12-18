import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  output,
  viewChild
} from '@angular/core';

import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminDrawerComponent } from '../admin-ui/admin-drawer.component.js';
import {
  AdminIconComponent,
  type AdminIconName
} from '../admin-ui/admin-icon.component.js';

export type PublicationPreparationEngineStatus =
  'enabling' | 'checking' | 'unavailable' | 'enabled' | 'stopped';

export type PublicationPreflightStatus =
  'checking' | 'unavailable' | 'configured' | 'disabled';

/** Owns the preparation status panel and its setup guidance presentation. */
@Component({
  selector: 'openg7-admin-publication-preparation-status',
  standalone: true,
  imports: [AdminDrawerComponent, AdminIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-publication-preparation-status.component.html',
  styleUrls: [
    '../admin-ui/admin-controls.css',
    './admin-publication-preparation-status.component.css'
  ]
})
export class AdminPublicationPreparationStatusComponent {
  readonly engineState = input.required<PublicationPreparationEngineStatus>();
  readonly preflightState = input.required<PublicationPreflightStatus>();
  readonly canConfigure = input.required<boolean>();
  readonly busy = input.required<boolean>();
  readonly activationOpen = input.required<boolean>();
  readonly activateWorker = output<void>();
  readonly configurePreflight = output<void>();
  readonly closeActivation = output<void>();
  readonly refreshRequested = output<void>();
  private readonly i18n = inject(FundingI18nService);
  private readonly status =
    viewChild<ElementRef<HTMLElement>>('preparationStatus');

  focusStatus(): void {
    this.status()?.nativeElement.focus();
  }

  t(key: string): string {
    return this.i18n.t('admin.publicationMonitor.' + key);
  }

  statusIcon(state: string): AdminIconName {
    if (state === 'checking' || state === 'enabling') return 'clock';
    if (state === 'unavailable') return 'warning';
    return ['enabled', 'configured'].includes(state) ? 'check' : 'minimize';
  }
}
