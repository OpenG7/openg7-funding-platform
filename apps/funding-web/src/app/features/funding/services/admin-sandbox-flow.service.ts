import { DOCUMENT } from '@angular/common';
import {
  Injectable,
  afterNextRender,
  computed,
  effect,
  inject,
  signal
} from '@angular/core';
import {
  publicationFeedSettingsSnapshot,
  calendarAiObligationState,
  matchesSandboxAi,
  type CalendarAiObservation,
  type PublicationAutomationState,
  type PublicationDelivery,
  type PublicationFeedId,
  type PublicationWorkshopState,
  type SandboxFlowCapability
} from '@openg7/funding-core';

import { FundingAdminService } from './funding-admin.service.js';
import { AdminSandboxService } from './admin-sandbox.service.js';

type ScenarioConsent = 'mock' | 'cohere' | 'reuse';
type Phase =
  | 'idle'
  | 'profile'
  | 'review'
  | 'preparing'
  | 'adoption'
  | 'calendar_waiting'
  | 'calendar'
  | 'scheduling'
  | 'authorization'
  | 'sending'
  | 'complete'
  | 'paused'
  | 'uncertain'
  | 'unavailable';
interface FlowRun {
  readonly id: string;
  read<T>(action: () => Promise<T>): Promise<T>;
  once(
    tag: string,
    action: (requestId: string) => Promise<unknown>
  ): Promise<void>;
}

interface Checkpoint {
  version: 1;
  id: string;
  contributionId: string;
  actor: string;
  attempts: Record<string, string>;
}
const key = 'og7-sandbox-full-flow:v1';
const feeds: readonly PublicationFeedId[] = [
  'openg7:facebook',
  'openg7:linkedin'
];
const uuid =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Bounded recipe orchestration. Every decision and effect remains in the native authenticated API. */
@Injectable({ providedIn: 'root' })
export class AdminSandboxFlowService {
  readonly sandbox = inject(AdminSandboxService);
  private readonly admin = inject(FundingAdminService);
  private readonly document = inject(DOCUMENT);
  readonly capability = signal<SandboxFlowCapability | null>(null);
  readonly phase = signal<Phase>('idle');
  readonly busy = signal(false);
  readonly humanBusy = signal(false);
  readonly active = signal(false);
  readonly accepted = signal<ScenarioConsent | null>(null);
  readonly checkpoint = signal<Checkpoint | null>(null);
  readonly workshop = signal<PublicationWorkshopState | null>(null);
  readonly deliveries = signal<readonly PublicationDelivery[]>([]);
  readonly deliveryGoal = feeds.length;
  readonly confirmedDeliveries = computed(
    () =>
      this.deliveries().filter(
        (job) =>
          job.status === 'published' &&
          job.mode === 'mock' &&
          !!job.externalPostId
      ).length
  );
  private individualSlots(observation: CalendarAiObservation | undefined) {
    const ids = new Set(
      observation?.jobs.flatMap(
        (job) =>
          job.obligationIds ??
          job.slots.flatMap((s) => (s.obligationId ? [s.obligationId] : []))
      ) ?? []
    );
    return [...ids]
      .map((id) => calendarAiObligationState(observation, id))
      .filter(
        (s) =>
          (s.state === 'reserved' || s.state === 'ready') &&
          !!s.job &&
          s.job.contributionId === this.sandbox.journey()?.contributionId &&
          matchesSandboxAi(
            this.sandbox.preflightProvider(),
            s.slot?.reservation?.provenance ?? s.job
          ) &&
          s.slot?.publicationFormat === 'individual_text'
      );
  }
  readonly calendarReservations = computed(() =>
    this.individualSlots(this.workshop()?.calendarAi).filter(
      (s) => s.state === 'reserved' && s.slot?.reservation
    )
  );

