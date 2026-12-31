import {
  ChangeDetectionStrategy,
  Component,
  input,
  output
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import {
  pilotThemes,
  type PilotAppearance,
  type PilotTheme
} from '../../services/pilot-appearance.service.js';

/** Shared by the administration header and the control desk. The parent owns persistence. */
@Component({
  selector: 'openg7-pilot-appearance',
  standalone: true,
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="intro">{{ 'admin.appearance.intro' | translate }}</p>
    <fieldset>
      <legend>{{ 'admin.appearance.density' | translate }}</legend>
      <div class="densities">
        @for (density of densities; track density) {
          <label [class.selected]="settings().density === density">
            <input
              type="radio"
              name="pilot-density"
              [checked]="settings().density === density"
              (change)="changed.emit({ density })"
              [attr.data-og7]="'pilot-density-' + density"
            />
            <span
              ><strong>{{ 'admin.appearance.' + density | translate }}</strong
              ><small>{{
                'admin.appearance.' + density + 'Hint' | translate
              }}</small></span
            >
          </label>
        }
      </div>
    </fieldset>
    <label class="system">
      <input
        type="checkbox"
        [checked]="settings().reduceMotion"
        #motion
        (change)="changed.emit({ reduceMotion: motion.checked })"
        data-og7="pilot-reduce-motion"
      />
      <span
        ><strong>{{ 'admin.appearance.reduceMotion' | translate }}</strong>
        <small class="motion-default">{{
          'admin.personal.motion' | translate
        }}</small>
        <small class="motion-system" data-og7="personal-reduced-motion">{{
          'admin.personal.reduced' | translate
        }}</small></span
      >
    </label>
    <fieldset>
      <legend>{{ 'admin.appearance.palette' | translate }}</legend>
      <label class="system">
        <input
          type="checkbox"
          [checked]="settings().system"
          #system
          (change)="changed.emit({ system: system.checked })"
          data-og7="pilot-theme-system"
        />
        <span
          ><strong>{{ 'admin.appearance.system' | translate }}</strong
          ><small>{{ 'admin.appearance.systemHint' | translate }}</small>
          @if (settings().system) {
            <small data-og7="pilot-theme-restore">{{
              'admin.appearance.restore'
                | translate
                  : {
                      theme:
                        ('admin.appearance.themes.' + settings().theme
                        | translate)
                    }
            }}</small>
          }
        </span>
      </label>
      <p class="current" role="status">
        {{ 'admin.appearance.current' | translate }}
        {{ 'admin.appearance.themes.' + resolved() | translate }}
      </p>
      <div class="themes">
        @for (theme of themes; track theme) {
          <label
            class="theme-card"
            [class.selected]="!settings().system && settings().theme === theme"
          >
            <span
              class="miniature"
              [attr.data-theme]="theme"
              aria-hidden="true"
            >
              <span class="mini-sidebar"></span
              ><span class="mini-header"></span>
              <span class="mini-decision">
                <svg
                  viewBox="0 0 88 34"
                  preserveAspectRatio="none"
                  focusable="false"
                >
                  <path
                    d="M0 29 14 21 25 24 40 10 55 16 65 13 76 4 88 8V34H0Z"
                    fill="currentColor"
                    opacity=".15"
                  />
                  <path
                    d="M0 29 14 21 25 24 40 10 55 16 65 13 76 4 88 8"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.5"
                  />
                </svg>
                <em></em>
              </span>
              <span class="mini-queue"><i></i><i></i><i></i></span>
            </span>
            <span class="choice">
              <input
                type="radio"
                name="pilot-theme"
                [value]="theme"
                [checked]="!settings().system && settings().theme === theme"
                (change)="changed.emit({ theme, system: false })"
                [attr.data-og7]="'pilot-theme-' + theme"
              />
              <strong>{{
                'admin.appearance.themes.' + theme | translate
              }}</strong>
            </span>
            <small>{{
              'admin.appearance.descriptions.' + theme | translate
            }}</small>
          </label>
        }
      </div>
    </fieldset>
    <p class="note" [attr.role]="storageUnavailable() ? 'status' : null">
      {{
        (storageUnavailable()
          ? 'admin.appearance.storageUnavailable'
          : 'admin.appearance.saved'
        ) | translate
      }}
    </p>
  `,
  styleUrls: ['./pilot-appearance.component.css']
})
export class PilotAppearanceComponent {
  readonly settings = input.required<PilotAppearance>();
  readonly resolved = input.required<PilotTheme>();
  readonly storageUnavailable = input(false);
  readonly changed = output<Partial<PilotAppearance>>();
  readonly themes = pilotThemes;
  readonly densities = ['comfortable', 'compact'] as const;
}
