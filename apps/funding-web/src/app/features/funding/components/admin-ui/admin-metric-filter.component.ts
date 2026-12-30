import {
  ChangeDetectionStrategy,
  Component,
  input,
  output
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { AdminIconComponent } from './admin-icon.component.js';

/** The containing metric positions the hit area. The register owns its filters and counts. */
@Component({
  selector: 'openg7-admin-metric-filter',
  standalone: true,
  imports: [AdminIconComponent, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      data-og7="metric-filter"
      [attr.data-og7-id]="filterId()"
      [attr.aria-pressed]="active()"
      [attr.aria-disabled]="disabled() ? 'true' : null"
      [attr.aria-label]="
        'admin.registers.filterBy' | translate: { label: label() }
      "
      (click)="!disabled() && toggled.emit(!active())"
    >
      {{ label() }}
      <openg7-admin-icon [name]="active() ? 'check' : 'filter'" />
    </button>
  `,
  styleUrl: './admin-metric-filter.component.css'
})
export class AdminMetricFilterComponent {
  readonly filterId = input.required<string>();
  readonly label = input.required<string>();
  readonly active = input.required<boolean>();
  readonly disabled = input(false);
  readonly toggled = output<boolean>();
}