  /** Use only the displayed dossier's current schedule to narrow the launch consent. */
  launchMode(observed: PublicationWorkshopState | null): ScenarioConsent {
    if (this.sandbox.preflightProvider() !== 'cohere') return 'mock';
    if (
      !observed ||
      observed.contributionId !== this.sandbox.journey()?.contributionId ||
      !observed.calendarAi?.available ||
      observed.calendarAi.partial
    )
      return 'cohere';
    const slots = this.individualSlots(observed.calendarAi);
    const existing = feeds.every((feed) =>
      slots.some(
        ({ slot, job, state }) =>
          slot?.feedId === feed &&
          (job?.sourceVersion == null ||
            job.sourceVersion === observed.sourceVersion) &&
          (state === 'reserved' ||
            (!slot.expired && Date.parse(slot.startsAt) > Date.now()))
      )
    );
    return existing ? 'reuse' : 'cohere';
  }
  private readonly profileReady = signal(false);
  private readonly reviewReady = signal(false);
  private readonly adopted = computed(() => {
    const state = this.workshop();
    return state?.proposal?.adoptedAt
      ? state.proposal
      : (state?.history?.find((proposal) => !!proposal.adoptedAt) ?? null);
  });
  private generation = 0;
  readonly eligible = computed(() => {
    const journey = this.sandbox.journey();
    return (
      this.sandbox.available() &&
      this.sandbox.preflightAvailable() &&
      journey?.contributionType === 'sponsorship_interest' &&
      journey.currency === 'CAD' &&
      journey.amountMinor === 1500 &&
      this.sandbox.pending()?.publicConsent === true &&
      this.admin.identity()?.role === 'owner'
    );
  });
  readonly bound = computed(
    () =>
      this.checkpoint()?.contributionId ===
        this.sandbox.journey()?.contributionId && !!this.checkpoint()
  );
  /** The guide and both shortcuts must point to a decision that can be shown. */
  readonly decisionPhase = computed(() => {
    if (
      !this.bound() ||
      !this.active() ||
      !this.eligible() ||
      this.sandbox.trackingFailed()
    )
      return null;
    const phase = this.phase();
    return phase === 'review' ||
      phase === 'adoption' ||
      phase === 'calendar' ||
      phase === 'authorization'
      ? phase
      : null;
  });
  private readonly calendarReady = computed(() =>
    feeds.every((feed) =>
      this.calendarReservations().some((s) => s.slot?.feedId === feed)
    )
  );
  readonly steps = computed(() => [
    { id: 'payment', done: this.bound() && !!this.sandbox.journey() },
    { id: 'profile', done: this.profileReady() },
    { id: 'review', done: this.reviewReady() },
    { id: 'preflight', done: !!this.adopted() },
    { id: 'schedule', done: this.calendarReady() },
    {
      id: 'authorization',
      done:
        this.deliveries().length === feeds.length &&
        this.deliveries().every((job) =>
          ['approved', 'publishing', 'published'].includes(job.status)
        )
    },
    {
      id: 'delivery',
      done:
        this.deliveries().length === this.deliveryGoal &&
        this.confirmedDeliveries() === this.deliveryGoal
    }
  ]);
  readonly completedSteps = computed(
    () => this.steps().filter((step) => step.done).length
  );
  readonly percent = computed(() =>
    Math.floor((this.completedSteps() * 100) / this.steps().length)
  );
  readonly nextUrl = computed(() => {
    const id = this.checkpoint()?.contributionId;
    if (!id) return null;
    if (this.phase() === 'adoption' || this.phase() === 'preparing')
      return (
        '/admin/fundraiser/preflight?view=publication&workshopSponsorshipId=' +
        id +
        '&publicationReturn=' +
        id
      );
    if (this.phase() === 'calendar' || this.phase() === 'calendar_waiting')
      return '/admin/fundraiser/publications/calendar?sponsorshipId=' + id;
    if (
      this.phase() === 'authorization' ||
      this.phase() === 'sending' ||
      this.phase() === 'scheduling'
    ) {
      const job =
        this.deliveries().find(
          (item) =>
            !['approved', 'publishing', 'published'].includes(item.status)
        ) ?? this.deliveries()[0];
      return (
        '/admin/fundraiser/publications/automation?' +
        (job ? 'deliveryId=' + job.id : 'sponsorshipId=' + id)
      );
    }
    return (
      '/admin/fundraiser/sponsors?sponsorshipId=' + id + '&tab=publication'
    );
  });

