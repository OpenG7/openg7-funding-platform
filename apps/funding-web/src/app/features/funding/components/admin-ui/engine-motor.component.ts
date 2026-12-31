import {
  ChangeDetectionStrategy,
  Component,
  computed,
  Injectable,
  inject,
  input,
  afterRenderEffect,
  viewChild,
  ElementRef
} from '@angular/core';

import { AdminStatusLightComponent } from './admin-status-light.component.js';
import { adminMotionQuery } from './admin-motion.js';

@Injectable({ providedIn: 'root' })
class MotorSvgIds {
  private next = 0;
  allocate(): string {
    return `engine-motor-${this.next++}`;
  }
}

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
  templateUrl: './engine-motor.component.html',
  styleUrl: './engine-motor.component.css'
})
export class EngineMotorComponent {
  readonly svgId = inject(MotorSvgIds).allocate();
  paint(name: string): string {
    return `url(#${this.svgId}-${name})`;
  }
  readonly symbol = input('G7');
  readonly selectionRevision = input(0);
  private readonly rotor = viewChild<ElementRef<SVGElement>>('rotor');
  constructor() {
    afterRenderEffect((onCleanup) => {
      const revision = this.selectionRevision();
      const rotor = this.rotor()?.nativeElement;
      if (!revision || !rotor || typeof rotor.animate !== 'function') return;
      const reduced = adminMotionQuery(rotor.ownerDocument.defaultView);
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
  readonly bolts = Array.from({ length: 12 }, (_, index) => index);
  readonly segments = Array.from({ length: 36 }, (_, index) => index);
  readonly fins = Array.from({ length: 7 }, (_, index) => index);
  readonly blades = Array.from({ length: 12 }, (_, index) => index);
}
