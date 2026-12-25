import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  PLATFORM_ID,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  calendarAiObligationState,
  matchesSandboxAi,
  publicationLane,
  type SandboxAiProvider,
  type CalendarAiConfirmRequest,
  type CalendarAiReplanRequest,
  type CalendarAiJobView,
  type CalendarAiObservation,
  type CalendarAiObligationState,
  type SponsorshipPublicationFormat,
  type PublicationWorkshopState
} from '@openg7/funding-core';
import type { PublicationLane } from '@openg7/funding-core';

import en from '../../../../../assets/i18n/admin-publication-chain.en.json' with { type: 'json' };
import fr from '../../../../../assets/i18n/admin-publication-chain.fr-CA.json' with { type: 'json' };
import { AdminConfirmationService } from '../../services/admin-confirmation.service.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';
import { EngineMotorComponent } from '../admin-ui/engine-motor.component.js';

import {
  calendarCards,
  calendarDestination,
  expiredCalendarProposal,
  type CalendarCard,
  type CalendarSlot
} from './publication-calendar-cards.js';

const stages = [
  { id: 'preflight', symbol: 'PF', title: 'preflight', caption: 'preparation' },
  { id: 'calendar', symbol: 'AI', title: 'calendar', caption: 'planning' },
  {
    id: 'publications',
    symbol: 'G7',
    title: 'individual',
    caption: 'authority'
  },
  { id: 'groups', symbol: 'GR', title: 'collective', caption: 'groupMission' }
] as const;

type MotorState = ReturnType<EngineMotorComponent['state']>;
type DispatchState =
  | MotorState
  | 'awaitingApproval'
  | 'scheduled'
  | 'completed'
  | 'idle'
  | 'grouping';
export interface PublicationLaneProgress {
  readonly total: number;
  readonly confirmed: number;
  readonly waiting: number;
}
export interface PublicationChainMotors {
  readonly preflight: MotorState;
  readonly calendar: MotorState;
  readonly publications: DispatchState;
  readonly groups: DispatchState;
}

type Proposal = CalendarCard & {
  job: CalendarAiJobView & { planDigest: string };
  slot: CalendarSlot;
};
type CalendarAction =
  | { readonly kind: 'confirm'; readonly request: CalendarAiConfirmRequest }
  | { readonly kind: 'replan'; readonly request: CalendarAiReplanRequest };
type CalendarIntent = CalendarAction['kind'] | 'replanAll';
type CalendarOperation = {
  action: CalendarAction;
  phase: 'sending' | 'uncertain' | 'failed';
};

