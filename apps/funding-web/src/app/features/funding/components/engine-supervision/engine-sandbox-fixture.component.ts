import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  computed,
  inject,
  signal,
  viewChild
} from '@angular/core';
import type {
  SandboxFixtureReceipt,
  SandboxFixtureRequest
} from '@openg7/funding-core';

import { AdminSandboxService } from '../../services/admin-sandbox.service.js';
import { AdminSandboxFlowService } from '../../services/admin-sandbox-flow.service.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';
import { AdminDashboardRequestError } from '../../services/funding-admin-session.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';

const checkpointKey = 'og7-sandbox-fixture:v1';
interface Checkpoint {
  version: 1;
  actor: string;
  input: SandboxFixtureRequest;
}
const uuid =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

/** Explicit synthetic preparation. A retained request is only reconciled, never automatically resent. */
@Component({
  selector: 'openg7-engine-sandbox-fixture',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: [
    '../admin-ui/admin-controls.css',
    './engine-simulation-lab.component.css'
  ],
  template: `
    <section
      class="simulation-guided-flow"
      data-og7="sandbox-fixture"
      [attr.aria-label]="t('title')"
    >
      <h3>{{ t('title') }}</h3>
      <p>{{ t('scope') }}</p>
      <p
        #status
        tabindex="-1"
        class="simulation-flow-status"
        role="status"
        data-og7="sandbox-fixture-state"
        [attr.data-state]="state()"
      >
        {{ t('states.' + state()) }}
      </p>
      @if (receipt(); as receipt) {
        <p data-og7="sandbox-fixture-result">
          {{ receipt.fields.length }} {{ t('fields') }} ·
          {{ receipt.assets.length }} {{ t('assets') }} · {{ receipt.skipped }}
          {{ t('skipped') }}
        </p>
      }
      @if (version() && !checkpoint()) {
        <label
          ><input
            type="checkbox"
            data-og7="sandbox-fixture-accept"
            [checked]="accepted()"
            [disabled]="busy() || flow.active() || sandbox.trackingFailed()"
            (change)="accept($event)"
          />
          {{ t('confirm') }}</label
        >
        <button
          type="button"
          class="admin-button"
          data-og7="sandbox-fixture-fill"
          [disabled]="!canFill()"
          (click)="fill()"
        >
          {{ t('fill') }}
        </button>
      }
      @if (checkpoint() || state() === 'stale') {
        <button
          type="button"
          class="admin-button"
          data-og7="sandbox-fixture-refresh"
          [disabled]="busy()"
          (click)="read(true)"
        >
          {{ t(state() === 'stale' ? 'refreshTarget' : 'refresh') }}
        </button>
      }
      @if (receipt()) {
        <a
          class="admin-button"
          data-og7="sandbox-fixture-open-media"
          [href]="
            '/admin/fundraiser/sponsors?sponsorshipId=' +
            sandbox.journey()?.contributionId +
            '&tab=media'
          "
          target="_blank"
          rel="noopener noreferrer"
          >{{ t('open') }}</a
        >
      }
      <p>{{ t('summary') }}</p>
      <details>
        <summary>{{ t('details') }}</summary>
        <p>{{ t('limit') }}</p>
      </details>
    </section>
  `
})
export class EngineSandboxFixtureComponent {
  readonly sandbox = inject(AdminSandboxService);
  readonly flow = inject(AdminSandboxFlowService);
  private readonly admin = inject(FundingAdminService);
  private readonly i18n = inject(FundingI18nService);
  private readonly document = inject(DOCUMENT);
  readonly busy = signal(false);
  readonly accepted = signal(false);
  readonly version = signal<string | null>(null);
  readonly receipt = signal<SandboxFixtureReceipt | null>(null);
  readonly checkpoint = signal<Checkpoint | null>(null);
  readonly state = signal<
    | 'checking'
    | 'ready'
    | 'working'
    | 'complete'
    | 'incomplete'
    | 'unknown'
    | 'stale'
    | 'unavailable'
  >('checking');
  readonly canFill = computed(
    () =>
      !!this.version() &&
      this.accepted() &&
      !this.busy() &&
      !this.checkpoint() &&
      !this.flow.active() &&
      !this.flow.busy() &&
      !this.sandbox.trackingFailed() &&
      this.admin.identity()?.role === 'owner'
  );
  readonly commandPending = computed(
    () =>
      this.state() === 'working' ||
      (this.state() === 'unknown' && !!this.checkpoint())
  );
  private destroyed = false;
  private readonly focusResult = signal(false);
  private readonly status = viewChild<ElementRef<HTMLElement>>('status');
  constructor() {
    afterRenderEffect(() => {
      this.state();
      if (!this.focusResult()) return;
      const element = this.status()?.nativeElement;
      const active = this.document.activeElement;
      if (
        element &&
        (active === this.document.body ||
          active?.matches(
            '[data-og7="sandbox-fixture-fill"],[data-og7="sandbox-fixture-refresh"]'
          ))
      )
        element.focus({ preventScroll: true });
      this.focusResult.set(false);
    });
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
    });
    afterNextRender(() => {
      try {
        const saved: unknown = JSON.parse(
          this.document.defaultView?.sessionStorage.getItem(checkpointKey) ??
            'null'
        );
        if (saved && typeof saved === 'object') {
          const value = saved as Checkpoint;
          if (
            value.version === 1 &&
            value.actor === this.admin.identity()?.id &&
            value.input?.contributionId ===
              this.sandbox.journey()?.contributionId &&
            uuid.test(value.input.requestId) &&
            value.input.confirmation === value.input.contributionId &&
            typeof value.input.expectedVersion === 'string'
          )
            this.checkpoint.set(value);
        }
      } catch {
        /* An unreadable checkpoint cannot authorize a command. */
      }
      void this.read();
    });
  }
  private context(): string {
    return JSON.stringify([
      this.admin.sessionGeneration(),
      this.admin.identity()?.id,
      this.admin.identity()?.role,
      this.sandbox.journey()?.contributionId
    ]);
  }
  private current(context: string): boolean {
    return !this.destroyed && context === this.context();
  }
  accept(event: Event): void {
    this.accepted.set((event.target as HTMLInputElement).checked);
  }
  async read(focus = false): Promise<void> {
    const id = this.sandbox.journey()?.contributionId;
    if (!id || this.busy()) return;
    if (focus) this.focusResult.set(true);
    const context = this.context();
    this.busy.set(true);
    this.accepted.set(false);
    try {
      const data = await this.admin.sandboxFixture(
        id,
        this.checkpoint()?.input.requestId
      );
      if (!this.current(context)) return;
      this.version.set(data.canFill ? data.version : null);
      this.receipt.set(data.receipt);
      this.state.set(
        data.receipt
          ? data.receipt.status === 'requested'
            ? 'unknown'
            : data.receipt.status
          : this.checkpoint()
            ? 'unknown'
            : data.canFill
              ? 'ready'
              : 'unavailable'
      );
    } catch {
      if (this.current(context)) {
        this.version.set(null);
        this.receipt.set(null);
        this.state.set(this.checkpoint() ? 'unknown' : 'unavailable');
      }
    } finally {
      if (this.current(context)) this.busy.set(false);
    }
  }
  async fill(): Promise<void> {
    if (!this.canFill()) return;
    this.focusResult.set(true);
    const context = this.context();
    const id = this.sandbox.journey()!.contributionId;
    const checkpoint: Checkpoint = {
      version: 1,
      actor: this.admin.identity()!.id,
      input: {
        contributionId: id,
        requestId: crypto.randomUUID(),
        expectedVersion: this.version()!,
        confirmation: id
      }
    };
    this.busy.set(true);
    this.accepted.set(false);
    try {
      // Persist before the command; a storage failure must cause zero writes.
      this.document.defaultView!.sessionStorage.setItem(
        checkpointKey,
        JSON.stringify(checkpoint)
      );
      this.checkpoint.set(checkpoint);
      this.state.set('working');
      const receipt = await this.admin.fillSandboxFixture(checkpoint.input);
      if (!this.current(context)) return;
      this.receipt.set(receipt);
      this.state.set(
        receipt.status === 'requested' ? 'unknown' : receipt.status
      );
      await this.sandbox.refreshJourney();
    } catch (error) {
      if (this.current(context)) {
        this.receipt.set(null);
        if (
          error instanceof AdminDashboardRequestError &&
          error.code === 'SANDBOX_FIXTURE_VERSION_CONFLICT'
        ) {
          try {
            // This response guarantees a rejection before effects, unlike a missing reply.
            this.document.defaultView!.sessionStorage.removeItem(checkpointKey);
            this.checkpoint.set(null);
            this.version.set(null);
            this.state.set('stale');
            return;
          } catch {
            /* Keep the checkpoint if its removal could not be confirmed. */
          }
        }
        this.state.set(this.checkpoint() ? 'unknown' : 'unavailable');
      }
    } finally {
      if (this.current(context)) this.busy.set(false);
    }
  }
  t(key: string): string {
    return this.i18n.t('admin.engineRoom.cockpit.simulation.fixture.' + key);
  }
}