  constructor() {
    afterNextRender(() => {
      try {
        const value: unknown = JSON.parse(
          this.document.defaultView?.sessionStorage.getItem(key) ?? 'null'
        );
        if (value && typeof value === 'object' && !Array.isArray(value)) {
          const saved = value as Checkpoint;
          if (
            saved.version === 1 &&
            uuid.test(saved.id) &&
            uuid.test(saved.contributionId) &&
            typeof saved.actor === 'string' &&
            saved.attempts &&
            typeof saved.attempts === 'object' &&
            !Array.isArray(saved.attempts) &&
            Object.keys(saved.attempts).length <= 20 &&
            Object.values(saved.attempts).every(
              (id) => typeof id === 'string' && uuid.test(id)
            )
          ) {
            this.checkpoint.set(saved);
            this.phase.set('paused');
          }
        }
      } catch {
        /* An unavailable checkpoint never authorizes any command. */
      }
    });
    let previous: string | undefined;
    effect(() => {
      const session = this.session();
      const contribution = this.sandbox.journey()?.contributionId ?? '';
      const context = session + ':' + contribution;
      if (previous !== undefined && previous !== context) {
        ++this.generation;
        this.active.set(false);
        this.busy.set(false);
        this.accepted.set(null);
        this.workshop.set(null);
        this.deliveries.set([]);
        this.profileReady.set(false);
        this.reviewReady.set(false);
        this.phase.set(this.checkpoint() ? 'paused' : 'idle');
      }
      previous = context;
    });
  }

  private session(): string {
    return JSON.stringify([
      this.admin.sessionGeneration(),
      this.admin.identity()?.id,
      this.admin.identity()?.role
    ]);
  }
  private persist(checkpoint: Checkpoint): void {
    this.document.defaultView!.sessionStorage.setItem(
      key,
      JSON.stringify(checkpoint)
    );
    this.checkpoint.set(checkpoint);
  }
  private assertCurrent(generation: number, session: string): void {
    if (
      generation !== this.generation ||
      session !== this.session() ||
      !this.active()
    )
      throw new Error('FLOW_STOPPED');
  }
  private async capabilityCheck(): Promise<void> {
    const result = await this.admin.sandboxFlowCapability(
      this.sandbox.journey()?.contributionId
    );
    this.capability.set(result);
    if (
      !result.enabled ||
      !result.canRun ||
      result.scenario !== 'sponsorship_text_v1' ||
      result.amountMinor !== 1500 ||
      result.currency !== 'CAD' ||
      JSON.stringify(result.feeds) !== JSON.stringify(feeds)
    )
      throw new Error('FLOW_UNAVAILABLE');
  }

  async start(): Promise<void> {
    const consent = this.accepted();
    if (
      !this.eligible() ||
      !consent ||
      this.busy() ||
      this.active() ||
      (consent === 'mock') !== (this.sandbox.preflightProvider() === 'mock')
    )
      return;
    const id = this.sandbox.journey()!.contributionId;
    const actor = this.admin.identity()!.id;
    const retained = this.checkpoint();
    if (retained?.contributionId === id && retained.actor !== actor) {
      this.phase.set('unavailable');
      return;
    }
    try {
      if (!retained || retained.contributionId !== id)
        this.persist({
          version: 1,
          id: crypto.randomUUID(),
          contributionId: id,
          actor,
          attempts: {}
        });
      this.active.set(true);
      await this.advance();
    } catch {
      this.active.set(false);
      this.phase.set('unavailable');
    }
  }

  pause(): void {
    ++this.generation;
    this.active.set(false);
    this.accepted.set(null);
    this.busy.set(false);
    this.phase.set('paused');
  }

  /** Called only while this guided recipe is explicitly running; GET observations never replay a command. */
  async advance(): Promise<void> {
    if (
      !this.active() ||
      this.busy() ||
      this.humanBusy() ||
      !this.bound() ||
      !this.eligible()
    )
      return;
    const generation = this.generation;
    const session = this.session();
    const id = this.checkpoint()!.contributionId;
    this.busy.set(true);
    const current = () => this.assertCurrent(generation, session);
    const read = async <T>(action: () => Promise<T>): Promise<T> => {
      const value = await action();
      current();
      return value;
    };
    const once = async (
      tag: string,
      action: (requestId: string) => Promise<unknown>
    ): Promise<void> => {
      current();
      const saved = this.checkpoint()!;
      if (Object.hasOwn(saved.attempts, tag)) throw new Error('FLOW_UNCERTAIN');
      const requestId = crypto.randomUUID();
      this.persist({
        ...saved,
        attempts: { ...saved.attempts, [tag]: requestId }
      });
      await action(requestId);
      current();
    };
    try {
      await read(() => this.capabilityCheck());
      await read(() => this.sandbox.refreshJourney());
      if (this.sandbox.trackingFailed()) throw new Error('FLOW_UNAVAILABLE');
      await this.advanceProfile({ id, read, once });
    } catch (error) {
      if (generation === this.generation && session === this.session()) {
        this.phase.set(
          error instanceof Error && error.message === 'FLOW_UNCERTAIN'
            ? 'uncertain'
            : 'unavailable'
        );
        this.active.set(false);
        this.accepted.set(null);
      }
    } finally {
      if (generation === this.generation && session === this.session())
        this.busy.set(false);
    }
  }

