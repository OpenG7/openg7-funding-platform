import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  inject,
  output,
  signal
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { FundingAdminService } from '../../services/funding-admin.service.js';
import {
  type AdminNavigationLink,
  adminNavigation,
  navigationCount
} from '../admin-nav/admin-navigation.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';

const sites = [
  { key: 'contributions', x: 8, y: 60 },
  { key: 'invoices', x: 23, y: 68 },
  { key: 'sponsors', x: 39, y: 59 },
  { key: 'engineRoom', x: 55, y: 66 },
  { key: 'pilotage', x: 71, y: 55 },
  { key: 'publications', x: 89, y: 66 }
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
  readonly closeMap = output<void>();
  private readonly admin = inject(FundingAdminService);
  private readonly injector = inject(Injector);
  readonly map = signal(
    inject(DOCUMENT).defaultView?.matchMedia('(min-width: 66rem)').matches ??
      false
  );
  readonly selection = signal<(typeof sites)[number]['key']>('sponsors');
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
  reveal(link: HTMLElement): void {
    if (this.map() && link.matches(':focus-visible'))
      link.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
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
