import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  signal,
  viewChild,
  type ElementRef,
  type AnimationCallbackEvent,
  viewChildren
} from '@angular/core';
import {
  publicationLane,
  type PublicationLane,
  type PublicationDelivery,
  type PublicationPreparationQueue
} from '@openg7/funding-core';

import { AdminSandboxService } from '../../services/admin-sandbox.service.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';
import { AdminPublicationChainComponent } from '../admin-sponsors/admin-publication-chain.component.js';
import { calendarDestination } from '../admin-sponsors/publication-calendar-cards.js';

/** Queue reads suggest partners. Each dossier retains its own Calendar AI decisions. */
@Component({
  selector: 'openg7-engine-collective-plans',
  standalone: true,
  imports: [AdminPublicationChainComponent, AdminIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['../admin-ui/admin-controls.css'],
  styles: [
    `
      :host {
        display: grid;
        min-width: 0;
        gap: 0.75rem;
      }

      .cards {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
        gap: 0.75rem;
        max-height: 46dvh;
        overflow: auto;
        padding: 0.6rem 0.25rem;
      }
      .cards article {
        background: var(--admin-surface, #103747);
        display: grid;
        align-content: start;
        gap: 0.6rem;
        border-bottom: 3px solid var(--admin-accent);
      }

      .cards.agenda {
        grid-template-columns: minmax(0, 1fr);
        container-type: inline-size;
        align-content: start;
      }
      .agenda h3 {
        margin: 0.25rem 0;
        font-size: 1rem;
        display: flex;
        align-items: center;
        gap: 0.6rem;
      }
      .agenda h3::after {
        content: '';
        flex: 1;
        border-top: 1px solid var(--admin-border);
      }
      .agenda time {
        font-size: 1.15rem;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        color: var(--admin-accent);
      }
      .agenda article {
        border-bottom: 1px solid var(--admin-border);
        border-inline-start: 3px solid var(--admin-accent);
        align-items: center;
      }
      .agenda h4 {
        margin: 0;
      }
      .agenda .past {
        border-inline-start-color: var(--room-amber);
      }
      .agenda .past time {
        color: var(--room-amber);
      }
      @container (min-width:52rem) {
        .agenda article {
          grid-template-columns:
            8rem minmax(9rem, 1fr) minmax(10rem, 1.4fr)
            minmax(8rem, 1fr);
        }
        .agenda article details {
          grid-column: 2/-1;
          grid-row: 2;
        }
      }
      header {
        display: flex;
        align-items: center;
        gap: 0.55rem;
      }
      openg7-admin-icon {
        background: #0876ae;
        color: white;
        border-radius: 0.55rem;
        padding: 0.45rem;
        display: flex;
      }
      .badge {
        justify-self: start;
        border: 1px solid currentColor;
        border-radius: 1rem;
        padding: 0.2rem 0.55rem;
        font-size: 0.85rem;
      }
      summary {
        cursor: pointer;
      }
      .copy {
        white-space: pre-wrap;
      }
      [aria-pressed='true'],
      .selected {
        outline: 2px solid var(--admin-accent);
        outline-offset: -2px;
      }
      footer {
        position: sticky;
        bottom: 0;
        z-index: 2;
        padding: 0.75rem;
        background: var(--admin-surface, #103747);
        border-top: 1px solid var(--admin-border);
      }
      .actions {
        display: flex;
        gap: 0.5rem;
        flex-wrap: wrap;
        align-items: center;
      }
      article {
        padding: 0.8rem;
        border: 1px solid var(--admin-border);
        border-radius: 0.8rem;
        min-width: 0;
        overflow-wrap: anywhere;
      }
      p {
        margin: 0;
      }
      h4 {
        margin: 0 0 0.6rem;
        color: var(--admin-accent);
      }
      button {
        max-width: 100%;
        white-space: normal;
      }
    `
  ],
  template: `
    @if (loading()) {
      <span role="status">{{ t('reading') }}</span>
    }
    @if (failed()) {
      <p role="alert">{{ t('failed') }}</p>
    }
    @if (queue(); as page) {
      <div class="actions">
        @for (f of filters; track f) {
          @if (f !== 'waiting' || lane() === 'collective') {
            <button
              class="admin-button"
              type="button"
              [attr.aria-pressed]="filter() === f"
              (click)="filter.set(f)"
            >
              {{ t(f) }} ({{ count(f) }})
            </button>
          }
        }
      </div>
      @let agenda = lane() === 'individual';
      @if (agenda) {
        <strong>{{ t('agenda') }}</strong>
        <p>
          {{
            t(
              sandbox.preflightProvider() === 'cohere'
                ? 'cohereInfo'
                : 'mockInfo'
            )
          }}
        </p>
      }
      <div class="cards" [class.agenda]="agenda">
        @for (card of visible(); track card.entry.draftId) {
          @if (agenda && (!$index || visible()[$index - 1].day !== card.day)) {
            <h3>{{ card.day }}</h3>
          }
          <article
            [class.past]="card.past"
            data-og7="queue-card"
            [class.selected]="selected() === card.entry.draftId"
            (animate.leave)="leave($event, card.entry.draftId)"
          >
            @if (agenda) {
              @if (card.at) {
                <time [attr.datetime]="card.at">{{ card.hour }}</time>
              } @else {
                <span>—</span>
              }
            }
            <header>
              <openg7-admin-icon
                [name]="card.destination.icon"
                [filled]="true"
              /><strong
                >{{ card.destination.platform }} ·
                {{ card.destination.account }}</strong
              >
            </header>
            <h4>
              {{ card.entry.name }}
              @if (agenda && card.cohere) {
                <br /><small data-og7="cohere-slot">{{
                  t('cohereSlot')
                }}</small>
              }
            </h4>
            <span class="badge">{{ t(card.state) }}</span>
            @if (!agenda && card.date) {
              <p>{{ card.date }} (Toronto)</p>
            }
            @if (card.plan >= 0) {
              <p>
                {{ t('batch') }} {{ card.plan + 1 }} ·
                {{ plans()[card.plan].members.length }} {{ t('members') }}
              </p>
            }
            @if (card.entry.simulation?.text; as text) {
              <details>
                <summary>{{ t('copy') }}</summary>
                <p class="copy">{{ text }}</p>
              </details>
            }
            @if (
              !agenda && (card.plan >= 0 || card.entry.simulation?.obligationId)
            ) {
              <button
                type="button"
                class="admin-button"
                [disabled]="locked()"
                (click)="open(card.entry.draftId, card.plan)"
              >
                {{ t('inspect') }}
              </button>
            }
          </article>
        } @empty {
          <p role="status">{{ t('none') }}</p>
        }
      </div>
      @if (page.offset || page.hasMore) {
        <div class="actions">
          <button
            type="button"
            class="admin-button"
            [disabled]="locked() || !page.offset"
            (click)="read(page.offset - page.limit)"
          >
            {{ t('previous') }}
          </button>
          <span
            >{{ page.offset + 1 }}–{{ page.offset + page.entries.length }} /
            {{ page.total }}</span
          >
          <button
            type="button"
            class="admin-button"
            [disabled]="locked() || !page.hasMore"
            (click)="read(page.offset + page.limit)"
          >
            {{ t('next') }}
          </button>
        </div>
      }
      @if (single(); as item) {
        <article #review tabindex="-1">
          <h4>{{ item.name }}</h4>
          <openg7-admin-publication-chain
            [contributionId]="item.sponsorshipId"
            [obligationId]="item.simulation!.obligationId!"
            [publicationFormat]="item.publicationFormat!"
            [sandboxProvider]="sandbox.preflightProvider()"
            [showOverview]="false"
            [autoRead]="true"
            [showPreflightLink]="false"
          />
        </article>
      }
      @if (optimizing()) {
        <p #review tabindex="-1">{{ t('explanation') }}</p>
        @if (plans().length) {
          <label
            >{{ t('choose') }}
            <select
              #choice
              [disabled]="locked()"
              [value]="index()"
              (change)="index.set(+choice.value)"
              data-og7="collective-plan"
            >
              @for (plan of plans(); track $index) {
                <option [value]="$index">
                  {{ plan.destination.account }} ·
                  {{ plan.destination.platform }} · {{ t('batch') }}
                  {{ $index + 1 }} ({{ plan.members.length }})
                </option>
              }
            </select>
          </label>
          @if (plans()[index()]; as plan) {
            <p>{{ t('review') }}</p>
            @for (member of plan.members; track member.draftId) {
              <article data-og7="collective-partner">
                <h4>{{ member.name }}</h4>
                <openg7-admin-publication-chain
                  [contributionId]="member.sponsorshipId"
                  [obligationId]="member.obligationId"
                  [publicationFormat]="plan.publicationFormat"
                  [sandboxProvider]="sandbox.preflightProvider()"
                  [showOverview]="false"
                  [autoRead]="true"
                  [showPreflightLink]="false"
                />
              </article>
            }
          }
        } @else {
          <p role="status">{{ t('empty') }}</p>
        }
      }
    }
    <footer class="actions">
      <button
        type="button"
        class="admin-button"
        [disabled]="locked()"
        (click)="read(queue()?.offset ?? 0)"
      >
        {{ t('refresh') }}
      </button>
      @if (lane() === 'collective') {
        <button
          type="button"
          class="admin-button"
          data-og7="optimize-collectives"
          [disabled]="locked() || !queue()"
          (click)="open('', 0)"
        >
          {{ t('optimize') }}
        </button>
      }
    </footer>
  `
})
export class EngineCollectivePlansComponent {
  private readonly admin = inject(FundingAdminService);
  private readonly i18n = inject(FundingI18nService);
  private readonly lifetime = inject(DestroyRef);
  readonly sandbox = inject(AdminSandboxService);
  readonly queue = signal<PublicationPreparationQueue | null>(null);
  readonly index = signal(0);
  readonly failed = signal(false);
  readonly loading = signal(false);
  private readonly chains = viewChildren(AdminPublicationChainComponent);
  readonly locked = computed(
    () =>
      this.loading() ||
      this.chains().some((chain) => !!chain.pending() || !!chain.batchAction())
  );
  readonly lane = input.required<PublicationLane>();
  readonly selected = signal('');
  readonly optimizing = signal(false);
  readonly single = computed(() =>
    this.queue()?.entries.find((x) => x.draftId === this.selected())
  );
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
    'blocked'
  ];
  private removed = new Set<string>();
  ngOnInit() {
    void this.read();
  }
  readonly deliveries = signal<PublicationDelivery[]>([]);
  readonly cards = computed(() => {
    const page = this.queue();
    const dateFormat = new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      dateStyle: 'medium',
      timeStyle: 'short',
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
    if (!page || page.offset) return drafts;
    const approved = this.deliveries()
      .filter(
        (job) =>
          job.status === 'approved' &&
          publicationLane(job.publicationFormat) === this.lane()
      )
      .map((job) => ({
        entry: {
          draftId: 'delivery-' + job.id,
          name: job.sponsors.map((sponsor) => sponsor.name).join(', '),
          simulation: { text: job.message, obligationId: undefined }
        },
        waiting: false,
        state: 'ready',
        cohere: false,
        ...timing(job.scheduledAt),
        destination: calendarDestination(job.feedId),
        plan: -1
      }));
    return [...drafts, ...approved];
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
    if (this.lane() !== 'individual') return rows;
    return rows.sort(
      (a, b) =>
        Number(!a.at) - Number(!b.at) ||
        Number(a.past) - Number(b.past) ||
        (a.past ? b.instant - a.instant : a.instant - b.instant)
    );
  });
  open(id: string, plan: number) {
    this.index.set(Math.max(0, plan));
    this.selected.set(plan < 0 ? id : '');
    this.optimizing.set(plan >= 0);
    setTimeout(() => this.review()?.nativeElement.focus());
  }
  readonly review = viewChild<ElementRef<HTMLElement>>('review');
  leave(event: AnimationCallbackEvent, id: string) {
    if (
      !this.removed.delete(id) ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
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
  t(key: string) {
    return this.i18n.t('admin.engineRoom.cockpit.assembly.optimizer.' + key);
  }
  async read(offset = 0) {
    if (
      this.locked() ||
      !this.sandbox.available() ||
      this.admin.identity()?.role !== 'owner'
    )
      return;
    const generation = this.admin.sessionGeneration();
    this.loading.set(true);
    this.failed.set(false);
    this.removed.clear();
    this.optimizing.set(false);
    this.selected.set('');
    this.index.set(0);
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
          .filter((job) => job.status === 'approved')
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
      this.deliveries.set(deliveries);
      this.queue.set(state.queue);
    } catch {
      this.queue.set(null);
      this.failed.set(true);
    } finally {
      this.loading.set(false);
    }
  }
}
