import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  DestroyRef,
  signal
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import type { AdminWorkQueueResponse } from '@openg7/funding-core';

import { campaignsPath } from '../../models/admin-campaigns-navigation.js';
import { preflightWorkspacePath } from '../../models/admin-preflight-workspace.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';

import { FundChainListComponent } from './fund-chain-list.component.js';
import {
  fundPlaces,
  type cockpitStationFacts,
  type FundUnit
} from './fund-chain.js';
import type { CockpitBlockState } from './cockpit-block.js';

@Component({
  selector: 'openg7-admin-fund-map',
  imports: [
    TranslatePipe,
    RouterLink,
    AdminIconComponent,
    FundChainListComponent,
    NgTemplateOutlet
  ],
  templateUrl: './admin-fund-map.component.html',
  styleUrl: './admin-fund-map.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdminFundMapComponent {
  readonly clock = input.required<number>();
  readonly facts = input.required<ReturnType<typeof cockpitStationFacts>>();
  readonly queueState = input.required<CockpitBlockState>();
  readonly queue = input.required<AdminWorkQueueResponse | null>();
  private readonly injector = inject(Injector);
  private readonly viewportQuery =
    inject(DOCUMENT).defaultView?.matchMedia('(min-width: 66rem)');
  readonly map = signal(false);
  constructor() {
    const media = this.viewportQuery;
    if (!media) return;
    const onResize = () => this.map.set(media.matches);
    afterNextRender(onResize);
    media.addEventListener('change', onResize);
    inject(DestroyRef).onDestroy(() =>
      media.removeEventListener('change', onResize)
    );
  }
  readonly campaignsPath = campaignsPath;
  readonly preflightPath = preflightWorkspacePath;
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  readonly stale = computed(() => {
    const queue = this.queue();
    return (
      !!this.counts() &&
      !!queue &&
      (this.queueState() === 'error' ||
        this.clock() - Date.parse(queue.generatedAt) > 300_000)
    );
  });
  readonly selection = signal<FundUnit | null>(null);
  readonly selectedPlace = computed(() =>
    this.places().find((place) => place.key === this.selection())
  );
  readonly zoom = signal(100);
  readonly counts = computed(() => {
    const queue = this.queue();
    return queue?.available && queue.coverage === 'complete'
      ? queue.actionCounts
      : undefined;
  });
  readonly actionTotal = computed(
    () => this.places().find((place) => place.key === 'pilotage')?.count ?? null
  );
  readonly places = computed(() =>
    fundPlaces(this.facts(), this.queue(), this.counts(), {
      state:
        !this.counts() && this.queueState() === 'ready'
          ? 'unavailable'
          : this.queueState(),
      stale: this.stale()
    })
  );
  select(key: FundUnit): void {
    this.selection.update((current) => (current === key ? null : key));
    if (this.map() && this.selection()) {
      const host = this.host.nativeElement;
      const trigger = host.ownerDocument.activeElement;
      afterNextRender(
        () => {
          if (
            !this.map() ||
            this.selection() !== key ||
            host.ownerDocument.activeElement !== trigger
          )
            return;
          host
            .querySelector<HTMLAnchorElement>('[data-og7="fund-map-open"]')
            ?.focus();
        },
        {
          injector: this.injector
        }
      );
    }
  }

  dismiss(event: Event, root: HTMLElement): void {
    if (!this.selection()) return;
    event.stopPropagation();
    root
      .querySelector<HTMLElement>(
        '[data-og7="fund-map-site"][data-og7-id="' + this.selection() + '"]'
      )
      ?.focus();
    this.selection.set(null);
  }

  pan(event: Event, viewport: HTMLElement, direction: -1 | 1): void {
    if (
      event.target !== viewport ||
      !this.map() ||
      viewport.scrollWidth <= viewport.clientWidth
    )
      return;
    event.preventDefault();
    // Finish the keyboard scroll before Tab moves focus to a station.
    viewport.scrollBy({ left: direction * 40, behavior: 'instant' });
  }

  reveal(link: HTMLElement): void {
    if (this.map() && link.matches(':focus-visible'))
      link.scrollIntoView({
        block: 'nearest',
        inline: 'center',
        behavior: 'instant'
      });
  }
  setZoom(next: number, viewport: HTMLElement): void {
    const previous = this.zoom();
    const nextZoom = Math.max(100, Math.min(200, next));
    if (nextZoom === 100) {
      this.zoom.set(100);
      viewport.scrollTo({ left: 0, top: 0, behavior: 'instant' });
      return;
    }
    if (nextZoom === previous) return;
    const centerX = viewport.scrollLeft + viewport.clientWidth / 2;
    const centerY = viewport.scrollTop + viewport.clientHeight / 2;
    this.zoom.set(nextZoom);
    afterNextRender(
      () => {
        viewport.scrollTo({
          left: (centerX * nextZoom) / previous - viewport.clientWidth / 2,
          top: (centerY * nextZoom) / previous - viewport.clientHeight / 2,
          behavior: 'instant'
        });
      },
      { injector: this.injector }
    );
  }
}
