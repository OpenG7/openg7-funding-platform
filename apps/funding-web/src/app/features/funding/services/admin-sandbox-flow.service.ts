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
  publicationLane,
  matchesSandboxAi,
  type AdminSponsorshipProgress,
  type PublicationAutomationState,
  type PublicationDelivery,
  type PublicationFeedId,
  type PublicationWorkshopState,
  type SandboxFlowCapability
} from '@openg7/funding-core';

import {
  matchesSandboxDelivery,
  sandboxDeliveries,
  sandboxOrder,
  sandboxSlots
} from '../models/sandbox-order.js';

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
  | 'grouping'
  | 'website'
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
  readonly progress = signal<AdminSponsorshipProgress | null>(null);
  readonly order = computed(() => sandboxOrder(this.progress()));
  readonly social = computed(() => this.order()?.social ?? []);
  readonly slots = computed(() =>
    sandboxSlots(
      this.social(),
      this.workshop(),
      this.sandbox.preflightProvider()
    )
  );
  readonly scheduledIds = computed(() => new Set(this.slots().keys()));
  readonly calendarReservations = computed(() =>
    [...this.slots().values()].filter((item) => item.state === 'reserved')
  );
  readonly byPassage = signal<ReadonlyMap<string, PublicationDelivery>>(
    new Map()
  );
  readonly waitingGroup = signal<ReadonlySet<string>>(new Set());
  readonly deliveries = computed(() => [...this.byPassage().values()]);
  get deliveryGoal(): number {
    return this.social().length;
  }
  readonly confirmedDeliveries = computed(() =>
    this.deliveryLanes().reduce((total, lane) => total + lane.confirmed, 0)
  );
  readonly deliveryLanes = computed(() => {
    const byPassage = this.byPassage();
    return (['individual', 'collective'] as const)
      .map((lane) => {
        const services = this.social().filter(
          (item) => publicationLane(item.format) === lane
        );
        const jobs = services.flatMap(({ id }) => byPassage.get(id) ?? []);
        return {
          lane,
          total: services.length,
          confirmed: jobs.filter(
            (job) =>
              job.status === 'published' &&
              job.mode === 'mock' &&
              job.externalPostId?.trim()
          ).length,
          waiting: services.filter(({ id }) => this.waitingGroup().has(id))
            .length
        };
      })
      .filter((row) => row.total);
  });
  readonly webPending = computed(() =>
    this.order()?.website.find((row) => !row.evidence)
  );
  readonly channels = computed(() => [
    ...new Set(
      this.social()
        .map((item) => item.channel)
        .filter((channel) => channel !== 'website')
    )
  ]);

  currentDraft(job: PublicationDelivery): boolean {
    const entry = [...this.byPassage()].find(([, item]) => item.id === job.id);
    if (!entry || job.status !== 'draft') return false;
    const [id, target] = entry;
    const service = this.social().find((item) => item.id === id);
    const slot = this.slots().get(id);
    return (
      !!service &&
      !!slot &&
      target.status === 'draft' &&
      target.version === job.version &&
      target.message === job.message &&
      target.accountId === job.accountId &&
      target.sponsors.length === job.sponsors.length &&
      target.sponsors.every((s) =>
        job.sponsors.some((j) => s.id === j.id && s.version === j.version)
      ) &&
      matchesSandboxDelivery(job, service, slot)
    );
  }

  /** Reuse cannot authorize another billable preparation. */
  launchMode(
    observed: PublicationWorkshopState | null,
    dossier = this.progress()
  ): ScenarioConsent {
    if (this.sandbox.preflightProvider() !== 'cohere') return 'mock';
    const order = sandboxOrder(dossier);
    if (
      !order?.supported ||
      !order.social.length ||
      !observed ||
      observed.contributionId !== this.sandbox.journey()?.contributionId
    )
      return 'cohere';
    const slots = sandboxSlots(order.social, observed, 'cohere');
    return order.social.every(({ id }) => {
      const item = slots.get(id);
      return (
        item?.state === 'reserved' ||
        (item?.slot &&
          !item.slot.expired &&
          Date.parse(item.slot.startsAt) > Date.now())
      );
    })
      ? 'reuse'
      : 'cohere';
  }

  private readonly profileReady = signal(false);
  private readonly reviewReady = signal(false);
  private readonly textState = computed(() => {
    const workshop = this.workshop();
    if (
      !workshop?.enabled ||
      workshop.transport?.enabled === false ||
      workshop.contributionId !== this.progress()?.contributionId
    )
      return 'unavailable';
    const provider = this.sandbox.preflightProvider();
    const proposal = workshop.proposal;
    const latest =
      proposal ?? workshop.history.find((item) => !!item.adoptedAt);
    if (latest?.adoptedAt)
      return matchesSandboxAi(provider, latest.provenance)
        ? 'ready'
        : 'unavailable';
    if (workshop.mission?.delivery === 'uncertain') return 'uncertain';
    if (
      workshop.mission?.delivery === 'failed' ||
      workshop.mission?.status === 'failed' ||
      proposal?.obsolete ||
      (proposal &&
        (proposal.sourceVersion !== workshop.sourceVersion ||
          !matchesSandboxAi(provider, proposal.provenance)))
    )
      return 'unavailable';

    // Saving individual drafts can retire the proposal. The calendar then
    // attests the configured provider for each remaining social passage.
    if (!proposal && this.slots().size !== this.deliveryGoal)
      return 'preparing';
    const order = this.order();
    const versions = this.capability()?.approvedTextVersions;
    if (
      order &&
      versions &&
      order.social.every((item) => versions[item.id] === item.version) &&
      order.website.every(
        ({ obligation, evidence }) =>
          !!evidence || versions[obligation.id] === obligation.version
      )
    )
      return 'ready';
    return proposal ? 'adoption' : 'preparing';
  });
  private generation = 0;
  readonly eligible = computed(() => {
    const journey = this.sandbox.journey();
    return (
      this.sandbox.available() &&
      this.sandbox.preflightAvailable() &&
      journey?.contributionType === 'sponsorship_interest' &&
      journey.currency === 'CAD' &&
      Number.isSafeInteger(journey.amountMinor) &&
      journey.amountMinor > 0 &&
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
  private readonly calendarReady = computed(
    () =>
      this.deliveryGoal > 0 &&
      this.calendarReservations().length === this.deliveryGoal
  );
  readonly steps = computed(() => [
    { id: 'payment', done: this.bound() && !!this.sandbox.journey() },
    { id: 'profile', done: this.profileReady() },
    { id: 'review', done: this.reviewReady() },
    { id: 'preflight', done: this.textState() === 'ready' },
    ...(this.deliveryGoal
      ? [
          { id: 'schedule', done: this.calendarReady() },
          {
            id: 'authorization',
            done: this.social().every(({ id }) => {
              const job = this.byPassage().get(id);
              if (job)
                return ['approved', 'publishing', 'published'].includes(
                  job.status
                );
              // A collective may not have a delivery until another sponsor joins.
              return (
                this.waitingGroup().has(id) &&
                this.slots().get(id)?.slot?.reservation
                  ?.sandboxDispatchRecorded === true
              );
            })
          },
          ...this.deliveryLanes().map(({ lane, total, confirmed }) => ({
            id: lane + 'Delivery',
            done: confirmed === total
          }))
        ]
      : []),
    ...(this.order()?.website.length
      ? [{ id: 'website', done: !this.webPending() }]
      : [])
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
        ) ?? this.deliveries().find((item) => item.status !== 'published');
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
        this.progress.set(null);
        this.byPassage.set(new Map());
        this.waitingGroup.set(new Set());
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
      this.admin.identity()?.sessionId,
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
      result.amountMinor !== this.sandbox.journey()?.amountMinor ||
      result.currency !== 'CAD' ||
      JSON.stringify(result.feeds) !== JSON.stringify(feeds)
    )
      throw new Error('FLOW_UNAVAILABLE');
  }

  async start(): Promise<void> {
    const consent = this.accepted();
    if (
      !this.eligible() ||
      this.sandbox.trackingFailed() ||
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
      const result = await read(() =>
        this.admin.getSponsorshipProgress(this.admin.getSavedAdminToken(), id)
      );
      const dossier = result.dossier;
      if (
        result.status !== 'ok' ||
        !dossier ||
        dossier.contributionId !== id ||
        dossier.amountMinor !== this.capability()?.amountMinor ||
        dossier.currency !== 'CAD' ||
        !dossier.publicConsent ||
        dossier.paymentStatus !== 'paid' ||
        !sandboxOrder(dossier)?.supported
      )
        throw new Error('FLOW_UNAVAILABLE');
      this.progress.set(dossier);
      await this.advanceProfile({ id, read, once });
      if (
        this.active() &&
        generation === this.generation &&
        ![
          'authorization',
          'sending',
          'grouping',
          'scheduling',
          'website'
        ].includes(this.phase())
      ) {
        this.byPassage.set(new Map());
        this.waitingGroup.set(new Set());
      }
    } catch (error) {
      if (generation === this.generation && session === this.session()) {
        this.phase.set(
          error instanceof Error && error.message === 'FLOW_UNCERTAIN'
            ? 'uncertain'
            : 'unavailable'
        );
        this.active.set(false);
        this.accepted.set(null);
        this.byPassage.set(new Map());
        this.waitingGroup.set(new Set());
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
      record.amount !== this.progress()!.amountMinor / 100 ||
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
          feedChannels: this.channels(),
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
    const textState = this.textState();
    if (textState === 'unavailable') throw new Error('FLOW_UNAVAILABLE');
    if (textState === 'uncertain') throw new Error('FLOW_UNCERTAIN');
    if (textState !== 'ready') {
      this.phase.set(textState);
      if (workshop.mission || workshop.proposal) return;
      // The observation can change after consent. Continuing a simulation never
      // widens that consent into a new, potentially billable preparation.
      if (this.accepted() !== this.sandbox.preflightProvider())
        throw new Error('FLOW_UNAVAILABLE');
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
    if (!this.deliveryGoal) {
      this.byPassage.set(new Map());
      this.waitingGroup.set(new Set());
      this.finishOrWaitForWebsite();
      return;
    }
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
      if (!this.calendarReservations().length) {
        this.phase.set(this.calendarPhase());
        return;
      }
    }
    return this.advancePublications(run);
  }

  private calendarPhase() {
    return [...this.slots().values()].some((item) => item.state === 'ready')
      ? ('calendar' as const)
      : ('calendar_waiting' as const);
  }

  private async advancePublications(run: FlowRun): Promise<void> {
    const { id, read } = run;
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
    const { matched, waiting } = sandboxDeliveries(
      this.social(),
      this.slots(),
      state,
      this.progress()!
    );
    this.byPassage.set(matched);
    this.waitingGroup.set(waiting);
    if (await this.configurePublications(state, run)) {
      // Each destination check, settings update and worker start can run only
      // once per checkpoint. Re-read the effect before taking the next step.
      if (this.document.visibilityState !== 'hidden')
        return this.advancePublications(run);
      return;
    }
    if (this.deliveries().some((job) => job.status === 'draft')) {
      this.phase.set('authorization');
    } else if (!this.calendarReady()) {
      this.phase.set(this.calendarPhase());
    } else if (matched.size > this.confirmedDeliveries()) {
      this.phase.set('sending');
    } else if (matched.size + waiting.size < this.deliveryGoal) {
      this.phase.set('scheduling');
    } else if (waiting.size) {
      this.phase.set('grouping');
    } else this.finishOrWaitForWebsite();
  }

  private async configurePublications(
    state: PublicationAutomationState,
    { once }: FlowRun
  ): Promise<boolean> {
    const destinations = new Set(
      this.calendarReservations().map((item) => item.slot!.feedId)
    );
    for (const feedId of destinations) {
      const feed = state.feeds.find((item) => item.id === feedId);
      if (!feed || !feed.configured) throw new Error('FLOW_UNAVAILABLE');
      if (feed.connection !== 'ready') {
        await once('check-' + feedId, () =>
          this.admin.publicationAutomation({ action: 'check', feedId })
        );
        return true;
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
        return true;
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
      return true;
    }
    return false;
  }

  private finishOrWaitForWebsite(): void {
    if (this.webPending()) {
      this.phase.set('website');
      return;
    }
    this.phase.set('complete');
    this.active.set(false);
    this.accepted.set(null);
  }
}