  private async advanceProfile(run: FlowRun): Promise<void> {
    const { id, read, once } = run;
    const token = this.admin.getSavedAdminToken();
    const records = await read(() =>
      this.admin.getSponsorships(token, { page: 1, pageSize: 10, search: id })
    );
    const record = records.items.find((item) => item.id === id);
    if (
      !record ||
      record.payment_status !== 'paid' ||
      record.amount !== 15 ||
      record.currency !== 'CAD' ||
      !record.public_display_consent
    )
      throw new Error('FLOW_UNAVAILABLE');
    const identityDone = !!(
      record.sponsor_details_submitted_at ||
      record.sponsor_details_admin_completed_at
    );
    this.profileReady.set(
      identityDone &&
        !!record.sponsor_public_summary &&
        !!record.sponsor_public_slug
    );
    this.reviewReady.set(
      record.sponsor_review_status === 'approved' &&
        this.capability()?.reviewCurrent === true
    );
    if (this.accepted() === 'reuse' && !this.profileReady())
      throw new Error('FLOW_UNAVAILABLE');
    if (!identityDone) {
      this.phase.set('profile');
      await once('profile', (requestId) =>
        this.admin.updateSponsorshipDetails(token, {
          contributionId: id,
          expectedVersion: record.version,
          requestId,
          confirmed: true,
          reason: 'organization_update',
          companyName: 'Simulation OpenG7 ' + id.slice(0, 8),
          publicName: 'Simulation OpenG7 ' + id.slice(0, 8),
          contactName: 'Contact fictif',
          contactEmail: 'flow-' + id.slice(0, 8) + '@simulation.example.test',
          websiteUrl: 'https://simulation.example.test'
        })
      );
      return;
    }
    if (!record.sponsor_public_summary || !record.sponsor_public_slug) {
      this.phase.set('profile');
      await once('presentation', () =>
        this.admin.updateSponsorshipPublication(token, {
          contributionId: id,
          expectedVersion: record.version,
          publicSlug: record.sponsor_public_slug || 'simulation-' + id,
          publicSummary:
            record.sponsor_public_summary ||
            'Organisation fictive soutenant le développement de l’écosystème OpenG7. Données de simulation uniquement.',
          feedTarget: 'openg7',
          feedChannels: ['facebook', 'linkedin'],
          feedStatus: 'planned'
        })
      );
      return;
    }
    if (!this.reviewReady()) {
      this.phase.set('review');
      return;
    }
    return this.advanceWorkshop(run);
  }

