import {
  ChangeDetectionStrategy,
  Component,
  input,
  output
} from '@angular/core';

import {
  AdminIconComponent,
  type AdminIconName
} from '../admin-ui/admin-icon.component.js';
import {
  AdminStatusLightComponent,
  type AdminStatusLightTone
} from '../admin-ui/admin-status-light.component.js';

export type DestinationConfigurationSection = 'rules' | 'access' | 'activation';
export type PreflightConfigurationSection =
  'connector' | 'preparation' | 'relay';
export type EngineConfigurationSection =
  DestinationConfigurationSection | PreflightConfigurationSection;

export interface EngineConfigurationPoint {
  id: EngineConfigurationSection;
  label: string;
  status: string;
  hint?: string;
  icon: AdminIconName;
  tone: AdminStatusLightTone;
}

/** Presentation molecule: projects a turbine and emits configuration intentions. */
@Component({
  selector: 'openg7-engine-configuration-ring',
  standalone: true,
  imports: [AdminIconComponent, AdminStatusLightComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-expanded]': 'expanded()' },
  template: `
    <div class="configuration-ring" [class.expanded]="expanded()">
      <div class="turbine"><ng-content /></div>
      @if (expanded()) {
        <div
          class="configuration-points"
          role="group"
          [attr.aria-label]="label()"
          data-og7="engine-configuration-ring"
        >
          @for (point of points(); track point.id) {
            <button
              type="button"
              class="configuration-node"
              [attr.data-tone]="point.tone"
              [attr.data-og7-id]="point.id"
              data-og7="engine-configuration-node"
              aria-haspopup="dialog"
              [attr.aria-pressed]="selected() === point.id"
              (click)="configure.emit(point.id)"
            >
              <openg7-status-light class="node-indicator" [tone]="point.tone" />
              <span class="lamp"
                ><openg7-admin-icon [name]="point.icon"
              /></span>
              <span
                ><strong>{{ point.label }}</strong
                ><small>{{ point.status }}</small></span
              >
              @if (point.hint) {
                <span class="node-hint">{{ point.hint }}</span>
              }
              <span
                class="status-rail"
                [attr.data-tone]="point.tone"
                aria-hidden="true"
                ><span></span
              ></span>
            </button>
          }
        </div>
      }
    </div>
  `,
  styleUrl: './engine-configuration-ring.component.css'
})
export class EngineConfigurationRingComponent {
  readonly expanded = input(false);
  readonly label = input.required<string>();
  readonly points = input<EngineConfigurationPoint[]>([]);
  readonly selected = input<EngineConfigurationSection | null>(null);
  readonly configure = output<EngineConfigurationSection>();
}
