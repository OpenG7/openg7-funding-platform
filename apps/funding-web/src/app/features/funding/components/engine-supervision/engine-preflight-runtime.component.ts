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
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';
import {
  AdminStatusLightComponent,
  type AdminStatusLightTone
} from '../admin-ui/admin-status-light.component.js';

/** Operational control, separate from editorial preparation and publication. */
@Component({
  selector: 'openg7-engine-preflight-runtime',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AdminIconComponent, AdminStatusLightComponent],
  templateUrl: './engine-preflight-runtime.component.html',
  styleUrl: './engine-preflight-runtime.component.css'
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
  readonly notConfigured = signal(false);
  readonly startDeclined = signal(false);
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
        this.notConfigured.set(false);
        this.startDeclined.set(false);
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
  healthTone(current: PreflightRuntimeStatus): AdminStatusLightTone {
    return current.state === 'running'
      ? 'ready'
      : current.state === 'stopped'
        ? 'configured'
        : 'unknown';
  }
  operationTone(state: string): AdminStatusLightTone {
    return state === 'starting'
      ? 'running'
      : state === 'failed'
        ? 'error'
        : state === 'uncertain'
          ? 'attention'
          : 'configured';
  }
  date(value: string): string {
    const time = Date.parse(value);
    return Number.isFinite(time)
      ? new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
          dateStyle: 'medium',
          timeStyle: 'short'
        }).format(time)
      : this.t('dateUnknown');
  }
  zone(value: string): string {
    const time = Date.parse(value);
    return Number.isFinite(time)
      ? (new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
          timeZoneName: 'shortOffset'
        })
          .formatToParts(time)
          .find((part) => part.type === 'timeZoneName')?.value ?? '')
      : '';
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
      this.notConfigured.set(false);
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
        this.notConfigured.set(
          error instanceof AdminDashboardRequestError &&
            error.status === 503 &&
            error.code === 'PREFLIGHT_RUNTIME_NOT_CONFIGURED'
        );
        if (
          !this.notConfigured() &&
          (!(error instanceof AdminDashboardRequestError) ||
            ![401, 403].includes(error.status))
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
    this.startDeclined.set(false);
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
    } catch (error) {
      if (this.destroyRef.destroyed || generation !== this.generation) return;
      // Only explicit refusals before dispatch release this request. A lost
      // response must still be reconciled using the original request id.
      if (
        error instanceof AdminDashboardRequestError &&
        [
          'PREFLIGHT_RUNTIME_AUDIT_UNAVAILABLE',
          'PREFLIGHT_RUNTIME_NOT_CONFIGURED',
          'PREFLIGHT_RUNTIME_TARGET_CHANGED',
          'PREFLIGHT_RUNTIME_CHECK_UNAVAILABLE',
          'INVALID_RUNTIME_REQUEST',
          'OWNER_REQUIRED',
          'ORIGIN_FORBIDDEN'
        ].includes(error.code ?? '')
      ) {
        this.pendingId.set(null);
        this.startDeclined.set(true);
      }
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
