import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  effect,
  inject,
  output,
  signal,
  untracked,
  viewChild
} from '@angular/core';
import type { PreflightConnectorControlStatus } from '@openg7/funding-core';

import { FundingAdminService } from '../../services/funding-admin.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminDashboardRequestError } from '../../services/funding-admin-session.js';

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
      <p role="status" data-og7="connector-control-status">
        {{
          t(
            busy()
              ? 'loading'
              : status() && status()!.enabled !== null
                ? status()!.enabled
                  ? 'enabled'
                  : 'disabled'
                : 'unknown'
          )
        }}
      </p>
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
              (keydown.escape)="cancel()"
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
  private readonly admin = inject(FundingAdminService);
  private readonly i18n = inject(FundingI18nService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toggle = viewChild<ElementRef<HTMLButtonElement>>('toggle');
  private readonly confirm =
    viewChild<ElementRef<HTMLButtonElement>>('confirm');
  private readonly refreshButton =
    viewChild<ElementRef<HTMLButtonElement>>('refreshButton');
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  readonly status = signal<PreflightConnectorControlStatus | null>(null);
  readonly busy = signal(false);
  readonly confirming = signal(false);
  readonly pending = signal<string | null>(null);
  readonly error = signal('');
  readonly changed = output<void>();
  private generation = 0;
  constructor() {
    const browser = isPlatformBrowser(inject(PLATFORM_ID));
    effect(() => {
      this.admin.sessionGeneration();
      untracked(() => {
        this.generation++;
        this.status.set(null);
        this.busy.set(false);
        this.confirming.set(false);
        this.pending.set(null);
        this.error.set('');
        if (browser) void this.refresh();
      });
    });
  }
  t(key: string) {
    return this.i18n.t('admin.engineRoom.cockpit.connectorControl.' + key);
  }
  focusControl(): void {
    if (this.destroyRef.destroyed) return;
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
        this.pending.set(null);
        this.error.set('');
        this.changed.emit();
      }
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
    this.pending.set(requestId);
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
        setTimeout(() =>
          (this.toggle() ?? this.refreshButton())?.nativeElement.focus()
        );
      }
    }
  }
}
