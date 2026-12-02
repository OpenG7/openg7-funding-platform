import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type AdminStatusLightTone =
  | 'configured'
  | 'enabled'
  | 'ready'
  | 'running'
  | 'attention'
  | 'error'
  | 'off'
  | 'unknown';

/** Decorative state lens. Its enclosing control or status supplies the textual meaning. */
@Component({
  selector: 'openg7-status-light',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'aria-hidden': 'true',
    'data-og7': 'status-light',
    '[attr.data-tone]': 'tone()',
    '[attr.data-size]': 'size()'
  },
  template: `<span class="bezel"><span class="lens"></span></span>`,
  styleUrl: './admin-status-light.component.css'
})
export class AdminStatusLightComponent {
  readonly tone = input<AdminStatusLightTone>('unknown');
  readonly size = input<'small' | 'motor'>('small');
}
