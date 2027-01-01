import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  input,
  signal,
  viewChild
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';

import type { CockpitBlockState } from './cockpit-block.js';

const tabs = ['indicators', 'operations', 'activity'] as const;
type ReportTab = (typeof tabs)[number];

export interface FundReportSource {
  readonly id: 'metrics' | 'obligations' | 'dashboard' | 'activity';
  readonly tab: ReportTab;
  readonly label: string;
  readonly state: CockpitBlockState;
  readonly readAt: string | null;
  readonly dateLabel: string;
  readonly recordTime?: string;
  readonly recordDateLabel?: string;
  readonly stale: boolean;
  readonly partial: boolean;
  readonly error?: string;
  readonly refresh: () => void;
}

@Component({
  selector: 'openg7-fund-report',
  standalone: true,
  imports: [TranslatePipe, AdminIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './fund-report.component.html',
  styleUrls: ['../admin-ui/admin-controls.css', './fund-report.component.css']
})
export class FundReportComponent {
  readonly sources = input.required<readonly FundReportSource[]>();
  readonly activityDay = input<string>();
  readonly tabs = tabs;
  readonly tab = signal<ReportTab>('indicators');
  readonly sourcesOpen = signal(false);
  readonly activeSources = computed(() =>
    this.sources().filter((source) => source.tab === this.tab())
  );
  readonly loading = computed(() =>
    this.activeSources().some((source) => source.state === 'loading')
  );
  readonly partial = computed(() =>
    this.activeSources().some(
      (source) => source.partial || !['ready', 'loading'].includes(source.state)
    )
  );
  readonly unavailable = computed(() =>
    this.activeSources().every(
      (source) =>
        !source.stale &&
        ['unavailable', 'error', 'forbidden'].includes(source.state)
    )
  );
  readonly stale = computed(() =>
    this.activeSources().some((source) => source.stale)
  );
  private readonly content =
    viewChild.required<ElementRef<HTMLElement>>('content');
  private readonly sourcesTitle =
    viewChild<ElementRef<HTMLElement>>('sourcesTitle');
  private readonly sourcesButton =
    viewChild.required<ElementRef<HTMLButtonElement>>('sourcesButton');

  constructor() {
    afterRenderEffect(() => this.sourcesTitle()?.nativeElement.focus());
  }

  selectTab(tab: ReportTab): void {
    this.tab.set(tab);
    this.sourcesOpen.set(false);
    this.content().nativeElement.scrollTop = 0;
  }

  moveTab(event: KeyboardEvent, current: ReportTab): void {
    const index = tabs.indexOf(current);
    let next: ReportTab;
    switch (event.key) {
      case 'ArrowLeft':
        next = tabs[(index + tabs.length - 1) % tabs.length]!;
        break;
      case 'ArrowRight':
        next = tabs[(index + 1) % tabs.length]!;
        break;
      case 'Home':
        next = tabs[0];
        break;
      case 'End':
        next = tabs[tabs.length - 1]!;
        break;
      default:
        return;
    }
    event.preventDefault();
    this.selectTab(next);
    (event.currentTarget as HTMLElement).parentElement
      ?.querySelector<HTMLButtonElement>('#report-tab-' + next)
      ?.focus();
  }

  toggleSources(): void {
    this.sourcesOpen.update((open) => !open);
    this.content().nativeElement.scrollTop = 0;
    if (!this.sourcesOpen()) this.sourcesButton().nativeElement.focus();
  }

  closeSources(event: Event): void {
    if (!this.sourcesOpen()) return;
    event.preventDefault();
    event.stopPropagation();
    this.toggleSources();
  }

  refreshActive(): void {
    for (const source of this.activeSources()) {
      if (source.state !== 'loading') source.refresh();
    }
  }
}
