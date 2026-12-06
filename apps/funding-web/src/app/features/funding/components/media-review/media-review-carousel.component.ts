import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  afterRenderEffect,
  inject,
  input,
  signal,
  untracked,
  viewChild
} from '@angular/core';
import type { SponsorMediaWorkspaceAsset } from '@openg7/funding-core';

import type { MediaPreviewCollection } from './media-preview-collection.js';
import { MediaReviewThumbnailComponent } from './media-review-thumbnail.component.js';

/** Admin presentation molecule: a manual carousel; loading stays with the workspace. */
@Component({
  selector: 'openg7-media-review-carousel',
  standalone: true,
  imports: [MediaReviewThumbnailComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: [
    '../admin-ui/admin-controls.css',
    './media-review-carousel.component.css'
  ],
  template: `
    <section
      class="media-carousel"
      [attr.aria-label]="label()"
      data-og7="sandbox-media-carousel"
    >
      <button
        class="admin-button carousel-arrow"
        type="button"
        [attr.aria-label]="previousLabel()"
        [disabled]="edges().start"
        (click)="move(-1)"
        data-og7="media-carousel-previous"
      >
        ‹
      </button>
      <ul
        #track
        class="carousel-track"
        tabindex="0"
        [attr.aria-label]="label()"
        (scroll)="measure()"
        (keydown.arrowleft)="move(-1, $event)"
        (keydown.arrowright)="move(1, $event)"
        data-og7="media-carousel-track"
      >
        @for (asset of assets(); track asset.id + ':' + asset.version) {
          <li
            class="carousel-item"
            [attr.data-og7-id]="asset.id"
            [title]="asset.originalFilename"
          >
            <div class="carousel-image">
              <openg7-media-review-thumbnail
                [assetId]="asset.id"
                [version]="asset.version"
                [alt]="asset.altText || asset.originalFilename"
                [collection]="collection()"
              />
              <span
                class="carousel-status"
                [class.is-approved]="asset.reviewStatus === 'approved'"
                [attr.aria-label]="
                  asset.reviewStatus === 'approved'
                    ? approvedLabel()
                    : reviewLabel()
                "
                role="img"
                >{{ asset.reviewStatus === 'approved' ? '✓' : '·' }}</span
              >
              @if (
                collection().previews()[
                  collection().key(asset.id, asset.version)
                ]?.failed
              ) {
                <span
                  class="carousel-unavailable"
                  role="img"
                  [attr.aria-label]="unavailableLabel()"
                  >!</span
                >
              }
            </div>
            <span class="carousel-filename">{{ asset.originalFilename }}</span>
          </li>
        }
      </ul>
      <button
        class="admin-button carousel-arrow"
        type="button"
        [attr.aria-label]="nextLabel()"
        [disabled]="edges().end"
        (click)="move(1)"
        data-og7="media-carousel-next"
      >
        ›
      </button>
    </section>
  `
})
export class MediaReviewCarouselComponent {
  readonly assets = input.required<readonly SponsorMediaWorkspaceAsset[]>();
  readonly collection = input.required<MediaPreviewCollection>();
  readonly label = input.required<string>();
  readonly previousLabel = input.required<string>();
  readonly nextLabel = input.required<string>();
  readonly approvedLabel = input.required<string>();
  readonly reviewLabel = input.required<string>();
  readonly unavailableLabel = input.required<string>();
  readonly track = viewChild<ElementRef<HTMLElement>>('track');
  readonly edges = signal(
    { start: true, end: true },
    {
      equal: (a, b) => a.start === b.start && a.end === b.end
    }
  );
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private observer: ResizeObserver | null = null;

  constructor() {
    afterRenderEffect(() => {
      this.assets();
      const track = this.track()?.nativeElement;
      this.observer?.disconnect();
      if (!this.browser || !track) return;
      untracked(() => this.measure());
      if (typeof ResizeObserver !== 'undefined') {
        this.observer = new ResizeObserver(() => this.measure());
        this.observer.observe(track);
      }
    });
    inject(DestroyRef).onDestroy(() => this.observer?.disconnect());
  }

  measure(): void {
    const track = this.track()?.nativeElement;
    if (!this.browser || !track) return;
    const bounds = track.getBoundingClientRect();
    const first = track.firstElementChild?.getBoundingClientRect();
    const last = track.lastElementChild?.getBoundingClientRect();
    this.edges.set({
      start: !first || first.left >= bounds.left - 1,
      end: !last || last.right <= bounds.right + 1
    });
  }

  move(direction: -1 | 1, event?: Event): void {
    const track = this.track()?.nativeElement;
    if (!this.browser || !track) return;
    event?.preventDefault();
    track.scrollBy({
      left: direction * Math.max(88, track.clientWidth * 0.8),
      behavior: 'instant'
    });
    this.measure();
  }
}
