import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild
} from '@angular/core';
import type { PublicPublicationSchedule } from '@openg7/funding-core';

import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { resolveFundingApiBaseUrl } from '../../services/funding-api-base-url.js';
import { FundingPublicClient } from '../../services/funding-public.client.js';

type Entry = PublicPublicationSchedule['entries'][number];
type Filter = 'all' | Entry['flow'];

@Component({
  selector: 'openg7-publication-continuum',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './publication-continuum.component.html',
  styleUrl: './publication-continuum.component.css'
})
export class PublicationContinuumComponent {
  private readonly i18n = inject(FundingI18nService);
  private readonly client = new FundingPublicClient(resolveFundingApiBaseUrl());
  private readonly track = viewChild<ElementRef<HTMLElement>>('track');
  private readonly destroyRef = inject(DestroyRef);
  private controller?: AbortController;
  readonly instant = Date.parse;
  readonly filters = ['all', 'continuous', 'planned'] as const;
  readonly filter = signal<Filter>('all');
  readonly entries = signal<readonly Entry[]>([]);
  readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  readonly index = signal(0);
  readonly lastVisible = signal(0);
  readonly end = signal(true);
  readonly visible = computed(() =>
    this.entries().filter(
      (item) => this.filter() === 'all' || this.filter() === item.flow
    )
  );
  readonly format = computed(() => {
    const language = this.i18n.currentLanguage();
    return {
      day: new Intl.DateTimeFormat(language, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'America/Toronto'
      }),
      time: new Intl.DateTimeFormat(language, {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'America/Toronto'
      })
    };
  });

  constructor() {
    afterNextRender(() => {
      void this.load();
      const timer = setInterval(() => void this.load(), 30000);
      const observer = new ResizeObserver(() => this.measure());
      const track = this.track()!.nativeElement;
      observer.observe(track);
      // Children may change without resizing the viewport.
      const content = new MutationObserver(() => this.measure());
      content.observe(track, { childList: true });
      this.destroyRef.onDestroy(() => {
        clearInterval(timer);
        this.controller?.abort();
        observer.disconnect();
        content.disconnect();
      });
    });
  }

  t(key: string, params?: Record<string, number>) {
    return this.i18n.t('funding.continuum.' + key, params);
  }

  async load() {
    if (this.controller) return;
    const controller = new AbortController();
    this.controller = controller;
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const data = await this.client.publicationSchedule(controller.signal);
      if (this.destroyRef.destroyed) return;
      this.entries.set(
        data.entries.filter((entry) => Date.parse(entry.startsAt) > Date.now())
      );
      this.status.set('ready');
    } catch {
      this.entries.set([]);
      this.status.set('error');
    } finally {
      clearTimeout(timeout);
      this.controller = undefined;
    }
  }

  select(filter: Filter) {
    this.filter.set(filter);
    this.track()!.nativeElement.scrollLeft = 0;
    this.measure();
  }

  measure() {
    const el = this.track()?.nativeElement;
    if (!el) return;
    const stride =
      el.children.length > 1
        ? el.children[1]!.getBoundingClientRect().left -
          el.children[0]!.getBoundingClientRect().left
        : 0;
    this.index.set(stride ? Math.round(el.scrollLeft / stride) : 0);
    const count = stride
      ? Math.max(1, Math.round(el.clientWidth / stride))
      : el.children.length;
    this.lastVisible.set(Math.min(el.children.length, this.index() + count));
    this.end.set(el.scrollLeft + el.clientWidth >= el.scrollWidth - 2);
  }

  move(delta: number) {
    const el = this.track()!.nativeElement;
    const card = el.children[this.index() + delta];
    if (card)
      el.scrollBy({
        left:
          card.getBoundingClientRect().left - el.getBoundingClientRect().left
      });
  }
}
