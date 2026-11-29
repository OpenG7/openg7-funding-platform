import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  afterRenderEffect,
  viewChild,
  ElementRef
} from '@angular/core';

import { AdminStatusLightComponent } from './admin-status-light.component.js';

/** Decorative motor: finite selection feedback is separate from observed operational motion. */
@Component({
  selector: 'openg7-engine-motor',
  standalone: true,
  imports: [AdminStatusLightComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.data-state]': 'state()',
    '[attr.data-identity]': "symbol() === 'G7' ? 'funding' : 'platform'",
    'aria-hidden': 'true'
  },
  template: `
    <div class="motor-shell">
      <openg7-status-light
        class="motor-indicator"
        [tone]="lightTone()"
        size="motor"
      />
      <div class="motor-housing" data-og7="motor-housing"></div>
      <div class="motor-face">
        <div #rotor class="motor-blades" data-og7="motor-rotor">
          @for (blade of blades; track blade) {
            <i
              [style.transform]="
                'rotate(' +
                blade * 30 +
                'deg)' +
                ' translateY(-30%) skewY(-22deg)'
              "
            ></i>
          }
        </div>
        <div class="motor-hub" data-og7="motor-hub">
          <span>{{ symbol() }}</span>
        </div>
      </div>
      <div class="motor-base"><span></span><span></span><span></span></div>
      <div class="motor-floor"></div>
    </div>
  `,
  styleUrl: './engine-motor.component.css'
})
export class EngineMotorComponent {
  readonly symbol = input('G7');
  readonly selectionRevision = input(0);
  private readonly rotor = viewChild<ElementRef<HTMLElement>>('rotor');
  constructor() {
    afterRenderEffect((onCleanup) => {
      const revision = this.selectionRevision();
      const rotor = this.rotor()?.nativeElement;
      if (!revision || !rotor || typeof rotor.animate !== 'function') return;
      const reduced = rotor.ownerDocument.defaultView?.matchMedia(
        '(prefers-reduced-motion: reduce)'
      );
      if (!reduced || reduced.matches) return;
      const animation = rotor.animate(
        [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
        {
          duration: 1000,
          easing: 'cubic-bezier(0.2, 0.65, 0.2, 1)',
          iterations: 1
        }
      );
      const cancel = () => animation.cancel();
      reduced.addEventListener('change', cancel);
      onCleanup(() => {
        animation.cancel();
        reduced.removeEventListener('change', cancel);
      });
    });
  }

  readonly state = input<
    'off' | 'attention' | 'error' | 'verified' | 'running' | 'unknown'
  >('unknown');
  readonly lightTone = computed(() => {
    const state = this.state();
    return state === 'verified' ? 'ready' : state;
  });
  readonly blades = Array.from({ length: 12 }, (_, index) => index);
}
