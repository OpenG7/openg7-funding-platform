import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  inject,
  input,
  output,
  signal,
  viewChild
} from '@angular/core';
import type { EngineRoomSnapshot } from '@openg7/funding-core';

import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';
import type { AdminStatusLightTone } from '../admin-ui/admin-status-light.component.js';
import type { PreflightConfigurationSection } from '../engine-configuration-ring/engine-configuration-ring.component.js';

import {
  engineSupervision,
  type EngineDiagnosticAction
} from './engine-supervision.js';

/** Read-only Funding diagnostic. No provider client, credential editor or execution control. */
@Component({
  selector: 'openg7-engine-preflight-diagnostics',
  standalone: true,
  imports: [AdminIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './engine-preflight-diagnostics.component.html',
  styleUrl: './engine-preflight-diagnostics.component.css'
})
export class EnginePreflightDiagnosticsComponent {
  readonly radarTicks = Array.from({ length: 36 }, (_, index) => index);
  readonly radarRings = [28, 48, 68, 88];
  readonly relayTimestamp = computed(() => this.observation()?.at ?? null);
  readonly relayTone = computed(() => {
    const state = this.observation()?.state;
    return state === 'recent'
      ? 'recent'
      : state === 'stale'
        ? 'stale'
        : 'unknown';
  });
  private readonly receptionPulse =
    viewChild<ElementRef<SVGCircleElement>>('receptionPulse');
  private readonly radarCore = viewChild<ElementRef<SVGGElement>>('radarCore');
  private readonly radarSegments =
    viewChild<ElementRef<SVGGElement>>('radarSegments');
  readonly snapshot = input.required<EngineRoomSnapshot>();
  readonly section = input.required<PreflightConfigurationSection>();
  readonly now = input.required<number>();
  readonly busy = input(false);
  readonly action = output<EngineDiagnosticAction>();
  readonly connectorFeedback = signal(false);
  private feedbackTimer: ReturnType<typeof setTimeout> | undefined;
  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.feedbackTimer));
    let initialized = false;
    let wasRelay = false;
    let previous: string | null = null;
    afterRenderEffect((onCleanup) => {
      const timestamp = this.relayTimestamp();
      const pulse = this.receptionPulse()?.nativeElement;
      const illuminated = [
        this.radarCore()?.nativeElement,
        this.radarSegments()?.nativeElement
      ];
      const isRelay = this.section() === 'relay';
      const changed =
        initialized && wasRelay && isRelay && timestamp !== previous;
      previous = timestamp;
      wasRelay = isRelay;
      initialized = true;
      if (
        !changed ||
        !timestamp ||
        this.relayTone() === 'unknown' ||
        !pulse ||
        typeof pulse.animate !== 'function'
      )
        return;
      const reduced = pulse.ownerDocument.defaultView?.matchMedia(
        '(prefers-reduced-motion: reduce)'
      );
      if (!reduced || reduced.matches) return;
      const animation = pulse.animate(
        [
          { opacity: 0, transform: 'scale(0.25)' },
          { opacity: 0.8, offset: 0.25 },
          { opacity: 0, transform: 'scale(1)' }
        ],
        { duration: 1100, easing: 'ease-out', iterations: 1 }
      );
      const highlights = illuminated.flatMap((element) =>
        element
          ? [
              element.animate(
                [
                  { filter: 'brightness(1)' },
                  { filter: 'brightness(1.8)', offset: 0.25 },
                  { filter: 'brightness(1)' }
                ],
                { duration: 1100, easing: 'ease-out', iterations: 1 }
              )
            ]
          : []
      );
      const cancel = () => {
        animation.cancel();
        highlights.forEach((highlight) => highlight.cancel());
      };
      reduced.addEventListener('change', cancel);
      onCleanup(() => {
        cancel();
        reduced.removeEventListener('change', cancel);
      });
    });
  }
  openConnectorControl(): void {
    if (this.connectorFeedback()) return;
    this.connectorFeedback.set(true);
    // Let the click feedback be seen before the drawer hands focus to the control.
    // This timer never changes or predicts the connector's configured state.
    this.feedbackTimer = setTimeout(() => {
      this.connectorFeedback.set(false);
      this.action.emit({ kind: 'connector-control' });
    }, 1200);
  }
  private readonly i18n = inject(FundingI18nService);
  readonly t = (key: string) => this.i18n.t('admin.engineRoom.cockpit.' + key);
  readonly et = (key: string) => this.i18n.t('admin.engineRoom.' + key);
  readonly observation = computed(() =>
    engineSupervision(
      this.snapshot(),
      'preflight',
      null,
      this.now()
    ).observations.find((fact) => fact.id === this.section())
  );
  readonly connectorTone = computed<AdminStatusLightTone>(() => {
    if (this.busy()) return 'attention';
    const state = this.observation()?.state;
    return state === 'recorded'
      ? 'configured'
      : state === 'disabled'
        ? 'off'
        : 'unknown';
  });
  count(value: number | null): string {
    return value === null
      ? this.et('unknownValue')
      : new Intl.NumberFormat(this.i18n.currentLanguage()).format(value);
  }
  date(value: string): string {
    return Number.isFinite(Date.parse(value))
      ? new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
          dateStyle: 'medium',
          timeStyle: 'short'
        }).format(new Date(value))
      : this.et('notObserved');
  }
}
