import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  ElementRef,
  viewChild,
  afterNextRender,
  computed,
  inject,
  input,
  DestroyRef,
  signal
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { campaignsPath } from '../../models/admin-campaigns-navigation.js';
import { preflightWorkspacePath } from '../../models/admin-preflight-workspace.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';
import {
  type AdminNavigationLink,
  adminNavigation,
  navigationCount
} from '../admin-nav/admin-navigation.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';

const sites = [
  { key: 'contributions', x: 8, y: 57 },
  { key: 'invoices', x: 25, y: 59 },
  { key: 'sponsors', x: 41, y: 65 },
  { key: 'engineRoom', x: 57, y: 62 },
  { key: 'pilotage', x: 74, y: 61 },
  { key: 'publications', x: 91, y: 64 }
] as const satisfies ReadonlyArray<{
  key: AdminNavigationLink['key'];
  x: number;
  y: number;
}>;

// Only destinations shared by all signed-in roles belong on this map.
const destinations = adminNavigation.flatMap((group) => group.links);
const locations = sites.flatMap((site) => {
  const link = destinations.find(
    (entry) => entry.key === site.key && entry.visibility === 'session'
  );
  return link ? [{ ...site, link }] : [];
});

@Component({
  selector: 'openg7-admin-fund-map',
  imports: [TranslatePipe, RouterLink, AdminIconComponent],
  templateUrl: './admin-fund-map.component.html',
  styleUrl: './admin-fund-map.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdminFundMapComponent {
  readonly clock = input.required<number>();
  private readonly admin = inject(FundingAdminService);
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
  private readonly detailLink =
    viewChild<ElementRef<HTMLAnchorElement>>('detailLink');
  readonly stale = computed(() => {
    const queue = this.admin.workQueue();
    return (
      !!this.counts() &&
      !!queue &&
      this.clock() - Date.parse(queue.generatedAt) > 300_000
    );
  });
  readonly selection = signal<(typeof sites)[number]['key'] | null>(null);
  readonly selectedPlace = computed(() =>
    this.places().find((place) => place.key === this.selection())
  );
  readonly zoom = signal(100);
  readonly counts = computed(() => {
    const queue = this.admin.workQueue();
    return queue?.available && queue.coverage === 'complete'
      ? queue.actionCounts
      : undefined;
  });
  readonly actionTotal = computed(() => {
    const counts = this.counts();
    return counts ? navigationCount('attention', counts) : null;
  });
  readonly places = computed(() => {
    const counts = this.counts();
    return locations.map((site) => ({
      ...site,
      count:
        site.link.badgeKey && counts
          ? navigationCount(site.link.badgeKey, counts)
          : null
    }));
  });
  select(key: (typeof sites)[number]['key']): void {
    this.selection.update((current) => (current === key ? null : key));
    if (this.selection()) {
      afterNextRender(() => this.detailLink()?.nativeElement.focus(), {
        injector: this.injector
      });
    }
  }

  dismiss(event: Event, root: HTMLElement): void {
    if (!this.selection()) return;
    event.stopPropagation();
    root.querySelector<HTMLElement>('.place[aria-pressed="true"]')?.focus();
    this.selection.set(null);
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
