import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject
} from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { FundingHeaderComponent } from '../../components/funding-header/funding-header.component.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';

/** Public page: explain a missing destination and offer localized recovery links. */
@Component({
  selector: 'openg7-not-found-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, FundingHeaderComponent],
  template: `
    <openg7-funding-header [editorial]="true" />
    <main
      class="edition"
      aria-labelledby="not-found-title"
      data-og7="not-found"
    >
      <div class="spread">
        <img
          data-og7="editorial-art"
          src="/assets/openg7-beacon-768.webp"
          srcset="
            /assets/openg7-beacon-768.webp   768w,
            /assets/openg7-beacon-1536.webp 1536w
          "
          sizes="(max-width:52rem) 100vw,50vw"
          width="1536"
          height="1024"
          decoding="async"
          fetchpriority="high"
          alt=""
        />
        <div class="intro">
          <span class="kicker">404 · OpenG7</span>
          <h1 id="not-found-title">
            {{ 'funding.notFound.title' | translate }}
          </h1>
          <p>{{ 'funding.notFound.copy' | translate }}</p>
          <nav
            class="actions"
            [attr.aria-label]="'funding.notFound.navigation' | translate"
          >
            <a
              class="primary"
              [routerLink]="i18n.localizedPath('/fonds-des-batisseurs')"
              >{{ 'funding.notFound.home' | translate }}</a
            >
            <a [routerLink]="i18n.localizedPath('/support')">{{
              'funding.notFound.help' | translate
            }}</a>
          </nav>
        </div>
      </div>
    </main>
  `,
  styleUrls: ['../public-editorial.css', './not-found-page.component.css']
})
export class NotFoundPageComponent {
  readonly i18n = inject(FundingI18nService);
  constructor() {
    const meta = inject(Meta);
    const title = inject(Title);
    effect(() =>
      title.setTitle(this.i18n.t('funding.notFound.title') + ' | OpenG7')
    );
    meta.updateTag({ name: 'robots', content: 'noindex, follow' });
    inject(DestroyRef).onDestroy(() => meta.removeTag('name="robots"'));
  }
}
