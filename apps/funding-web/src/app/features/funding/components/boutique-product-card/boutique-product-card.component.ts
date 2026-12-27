import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import type { BoutiqueProduct } from '../../models/boutique-product.model.js';

/** Presentation molecule, local to the public boutique. */
@Component({
  selector: 'openg7-boutique-product-card',
  standalone: true,
  imports: [NgTemplateOutlet, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article
      data-og7="boutique-product"
      [attr.data-og7-id]="product().id"
      [attr.data-universe]="product().universe"
    >
      @if (
        product().availability === 'available' && product().productUrl;
        as url
      ) {
        <a
          [href]="url"
          target="_blank"
          rel="noopener noreferrer"
          [attr.aria-label]="
            'funding.boutique.product.viewAria'
              | translate: { product: product().titleKey | translate }
          "
        >
          <ng-container *ngTemplateOutlet="content"></ng-container>
        </a>
      } @else {
        <div class="card-content">
          <ng-container *ngTemplateOutlet="content"></ng-container>
        </div>
      }
    </article>

    <ng-template #content>
      <div class="product-visual">
        @if (visibleImage(); as image) {
          <img
            [src]="image.src"
            [alt]="image.altKey | translate"
            [style.object-fit]="image.fit ?? 'contain'"
            width="960"
            height="1200"
            loading="lazy"
            decoding="async"
            (error)="failedImageSrc.set(image.src)"
          />
        } @else {
          <div class="image-placeholder" data-og7="boutique-image-placeholder">
            <svg
              class="placeholder-mark"
              aria-hidden="true"
              viewBox="0 0 120 120"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <circle cx="60" cy="60" r="56" opacity=".5" stroke-width="1" />
              <circle
                cx="60"
                cy="60"
                r="51"
                stroke-dasharray="1 6"
                opacity=".7"
              />
              @switch (product().universe) {
                @case ('dragons') {
                  <path
                    d="M32 91Q53 75 47 60L28 64L42 50L23 44L47 42L33 26L65 39L78 50L93 54L89 68L75 64L60 65Q61 80 83 91ZM47 60L54 52M48 44L35 35M65 48L72 52L65 53ZM86 58L84 58M49 90Q57 85 57 78M62 84L69 91"
                  />
                }
                @case ('princesses') {
                  <path
                    d="M36 76L26 43L47 60L60 32L73 60L94 43L84 76ZM37 82H83M60 53L55 63L60 70L65 63Z"
                  />
                  <circle cx="26" cy="38" r="3" />
                  <circle cx="60" cy="27" r="3" />
                  <circle cx="94" cy="38" r="3" />
                }
                @case ('unicorns') {
                  <path
                    d="M33 88Q48 76 52 63L34 72L26 65L47 39L31 17L56 37L65 26L66 39Q91 47 91 82L77 73L81 91L65 80L62 91M56 37L47 39M48 49L51 48M33 64L35 64M65 40Q55 54 65 80M66 51L77 73M65 44L80 58"
                  />
                }
              }
              <path d="M60 100l2 3-2 3-2-3z" fill="currentColor" />
            </svg>
            <span>
              {{
                (product().image
                  ? 'funding.boutique.product.imageUnavailable'
                  : 'funding.boutique.product.imageComingSoon'
                ) | translate
              }}
            </span>
          </div>
        }
      </div>
      <div class="product-details">
        <span class="product-universe">{{
          'funding.boutique.universes.' + product().universe | translate
        }}</span>
        <span class="product-status">
          {{
            'funding.boutique.product.status.' + product().availability
              | translate
          }}
        </span>
        <h3>{{ product().titleKey | translate }}</h3>
        <p>{{ product().descriptionKey | translate }}</p>
        @if (formattedPrice(); as price) {
          <strong class="product-price" data-og7="boutique-product-price">{{
            price
          }}</strong>
        }
        @if (product().availability === 'available' && product().productUrl) {
          <span class="product-action">
            {{ 'funding.boutique.product.view' | translate }}
            <span aria-hidden="true">↗</span>
          </span>
        }
      </div>
    </ng-template>
  `,
  styleUrl: './boutique-product-card.component.css'
})
export class BoutiqueProductCardComponent {
  readonly product = input.required<BoutiqueProduct>();
  readonly locale = input.required<'fr-CA' | 'en'>();
  readonly failedImageSrc = signal<string | null>(null);
  readonly visibleImage = computed(() => {
    const image = this.product().image;
    return image?.src && image.src !== this.failedImageSrc() ? image : null;
  });
  readonly formattedPrice = computed(() => {
    const price = this.product().price;
    if (
      !price ||
      !Number.isSafeInteger(price.amountMinor) ||
      price.amountMinor < 0
    ) {
      return null;
    }
    return new Intl.NumberFormat(this.locale(), {
      style: 'currency',
      currency: price.currency,
      currencyDisplay: 'code'
    }).format(price.amountMinor / 100);
  });
}
