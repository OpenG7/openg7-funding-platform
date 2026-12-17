import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  calendarAiObligationState,
  type CalendarAiConfirmRequest,
  type CalendarAiJobView,
  type CalendarAiObservation,
  type SponsorshipPublicationFormat,
  type PublicationWorkshopState
} from '@openg7/funding-core';

import en from '../../../../../assets/i18n/admin-publication-chain.en.json' with { type: 'json' };
import fr from '../../../../../assets/i18n/admin-publication-chain.fr-CA.json' with { type: 'json' };
import { AdminConfirmationService } from '../../services/admin-confirmation.service.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { EngineMotorComponent } from '../admin-ui/engine-motor.component.js';

/** One dossier's assisted handoffs; the native services retain every reservation and authorization. */
@Component({
  selector: 'openg7-admin-publication-chain',
  standalone: true,
  imports: [RouterLink, EngineMotorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section
    class="chain"
    data-og7="publication-chain"
    [attr.aria-busy]="busy()"
  >
    @if (showOverview()) {
      <ol>
        <li>
          <strong>1 · Preflight</strong>
          @if (illustrated()) {
            <openg7-engine-motor
              data-og7="chain-preflight-motor"
              symbol="PF"
              [state]="preflightMotorState()"
            />
          }
          <span>{{ t(prepared() ? 'prepared' : 'preparation') }}</span>
        </li>
        <li>
          <strong>2 · {{ t('calendar') }}</strong>
          @if (illustrated()) {
            <openg7-engine-motor symbol="AI" state="unknown" />
          }
          <span>{{ t('planning') }}</span>
        </li>
        <li>
          <strong>3 · {{ t('publication') }}</strong>
          @if (illustrated()) {
            <openg7-engine-motor symbol="G7" state="unknown" />
          }
          <span>{{ t('authority') }}</span>
        </li>
      </ol>
      <p>{{ t('separate') }}</p>
    }
    @if (autoRead()) {
      <button type="button" data-og7="calendar-refresh" (click)="refresh()">
        {{ t('refresh') }}
      </button>
    }
    @if (!observation()?.available) {
      <p role="status">{{ t('unavailable') }}</p>
    }
    @for (item of rows(); track item.obligationId) {
      <article
        data-og7="calendar-obligation"
        [attr.data-og7-id]="item.obligationId"
      >
        <strong>{{
          item.slot?.feedId ??
            t('obligation') + ' ' + (obligationOrdinal() ?? item.position)
        }}</strong
        ><span>{{ t('states.' + item.state) }}</span>
        @if (item.slot; as slot) {
          @if (slot.publicationFormat) {
            <span>{{ t('formats.' + slot.publicationFormat) }}</span>
          }
          <time [attr.datetime]="slot.reservation?.startsAt ?? slot.startsAt">{{
            date(slot.reservation?.startsAt ?? slot.startsAt, slot.timezone)
          }}</time>
          <p>{{ slot.reason }}</p>
          <small>{{
            t(
              item.job?.simulated === true
                ? 'simulated'
                : item.job?.simulated === false
                  ? 'inference'
                  : 'unobserved'
            )
          }}</small>
          @if (
            allowConfirmation() &&
            item.job?.requiresConfirmation &&
            item.state === 'ready' &&
            item.job?.planDigest &&
            canManage() &&
            (!simulatedOnly() || item.job?.simulated === true)
          ) {
            <button
              type="button"
              data-og7="calendar-confirm"
              [disabled]="busy() || !!pending()"
              (click)="confirm(item.job!, slot)"
            >
              {{ t('confirm') }}
            </button>
          }
        }
        @if (item.job?.errorCode) {
          <p>
            {{
              t(
                item.job?.errorCode === 'preflight_scope_mismatch'
                  ? 'scopeMismatch'
                  : 'blockedHelp'
              )
            }}
          </p>
          <details>
            <summary>{{ t('technicalDetails') }}</summary>
            <p>
              {{ t('reference') }} <code>{{ item.obligationId }}</code>
            </p>
            <code>{{ item.job?.errorCode }}</code>
          </details>
        }
      </article>
    }
    @if (observation()?.partial) {
      <p>{{ t('partial') }}</p>
    }
    @if (error()) {
      <p role="alert">{{ t('failed') }}</p>
    }
    @if (pending()) {
      <p role="status">{{ t('uncertain') }}</p>
      <button
        type="button"
        data-og7="calendar-reconcile"
        [disabled]="busy()"
        (click)="reconcile()"
      >
        {{ t('reconcile') }}
      </button>
    }
    @if (showOverview()) {
      <nav>
        <a
          routerLink="/admin/fundraiser/preflight"
          [queryParams]="{
            view: 'publication',
            workshopSponsorshipId: contributionId(),
            publicationReturn: contributionId()
          }"
          >{{ t('openPreflight') }}</a
        >
        <a
          routerLink="/admin/fundraiser/publications/calendar"
          [queryParams]="{ sponsorshipId: contributionId() }"
          >{{ t('openCalendar') }}</a
        >
        <a
          routerLink="/admin/fundraiser/publications/automation"
          [queryParams]="{ sponsorshipId: contributionId() }"
          >{{ t('openPublications') }}</a
        >
      </nav>
    }
  </section>`,
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
      }
      :host([hidden]) {
        display: none;
      }
      .chain {
        border: 1px solid var(--admin-border, #52778a);
        border-radius: 0.8rem;
        padding: 1rem;
        margin-block: 1rem;
      }
      ol {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 1rem;
        padding: 0;
        list-style: none;
      }
      li,
      article {
        display: grid;
        gap: 0.5rem;
        min-width: 0;
      }
      article {
        margin-block: 1rem;
        padding-block: 1rem;
        border-top: 1px solid var(--admin-border, #52778a);
      }
      p,
      span,
      small {
        line-height: 1.5;
      }
      code,
      strong {
        overflow-wrap: anywhere;
      }
      button,
      a {
        font: inherit;
        min-height: 44px;
        padding: 0.6rem;
      }
      button {
        cursor: pointer;
        justify-self: start;
        border: 1px solid currentColor;
        border-radius: 0.4rem;
        background: transparent;
        color: inherit;
      }
      nav {
        display: flex;
        flex-wrap: wrap;
        gap: 0.7rem;
      }
      a {
        color: inherit;
      }
      :is(button, a):focus-visible {
        outline: 3px solid #c39743;
        outline-offset: 3px;
      }
      @media (max-width: 700px) {
        ol {
          grid-template-columns: minmax(0, 1fr);
        }
      }
    `
  ]
})
export class AdminPublicationChainComponent {
  readonly contributionId = input.required<string>();
  readonly state = input<PublicationWorkshopState | null>(null);
  readonly calendar = input<CalendarAiObservation | null>(null);
  readonly allowConfirmation = input(true);
  readonly simulatedOnly = input(false);
  readonly publicationFormat = input<SponsorshipPublicationFormat | null>(null);
  readonly autoRead = input(false);
  readonly illustrated = input(false);
  readonly showOverview = input(true);
  readonly obligationOrdinal = input<number | null>(null);
  readonly obligationId = input<string | null>(null);
  readonly preflightMotorState =
    input<ReturnType<EngineMotorComponent['state']>>('unknown');
  private readonly local = signal<PublicationWorkshopState | null>(null);
  readonly model = computed(() => this.state() ?? this.local());
  readonly observation = computed(
    () => this.model()?.calendarAi ?? this.calendar()
  );
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private serial = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private started = 0;
  readonly changed = output<PublicationWorkshopState>();
  private readonly admin = inject(FundingAdminService);
  private readonly i18n = inject(FundingI18nService);
  private readonly confirmation = inject(AdminConfirmationService);
  readonly busy = signal(false);
  readonly error = signal(false);
  readonly pending = signal<CalendarAiConfirmRequest | null>(null);
  readonly canManage = computed(() =>
    ['operator', 'owner'].includes(this.admin.identity()?.role ?? '')
  );
  readonly prepared = computed(
    () =>
      !!this.model()?.proposal ||
      !!this.model()?.history.some((p) => p.adoptedAt)
  );
  readonly rows = computed(() => {
    const observation = this.observation();
    const ids = new Set(
      observation?.jobs.flatMap((j) => [
        ...(j.obligationIds ?? []),
        ...j.slots.flatMap((s) => (s.obligationId ? [s.obligationId] : []))
      ]) ?? []
    );
    return [...ids]
      .map((obligationId, index) => ({
        obligationId,
        position: index + 1,
        ...calendarAiObligationState(observation, obligationId)
      }))
      .filter(
        (item) =>
          (!this.obligationId() || item.obligationId === this.obligationId()) &&
          (!this.publicationFormat() ||
            item.slot?.publicationFormat === this.publicationFormat())
      );
  });
  constructor() {
    this.i18n.mergeTranslations('fr-CA', { admin: { publicationChain: fr } });
    this.i18n.mergeTranslations('en', { admin: { publicationChain: en } });
    effect(() => {
      this.contributionId();
      this.admin.sessionGeneration();
      const auto = this.autoRead();
      untracked(() => {
        ++this.serial;
        clearTimeout(this.timer);
        this.local.set(null);
        this.pending.set(null);
        this.error.set(false);
        this.busy.set(false);
        this.started = Date.now();
        if (auto && this.browser && this.admin.hasValidAdminSession())
          void this.refresh();
      });
    });
    inject(DestroyRef).onDestroy(() => {
      ++this.serial;
      clearTimeout(this.timer);
    });
  }
  async refresh(): Promise<void> {
    const serial = ++this.serial,
      id = this.contributionId(),
      session = this.admin.sessionGeneration();
    clearTimeout(this.timer);
    try {
      const state = await this.admin.publicationWorkshop.read(id);
      if (
        serial !== this.serial ||
        id !== this.contributionId() ||
        session !== this.admin.sessionGeneration()
      )
        return;
      this.local.set(state);
      this.error.set(false);
      if (
        this.autoRead() &&
        Date.now() - this.started < 120000 &&
        state.calendarAi?.jobs.some((j) =>
          ['queued', 'processing', 'waiting'].includes(j.state)
        )
      )
        this.timer = setTimeout(() => void this.refresh(), 5000);
    } catch {
      if (serial === this.serial) {
        this.local.set(null);
        this.error.set(true);
      }
    }
  }
  t(key: string): string {
    return this.i18n.t('admin.publicationChain.' + key);
  }
  date(at: string, timezone: string): string {
    return new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: timezone
    }).format(new Date(at));
  }
  async confirm(
    job: CalendarAiJobView,
    slot: CalendarAiJobView['slots'][number]
  ): Promise<void> {
    if (
      !this.allowConfirmation() ||
      this.busy() ||
      this.pending() ||
      !this.canManage() ||
      !slot.obligationId ||
      !job.planDigest ||
      !job.requiresConfirmation ||
      job.contributionId !== this.contributionId() ||
      (this.simulatedOnly() && job.simulated !== true)
    )
      return;
    const contributionId = this.contributionId(),
      session = this.admin.sessionGeneration();
    const accepted = await this.confirmation.confirm(
      this.t('confirmation'),
      slot.feedId + ' · ' + this.date(slot.startsAt, slot.timezone)
    );
    if (
      !accepted ||
      session !== this.admin.sessionGeneration() ||
      contributionId !== this.contributionId()
    )
      return;
    const request: CalendarAiConfirmRequest = {
      contributionId,
      jobId: job.id,
      obligationId: slot.obligationId,
      optionId: slot.id,
      planDigest: job.planDigest,
      requestId: crypto.randomUUID(),
      confirmed: true
    };
    this.pending.set(request);
    await this.send(request);
  }
  private async send(request: CalendarAiConfirmRequest): Promise<void> {
    const session = this.admin.sessionGeneration();
    this.busy.set(true);
    this.error.set(false);
    try {
      const state =
        await this.admin.publicationWorkshop.confirmCalendar(request);
      if (
        request.contributionId === this.contributionId() &&
        session === this.admin.sessionGeneration()
      ) {
        this.local.set(state);
        this.changed.emit(state);
        this.pending.set(null);
      }
    } catch (error) {
      if (
        request.contributionId === this.contributionId() &&
        session === this.admin.sessionGeneration()
      ) {
        this.error.set(true);
        const status = (error as { status?: number }).status;
        if (status && status < 500) this.pending.set(null);
      }
    } finally {
      if (
        request.contributionId === this.contributionId() &&
        session === this.admin.sessionGeneration()
      )
        this.busy.set(false);
    }
  }
  async reconcile(): Promise<void> {
    const pending = this.pending();
    if (!pending || this.busy()) return;
    // The server's immutable receipt makes this exact same request idempotent after a lost response.
    await this.send(pending);
  }
}
