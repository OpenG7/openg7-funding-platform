import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  TemplateRef,
  afterNextRender,
  afterRenderEffect,
  computed,
  inject,
  signal,
  viewChild
} from '@angular/core';
import type { ContributionType } from '@openg7/funding-core';

import { AdminSandboxService } from '../../services/admin-sandbox.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';
import { EngineMotorComponent } from '../admin-ui/engine-motor.component.js';
import { SponsorshipOfferSummaryComponent } from '../sponsorship-offer-summary/sponsorship-offer-summary.component.js';

import {
  randomSimulationConfiguration,
  simulationResourceOptions
} from './engine-simulation-configuration.js';

/** Funding admin organism: configure a synthetic resource; all effects stay in the existing sandbox service. */
@Component({
  selector: 'openg7-engine-simulation-configuration',
  standalone: true,
  imports: [
    AdminIconComponent,
    EngineMotorComponent,
    SponsorshipOfferSummaryComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './engine-simulation-configuration.component.html',
  styleUrls: [
    '../admin-ui/admin-controls.css',
    './engine-simulation-configuration.component.css'
  ]
})
export class EngineSimulationConfigurationComponent {
  readonly sandbox = inject(AdminSandboxService);
  private readonly i18n = inject(FundingI18nService);
  private readonly document = inject(DOCUMENT);
  private readonly focusAfterRead = signal<HTMLElement | null>(null);
  readonly launch = viewChild<TemplateRef<unknown>>('launch');
  readonly options = simulationResourceOptions;
  readonly randomized = signal(false);
  readonly locked = computed(
    () =>
      this.sandbox.busy() ||
      this.sandbox.preparing() ||
      !!this.sandbox.pending()
  );
  readonly consentOptions = computed(
    () =>
      this.options.find((option) => option.kind === this.sandbox.kind())
        ?.consents ?? []
  );
  private noticeTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    afterNextRender(() => {
      if (!this.sandbox.pending())
        void this.sandbox.choose(this.sandbox.kind(), this.sandbox.amount());
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.noticeTimer));
    afterRenderEffect(() => {
      const target = this.focusAfterRead();
      if (this.locked() || !target) return;
      if (
        this.document.activeElement === this.document.body &&
        target.isConnected &&
        !target.matches(':disabled')
      )
        target.focus({ preventScroll: true });
      this.focusAfterRead.set(null);
    });
  }
  choose(kind: ContributionType, amount?: number): void {
    if (this.locked()) return;
    this.focusAfterRead.set(this.document.activeElement as HTMLElement | null);
    this.randomized.set(false);
    void this.sandbox.choose(kind, amount);
  }
  consent(event: Event): void {
    if (this.locked()) return;
    this.sandbox.publicConsent.set((event.target as HTMLInputElement).checked);
    this.sandbox.accepted.set(false);
    this.randomized.set(false);
  }
  accept(event: Event): void {
    this.sandbox.accepted.set((event.target as HTMLInputElement).checked);
  }
  async randomize(): Promise<void> {
    if (this.locked()) return;
    this.focusAfterRead.set(this.document.activeElement as HTMLElement | null);
    const selected = randomSimulationConfiguration(
      this.options,
      {
        kind: this.sandbox.kind(),
        amount: this.sandbox.amount(),
        publicConsent: this.sandbox.publicConsent()
      },
      Math.random()
    );
    this.sandbox.accepted.set(false);
    if (!selected) return;
    this.sandbox.publicConsent.set(selected.publicConsent);
    await this.sandbox.choose(selected.kind, selected.amount);
    this.randomized.set(true);
    clearTimeout(this.noticeTimer);
    this.noticeTimer = setTimeout(() => this.randomized.set(false), 2500);
  }
  amount(value: number): string {
    return new Intl.NumberFormat(this.i18n.currentLanguage(), {
      style: 'currency',
      currency: 'CAD',
      currencyDisplay: 'code',
      minimumFractionDigits: 0
    }).format(value);
  }
  charterText(): string {
    const text = this.sandbox.charter()?.text;
    return text ? text[this.i18n.currentLanguage() === 'en' ? 'en' : 'fr'] : '';
  }
  t(key: string): string {
    return this.i18n.t(
      'admin.engineRoom.cockpit.simulation.configuration.' + key
    );
  }
  st(key: string): string {
    return this.i18n.t('admin.controller.simulator.' + key);
  }
}
