import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
  afterNextRender,
  Injector
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { SiteMusicComponent } from '../site-music/site-music.component.js';
import { LanguageToggleComponent } from '../language-toggle/language-toggle.component.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';

@Component({
  selector: 'openg7-funding-header',
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive,
    TranslatePipe,
    LanguageToggleComponent,
    SiteMusicComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .private-space {
        grid-template-areas: 'brand nav actions' 'links links links';
        grid-template-columns: auto 1fr auto;
        min-height: 0;
        row-gap: 0;
        padding-inline: 3%;
      }
      .private-space .builders-brand {
        text-transform: none;
      }
      .private-space .builders-brand strong {
        font:
          bold 1.23rem Georgia,
          serif;
      }
      .private-nav {
        font:
          bold 1.1rem Georgia,
          serif;
        margin-left: 2vw;
      }
      .private-nav span {
        border-bottom: 3px solid #d39416;
        padding-block: 0.6rem;
      }
      .private-space .site-links {
        grid-area: links;
        flex-wrap: wrap;
      }
      .site-links[hidden] {
        display: none;
      }
      .private-space button {
        width: 2.75rem;
        height: 2.75rem;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: white;
        border: 1px solid var(--border-color);
        color: var(--color-primary);
      }
      button svg {
        width: 1.4rem;
        stroke: currentColor;
        stroke-width: 2;
      }
      @media (max-width: 820px) {
        .private-space {
          grid-template-areas: 'brand actions' 'nav nav' 'links links';
          grid-template-columns: minmax(0, 1fr) auto;
          column-gap: 0.4rem;
        }
        .private-space .builders-brand strong {
          font-size: 1rem;
        }
        .private-nav {
          margin: 0;
          font-size: 1rem;
          gap: 1.5rem;
        }
        .private-space .nav-actions {
          gap: 0.35rem;
        }
      }
    `
  ],
  template: `
    <header class="builders-nav" [class.private-space]="sponsorship()">
      <a
        class="builders-brand"
        [routerLink]="homePath()"
        [attr.aria-label]="'funding.aria.brandHome' | translate"
      >
        <span class="brand-leaf" aria-hidden="true">◆</span>
        <span>
          <strong>{{ 'funding.brand.title' | translate }}</strong>
          <em>{{ 'funding.brand.organization' | translate }}</em>
        </span>
      </a>

      @if (sponsorship()) {
        <nav
          class="private-nav"
          [attr.aria-label]="'funding.followup.journey.space' | translate"
        >
          <span aria-current="page">{{
            'funding.followup.journey.space' | translate
          }}</span>
          <a [routerLink]="i18n.localizedPath('/support')">{{
            'funding.followup.journey.help' | translate
          }}</a>
        </nav>
      }
      <nav
        #siteLinks
        [hidden]="sponsorship() && !menuOpen()"
        [class.site-links]="sponsorship()"
        id="funding-navigation"
        [attr.aria-label]="'funding.aria.primaryNavigation' | translate"
      >
        <a
          [routerLink]="homePath()"
          routerLinkActive="active"
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="{ exact: true }"
          >{{ 'funding.nav.home' | translate }}</a
        >
        <a
          [routerLink]="aboutPath()"
          routerLinkActive="active"
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="{ exact: true }"
        >
          {{ 'funding.nav.about' | translate }}
        </a>
        <a
          [routerLink]="ecosystemPath()"
          routerLinkActive="active"
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="{ exact: true }"
        >
          {{ 'funding.nav.ecosystem' | translate }}
        </a>
        <a
          [routerLink]="musicPath()"
          routerLinkActive="active"
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="{ exact: true }"
          >{{ 'funding.nav.music' | translate }}</a
        >
        <a
          [routerLink]="shopPath()"
          routerLinkActive="active"
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="{ exact: true }"
          >{{ 'funding.nav.shop' | translate }}</a
        >
        <a
          [routerLink]="buildersPath()"
          routerLinkActive="active"
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="{ exact: true }"
          >{{ 'funding.nav.builders' | translate }}</a
        >
        <a
          [routerLink]="sponsorsPath()"
          routerLinkActive="active"
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="{ exact: true }"
          >{{ 'funding.nav.sponsors' | translate }}</a
        >
        <a
          [routerLink]="progressPath()"
          routerLinkActive="active"
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="{ exact: true }"
          data-og7="public-progress-nav"
        >
          {{ 'funding.nav.progress' | translate }}
        </a>
        <a
          [routerLink]="transparencyPath()"
          routerLinkActive="active"
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="{ exact: true }"
        >
          {{ 'funding.nav.transparency' | translate }}
        </a>
        @if (sponsorship()) {
          <a [routerLink]="homePath()" fragment="support">{{
            'funding.nav.supportCta' | translate
          }}</a>
        }
      </nav>

      <div class="nav-actions">
        <openg7-language-toggle></openg7-language-toggle>
        <openg7-site-music [inline]="true" />
        @if (sponsorship()) {
          <button
            type="button"
            [attr.aria-label]="'funding.aria.primaryNavigation' | translate"
            aria-controls="funding-navigation"
            [attr.aria-expanded]="menuOpen()"
            (click)="toggleMenu(siteLinks)"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="M3 6h18M3 12h18M3 18h18" />
            </svg>
          </button>
        } @else {
          <a
            class="nav-contribute"
            [routerLink]="homePath()"
            fragment="support"
            >{{ 'funding.nav.supportCta' | translate }}</a
          >
        }
      </div>
    </header>
  `
})
export class FundingHeaderComponent {
  readonly sponsorship = input(false);
  readonly menuOpen = signal(false);
  readonly i18n = inject(FundingI18nService);

  toggleMenu(links: HTMLElement): void {
    this.menuOpen.update((open) => !open);
    if (this.menuOpen()) {
      afterNextRender(() => links.querySelector('a')?.focus(), {
        injector: this.injector
      });
    }
  }
  private readonly injector = inject(Injector);
  readonly homePath = computed(() =>
    this.i18n.localizedPath('/fonds-des-batisseurs')
  );
  readonly aboutPath = computed(() =>
    this.i18n.localizedPath('/fonds-des-batisseurs/a-propos')
  );
  readonly ecosystemPath = computed(() =>
    this.i18n.localizedPath('/ecosystem')
  );
  readonly musicPath = computed(() => this.i18n.localizedPath('/music'));
  readonly shopPath = computed(() => this.i18n.localizedPath('/boutique'));
  readonly buildersPath = computed(() =>
    this.i18n.localizedPath('/batisseurs')
  );
  readonly sponsorsPath = computed(() =>
    this.i18n.localizedPath('/commanditaires')
  );
  readonly transparencyPath = computed(() =>
    this.i18n.localizedPath('/fonds-des-batisseurs/transparence')
  );
  readonly progressPath = computed(() =>
    this.i18n.localizedPath('/fonds-des-batisseurs/realisations')
  );
}
