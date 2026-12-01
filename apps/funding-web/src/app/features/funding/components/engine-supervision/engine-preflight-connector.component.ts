import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild
} from '@angular/core';
import type { PreflightConnectorControlStatus } from '@openg7/funding-core';

import { FundingAdminService } from '../../services/funding-admin.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminDashboardRequestError } from '../../services/funding-admin-session.js';

import { EnginePreflightRepairComponent } from './engine-preflight-repair.component.js';
import { TurbineSound } from './turbine-sound.js';

/** Owner control of private preparation; separate from service startup and publication. */
@Component({
  selector: 'openg7-engine-preflight-connector',
  imports: [EnginePreflightRepairComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './engine-preflight-connector.component.html',
  styleUrls: ['./engine-preflight-console.component.css'],
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
        overflow-anchor: none;
      }
      :host([hidden]) {
        display: none;
      }
      .attempt-report {
        border: 1px solid #dfb65e;
        border-left-width: 4px;
        background: linear-gradient(125deg, #463b2244, #081e2b);
      }
      .attempt-report h4 {
        margin: 0 0 0.6rem;
        color: #ffe2a3;
      }
      .attempt-report:focus {
        outline: 2px solid #ffd27a;
        outline-offset: 3px;
      }
      .attempt-report dl {
        display: grid;
        gap: 0.7rem;
      }
      .attempt-report dt {
        color: #b7cedb;
        font-size: 0.85rem;
      }
      .attempt-report dd {
        margin: 0.2rem 0 0;
      }
      .attempt-report h5 {
        margin: 1rem 0 0.3rem;
        font-size: 0.9rem;
        color: #ffe2a3;
      }
      .attempt-report code {
        font-size: 0.8rem;
        overflow-wrap: anywhere;
      }
      section {
        padding: 1rem;
        margin-top: 1rem;
        border: 1px solid #618b9e;
        border-radius: 0.5rem;
        color: #e2edf5;
        background: #102b3a;
        overflow-wrap: anywhere;
      }
      h3 {
        margin: 0 0 0.6rem;
      }
      .connector-status {
        --indicator-color: #9aafbc;
        display: flex;
        align-items: center;
        gap: 0.85rem;
        min-height: 3.5rem;
        padding: 0.8rem 1rem;
        margin: 1rem 0;
        border: 1px solid #527385;
        border-radius: 0.45rem;
        background: linear-gradient(120deg, #1a3646, #0b2230);
        font-size: 1.05rem;
      }
      .connector-status[data-state='enabled'] {
        --indicator-color: #73e9f9;
        border-color: #56c4d6;
        box-shadow: inset 0 0 15px #45dcf019;
      }
      .connector-status:is(
        [data-state='activating'],
        [data-state='suspending'],
        [data-state='loading'],
        [data-state='uncertain'],
        [data-state='confirmationRequired']
      ) {
        --indicator-color: #ffd078;
        border-color: #b79755;
      }
      .connector-lamp {
        flex: 0 0 1.25rem;
        width: 1.25rem;
        height: 1.25rem;
        border: 3px solid #507083;
        border-radius: 50%;
        background-color: var(--indicator-color);
        box-shadow: 0 0 0 2px #071a26;
        transition:
          background-color 250ms ease,
          box-shadow 250ms ease;
      }
      .connector-lamp[data-state='enabled'] {
        box-shadow:
          0 0 0 2px #071a26,
          0 0 18px #73e9f999;
      }
      .connector-lamp:is(
        [data-state='activating'],
        [data-state='suspending'],
        [data-state='loading']
      ) {
        animation: connector-request 1.4s ease-in-out infinite;
      }
      @keyframes connector-request {
        50% {
          box-shadow:
            0 0 0 2px #071a26,
            0 0 16px #ffd07899;
        }
      }
      .status-scope {
        color: #c4dde7;
        font-size: 0.85rem;
      }
      [role='alert'] {
        border-left: 3px solid #ff9b91;
        padding-left: 0.7rem;
        color: #ffd2cb;
      }
      @media (prefers-reduced-motion: reduce) {
        .connector-lamp {
          animation: none !important;
          transition: none !important;
        }
      }
      p {
        line-height: 1.5;
      }
      button {
        margin: 0.3rem 0.4rem 0.3rem 0;
        padding: 0.6rem 0.8rem;
        border: 1px solid #8bb5ca;
        border-radius: 0.3rem;
        background: #173746;
        color: #fff;
        cursor: pointer;
      }
      button:focus-visible {
        outline: 3px solid #ffd27a;
        outline-offset: 3px;
      }
      button:disabled {
        opacity: 0.6;
        cursor: default;
      }
    `
  ]
})
export class EnginePreflightConnectorComponent {
  private readonly focusPending = signal(false);
  readonly consoleMode = input(false);
  readonly observedAt = input<string | null>(null);
  readonly maintenance = signal(false);
  readonly consoleLightState = computed(
    () =>
      this.operation() ??
      (this.pending()
        ? 'uncertain'
        : this.status()?.enabled === true
          ? 'enabled'
          : this.status()?.enabled === false
            ? 'disabled'
            : 'unknown')
  );
  readonly copyingPrompt = signal(false);
  private readonly consolePromptField =
    viewChild<ElementRef<HTMLTextAreaElement>>('consolePromptField');
  private readonly copiedConsolePrompt = signal<{
    text: string;
    state: 'copied' | 'failed';
  } | null>(null);
  readonly promptCopyMessage = computed(() => {
    const copy = this.copiedConsolePrompt();
    return copy?.text === this.developerPrompt()
      ? this.t('summary.prompt.' + copy.state)
      : '';
  });
  private readonly maintenancePanel =
    viewChild<ElementRef<HTMLElement>>('maintenancePanel');
  readonly consoleView = computed(() =>
    this.maintenance()
      ? 'maintenance'
      : this.pending() ||
          this.error() ||
          ['rejected', 'uncertain'].includes(
            this.attemptReport()?.outcome ?? ''
          )
        ? 'recovery'
        : 'command'
  );
  readonly consoleFeedback = computed(() => {
    if (this.pending()) return this.t('uncertain');
    const report = this.attemptReport();
    if (report?.outcome === 'rejected')
      return this.t('report.reasons.' + report.reason);
    if (this.error()) return this.t('console.observationUnavailable');
    return '';
  });
  et(key: string): string {
    return this.i18n.t('admin.engineRoom.cockpit.' + key);
  }
  private maintenanceOpener: HTMLElement | null = null;
  openMaintenance(): void {
    this.maintenanceOpener = this.document.activeElement as HTMLElement | null;
    this.maintenance.set(true);
    setTimeout(() => {
      const el = this.maintenancePanel()?.nativeElement;
      el?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      el?.focus({ preventScroll: true });
    });
  }
  closeMaintenance(): void {
    this.maintenance.set(false);
    if (this.active() && this.maintenanceOpener?.isConnected)
      this.maintenanceOpener.focus({ preventScroll: true });
  }
  async copyConsolePrompt(): Promise<void> {
    if (this.copyingPrompt()) return;
    const text = this.developerPrompt();
    this.copyingPrompt.set(true);
    try {
      await this.document.defaultView!.navigator.clipboard.writeText(text);
      this.copiedConsolePrompt.set({ text, state: 'copied' });
    } catch {
      this.copiedConsolePrompt.set({ text, state: 'failed' });
      const field = this.consolePromptField()?.nativeElement;
      const details = field?.closest('details');
      if (details) details.open = true;
      field?.focus({ preventScroll: true });
      field?.select();
    } finally {
      this.copyingPrompt.set(false);
    }
  }
  readonly active = input(true);
  readonly refreshAnchor = input('');
  readonly soundEnabled = signal(false);
  readonly soundBusy = signal(false);
  readonly soundUnavailable = signal(false);
  private readonly sound = new TurbineSound();
  private readonly document = inject(DOCUMENT);
  private soundGeneration = 0;
  private soundRequest: {
    id: string;
    enabled: boolean;
    acknowledged: boolean;
  } | null = null;
  private readonly admin = inject(FundingAdminService);
  private readonly i18n = inject(FundingI18nService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toggle = viewChild<ElementRef<HTMLButtonElement>>('toggle');
  private readonly confirm =
    viewChild<ElementRef<HTMLButtonElement>>('confirm');
  private readonly refreshButton =
    viewChild<ElementRef<HTMLButtonElement>>('refreshButton');
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  private readonly attemptSummary =
    viewChild<ElementRef<HTMLElement>>('attemptSummary');
  readonly status = signal<PreflightConnectorControlStatus | null>(null);
  readonly busy = signal(false);
  readonly confirming = signal(false);
  readonly pending = signal<string | null>(null);
  readonly error = signal('');
  readonly attemptReport = signal<{
    enabled: boolean;
    at: string;
    requestId: string;
    reason: string;
    outcome: 'rejected' | 'uncertain' | 'reconciled' | 'confirmed';
  } | null>(null);
  readonly repairKey = computed(() => {
    const report = this.attemptReport();
    return report?.outcome === 'rejected'
      ? report.reason
      : (report?.outcome ?? 'unavailable');
  });
  readonly developerAttention = computed(() => {
    const modules: Record<string, string> = {
      not_configured: 'setup',
      schema_required: 'schema',
      relay_unavailable: 'relay',
      connection_unavailable: 'connection'
    };
    const attention = (this.status()?.blockers ?? []).map(
      (blocker) => modules[blocker] ?? 'unavailable'
    );
    const report = this.attemptReport();
    if (report?.outcome === 'uncertain') attention.push('uncertain');
    else if (report?.outcome === 'rejected' && report.reason !== 'conflict')
      attention.push(report.reason);
    return [...new Set(attention)];
  });
  readonly developerPrompt = computed(() => {
    const report = this.attemptReport();
    if (!report && (this.busy() || (!this.status() && !this.error())))
      return '';
    const keys = this.developerAttention();
    const checks = keys.length
      ? keys
      : [report ? this.repairKey() : this.status() ? 'ready' : 'unavailable'];
    return [
      this.t('summary.prompt.introduction'),
      this.t('summary.prompt.context'),
      ...checks.map((key) => this.t('summary.developer.' + key)),
      ...(report
        ? [
            this.t(report.enabled ? 'summary.activate' : 'summary.suspend'),
            this.t('summary.' + report.outcome)
          ]
        : []),
      this.t('summary.prompt.instructions'),
      this.t('summary.prompt.references'),
      this.t('summary.prompt.expected')
    ].join('\n\n');
  });
  readonly resultSummary = computed(() => {
    const say = (key: string) => this.t('summary.' + key);
    const report = this.attemptReport();
    if (report) {
      return [
        say(report.enabled ? 'activate' : 'suspend'),
        say(report.outcome),
        say('headings.action'),
        say('help.' + this.repairKey()),
        say('headings.developer'),
        say('developer.' + this.repairKey()),
        say('headings.scope'),
        say('scope')
      ].join('\n\n');
    }
    if (this.busy()) return say('loading');
    const status = this.status();
    if (!status)
      return [say('unavailable'), say('developer.unavailable')].join('\n\n');
    const remedies: Record<string, string> = {
      not_configured: 'setup',
      schema_required: 'setup',
      relay_unavailable: 'relay',
      connection_unavailable: 'connection'
    };
    const guidance = [
      ...new Set(
        status.blockers.map((blocker) => remedies[blocker] ?? 'unavailable')
      )
    ];
    return [
      say(status.enabled ? 'enabled' : 'disabled'),
      say('opening'),
      ...(guidance.length
        ? [
            say('headings.missing'),
            ...guidance.map((key) => say('cause.' + key))
          ]
        : []),
      say('headings.action'),
      guidance.includes('setup')
        ? say('setupAction')
        : guidance.length
          ? guidance.map((key) => say('help.' + key)).join('\n\n')
          : say(!status.canChange ? 'help.denied' : 'next'),
      say('headings.developer'),
      say(
        'developer.' +
          (status.blockers[0] === 'schema_required'
            ? 'schema'
            : (guidance[0] ?? (!status.canChange ? 'denied' : 'ready')))
      ),
      say('headings.scope'),
      ...(!status.canChange ? [say('owner')] : []),
      say('scope')
    ].join('\n\n');
  });
  readonly operation = signal<'activating' | 'suspending' | null>(null);
  readonly phase = computed(() => {
    if (this.operation()) return this.operation()!;
    if (this.busy()) return 'loading';
    if (this.pending()) return 'uncertain';
    if (this.confirming()) return 'confirmationRequired';
    const enabled = this.status()?.enabled;
    return enabled === true
      ? 'enabled'
      : enabled === false
        ? 'disabled'
        : 'unknown';
  });
  readonly changed = output<void>();
  private generation = 0;
  private revealPending = false;
  constructor() {
    afterRenderEffect(() => {
      if (this.focusPending() && !this.busy()) {
        this.focusPending.set(false);
        const reveal = this.revealPending;
        this.revealPending = false;
        this.focusControl(reveal);
      }
    });
    const browser = isPlatformBrowser(inject(PLATFORM_ID));
    const hideSound = () => {
      if (this.document.hidden) this.muteSound();
    };
    if (browser) this.document.addEventListener('visibilitychange', hideSound);
    this.destroyRef.onDestroy(() => {
      this.document.removeEventListener('visibilitychange', hideSound);
      this.sound.disable();
    });
    effect(() => {
      if (!this.active()) untracked(() => this.muteSound());
    });
    effect(() => {
      this.admin.sessionGeneration();
      untracked(() => {
        this.generation++;
        this.status.set(null);
        this.busy.set(false);
        this.confirming.set(false);
        this.pending.set(null);
        this.error.set('');
        this.attemptReport.set(null);
        this.operation.set(null);
        this.muteSound();
        this.soundUnavailable.set(false);
        if (browser) void this.refresh();
      });
    });
  }
  t(key: string) {
    return this.i18n.t('admin.engineRoom.cockpit.connectorControl.' + key);
  }
  reportDate(at: string): string {
    if (!Number.isFinite(Date.parse(at))) return this.t('unknown');
    return new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      dateStyle: 'medium',
      timeStyle: 'medium'
    }).format(new Date(at));
  }
  private reportReason(error: unknown): string {
    if (!(error instanceof AdminDashboardRequestError)) return 'unavailable';
    if (error.message.includes('CONNECTION_UNAVAILABLE')) return 'connection';
    if (error.message.includes('AUDIT_UNAVAILABLE')) return 'audit';
    if (error.message.includes('NOT_CONFIGURED')) return 'setup';
    if (error.message.includes('RELAY_UNAVAILABLE')) return 'relay';
    if (error.status === 409) return 'conflict';
    if (error.status === 403) return 'denied';
    if ([400, 415].includes(error.status)) return 'invalid';
    return 'unavailable';
  }
  private muteSound(): void {
    this.soundGeneration++;
    this.soundEnabled.set(false);
    this.soundBusy.set(false);
    this.soundRequest = null;
    this.sound.disable();
  }
  async toggleSound(): Promise<void> {
    if (this.soundEnabled()) {
      this.muteSound();
      return;
    }
    if (this.soundBusy() || !this.active()) return;
    const generation = this.generation;
    const soundGeneration = ++this.soundGeneration;
    this.soundBusy.set(true);
    const enabled = await this.sound.enable();
    if (
      this.destroyRef.destroyed ||
      generation !== this.generation ||
      soundGeneration !== this.soundGeneration
    )
      return;
    this.soundBusy.set(false);
    this.soundEnabled.set(enabled);
    this.soundUnavailable.set(!enabled);
    if (!enabled) this.sound.disable();
  }
  private confirmSound(current: PreflightConnectorControlStatus): void {
    const request = this.soundRequest;
    if (
      !request?.acknowledged ||
      this.pending() ||
      current.enabled !== request.enabled
    )
      return;
    this.soundRequest = null;
    if (
      this.soundEnabled() &&
      this.active() &&
      !this.document.hidden &&
      !this.sound.play(request.enabled ? 'start' : 'stop')
    ) {
      this.muteSound();
      this.soundUnavailable.set(true);
    }
  }
  focusControl(reveal = false): void {
    if (this.destroyRef.destroyed) return;
    if (this.busy()) {
      this.focusPending.set(true);
      this.revealPending ||= reveal;
      return;
    }
    const button =
      this.toggle()?.nativeElement ?? this.refreshButton()?.nativeElement;
    const target =
      button && !button.disabled ? button : this.panel()?.nativeElement;
    // Explicit navigation must reveal the actual command in the drawer.
    // Refreshes and activation results keep their existing scroll position.
    if (reveal)
      target?.scrollIntoView({
        block: 'center',
        inline: 'nearest',
        behavior: 'instant'
      });
    target?.focus({ preventScroll: true });
  }
  begin() {
    this.confirming.set(true);
    setTimeout(() => {
      const button = this.confirm()?.nativeElement;
      if (this.consoleMode())
        button?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      button?.focus({ preventScroll: true });
    });
  }
  cancel() {
    this.confirming.set(false);
    setTimeout(() =>
      this.toggle()?.nativeElement.focus({ preventScroll: true })
    );
  }
  async refresh(clearError = true) {
    if (this.busy()) return;
    const generation = this.generation;
    this.busy.set(true);
    this.confirming.set(false);
    try {
      const result = await this.admin.preflightConnector(
        undefined,
        this.pending() ?? undefined
      );
      if (this.destroyRef.destroyed || generation !== this.generation) return;
      if (!('enabled' in result)) throw new Error();
      this.status.set(result);
      if (clearError) this.error.set('');
      if (result.receipt?.requestId === this.pending()) {
        this.attemptReport.update((report) =>
          report && report.requestId === result.receipt?.requestId
            ? { ...report, outcome: 'reconciled' }
            : report
        );
        if (this.soundRequest?.id === result.receipt.requestId)
          this.soundRequest.acknowledged = true;
        this.pending.set(null);
        this.error.set('');
        this.changed.emit();
      }
      this.confirmSound(result);
    } catch {
      if (!this.destroyRef.destroyed && generation === this.generation) {
        this.status.set(null);
        this.error.set('unavailable');
      }
    } finally {
      if (!this.destroyRef.destroyed && generation === this.generation)
        this.busy.set(false);
    }
  }
  async change() {
    const current = this.status();
    if (
      !this.confirming() ||
      this.busy() ||
      this.pending() ||
      !current?.canChange ||
      !current.target ||
      (!current.enabled && current.blockers.length)
    )
      return;
    const generation = this.generation;
    const requestId = crypto.randomUUID();
    const attemptedAt = new Date().toISOString();
    // Keep the drawer position even if removing confirmation briefly shrinks it.
    const scrollPositions: { element: HTMLElement; top: number }[] = [];
    for (
      let element = this.panel()?.nativeElement.parentElement;
      element;
      element = element.parentElement
    ) {
      scrollPositions.push({ element, top: element.scrollTop });
    }
    this.attemptReport.set(null);
    this.soundRequest = this.soundEnabled()
      ? { id: requestId, enabled: !current.enabled, acknowledged: false }
      : null;
    this.pending.set(requestId);
    this.operation.set(current.enabled ? 'suspending' : 'activating');
    this.busy.set(true);
    this.confirming.set(false);
    this.error.set('');
    try {
      const result = await this.admin.preflightConnector({
        requestId,
        target: current.target,
        expectedVersion: current.version,
        enabled: !current.enabled,
        confirmation: current.enabled
          ? 'SUSPEND_PREFLIGHT_CONNECTOR'
          : 'ACTIVATE_PREFLIGHT_CONNECTOR'
      });
      if (this.destroyRef.destroyed || generation !== this.generation) return;
      if (result.receipt?.requestId !== requestId) throw new Error();
      if (this.soundRequest?.id === requestId)
        this.soundRequest.acknowledged = true;
      this.pending.set(null);
      this.attemptReport.set({
        enabled: !current.enabled,
        at: attemptedAt,
        requestId,
        reason: 'confirmed',
        outcome: 'confirmed'
      });
      this.changed.emit();
    } catch (error) {
      if (!this.destroyRef.destroyed && generation === this.generation) {
        if (
          error instanceof AdminDashboardRequestError &&
          ([400, 403, 409, 415].includes(error.status) ||
            /PREFLIGHT_CONTROL_(CONNECTION_UNAVAILABLE|AUDIT_UNAVAILABLE|NOT_CONFIGURED)/.test(
              error.message
            ))
        )
          this.pending.set(null);
        if (!this.pending()) this.soundRequest = null;
        this.attemptReport.set({
          enabled: !current.enabled,
          at: attemptedAt,
          requestId,
          reason: this.reportReason(error),
          outcome: this.pending() ? 'uncertain' : 'rejected'
        });
        this.error.set(
          error instanceof AdminDashboardRequestError &&
            error.message.includes('CONNECTION_UNAVAILABLE')
            ? 'connection'
            : error instanceof AdminDashboardRequestError &&
                error.status === 409
              ? 'conflict'
              : 'unavailable'
        );
      }
    } finally {
      if (!this.destroyRef.destroyed && generation === this.generation) {
        this.busy.set(false);
        await this.refresh(false);
        if (this.destroyRef.destroyed || generation !== this.generation) return;
        this.operation.set(null);
        setTimeout(() => {
          if (this.destroyRef.destroyed || !this.active()) return;
          const summary = this.attemptSummary()?.nativeElement;
          if (summary) {
            summary.focus({ preventScroll: true });
          } else
            (this.toggle() ?? this.refreshButton())?.nativeElement.focus({
              preventScroll: true
            });
          for (const { element, top } of scrollPositions)
            element.scrollTop = top;
        });
      }
    }
  }
}
