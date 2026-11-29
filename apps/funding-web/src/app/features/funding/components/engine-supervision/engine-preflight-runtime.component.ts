import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  PLATFORM_ID,
  afterNextRender,
  effect,
  inject,
  output,
  signal,
  untracked,
  viewChild
} from '@angular/core';
import type { PreflightRuntimeStatus } from '@openg7/funding-core';

import { FundingAdminService } from '../../services/funding-admin.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminDashboardRequestError } from '../../services/funding-admin-session.js';

/** Operational control, separate from editorial preparation and publication. */
@Component({
  selector: 'openg7-engine-preflight-runtime',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section data-og7="preflight-runtime" [attr.aria-busy]="busy()">
      <h3>{{ t('title') }}</h3>
      @if (status(); as current) {
        <p>{{ t(current.environment) }} · {{ t(current.target) }}</p>
        <p role="status">{{ t(current.state) }}</p>
        <p>
          {{ t('observedAt') }}
          <time [attr.datetime]="current.observedAt">{{
            current.observedAt
          }}</time>
        </p>
        @if (current.operation; as operation) {
          <p role="status">{{ t(operation.state) }}</p>
          <small>{{ t('reference') }} {{ operation.requestId }}</small>
        }
      }
      @if (error()) {
        <p role="alert">{{ t('unavailable') }}</p>
      }
      @if (pendingId() && !status()?.operation) {
        <p role="status">{{ t('uncertain') }}</p>
      }
      <p>{{ t('scope') }}</p>
      <div class="actions">
        <button
          type="button"
          #refreshButton
          (click)="refresh()"
          [disabled]="busy()"
          data-og7="preflight-runtime-refresh"
        >
          {{ t('refresh') }}
        </button>
        @if (canStart()) {
          <button
            type="button"
            #startButton
            (click)="confirming.set(true)"
            [disabled]="busy() || !startable()"
            data-og7="preflight-runtime-start"
          >
            {{ t('start') }}
          </button>
        }
      </div>
      @if (confirming()) {
        <div
          role="group"
          [attr.aria-label]="t('confirmation')"
          (keydown.escape)="cancel()"
        >
          <p>{{ t('confirmation') }}</p>
          <button
            type="button"
            (click)="start()"
            [disabled]="busy()"
            data-og7="preflight-runtime-confirm"
          >
            {{ t('confirm') }}
          </button>
          <button type="button" (click)="cancel()" [disabled]="busy()">
            {{ t('cancel') }}
          </button>
        </div>
      }
    </section>
  `,
  styles: `
    :host {
      display: block;
    }
    :host([hidden]) {
      display: none;
    }
    section {
      padding: 1rem;
      border: 1px solid var(--admin-border, #64748b);
      border-radius: 0.75rem;
    }
    .actions {
      display: flex;
      gap: 0.75rem;
      flex-wrap: wrap;
    }
    button {
      padding: 0.5rem 0.75rem;
      border: 1px solid currentColor;
      border-radius: 0.4rem;
    }
    button:focus-visible {
      outline: 3px solid #38bdf8;
      outline-offset: 3px;
    }
    button:disabled {
      opacity: 0.5;
    }
    small {
      overflow-wrap: anywhere;
    }
  `
})
export class EnginePreflightRuntimeComponent {
  private readonly admin = inject(FundingAdminService);
  private readonly i18n = inject(FundingI18nService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly refreshButton =
    viewChild<ElementRef<HTMLButtonElement>>('refreshButton');
  private readonly startButton =
    viewChild<ElementRef<HTMLButtonElement>>('startButton');
  readonly status = signal<PreflightRuntimeStatus | null>(null);
  readonly observed = output<PreflightRuntimeStatus | null>();
  readonly busy = signal(false);
  readonly error = signal(false);
  readonly confirming = signal(false);
  readonly pendingId = signal<string | null>(null);
  private timer?: ReturnType<typeof setTimeout>;
  private polls = 0;
  private generation = 0;
  constructor() {
    this.destroyRef.onDestroy(() => {
      this.generation++;
      clearTimeout(this.timer);
      this.observed.emit(null);
    });
    const browser = isPlatformBrowser(inject(PLATFORM_ID));
    effect(() => {
      this.admin.sessionGeneration();
      untracked(() => {
        this.generation++;
        clearTimeout(this.timer);
        this.status.set(null);
        this.observed.emit(null);
        this.pendingId.set(null);
        this.confirming.set(false);
        this.busy.set(false);
        this.polls = 0;
        if (browser) void this.refresh();
      });
    });
  }
  t(key: string): string {
    return this.i18n.t('admin.engineRoom.cockpit.runtime.' + key);
  }
  canStart(): boolean {
    return !this.admin.identity() || this.admin.identity()?.role === 'owner';
  }
  startable(): boolean {
    const current = this.status();
    return (
      !this.error() &&
      current?.state === 'stopped' &&
      !this.pendingId() &&
      !['starting', 'uncertain'].includes(current.operation?.state ?? '')
    );
  }
  async refresh(): Promise<void> {
    if (this.busy()) return;
    const generation = this.generation;
    clearTimeout(this.timer);
    this.confirming.set(false);
    this.busy.set(true);
    try {
      const current = await this.admin.preflightRuntime(
        undefined,
        this.pendingId() ?? undefined
      );
      if (this.destroyRef.destroyed || generation !== this.generation) return;
      this.status.set(current);
      this.observed.emit(current);
      this.error.set(false);
      if (
        current.operation?.state === 'succeeded' ||
        current.operation?.state === 'failed'
      )
        this.pendingId.set(null);
      if (current.operation?.state === 'starting' && this.polls++ < 40)
        this.timer = setTimeout(() => void this.refresh(), 4000);
      else if (current.operation?.state !== 'starting')
        this.timer = setTimeout(() => void this.refresh(), 15000);
    } catch (error) {
      if (!this.destroyRef.destroyed && generation === this.generation) {
        this.status.set(null);
        this.observed.emit(null);
        this.error.set(true);
        if (
          !(error instanceof AdminDashboardRequestError) ||
          ![401, 403].includes(error.status)
        )
          this.timer = setTimeout(() => void this.refresh(), 15000);
      }
    } finally {
      if (!this.destroyRef.destroyed && generation === this.generation)
        this.busy.set(false);
    }
  }
  async start(): Promise<void> {
    if (!this.startable() || this.busy() || !this.confirming()) return;
    const generation = this.generation;
    const requestId = crypto.randomUUID();
    this.pendingId.set(requestId);
    this.busy.set(true);
    this.confirming.set(false);
    this.polls = 0;
    const current = this.status()!;
    try {
      await this.admin.preflightRuntime({
        requestId,
        confirmation: 'START_PREFLIGHT',
        environment: current.environment,
        target: current.target
      });
    } catch {
      if (!this.destroyRef.destroyed && generation === this.generation)
        this.error.set(true);
    } finally {
      if (!this.destroyRef.destroyed && generation === this.generation) {
        this.busy.set(false);
        await this.refresh();
        if (!this.destroyRef.destroyed && generation === this.generation)
          afterNextRender(() => this.refreshButton()?.nativeElement.focus(), {
            injector: this.injector
          });
      }
    }
  }
  cancel(): void {
    if (this.busy()) return;
    this.confirming.set(false);
    this.startButton()?.nativeElement.focus();
  }
}
