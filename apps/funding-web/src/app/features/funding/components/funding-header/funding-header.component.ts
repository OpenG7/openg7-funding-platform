import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
  afterNextRender,
  Injector,
  ElementRef,
  viewChild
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
      .editorial {
        padding: 0.85rem max(3vw, (100% - 92rem) / 2);
        min-height: 0;
        column-gap: 1rem;
      }
      :is(.editorial, .private-space) .brand-leaf {
        width: 2rem;
        flex-shrink: 0;
        color: #ab6717;
      }
      .editorial .builders-brand {
        color: #103f36;
        text-transform: none;
      }
      .editorial .builders-brand strong {
        font:
          bold 1.15rem Georgia,
          serif;
      }
      :is(.editorial, .private-space) .builders-brand em {
        font-size: 0.72rem;
        letter-spacing: 0.16em;
        font-weight: 700;
        text-transform: uppercase;
      }
      .editorial .nav-contribute {
        background: #12483d;
        border-radius: 2rem;
        padding-inline: 1.1rem;
      }
      .editorial nav {
        justify-content: center;
        flex-wrap: wrap;
        overflow: visible;
        gap: 0.25rem 1.1rem;
      }
      .editorial nav a {
        font-size: 0.9rem;
      }
      .menu-trigger {
        display: none;
      }
      @media (min-width: 88rem) {
        .editorial {
          grid-template-areas: 'brand nav actions';
          grid-template-columns: auto 1fr auto;
        }
      }
      @media (max-width: 60rem) {
        .editorial {
          grid-template-areas: 'brand actions menu' 'nav nav nav';
          grid-template-columns: minmax(0, 1fr) auto auto;
          gap: 0 0.5rem;
        }
        .editorial nav {
          padding-top: 1rem;
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .editorial nav a {
          white-space: normal;
          min-height: 2.75rem;
        }
        .editorial:not(.interactive) openg7-site-music {
          display: none;
        }
        .editorial .nav-actions {
          display: grid;
          grid-auto-flow: column;
          grid-auto-columns: max-content;
          gap: 0.4rem;
        }
        .editorial .nav-contribute {
          display: none;
        }
        .editorial openg7-site-music {
          width: 2.9rem;
        }
        .editorial.interactive nav:not(.expanded) {
          display: none;
        }
        .editorial.interactive .menu-trigger {
          grid-area: menu;
          display: grid;
          place-items: center;
          background: #12483d;
          color: white;
          width: 2.75rem;
          height: 2.75rem;
          border: 0;
          border-radius: 50%;
        }
      }
      @media (min-width: 60.01rem) {
        .editorial .support-link {
          display: none;
        }
      }
      @media (max-width: 30rem) {
        .editorial .builders-brand strong {
          font-size: 1rem;
        }
        .editorial .builders-brand {
          gap: 0.3rem;
        }
        :is(.editorial, .private-space) .brand-leaf {
          width: 1.5rem;
        }
      }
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
    <header
      class="builders-nav"
      [class.editorial]="editorial()"
      [class.interactive]="interactive()"
      (keydown.escape)="closeMenu()"
      [class.private-space]="sponsorship()"
    >
      <a
        class="builders-brand"
        [routerLink]="homePath()"
        [attr.aria-label]="'funding.aria.brandHome' | translate"
      >
        @if (editorial() || sponsorship()) {
          <svg
            class="brand-leaf"
            viewBox="0 0 40 42"
            aria-hidden="true"
            fill="currentColor"
          >
            <path
              d="M20 1l4 8 5-3-2 13 6-6 1 4 6-1-3 8 3 1-12 9 1 4-8-2v6h-2v-6l-8 2 1-4L0 25l3-1-3-8 6 1 1-4 6 6-2-13 5 3z"
            />
          </svg>
        } @else {
          <span class="brand-leaf" aria-hidden="true">◆</span>
        }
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
      @if (editorial()) {
        <button
          #menuTrigger
          class="menu-trigger"
          data-og7="editorial-menu"
          type="button"
          aria-controls="funding-navigation"
          [attr.aria-label]="'funding.aria.primaryNavigation' | translate"
          [attr.aria-expanded]="menuOpen()"
          (click)="toggleMenu(siteLinks)"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path
              [attr.d]="
                menuOpen() ? 'M5 5L19 19M19 5L5 19' : 'M3 6h18M3 12h18M3 18h18'
              "
            />
          </svg>
        </button>
      }
      <nav
        [class.expanded]="menuOpen()"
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
        @if (sponsorship() || editorial()) {
          <a
            class="support-link"
            (click)="menuOpen.set(false)"
            [routerLink]="homePath()"
            fragment="support"
            >{{ 'funding.nav.supportCta' | translate }}</a
          >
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
  readonly editorial = input(false);
  readonly interactive = signal(false);

  constructor() {
    afterNextRender(() => this.interactive.set(true));
  }

  private readonly menuTrigger =
    viewChild<ElementRef<HTMLButtonElement>>('menuTrigger');
  closeMenu(): void {
    if (this.editorial() && this.menuOpen()) {
      this.menuOpen.set(false);
      this.menuTrigger()?.nativeElement.focus();
    }
  }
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
