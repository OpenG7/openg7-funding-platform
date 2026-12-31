import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  signal,
  viewChild,
  linkedSignal,
  type AnimationCallbackEvent
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  publicationLane,
  type PublicationLane,
  type PublicationDelivery,
  type PublicationPreparationQueue
} from '@openg7/funding-core';

import { AdminSandboxService } from '../../services/admin-sandbox.service.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { EngineMotorComponent } from '../admin-ui/engine-motor.component.js';
import { adminMotionQuery } from '../admin-ui/admin-motion.js';
import { AdminPublicationChainComponent } from '../admin-sponsors/admin-publication-chain.component.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';
import { calendarDestination } from '../admin-sponsors/publication-calendar-cards.js';

@Component({
  selector: 'openg7-engine-collective-plans',
  standalone: true,
  imports: [
    RouterLink,
    AdminIconComponent,

    EngineMotorComponent,
    AdminPublicationChainComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './engine-collective-plans.component.html',
  styleUrls: [
    '../admin-ui/admin-controls.css',
    './engine-collective-plans.component.css'
  ]
})
export class EngineCollectivePlansComponent {
  private readonly admin = inject(FundingAdminService);
  private readonly i18n = inject(FundingI18nService);
  private readonly lifetime = inject(DestroyRef);
  readonly sandbox = inject(AdminSandboxService);
  readonly queue = signal<PublicationPreparationQueue | null>(null);
  readonly failed = signal(false);
  readonly loading = signal(false);
  readonly lane = input.required<PublicationLane>();
  readonly selected = signal('');

  readonly history = signal(false);
  readonly hasReceipts = computed(() =>
    this.deliveries().some(
      (job) =>
        job.status === 'published' &&
        publicationLane(job.publicationFormat) === this.lane()
    )
  );
  readonly chain = viewChild(AdminPublicationChainComponent);
  private readonly targetId = computed(() => this.shortcut()?.obligationId);
  readonly transmitting = linkedSignal(() => {
    this.targetId();
    return false;
  });
  readonly revision = signal(0);
  readonly phase = computed(() => {
    if (!this.transmitting()) return 'idle';
    const chain = this.chain();
    if (!chain || chain.busy() || chain.reading()) return 'transmit';
    if (chain.error()) return 'lost';
    if (chain.pending()) return 'uncertain';
    if (!chain.model()) return 'transmit';
    const card = chain.rows()[0];
    if (!card || card.error) return 'unavailable';
    if (
      card.state === 'replanning' ||
      card.state === 'held' ||
      ['queued', 'processing', 'waiting'].includes(card.job?.state ?? '')
    )
      return chain.polling() ? 'waitingReply' : 'uncertain';
    return 'received';
  });
  readonly spinning = computed(() =>
    ['transmit', 'waitingReply'].includes(this.phase())
  );
  toggleCalendar() {
    if (this.transmitting()) {
      this.closeCalendar();
      return;
    }
    this.revision.update((value) => value + 1);
    this.transmitting.set(true);
  }
  readonly shortcut = computed(() => {
    const card = this.current();
    if (
      !card?.past ||
      card.delivery ||
      this.history() ||
      this.schedule() ||
      !('sponsorshipId' in card.entry)
    )
      return null;
    const entry = card.entry;
    const obligationId = entry.simulation?.obligationId;
    return obligationId &&
      entry.sponsorshipId &&
      entry.publicationFormat &&
      !entry.deliveryId
      ? {
          obligationId,
          sponsorshipId: entry.sponsorshipId,
          format: entry.publicationFormat
        }
      : null;
  });
  closeCalendar() {
    this.transmitting.set(false);
    void this.read(this.queue()?.offset ?? 0);
  }
  readonly schedule = input(false);
  readonly capacities = signal(new Map<string, number>());
  readonly index = computed(() =>
    Math.max(
      0,
      this.cards().findIndex((c) => c.entry.draftId === this.selected())
    )
  );
  readonly current = computed(() => this.cards()[this.index()]);
  readonly windowCards = computed(() => {
    const cards = this.cards();
    const start = Math.max(0, Math.min(this.index() - 1, cards.length - 3));
    return cards.slice(start, start + 3);
  });
  step(delta: number) {
    const item = this.cards()[this.index() + delta];
    if (item) this.selected.set(item.entry.draftId);
  }
  readonly milestones = computed(() => {
    const card = this.current();
    if (!card) return [];
    const job = card.delivery;
    const sent = job?.status === 'published';
    const authorized =
      sent || job?.status === 'approved' || job?.status === 'publishing';
    return [
      ['editorial', !!card.entry.simulation?.text || authorized],
      ['calendar', authorized || (!!card.at && !card.past && card.reserved)],
      ...(this.lane() === 'collective'
        ? [
            [
              authorized && job?.sponsors.length === 1
                ? 'soloStep'
                : 'grouping',
              !!job?.batchId && (authorized || job.sponsors.length >= 2)
            ] as const
          ]
        : []),
      ['dispatch', sent],
      ['receipt', sent && !!job?.publishedAt]
    ].map(([key, done]) => ({ key: String(key), done: !!done }));
  });
  readonly imageFailed = signal('');
  readonly image = computed(() => {
    const card = this.current(),
      src = card?.delivery?.mediaUrl;
    if (!src || this.imageFailed() === src) return null;
    try {
      const url = new URL(src);
      return url.protocol === 'https:' && !url.username && !url.password
        ? src
        : null;
    } catch {
      return null;
    }
  });
  readonly filter = signal('all');
  readonly filters = [
    'all',
    'facebook',
    'linkedin',
    'expired',
    'waiting',
    'scheduled',
    'ready',
    'approval',
    'sending',
    'blocked'
  ];
  private removed = new Set<string>();
  private dirty = false;
  readonly observed = computed(() => {
    const at = this.queue()?.evaluatedAt;
    if (!at || !Number.isFinite(Date.parse(at))) return '';
    return new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      timeZone: 'America/Toronto',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZoneName: 'short'
    }).format(new Date(at));
  });
  constructor() {
    afterNextRender(() => void this.read());
  }
  invalidate() {
    if (this.lifetime.destroyed) return;
    if (this.transmitting()) {
      // Preserve the selected card until closeCalendar reloads the queue.
      this.chain()?.calendarChanged();
      return;
    }
    if (this.loading()) {
      this.dirty = true;
      return;
    }
    void this.read(this.queue()?.offset ?? 0);
  }
  readonly deliveries = signal<PublicationDelivery[]>([]);
  readonly cards = computed(() => {
    const page = this.queue();
    const dateFormat = new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'America/Toronto'
    });
    const shortDay = new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      dateStyle: 'medium',
      timeZone: 'America/Toronto'
    });
    const dayFormat = new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      dateStyle: 'full',
      timeZone: 'America/Toronto'
    });
    const hourFormat = new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short',
      timeZone: 'America/Toronto'
    });
    const timing = (at?: string | null) => {
      const instant = at ? Date.parse(at) : NaN;
      const valid = Number.isFinite(instant);
      const past = valid && instant <= Date.parse(page!.evaluatedAt);
      return {
        at: valid ? at : null,
        past,
        shortDay: valid ? shortDay.format(instant) : null,
        instant: valid ? instant : 0,
        day: valid ? dayFormat.format(instant) : this.t('unscheduled'),
        hour: valid ? hourFormat.format(instant) : '',
        date: valid ? dateFormat.format(instant) : null
      };
    };
    const drafts = (page?.entries ?? [])
      .filter(
        (entry) => publicationLane(entry.publicationFormat) === this.lane()
      )
      .map((entry) => {
        const delivery = this.deliveries().find(
          (job) => job.id === entry.deliveryId
        );
        const at =
          delivery?.scheduledAt ??
          entry.scheduledAt ??
          entry.simulation?.reservedAt;
        const expired = !!at && Date.parse(at) <= Date.parse(page!.evaluatedAt);
        const waiting =
          entry.nextOpportunity?.reason === 'GROUP_PARTICIPANTS_REQUIRED';
        const state =
          entry.status === 'needs_correction' ||
          entry.deliveryStatus === 'blocked'
            ? 'blocked'
            : expired
              ? 'expired'
              : entry.deliveryStatus === 'draft'
                ? 'approval'
                : waiting
                  ? 'waiting'
                  : at
                    ? 'scheduled'
                    : 'pending';
        return {
          entry,
          delivery,
          reserved:
            !!at &&
            Date.parse(at) === Date.parse(entry.simulation?.reservedAt ?? ''),
          feedId: entry.feedId,
          people: delivery?.sponsors?.length
            ? delivery.sponsors
            : [{ id: entry.sponsorshipId, name: entry.name }],
          waiting,
          state,
          cohere:
            entry.simulation?.cohereSlot === true &&
            !!at &&
            Date.parse(at) === Date.parse(entry.simulation.reservedAt!),
          ...timing(at),
          destination: calendarDestination(entry.feedId),
          plan: this.plans().findIndex((p) =>
            p.members.some((m) => m.draftId === entry.draftId)
          )
        };
      });
    if (!page) return [];
    const receipts = this.history() && !this.schedule();
    if (page.offset && !receipts) return drafts;
    const approved = this.deliveries()
      .filter(
        (job) =>
          (receipts
            ? job.status === 'published'
            : ['approved', 'publishing', 'uncertain'].includes(job.status)) &&
          publicationLane(job.publicationFormat) === this.lane()
      )
      .map((job) => ({
        entry: {
          draftId: 'delivery-' + job.id,
          name: job.sponsors.map((sponsor) => sponsor.name).join(', '),
          simulation: {
            text: job.message,
            obligationId: undefined,
            collective: undefined
          }
        },
        waiting: false,
        state:
          job.status === 'published'
            ? 'published'
            : job.status === 'publishing'
              ? 'sending'
              : job.status === 'uncertain'
                ? 'blocked'
                : 'ready',
        delivery: job,
        reserved: false,
        feedId: job.feedId,
        people: job.sponsors,
        cohere: false,
        ...timing(job.publishedAt ?? job.scheduledAt),
        destination: calendarDestination(job.feedId),
        plan: -1
      }));
    if (receipts) return approved.sort((a, b) => b.instant - a.instant);
    if (this.schedule()) return [...drafts, ...approved];
    const seen = new Set<string>();
    return [
      ...approved,
      ...drafts.filter((card) => {
        const id = card.delivery?.id;
        if (!id) return true;
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      })
    ];
  });
  matches(f: string, card: ReturnType<typeof this.cards>[number]) {
    return (
      f === 'all' ||
      card.destination.icon === f ||
      card.state === f ||
      (f === 'waiting' && card.waiting)
    );
  }
  count(f: string) {
    return this.cards().filter((c) => this.matches(f, c)).length;
  }
  readonly visible = computed(() => {
    const rows = this.cards().filter((c) => this.matches(this.filter(), c));

    return rows.sort(
      (a, b) =>
        Number(!a.at) - Number(!b.at) ||
        Number(a.past) - Number(b.past) ||
        (a.past ? b.instant - a.instant : a.instant - b.instant)
    );
  });
  leave(event: AnimationCallbackEvent, id: string) {
    if (
      !this.removed.delete(id) ||
      adminMotionQuery(event.target.ownerDocument.defaultView)?.matches !==
        false
    ) {
      event.animationComplete();
      return;
    }
    event.target
      .animate(
        [
          { transform: 'translateY(0)' },
          { transform: 'translateY(-12px)', offset: 0.4 },
          { transform: 'translateY(6px)', opacity: 0 }
        ],
        350
      )
      .finished.then(
        () => event.animationComplete(),
        () => event.animationComplete()
      );
  }
  readonly plans = computed(() => {
    const page = this.queue();
    const entries = new Map(
      page?.entries.map((entry) => [entry.draftId, entry])
    );
    return (page?.collectivePlans ?? []).flatMap((plan) => {
      const members = plan.members.flatMap((member) => {
        const entry = entries.get(member.draftId);
        return entry &&
          entry.feedId === plan.feedId &&
          entry.publicationFormat === plan.publicationFormat
          ? [
              {
                ...member,
                name: entry.name,
                sponsorshipId: entry.sponsorshipId
              }
            ]
          : [];
      });
      return members.length === plan.members.length && members.length >= 2
        ? [{ ...plan, members, destination: calendarDestination(plan.feedId) }]
        : [];
    });
  });
  t(key: string, params?: Record<string, unknown>) {
    return this.i18n.t(
      'admin.engineRoom.cockpit.assembly.optimizer.' + key,
      params
    );
  }
  async read(offset = 0) {
    if (
      this.loading() ||
      !this.sandbox.available() ||
      this.admin.identity()?.role !== 'owner'
    )
      return;
    const generation = this.admin.sessionGeneration();
    this.loading.set(true);
    this.failed.set(false);
    this.removed.clear();
    try {
      const state = await this.admin.publicationAutomation(undefined, {
        queueOffset: offset
      });
      if (
        this.lifetime.destroyed ||
        generation !== this.admin.sessionGeneration()
      )
        return;
      if (
        !('queue' in state) ||
        !state.queue ||
        state.queue.scope !== 'global' ||
        state.queue.offset !== offset ||
        !state.feeds.every((feed) => feed.mode === 'mock')
      ) {
        this.queue.set(null);
        this.failed.set(true);
        return;
      }
      const deliveries = (state.deliveries ?? []).filter(
        (job) => job.kind === 'sponsorship' && job.mode === 'mock'
      );
      const active = new Set([
        ...state.queue.entries.map((entry) => entry.draftId),
        ...deliveries
          .filter((job) =>
            this.history() && !this.schedule()
              ? job.status === 'published'
              : ['approved', 'publishing', 'uncertain'].includes(job.status)
          )
          .map((job) => 'delivery-' + job.id)
      ]);
      this.removed = new Set(
        this.queue()?.offset === offset &&
          !state.queue.hasMore &&
          !this.queue()?.hasMore &&
          !offset
          ? this.cards()
              .filter((c) => !active.has(c.entry.draftId))
              .map((c) => c.entry.draftId)
          : []
      );
      const previous = this.selected() || this.current()?.entry.draftId;
      this.selected.set(previous && active.has(previous) ? previous : '');
      this.capacities.set(
        new Map(state.feeds.map((feed) => [feed.id, feed.capacity]))
      );
      this.deliveries.set(deliveries);
      this.queue.set(state.queue);
    } catch {
      this.queue.set(null);
      this.failed.set(true);
    } finally {
      this.loading.set(false);
      if (this.dirty) {
        this.dirty = false;
        this.invalidate();
      }
    }
  }
}