/** One dossier's assisted handoffs; the native services retain every reservation and authorization. */
@Component({
  selector: 'openg7-admin-publication-chain',
  standalone: true,
  imports: [RouterLink, EngineMotorComponent, AdminIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-publication-chain.component.html',
  styleUrls: [
    '../admin-ui/admin-controls.css',
    './admin-publication-chain.component.css'
  ]
})
export class AdminPublicationChainComponent {
  readonly stages = stages;
  readonly contributionId = input.required<string>();
  readonly state = input<PublicationWorkshopState | null>(null);
  readonly calendar = input<CalendarAiObservation | null>(null);
  readonly allowConfirmation = input(true);
  readonly sandboxProvider = input<SandboxAiProvider | null>(null);
  readonly hasCollectiveProposal = computed(() =>
    this.proposals().some(
      (item) => item.slot.publicationFormat === 'collective_text'
    )
  );
  readonly solo = signal(true);
  readonly rollover = signal(true);
  readonly sandboxDispatch = computed(
    () => !!this.sandboxProvider() && this.admin.identity()?.role === 'owner'
  );
  providerAllowed(job: CalendarAiJobView): boolean {
    const provider = this.sandboxProvider();
    return !provider || matchesSandboxAi(provider, job);
  }
  readonly publicationFormat = input<SponsorshipPublicationFormat | null>(null);
  readonly liveCalendar = input(false);
  private calendarDirty = false;
  calendarChanged() {
    if (!this.liveCalendar() || this.busy()) return;
    if (this.reading()) this.calendarDirty = true;
    else if (this.polling() || this.error()) void this.refresh();
  }
  readonly autoRead = input(false);
  readonly motors = input<PublicationChainMotors | null>(null);
  readonly lanes = input<Record<
    PublicationLane,
    PublicationLaneProgress
  > | null>(null);
  readonly selectedLane = input<PublicationLane | null>(null);
  readonly laneLocked = input(false);
  readonly flowBusy = input(false);
  private readonly reservationLocked = computed(
    () => this.laneLocked() || this.flowBusy()
  );
  readonly laneSelected = output<PublicationLane | null>();
  motorAppearance(state: PublicationChainMotors['publications']): MotorState {
    if (state === 'idle') return 'unknown';
    if (state === 'grouping') return 'attention';
    if (state === 'awaitingApproval') return 'attention';
    if (state === 'scheduled' || state === 'completed') return 'verified';
    return state;
  }
  readonly showOverview = input(true);
  readonly serviceCards = input(false);
  readonly showPreflightLink = input(true);
  readonly obligationOrdinal = input<number | null>(null);
  readonly obligationId = input<string | null>(null);
  readonly obligationIds = input<ReadonlySet<string> | null>(null);
  private readonly local = signal<PublicationWorkshopState | null>(null);
  readonly model = computed(() => this.state() ?? this.local());
  readonly observation = computed(
    () => this.model()?.calendarAi ?? this.calendar()
  );
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly lifecycle = inject(DestroyRef);
  private serial = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private started = 0;
  private watchingReplan = false;
  readonly changed = output<PublicationWorkshopState>();
  private readonly admin = inject(FundingAdminService);
  private readonly i18n = inject(FundingI18nService);
  private readonly confirmation = inject(AdminConfirmationService);
  private readonly operations = signal(new Map<string, CalendarOperation>());
  private readonly targets = signal(new Map<string, string>());
  private writeQueue: Promise<PublicationWorkshopState | undefined> =
    Promise.resolve(undefined);
  readonly batchAction = signal<CalendarAction['kind'] | null>(null);
  readonly cardBatch = signal<ReadonlySet<string> | null>(null);
  readonly batchDisabled = computed(
    () =>
      !!this.batchAction() || !!this.pending() || !!this.observation()?.partial
  );
  readonly batchChanged = signal(false);
  readonly error = signal(false);
  readonly reading = signal(false);
  readonly polling = signal(false);
  readonly pending = computed(
    () =>
      [...this.operations().values()].find((op) => op.phase !== 'failed')
        ?.action ?? null
  );
  readonly busy = computed(() =>
    [...this.operations().values()].some((op) => op.phase === 'sending')
  );
  readonly destination = calendarDestination;
  readonly canManage = computed(() =>
    this.admin.canManagePublicationCalendar()
  );
  readonly prepared = computed(
    () =>
      !!this.model()?.proposal ||
      !!this.model()?.history.some((p) => p.adoptedAt)
  );
  private readonly cards = linkedSignal({
    source: () => ({
      id: this.contributionId(),
      session: this.admin.sessionGeneration(),
      observation: this.observation(),
      targets: this.targets()
    }),
    computation: (source, previous): CalendarCard[] =>
      calendarCards(
        source.observation,
        previous?.source.id === source.id &&
          previous.source.session === source.session
          ? (previous.value as CalendarCard[])
          : [],
        source.targets
      )
  });
  readonly rows = computed(() =>
    this.cards().filter(
      (item) =>
        (!this.obligationId() || item.obligationId === this.obligationId()) &&
        (!this.obligationIds() ||
          this.obligationIds()!.has(item.obligationId)) &&
        (!this.publicationFormat() ||
          item.slot?.publicationFormat === this.publicationFormat())
    )
  );
  readonly progress = computed(() => {
    const proposals = this.rows().filter(
      (item) =>
        item.slot &&
        ['ready', 'reserved', 'held', 'replanning'].includes(item.state)
    );
    return {
      total: proposals.length,
      confirmed: proposals.filter((item) => item.state === 'reserved').length
    };
  });
  readonly missingReceipts = computed(() =>
    [...this.operations().values()].filter(
      (op) =>
        op.phase === 'uncertain' &&
        !this.rows().some(
          (row) => row.obligationId === op.action.request.obligationId
        )
    )
  );
  // Only the Turbine already shows times and progress on the service cards.
  // Keep recovery actions reachable even if a reservation arrives during a write.
  private readonly outstanding = computed(() =>
    this.rows().filter(
      (item) =>
        item.error ||
        !!this.operation(item) ||
        !['reserved', 'waiting', 'processing'].includes(item.state)
    )
  );
  readonly detailsRequired = computed(
    () =>
      (!!this.batchAction() && !this.cardBatch()) ||
      this.batchChanged() ||
      this.outstanding().some((item) => {
        const op = this.operation(item);
        return (
          item.error ||
          this.expired(item) ||
          item.state === 'blocked' ||
          item.state === 'replanning' ||
          op?.phase === 'uncertain' ||
          op?.phase === 'failed'
        );
      })
  );
  readonly offerDetails = computed(
    () =>
      this.serviceCards() &&
      this.outstanding().length > 0 &&
      !this.detailsRequired()
  );
  readonly detailsOpen = linkedSignal(() => {
    this.contributionId();
    this.admin.sessionGeneration();
    this.selectedLane();
    this.offerDetails();
    return false;
  });
  readonly detailRows = computed(() =>
    !this.serviceCards()
      ? this.rows()
      : this.detailsRequired() || this.detailsOpen()
        ? this.outstanding()
        : []
  );
  operation(item: CalendarCard) {
    return [...this.operations().values()].find(
      (op) =>
        op.action.request.obligationId === item.obligationId &&
        (op.phase !== 'failed' || op.action.request.jobId === item.job?.id)
    );
  }
  locked(job: CalendarAiJobView) {
    const op = this.operations().get(job.id);
    return (
      job.state !== 'review_ready' ||
      (!!op && op.phase !== 'failed') ||
      [...this.operations().values()].some(
        (other) =>
          other.phase !== 'failed' &&
          job.slots.some(
            (slot) => slot.obligationId === other.action.request.obligationId
          )
      )
    );
  }
  private readonly observedTime = signal(0);
  expired(item: Pick<CalendarCard, 'slot' | 'state'>): boolean {
    return expiredCalendarProposal(item, this.observedTime());
  }
  readonly proposals = computed(() =>
    this.rows().filter(
      (item): item is Proposal => this.actionable(item) && !this.expired(item)
    )
  );
  cardProposal(calendar: CalendarAiObligationState | undefined) {
    if (!calendar?.slot || this.observation()?.partial) return undefined;
    // Both views project the same workshop snapshot. Never join two reads by channel.
    return this.proposals().find(
      (item) => item.job === calendar.job && item.slot === calendar.slot
    );
  }
  readonly expiredProposals = computed(() =>
    this.rows().filter(
      (item) =>
        this.actionable(item) && item.slot.canReplan && this.expired(item)
    )
  );
  actionable(
    item: Pick<CalendarCard, 'job' | 'slot' | 'state'>
  ): item is Proposal {
    return (
      this.allowConfirmation() &&
      (!this.serviceCards() || !this.observation()?.partial) &&
      this.canManage() &&
      !!item.job?.requiresConfirmation &&
      item.job.contributionId === this.contributionId() &&
      !!item.slot?.obligationId &&
      item.state === 'ready' &&
      !!item.job.planDigest &&
      this.providerAllowed(item.job)
    );
  }
  constructor() {
    if (this.browser)
      effect((cleanup) => {
        const deadlines = this.rows().flatMap((item) =>
          item.state === 'ready' && item.slot?.expired === false
            ? [Date.parse(item.slot.startsAt)]
            : []
        );
        if (!deadlines.length) return;
        const tick = () => {
          const now = Date.now();
          this.observedTime.set(now);
          const next = Math.min(...deadlines.filter((at) => at > now));
          if (Number.isFinite(next))
            timer = setTimeout(tick, Math.min(next - now, 2_147_483_647));
        };
        let timer: ReturnType<typeof setTimeout> | undefined;
        tick();
        cleanup(() => clearTimeout(timer));
      });
    this.i18n.mergeTranslations('fr-CA', { admin: { publicationChain: fr } });
    this.i18n.mergeTranslations('en', { admin: { publicationChain: en } });
    effect(() => {
      this.contributionId();
      this.admin.sessionGeneration();
      const auto = this.autoRead();
      untracked(() => {
        ++this.serial;
        this.calendarDirty = false;
        clearTimeout(this.timer);
        this.polling.set(false);
        this.reading.set(false);
        this.local.set(null);
        this.operations.set(new Map());
        this.batchAction.set(null);
        this.cardBatch.set(null);
        this.batchChanged.set(false);
        this.targets.set(new Map());
        this.watchingReplan = false;
        this.error.set(false);
        this.started = Date.now();
        if (auto && this.browser && this.admin.hasValidAdminSession())
          void this.refresh();
      });
    });
    this.lifecycle.onDestroy(() => {
      ++this.serial;
      clearTimeout(this.timer);
    });
  }
  async refresh(): Promise<void> {
    this.calendarDirty = false;
    const serial = ++this.serial,
      id = this.contributionId(),
      session = this.admin.sessionGeneration();
    clearTimeout(this.timer);
    this.polling.set(false);
    this.reading.set(true);
    try {
      const state = await this.admin.publicationWorkshop.read(id);
      if (
        serial !== this.serial ||
        id !== this.contributionId() ||
        session !== this.admin.sessionGeneration()
      )
        return;
      this.local.set(state);
      if (this.watchingReplan && this.state()) this.changed.emit(state);
      this.error.set(false);
      if (
        (this.autoRead() || this.watchingReplan) &&
        Date.now() - this.started < 120000 &&
        state.calendarAi?.jobs.some((j) =>
          ['queued', 'processing', 'waiting'].includes(j.state)
        )
      ) {
        this.polling.set(true);
        this.timer = setTimeout(
          () => void this.refresh(),
          this.liveCalendar() ? 25000 : 5000
        );
      } else if (this.watchingReplan) this.watchingReplan = false;
    } catch {
      if (serial === this.serial) {
        if (!this.watchingReplan) this.local.set(null);
        this.error.set(true);
        if (this.watchingReplan && Date.now() - this.started < 120000) {
          this.polling.set(true);
          this.timer = setTimeout(
            () => void this.refresh(),
            this.liveCalendar() ? 25000 : 5000
          );
        }
      }
    } finally {
      if (serial === this.serial) {
        this.reading.set(false);
        if (this.calendarDirty) void this.refresh();
      }
    }
  }
  t(key: string, params?: Record<string, unknown>): string {
    return this.i18n.t('admin.publicationChain.' + key, params);
  }
  reason(slot: CalendarSlot): string {
    const { platform } = calendarDestination(slot.feedId);
    return this.t('reasons.' + (slot.selectionContext ?? 'other'), {
      platform
    });
  }
  private reference(item: CalendarCard): string {
    return (
      this.t('obligation') + ' ' + (this.obligationOrdinal() ?? item.position)
    );
  }
  label(item: CalendarCard): string {
    const index = this.reference(item);
    if (!item.slot) return index;
    const { platform, account } = calendarDestination(item.slot.feedId);
    return [
      index,
      platform,
      account,
      this.date(
        item.slot.reservation?.startsAt ?? item.slot.startsAt,
        item.slot.timezone
      )
    ].join(' · ');
  }
  part(at: string, timeZone: string, part: 'date' | 'time') {
    return new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      ...(part === 'date' ? { dateStyle: 'medium' } : { timeStyle: 'short' }),
      timeZone
    }).format(new Date(at));
  }
  blockedHelp(job: CalendarAiJobView): string {
    if (job.state === 'review_ready') return this.t('replanRetained');
    switch (job.errorCode) {
      case 'preflight_scope_mismatch':
        return this.t('scopeMismatch');
      case 'CALENDAR_PROVIDER_OUTPUT_LIMIT':
        return this.t('outputLimit');
      case 'CALENDAR_PROVIDER_RESPONSE_INCOMPLETE':
        return this.t('responseIncomplete');
      case 'CALENDAR_PROVIDER_HTTP_400':
      case 'CALENDAR_PROVIDER_HTTP_422':
        return this.t('providerRequestRejected');
      default:
        return this.t(
          job.errorCode?.startsWith('CALENDAR_PROVIDER_HTTP_')
            ? 'providerHttpError'
            : 'blockedHelp'
        );
    }
  }
  date(at: string, timezone: string): string {
    return new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: timezone
    }).format(new Date(at));
  }

  private stillProposed(
    selected: Proposal,
    intent: CalendarIntent,
    latest?: PublicationWorkshopState
  ): boolean {
    const { job, slot, obligationId } = selected;
    const matches = (item: Pick<CalendarCard, 'job' | 'slot' | 'state'>) =>
      this.actionable(item) &&
      (intent !== 'confirm' || !this.expired(item)) &&
      (intent !== 'replanAll' || this.expired(item)) &&
      item.job.id === job.id &&
      item.job.planDigest === job.planDigest &&
      item.slot.id === slot.id &&
      item.slot.startsAt === slot.startsAt &&
      item.slot.feedId === slot.feedId &&
      (intent === 'confirm' || !!item.slot.canReplan);
    // Parent inputs can lag behind the last reply until the next render.
    return (
      !this.locked(job) &&
      this.rows().some(
        (item) => item.obligationId === obligationId && matches(item)
      ) &&
      (!latest ||
        (!latest.calendarAi?.partial &&
          matches(calendarAiObligationState(latest.calendarAi, obligationId))))
    );
  }

  private reviewSchedule(
    intent: CalendarIntent,
    selected: readonly Proposal[],
    authorize: boolean,
    fallback?: 'solo' | 'solo24h'
  ) {
    const entries = selected.map((item) => {
      const { slot } = item;
      const { icon, platform, account } = calendarDestination(slot.feedId);
      const at = slot.reservation?.startsAt ?? slot.startsAt;
      const lane = publicationLane(slot.publicationFormat);
      return {
        icon,
        name: platform,
        account,
        reference: this.reference(item),
        destinationLabel: lane
          ? this.t('destinationTurbine', { name: this.t(lane) })
          : undefined,
        at,
        timezone: slot.timezone,
        date: this.part(at, slot.timezone, 'date'),
        time: this.part(at, slot.timezone, 'time')
      };
    });
    if (intent === 'confirm') {
      const count = entries.length;
      if (authorize)
        return this.confirmation.confirm(this.t('dispatchMessage'), {
          title: this.t('dispatchTitle', { count }),
          acceptLabel: this.t('dispatchAccept'),
          notice:
            this.t('dispatchNotice') + (fallback ? ' ' + this.t(fallback) : ''),
          entries
        });
      return this.confirmation.confirm(
        this.t(count > 1 ? 'confirmAll' : 'confirmation'),
        {
          title: this.t(count > 1 ? 'reserveMany' : 'reserveOne', { count }),
          acceptLabel: this.t('reserve'),
          notice: this.t('noPublication'),
          entries
        }
      );
    }
    const all = intent === 'replanAll';
    return this.confirmation.confirm(
      this.t(all ? 'replanAllConfirmation' : 'replanConfirmation'),
      {
        title: this.t(intent),
        acceptLabel: this.t(all ? 'replanAll' : 'requestSlot'),
        notice:
          this.sandboxProvider() === 'cohere'
            ? this.t(all ? 'replanAllCost' : 'replanCost')
            : undefined,
        entries
      }
    );
  }

  async requestAction(
    action: CalendarIntent | 'confirmCards',
    selected: readonly CalendarCard[]
  ): Promise<void> {
    // Card batches share one progress indicator and one final refresh.
    const cardSelection = action === 'confirmCards';
    const intent = cardSelection ? 'confirm' : action;
    const replanAll = intent === 'replanAll';
    const kind = replanAll ? 'replan' : intent;
    const batch = replanAll || selected.length > 1;
    if (
      !selected.length ||
      (cardSelection &&
        (!this.serviceCards() ||
          selected.length < 2 ||
          this.reservationLocked())) ||
      !selected.every((item): item is Proposal => this.actionable(item)) ||
      this.batchAction() ||
      (batch && (intent === 'replan' || this.batchDisabled())) ||
      selected.some((item) => !this.stillProposed(item, intent))
    )
      return;
    const contributionId = this.contributionId();
    const session = this.admin.sessionGeneration();
    const current = () =>
      !this.lifecycle.destroyed &&
      session === this.admin.sessionGeneration() &&
      contributionId === this.contributionId();
    const authorize = intent === 'confirm' && this.sandboxDispatch();
    const fallback =
      authorize &&
      this.solo() &&
      selected.some((item) => item.slot.publicationFormat === 'collective_text')
        ? this.rollover()
          ? ('solo24h' as const)
          : ('solo' as const)
        : undefined;
    const accepted = await this.reviewSchedule(
      intent,
      selected,
      authorize,
      fallback
    );
    if (
      !accepted ||
      !current() ||
      this.batchAction() ||
      (authorize && !this.sandboxDispatch())
    )
      return;
    if (cardSelection) {
      if (this.reservationLocked() || !this.serviceCards()) return;
      this.cardBatch.set(new Set(selected.map((item) => item.obligationId)));
    }
    this.batchChanged.set(false);
    if (batch) this.batchAction.set(kind);
    try {
      // Keep the reviewed selection fixed, even when a response replaces the plan.
      let latest: PublicationWorkshopState | undefined;
      // The API refreshes every expired slot in a shared plan in one request.
      const replannedJobs = new Set<string>();
      for (const item of selected) {
        if (!current()) return;
        if (replanAll && replannedJobs.has(item.job.id)) continue;
        if (
          (batch && (this.pending() || this.observation()?.partial)) ||
          !this.stillProposed(item, intent, latest)
        ) {
          this.batchChanged.set(batch);
          return;
        }
        const { job, slot, obligationId } = item;
        latest = await this.enqueue({
          kind,
          request: {
            contributionId,
            jobId: job.id,
            obligationId,
            optionId: slot.id,
            planDigest: job.planDigest,
            ...(authorize ? { authorizeSandboxDispatch: true as const } : {}),
            ...(fallback && slot.publicationFormat === 'collective_text'
              ? { sandboxCollective: fallback }
              : {}),
            requestId: crypto.randomUUID(),
            confirmed: true
          }
        });
        if (!latest) return;
        if (replanAll) replannedJobs.add(job.id);
      }
    } finally {
      if (batch && current()) {
        this.batchAction.set(null);
        this.cardBatch.set(null);
      }
    }
  }

  private updateOperation(
    action: CalendarAction,
    phase?: CalendarOperation['phase']
  ) {
    this.operations.update((previous) => {
      const next = new Map(previous);
      if (phase) next.set(action.request.jobId, { action, phase });
      else next.delete(action.request.jobId);
      return next;
    });
  }

  // Writes return full dossier snapshots. Serialize them so older results cannot undo newer ones.
  private enqueue(action: CalendarAction) {
    const session = this.admin.sessionGeneration();
    this.reading.set(false);
    this.updateOperation(action, 'sending');
    // The triggering button may disappear after confirmation. Keep keyboard focus in the card.
    afterNextRender(
      () => {
        const element = this.host.nativeElement;
        const card = Array.from(element.querySelectorAll('article')).find(
          (node) => node.dataset['og7Id'] === action.request.obligationId
        );
        const doc = element.ownerDocument;
        if (
          card &&
          (doc.activeElement === doc.body || card.contains(doc.activeElement))
        )
          card.focus({ preventScroll: true });
      },
      { injector: this.injector }
    );
    const run = () =>
      !this.lifecycle.destroyed &&
      action.request.contributionId === this.contributionId() &&
      session === this.admin.sessionGeneration() &&
      this.operations().get(action.request.jobId)?.action === action
        ? this.sendAction(action)
        : undefined;
    this.writeQueue = this.writeQueue.then(run, run);
    return this.writeQueue;
  }

  private async sendAction(
    action: CalendarAction
  ): Promise<PublicationWorkshopState | undefined> {
    const session = this.admin.sessionGeneration();
    const isCurrent = () =>
      !this.lifecycle.destroyed &&
      action.request.contributionId === this.contributionId() &&
      session === this.admin.sessionGeneration();
    ++this.serial;
    clearTimeout(this.timer);
    this.error.set(false);
    try {
      const workshop = this.admin.publicationWorkshop;
      const state =
        action.kind === 'replan'
          ? await workshop.replanCalendar(action.request)
          : await workshop.confirmCalendar(action.request);
      if (!isCurrent()) return;
      ++this.serial;
      if (action.kind === 'replan')
        this.targets.update((previous) =>
          new Map(previous).set(
            action.request.jobId,
            action.request.obligationId
          )
        );
      this.local.set(state);
      this.changed.emit(state);
      if (
        action.kind === 'confirm' &&
        (this.serviceCards() || this.batchAction() === 'confirm')
      ) {
        const receipt = calendarAiObligationState(
          state.calendarAi,
          action.request.obligationId
        );
        if (
          receipt.state !== 'reserved' ||
          receipt.slot?.id !== action.request.optionId
        ) {
          this.updateOperation(action, 'uncertain');
          return;
        }
      }
      this.updateOperation(action);
      if (action.kind === 'replan') {
        this.started = Date.now();
        this.watchingReplan = true;
      }
      return state;
    } catch (error) {
      if (!isCurrent()) return;
      const status = (error as { status?: number }).status;
      this.updateOperation(
        action,
        status && status < 500 ? 'failed' : 'uncertain'
      );
    } finally {
      if (
        isCurrent() &&
        (this.watchingReplan ||
          (this.autoRead() &&
            this.observation()?.jobs.some((job) =>
              ['queued', 'processing', 'waiting'].includes(job.state)
            )))
      )
        void this.refresh();
    }
  }

  reconcile(op: CalendarOperation): void {
    if (
      op.phase === 'uncertain' &&
      this.operations().get(op.action.request.jobId) === op
    )
      void this.enqueue(op.action);
  }
}
