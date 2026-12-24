import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
  viewChildren
} from '@angular/core';
import type { PublicationPreparationQueue } from '@openg7/funding-core';

import { AdminSandboxService } from '../../services/admin-sandbox.service.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminPublicationChainComponent } from '../admin-sponsors/admin-publication-chain.component.js';
import { calendarDestination } from '../admin-sponsors/publication-calendar-cards.js';

/** Queue reads suggest partners. Each dossier retains its own Calendar AI decisions. */
@Component({
  selector: 'openg7-engine-collective-plans',
  standalone: true,
  imports: [AdminPublicationChainComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['../admin-ui/admin-controls.css'],
  styles: [
    `
      :host {
        display: grid;
        min-width: 0;
        gap: 0.75rem;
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
    <div class="actions">
      <button
        type="button"
        class="admin-button"
        data-og7="optimize-collectives"
        [disabled]="locked()"
        (click)="read()"
      >
        {{ t('optimize') }}
      </button>
      @if (loading()) {
        <span role="status">{{ t('reading') }}</span>
      }
    </div>
    @if (failed()) {
      <p role="alert">{{ t('failed') }}</p>
    }
    @if (queue(); as page) {
      <p>{{ t('explanation') }}</p>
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
    this.queue.set(null);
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
        this.failed.set(true);
        return;
      }
      this.queue.set(state.queue);
    } catch {
      this.failed.set(true);
    } finally {
      this.loading.set(false);
    }
  }
}
