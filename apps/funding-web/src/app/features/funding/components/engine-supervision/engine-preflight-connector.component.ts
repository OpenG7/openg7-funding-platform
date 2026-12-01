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

import { TurbineSound } from './turbine-sound.js';

/** Owner control of private preparation; separate from service startup and publication. */
@Component({
  selector: 'openg7-engine-preflight-connector',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      #panel
      tabindex="-1"
      data-og7="preflight-connector-control"
      [attr.aria-busy]="busy()"
    >
      <h3>{{ t('title') }}</h3>
      <p>{{ t('description') }}</p>
      <button
        type="button"
        data-og7="connector-sound-toggle"
        [attr.aria-pressed]="soundEnabled()"
        [disabled]="soundBusy()"
        (click)="toggleSound()"
      >
        {{ t(soundEnabled() ? 'soundOff' : 'soundOn') }}
      </button>
      <p class="status-scope">{{ t('soundScope') }}</p>
      @if (soundUnavailable()) {
        <p role="status">{{ t('soundUnavailable') }}</p>
      }
      <div
        class="connector-status"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-og7="connector-control-status"
        [attr.data-state]="phase()"
      >
        <span
          class="connector-lamp"
          aria-hidden="true"
          data-og7="connector-control-light"
          [attr.data-state]="phase()"
        ></span>
        <strong>{{
          t(phase() === 'uncertain' ? 'uncertainStatus' : phase())
        }}</strong>
      </div>
      @if (phase() === 'enabled') {
        <p class="status-scope">{{ t('activationScope') }}</p>
      }
      @if (status(); as current) {
        @for (blocker of current.blockers; track blocker) {
          <p>{{ t('blockers.' + blocker) }}</p>
        }
        @if (!current.canChange) {
          <p>{{ t('ownerOrSetup') }}</p>
        }
        @if (
          current.canChange &&
          (current.enabled || !current.blockers.length) &&
          !pending()
        ) {
          @if (!confirming()) {
            <button
              #toggle
              type="button"
              data-og7="connector-toggle"
              [disabled]="busy()"
              (click)="begin()"
            >
              {{ t(current.enabled ? 'suspend' : 'activate') }}
            </button>
          } @else {
            <div
              role="group"
              [attr.aria-label]="t('confirmation')"
              (keydown.escape)="
                cancel(); $event.preventDefault(); $event.stopPropagation()
              "
            >
              <p>{{ t(current.enabled ? 'suspendHelp' : 'activateHelp') }}</p>
              <button
                #confirm
                type="button"
                data-og7="connector-confirm"
                [disabled]="busy()"
                (click)="change()"
              >
                {{ t('confirm') }}
              </button>
              <button type="button" [disabled]="busy()" (click)="cancel()">
                {{ t('cancel') }}
              </button>
            </div>
          }
        }
      }
      @if (error()) {
        <p role="alert" data-og7="connector-control-error">
          {{ t('errors.' + error()) }}
        </p>
      }
      @if (attemptReport(); as report) {
        <section
          #attemptSummary
          tabindex="-1"
          class="attempt-report"
          data-og7="connector-attempt-report"
          [attr.data-outcome]="report.outcome"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          <h4>{{ t('report.title') }}</h4>
          <strong>{{ t('report.' + report.outcome) }}</strong>
          <dl>
            <div>
              <dt>{{ t('report.action') }}</dt>
              <dd>{{ t(report.enabled ? 'activate' : 'suspend') }}</dd>
            </div>
            <div>
              <dt>{{ t('report.at') }}</dt>
              <dd>
                <time [attr.datetime]="report.at">{{
                  reportDate(report.at)
                }}</time>
              </dd>
            </div>
            <div>
              <dt>{{ t('report.reason') }}</dt>
              <dd>{{ t('report.reasons.' + report.reason) }}</dd>
            </div>
            <div>
              <dt>{{ t('report.state') }}</dt>
              <dd>
                {{
                  t(
                    status()?.enabled === true
                      ? 'enabled'
                      : status()?.enabled === false
                        ? 'disabled'
                        : 'unknown'
                  )
                }}
              </dd>
            </div>
            <div>
              <dt>{{ t('report.reference') }}</dt>
              <dd>
                <code>{{ report.requestId }}</code>
              </dd>
            </div>
          </dl>
          <div data-og7="connector-repair-plan">
            <h5>{{ t('report.repairTitle') }}</h5>
            <p>{{ t('report.guidance.' + repairKey() + '.repair') }}</p>
            <h5>{{ t('report.directionTitle') }}</h5>
            <p>{{ t('report.guidance.' + repairKey() + '.direction') }}</p>
            <h5>{{ t('report.verifyTitle') }}</h5>
            <p>{{ t('report.guidance.' + repairKey() + '.verify') }}</p>
            <button
              type="button"
              data-og7="connector-report-refresh"
              [disabled]="busy()"
              (click)="refresh()"
            >
              {{ t('refresh') }}
            </button>
          </div>
          <p class="status-scope">{{ t('report.scope') }}</p>
        </section>
      }
      @if (pending()) {
        <p role="status">{{ t('uncertain') }}</p>
      }
      <button
        type="button"
        #refreshButton
        data-og7="connector-refresh"
        [disabled]="busy()"
        (click)="refresh()"
      >
        {{ t('refresh') }}
      </button>
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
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
  readonly active = input(true);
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
    outcome: 'rejected' | 'uncertain' | 'reconciled';
  } | null>(null);
  readonly repairKey = computed(() => {
    const report = this.attemptReport();
    return report?.outcome === 'rejected'
      ? report.reason
      : (report?.outcome ?? 'unavailable');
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
  constructor() {
    afterRenderEffect(() => {
      if (this.focusPending() && !this.busy()) {
        this.focusPending.set(false);
        this.focusControl();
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
  focusControl(): void {
    if (this.destroyRef.destroyed) return;
    if (this.busy()) {
      this.focusPending.set(true);
      return;
    }
    const button =
      this.toggle()?.nativeElement ?? this.refreshButton()?.nativeElement;
    const target =
      button && !button.disabled ? button : this.panel()?.nativeElement;
    target?.scrollIntoView({ block: 'center', behavior: 'instant' });
    target?.focus({ preventScroll: true });
  }
  begin() {
    this.confirming.set(true);
    setTimeout(() => this.confirm()?.nativeElement.focus());
  }
  cancel() {
    this.confirming.set(false);
    setTimeout(() => this.toggle()?.nativeElement.focus());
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
            summary.scrollIntoView({ block: 'start', behavior: 'instant' });
            summary.focus({ preventScroll: true });
          } else (this.toggle() ?? this.refreshButton())?.nativeElement.focus();
        });
      }
    }
  }
}
