import { RouterLink } from '@angular/router';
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
import {
  AdminIconComponent,
  type AdminIconName
} from '../admin-ui/admin-icon.component.js';
import type { AdminStatusLightTone } from '../admin-ui/admin-status-light.component.js';
import type { PreflightConfigurationSection } from '../engine-configuration-ring/engine-configuration-ring.component.js';

import {
  engineSupervision,
  type EngineDiagnosticAction
} from './engine-supervision.js';
import { EnginePreflightRepairComponent } from './engine-preflight-repair.component.js';

/** Read-only Funding diagnostic. No provider client, credential editor or execution control. */
@Component({
  selector: 'openg7-engine-preflight-diagnostics',
  standalone: true,
  imports: [AdminIconComponent, RouterLink, EnginePreflightRepairComponent],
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
  readonly resultSummary = input('');
  readonly developerPrompt = input('');
  private readonly promptField =
    viewChild<ElementRef<HTMLTextAreaElement>>('promptField');
  readonly promptCopy = signal<{
    text: string;
    state: 'copied' | 'failed';
  } | null>(null);
  readonly copyingPrompt = signal(false);
  readonly promptCopyMessage = computed(() => {
    const result = this.promptCopy();
    return result?.text === this.developerPrompt()
      ? this.t('connectorControl.summary.prompt.' + result.state)
      : '';
  });
  async copyDeveloperPrompt(): Promise<void> {
    const text = this.developerPrompt();
    const field = this.promptField()?.nativeElement;
    if (!text || !field || this.copyingPrompt()) return;
    this.copyingPrompt.set(true);
    try {
      const clipboard = field.ownerDocument.defaultView?.navigator.clipboard;
      if (!clipboard?.writeText) throw new Error('clipboard_unavailable');
      await clipboard.writeText(text);
      this.promptCopy.set({ text, state: 'copied' });
    } catch {
      this.promptCopy.set({ text, state: 'failed' });
      if (text === this.developerPrompt() && field.isConnected) {
        field.focus({ preventScroll: true });
        field.select();
      }
    } finally {
      this.copyingPrompt.set(false);
    }
  }
  readonly developerAttention = input<readonly string[]>([]);
  readonly attentionBadges = computed(() => {
    const icons: Record<string, AdminIconName> = {
      setup: 'settings',
      schema: 'database',
      connection: 'plug',
      relay: 'send',
      audit: 'audit',
      denied: 'person',
      invalid: 'edit',
      uncertain: 'search',
      unavailable: 'warning'
    };
    return this.developerAttention().map((module) => ({
      module: module in icons ? module : 'unavailable',
      icon: icons[module] ?? 'warning'
    }));
  });
  readonly typedSummary = signal('');
  focusSummaryAnchor(url: string): void {
    if (url !== '#preflight-connector-refresh') return;
    const button =
      this.summaryPanel()?.nativeElement.ownerDocument.getElementById(
        'preflight-connector-refresh'
      );
    button?.scrollIntoView({ block: 'center', behavior: 'instant' });
    button?.focus({ preventScroll: true });
  }
  summaryParts(text: string): { text: string; url: string | null }[] {
    const urls = [
      '#preflight-connector-refresh',
      '/admin/fundraiser/preflight'
    ];
    return text
      .split(/(#preflight-connector-refresh|\/admin\/fundraiser\/preflight)/g)
      .map((part) => ({ text: part, url: urls.includes(part) ? part : null }));
  }
  isSummaryHeading(text: string): boolean {
    return (
      ['missing', 'action', 'developer', 'scope'].some(
        (key) => text === this.t('connectorControl.summary.headings.' + key)
      ) ||
      text === this.t('connectorControl.summary.enabled') ||
      text === this.t('connectorControl.summary.disabled')
    );
  }
  private readonly connectorRequested = signal(false);
  readonly displayedSummary = computed(
    () =>
      this.resultSummary() ||
      (this.connectorRequested()
        ? this.t('connectorControl.summary.loading')
        : '')
  );
  private readonly summaryPanel =
    viewChild<ElementRef<HTMLElement>>('summaryPanel');
  readonly busy = input(false);
  readonly action = output<EngineDiagnosticAction>();
  readonly connectorFeedback = signal(false);
  private feedbackTimer: ReturnType<typeof setTimeout> | undefined;
  constructor() {
    afterRenderEffect((onCleanup) => {
      const text = this.displayedSummary();
      const panel = this.summaryPanel()?.nativeElement;
      const reduced = panel?.ownerDocument.defaultView?.matchMedia(
        '(prefers-reduced-motion: reduce)'
      );
      this.typedSummary.set('');
      if (!text || !panel) return;
      let timer: ReturnType<typeof setInterval> | undefined;
      const finish = () => {
        clearInterval(timer);
        this.typedSummary.set(text);
      };
      if (!reduced || reduced.matches) finish();
      else {
        const characters = Array.from(text);
        let count = 0;
        timer = setInterval(() => {
          count += Math.max(1, Math.ceil(characters.length / 120));
          this.typedSummary.set(characters.slice(0, count).join(''));
          if (count >= characters.length) clearInterval(timer);
        }, 25);
      }
      reduced?.addEventListener('change', finish);
      onCleanup(() => {
        clearInterval(timer);
        reduced?.removeEventListener('change', finish);
      });
    });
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
    this.connectorRequested.set(true);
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
