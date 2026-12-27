import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  Injector,
  inject
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { FundingHeaderComponent } from '../../components/funding-header/funding-header.component.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { FundingSeoService } from '../../services/funding-seo.service.js';

interface AboutFoundation {
  readonly titleKey: string;
  readonly descriptionKey: string;
  readonly actionKey: string;
  readonly path: string;
  readonly fragment?: string;
}

@Component({
  selector: 'openg7-funding-about-page',
  standalone: true,
  imports: [CommonModule, RouterLink, TranslatePipe, FundingHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="edition about-page">
      <openg7-funding-header [editorial]="true"></openg7-funding-header>

      <section class="spread" aria-labelledby="about-title">
        <img
          data-og7="about-hero-image"
          src="/assets/openg7-valley-768.webp"
          srcset="
            /assets/openg7-valley-768.webp   768w,
            /assets/openg7-valley-1536.webp 1536w
          "
          sizes="(max-width: 52rem) 100vw, 50vw"
          width="1536"
          height="1024"
          fetchpriority="high"
          decoding="async"
          [alt]="'funding.aboutPage.hero.imageAlt' | translate"
        />

        <div class="intro">
          <span class="kicker">{{
            'funding.aboutPage.hero.kicker' | translate
          }}</span>
          <h1 id="about-title">
            OpenG7 <em>{{ 'funding.aboutPage.hero.title' | translate }}</em>
          </h1>
          <p>
            {{ 'funding.aboutPage.hero.description' | translate }}
          </p>

          <nav
            class="actions"
            [attr.aria-label]="'funding.aboutPage.hero.actionsAria' | translate"
          >
            <a
              class="primary"
              [routerLink]="homePath()"
              fragment="funding-purpose"
            >
              {{ 'funding.aboutPage.actions.understandFund' | translate }}
            </a>
            <a [routerLink]="ecosystemPath()">
              {{ 'funding.aboutPage.actions.discover' | translate }}
            </a>
          </nav>
        </div>
      </section>

      <section
        class="about-mission chapter"
        aria-labelledby="about-mission-title"
      >
        <header>
          <span class="kicker">{{
            'funding.aboutPage.mission.eyebrow' | translate
          }}</span>
          <h2 id="about-mission-title">
            {{ 'funding.aboutPage.mission.title' | translate }}
          </h2>
          <p>{{ 'funding.aboutPage.mission.description' | translate }}</p>
        </header>
        <div class="about-mission-grid">
          <article>
            <h3>{{ 'funding.aboutPage.mission.fund.title' | translate }}</h3>
            <p>
              {{ 'funding.aboutPage.mission.fund.description' | translate }}
            </p>
            <ul>
              <li *ngFor="let useKey of fundingUseKeys">
                {{ useKey | translate }}
              </li>
            </ul>
            <a
              class="about-text-link"
              [routerLink]="homePath()"
              fragment="support"
              >{{ 'funding.aboutPage.actions.support' | translate }}
              <span aria-hidden="true">→</span></a
            >
          </article>
          <article>
            <h3>{{ 'funding.aboutPage.mission.team.title' | translate }}</h3>
            <p>
              {{ 'funding.aboutPage.mission.team.description' | translate }}
            </p>
            <a class="about-text-link" [routerLink]="supportPath()">
              {{ 'funding.aboutPage.actions.askQuestion' | translate }}
              <span aria-hidden="true">→</span>
            </a>
          </article>
        </div>
      </section>

      <section
        class="about-foundations chapter night"
        aria-labelledby="about-foundations-title"
      >
        <header>
          <span class="kicker">{{
            'funding.aboutPage.foundations.eyebrow' | translate
          }}</span>
          <h2 id="about-foundations-title">
            {{ 'funding.aboutPage.foundations.title' | translate }}
          </h2>
        </header>
        <div>
          <article *ngFor="let foundation of foundations(); index as i">
            <span class="number" aria-hidden="true">0{{ i + 1 }}</span>
            <h3>{{ foundation.titleKey | translate }}</h3>
            <p>{{ foundation.descriptionKey | translate }}</p>
            <a
              class="about-text-link"
              [routerLink]="foundation.path"
              [fragment]="foundation.fragment"
            >
              {{ foundation.actionKey | translate }}
              <span aria-hidden="true">→</span>
            </a>
          </article>
        </div>
      </section>

      <section
        class="about-accountability chapter"
        aria-labelledby="about-accountability-title"
      >
        <header>
          <span class="kicker">{{
            'funding.aboutPage.accountability.eyebrow' | translate
          }}</span>
          <h2 id="about-accountability-title">
            {{ 'funding.aboutPage.accountability.title' | translate }}
          </h2>
        </header>
        <div class="about-mission-grid">
          <article>
            <h3>
              {{
                'funding.aboutPage.accountability.finances.title' | translate
              }}
            </h3>
            <p>
              {{
                'funding.aboutPage.accountability.finances.description'
                  | translate
              }}
            </p>
          </article>
          <article>
            <h3>
              {{
                'funding.aboutPage.accountability.recognition.title' | translate
              }}
            </h3>
            <p>
              {{
                'funding.aboutPage.accountability.recognition.description'
                  | translate
              }}
            </p>
            <a class="about-text-link" [routerLink]="sponsorsPath()">
              {{ 'funding.aboutPage.actions.sponsors' | translate }}
              <span aria-hidden="true">→</span>
            </a>
          </article>
        </div>
      </section>

      <section
        class="about-next chapter night"
        aria-labelledby="about-next-title"
      >
        <p class="motto">
          {{ 'funding.aboutPage.hero.statement' | translate }}
          <strong>{{
            'funding.aboutPage.hero.statementStrong' | translate
          }}</strong>
        </p>
        <h2 id="about-next-title">
          {{ 'funding.aboutPage.next.title' | translate }}
        </h2>
        <p>{{ 'funding.aboutPage.next.description' | translate }}</p>
        <div class="actions">
          <a class="primary" [routerLink]="homePath()" fragment="support">
            {{ 'funding.aboutPage.actions.contribute' | translate }}
          </a>
          <a [routerLink]="transparencyPath()">
            {{ 'funding.aboutPage.actions.transparency' | translate }}
          </a>
        </div>
      </section>

      <footer class="endnote">
        <a [routerLink]="homePath()">{{ 'funding.brand.title' | translate }}</a>
        <nav
          [attr.aria-label]="'funding.aboutPage.footer.ariaLabel' | translate"
        >
          <a [routerLink]="supportPath()">{{
            'funding.aboutPage.footer.help' | translate
          }}</a>
          <a [routerLink]="policyPath()">{{
            'funding.aboutPage.footer.policy' | translate
          }}</a>
        </nav>
      </footer>
    </main>
  `,
  styleUrls: ['../public-editorial.css', './funding-about-page.component.css']
})
export class FundingAboutPageComponent {
  private readonly i18n = inject(FundingI18nService);
  private readonly injector = inject(Injector);
  private readonly seo = inject(FundingSeoService);

  readonly homePath = computed(() =>
    this.i18n.localizedPath('/fonds-des-batisseurs')
  );
  readonly ecosystemPath = computed(() =>
    this.i18n.localizedPath('/ecosystem')
  );
  readonly transparencyPath = computed(() =>
    this.i18n.localizedPath('/fonds-des-batisseurs/transparence')
  );
  readonly buildersPath = computed(() =>
    this.i18n.localizedPath('/batisseurs')
  );
  readonly sponsorsPath = computed(() =>
    this.i18n.localizedPath('/commanditaires')
  );
  readonly supportPath = computed(() => this.i18n.localizedPath('/support'));
  readonly policyPath = computed(() =>
    this.i18n.localizedPath('/politique-utilisation-remboursement')
  );

  readonly fundingUseKeys = [
    'funding.aboutPage.mission.fund.uses.hosting',
    'funding.aboutPage.mission.fund.uses.development',
    'funding.aboutPage.mission.fund.uses.maintenance'
  ] as const;

  constructor() {
    this.seo.bind(
      {
        titleKey: 'funding.seo.about.title',
        descriptionKey: 'funding.seo.about.description',
        path: '/fonds-des-batisseurs/a-propos',
        imagePath: '/assets/openg7-valley-1536.webp'
      },
      this.injector
    );
  }

  readonly foundations = computed<readonly AboutFoundation[]>(() => [
    {
      titleKey: 'funding.aboutPage.foundations.items.infrastructure.title',
      descriptionKey:
        'funding.aboutPage.foundations.items.infrastructure.description',
      actionKey: 'funding.aboutPage.actions.platforms',
      path: this.ecosystemPath(),
      fragment: 'platforms'
    },
    {
      titleKey: 'funding.aboutPage.foundations.items.transparency.title',
      descriptionKey:
        'funding.aboutPage.foundations.items.transparency.description',
      actionKey: 'funding.aboutPage.actions.registry',
      path: this.transparencyPath()
    },
    {
      titleKey: 'funding.aboutPage.foundations.items.impact.title',
      descriptionKey: 'funding.aboutPage.foundations.items.impact.description',
      actionKey: 'funding.aboutPage.actions.builders',
      path: this.buildersPath()
    }
  ]);
}
