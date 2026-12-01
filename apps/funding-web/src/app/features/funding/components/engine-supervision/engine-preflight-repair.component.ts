import {
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
  inject,
  signal
} from '@angular/core';
import type {
  PreflightRepairCapability,
  PreflightRepairPreparation
} from '@openg7/funding-core';

import { FundingAdminService } from '../../services/funding-admin.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminDashboardRequestError } from '../../services/funding-admin-session.js';

/** Prepares evidence in Preflight; human execution authorization belongs to its console. */
@Component({
  selector: 'openg7-engine-preflight-repair',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (capability()?.available) {
      <section data-og7="preflight-repair-preparation">
        <h4>{{ t('title') }}</h4>
        <p>{{ t('scope') }}</p>
        @if (prepared(); as result) {
          <p role="status" data-og7="preflight-repair-result">
            {{ t('prepared') }}
          </p>
          <p>
            <code>{{ result.caseId }}</code> · {{ result.state }}
          </p>
          @if (safeConsoleUrl(result.consoleUrl); as url) {
            <a [href]="url" target="_blank" rel="noopener noreferrer">{{
              t('open')
            }}</a>
          }
        } @else if (pending()) {
          <p role="status">{{ t('uncertain') }}</p>
          <button
            type="button"
            [disabled]="busy()"
            data-og7="preflight-repair-reconcile"
            (click)="reconcile()"
          >
            {{ t('reconcile') }}
          </button>
        } @else if (capability()?.canPrepare) {
          @if (!confirming()) {
            <button
              type="button"
              data-og7="preflight-repair-prepare"
              [disabled]="busy()"
              (click)="confirming.set(true)"
            >
              {{ t('prepare') }}
            </button>
          } @else {
            <div role="group" [attr.aria-label]="t('confirmation')">
              <p>{{ t('confirmation') }}</p>
              <button
                type="button"
                data-og7="preflight-repair-confirm"
                [disabled]="busy()"
                (click)="prepare()"
              >
                {{ t('confirm') }}
              </button>
              <button
                type="button"
                [disabled]="busy()"
                (click)="confirming.set(false)"
              >
                {{ t('cancel') }}
              </button>
            </div>
          }
        } @else {
          <p>{{ t('owner') }}</p>
        }
        @if (error()) {
          <p role="alert">{{ t('error') }}</p>
        }
      </section>
    }
  `,
  styles: [
    `
      section {
        margin-top: 1rem;
        padding: 1rem;
        border: 1px solid #618b9e;
        border-radius: 0.5rem;
        background: #102b3a;
        color: #e2edf5;
      }
      h4 {
        margin: 0;
        color: #ffe2a3;
      }
      p {
        line-height: 1.6;
      }
      button {
        padding: 0.6rem;
        margin: 0.3rem;
        border: 1px solid #8bb5ca;
        border-radius: 0.3rem;
        background: #173746;
        color: #fff;
        cursor: pointer;
      }
      button:focus-visible,
      a:focus-visible {
        outline: 2px solid #ffd27a;
        outline-offset: 3px;
      }
      a {
        color: #87e6ff;
        text-decoration: underline;
      }
      code {
        overflow-wrap: anywhere;
      }
    `
  ]
})
export class EnginePreflightRepairComponent {
  private readonly admin = inject(FundingAdminService);
  private readonly i18n = inject(FundingI18nService);
  readonly capability = signal<PreflightRepairCapability | null>(null);
  readonly prepared = signal<PreflightRepairPreparation | null>(null);
  readonly pending = signal<string | null>(null);
  readonly busy = signal(false);
  readonly error = signal(false);
  readonly confirming = signal(false);
  readonly t = (key: string) =>
    this.i18n.t(
      'admin.engineRoom.cockpit.connectorControl.summary.repair.' + key
    );
  constructor() {
    afterNextRender(() => void this.load());
  }
  private async load(): Promise<void> {
    try {
      const value = await this.admin.preflightRepair();
      if ('available' in value) this.capability.set(value);
    } catch {
      /* An optional disabled or older server does not hide the diagnostic. */
    }
  }
  safeConsoleUrl(value: string | null): string | null {
    if (!value) return null;
    try {
      const url = new URL(value);
      return url.protocol === 'https:' &&
        !url.username &&
        !url.password &&
        url.hash === '#repairs'
        ? url.href
        : null;
    } catch {
      return null;
    }
  }
  async prepare(): Promise<void> {
    if (
      !this.confirming() ||
      this.busy() ||
      this.pending() ||
      !this.capability()?.canPrepare
    )
      return;
    const requestId = crypto.randomUUID();
    this.pending.set(requestId);
    this.confirming.set(false);
    this.busy.set(true);
    this.error.set(false);
    try {
      const value = await this.admin.preflightRepair({
        requestId,
        confirmation: 'PREPARE_REPAIR_DIAGNOSIS'
      });
      if (!('caseId' in value)) throw new Error();
      this.prepared.set(value);
      this.pending.set(null);
    } catch (error) {
      if (
        error instanceof AdminDashboardRequestError &&
        ([400, 403, 409, 415].includes(error.status) ||
          [
            'PREFLIGHT_REPAIR_UNAVAILABLE',
            'PREFLIGHT_REPAIR_AUDIT_UNAVAILABLE'
          ].includes(error.message))
      )
        this.pending.set(null);
      this.error.set(true);
    } finally {
      this.busy.set(false);
    }
  }
  async reconcile(): Promise<void> {
    const id = this.pending();
    if (!id || this.busy()) return;
    this.busy.set(true);
    this.error.set(false);
    try {
      const value = await this.admin.preflightRepair(undefined, id);
      if (!('caseId' in value)) throw new Error();
      this.prepared.set(value);
      this.pending.set(null);
    } catch {
      this.error.set(true);
    } finally {
      this.busy.set(false);
    }
  }
}