  private async advanceWorkshop(run: FlowRun): Promise<void> {
    const { id, read, once } = run;
    const workshop = await read(() => this.admin.publicationWorkshop.read(id));
    this.workshop.set(workshop);
    if (!workshop.enabled || workshop.transport?.enabled === false)
      throw new Error('FLOW_UNAVAILABLE');
    const adopted = this.adopted();
    if (!adopted && !workshop.mission && !workshop.proposal) {
      // The observation can change after consent. Continuing a simulation never
      // widens that consent into a new, potentially billable preparation.
      if (this.accepted() !== this.sandbox.preflightProvider())
        throw new Error('FLOW_UNAVAILABLE');
      this.phase.set('preparing');
      if (workshop.canPrepare)
        await once('preflight', (requestId) =>
          this.admin.publicationWorkshop.prepare({
            contributionId: id,
            expectedSourceVersion: workshop.sourceVersion,
            requestId
          })
        );
      return;
    }
    if (!adopted) {
      if (workshop.mission?.delivery === 'uncertain')
        throw new Error('FLOW_UNCERTAIN');
      if (
        workshop.mission?.delivery === 'failed' ||
        workshop.mission?.status === 'failed'
      )
        throw new Error('FLOW_UNAVAILABLE');
      if (!workshop.proposal) {
        this.phase.set('preparing');
        return;
      }
      if (
        !matchesSandboxAi(
          this.sandbox.preflightProvider(),
          workshop.proposal.provenance
        ) ||
        workshop.proposal.obsolete
      )
        throw new Error('FLOW_UNAVAILABLE');
      this.phase.set('adoption');
      return;
    }
    if (!matchesSandboxAi(this.sandbox.preflightProvider(), adopted.provenance))
      throw new Error('FLOW_UNAVAILABLE');
    if (!this.calendarReady()) {
      const calendar = workshop.calendarAi;
      const current =
        calendar?.jobs.filter((job) => job.state !== 'obsolete') ?? [];
      if (
        !calendar?.available ||
        (calendar.jobs.length > 0 && current.length === 0) ||
        current.some(
          (job) =>
            job.state === 'blocked' ||
            (job.state === 'review_ready' &&
              !matchesSandboxAi(this.sandbox.preflightProvider(), job))
        )
      )
        throw new Error('FLOW_UNAVAILABLE');
      this.phase.set(
        current.some((job) => job.state === 'review_ready')
          ? 'calendar'
          : 'calendar_waiting'
      );
      return;
    }
    return this.advancePublications(run);
  }

  private async advancePublications({
    id,
    read,
    once
  }: FlowRun): Promise<void> {
    // Keep an open human review stable during the periodic observation.
    if (!['authorization', 'sending'].includes(this.phase()))
      this.phase.set('scheduling');
    const state = await read(
      async () =>
        (await this.admin.publicationAutomation(undefined, {
          sponsorshipId: id
        })) as PublicationAutomationState
    );
    if (!state.feeds.every((feed) => feed.mode === 'mock'))
      throw new Error('FLOW_UNAVAILABLE');
    for (const feedId of feeds) {
      const feed = state.feeds.find((item) => item.id === feedId);
      if (!feed || !feed.configured) throw new Error('FLOW_UNAVAILABLE');
      if (feed.connection !== 'ready') {
        await once('check-' + feedId, () =>
          this.admin.publicationAutomation({ action: 'check', feedId })
        );
        return;
      }
      if (feed.paused || !feed.autoPrepare) {
        await once('settings-' + feedId, () =>
          this.admin.publicationAutomation({
            action: 'settings',
            expectedSettings: publicationFeedSettingsSnapshot(feed),
            settings: {
              ...publicationFeedSettingsSnapshot(feed),
              paused: false,
              autoPrepare: true
            }
          })
        );
        return;
      }
    }
    if (!state.workerEnabled) {
      await once('worker', () =>
        this.admin.publicationAutomation({
          action: 'worker',
          enabled: true,
          version: state.workerVersion,
          confirmation: 'enable-worker'
        })
      );
      return;
    }
    this.observeDeliveries(id, state);
  }

  private observeDeliveries(
    id: string,
    state: PublicationAutomationState
  ): void {
    const jobs = feeds.flatMap((feedId) =>
      state.deliveries
        .filter(
          (job) =>
            job.feedId === feedId &&
            job.publicationFormat === 'individual_text' &&
            job.status !== 'cancelled' &&
            job.sponsors.length === 1 &&
            job.sponsors[0]?.id === id
        )
        .slice(0, 1)
    );
    if (
      jobs.some(
        (job) =>
          job.mode !== 'mock' ||
          ['uncertain', 'blocked', 'rejected'].includes(job.status)
      )
    )
      throw new Error('FLOW_UNCERTAIN');
    this.deliveries.set(jobs);
    if (jobs.length !== feeds.length) return; // Native planner owns creation and obligation binding.
    if (
      jobs.some(
        (job) =>
          !this.calendarReservations().some(
            (s) =>
              s.slot?.feedId === job.feedId &&
              s.slot.reservation?.startsAt === job.scheduledAt
          )
      )
    )
      throw new Error('FLOW_UNAVAILABLE');
    if (jobs.some((job) => job.status === 'draft')) {
      this.phase.set('authorization');
      return;
    }
    if (
      jobs.every((job) => job.status === 'published' && !!job.externalPostId)
    ) {
      this.phase.set('complete');
      this.active.set(false);
      this.accepted.set(null);
      return;
    }
    this.phase.set('sending');
  }
}
