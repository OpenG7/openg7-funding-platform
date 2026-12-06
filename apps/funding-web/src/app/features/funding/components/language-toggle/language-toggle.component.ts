import { Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
  computed,
  inject,
  signal
} from '@angular/core';
import { Router } from '@angular/router';

import { FundingI18nService } from '../../services/funding-i18n.service.js';

@Component({
  selector: 'openg7-language-toggle',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="language-toggle"
      [disabled]="!ready()"
      [attr.aria-label]="ariaLabel()"
      (click)="toggleLanguage()"
    >
      {{ label() }}
    </button>
  `,
  styleUrl: './language-toggle.component.css'
})
export class LanguageToggleComponent {
  private readonly i18n = inject(FundingI18nService);
  private readonly router = inject(Router);
  private readonly location = inject(Location);

  readonly ready = signal(false);

  constructor() {
    // The SSR button must wait for Angular to attach its click handler.
    afterNextRender(() => this.ready.set(true));
  }

  readonly label = computed(() =>
    this.i18n.currentLanguage() === 'fr-CA' ? 'EN' : 'FR'
  );
  readonly ariaLabel = computed(() =>
    this.i18n.currentLanguage() === 'fr-CA'
      ? 'Switch site language to English'
      : 'Changer la langue du site vers le français'
  );

  toggleLanguage(): void {
    const targetLanguage =
      this.i18n.currentLanguage() === 'fr-CA' ? 'en' : 'fr-CA';
    // The checkout notice removes its return parameters through replaceState.
    // Read the current location so a language change cannot restore them.
    const currentUrl = this.router.parseUrl(this.location.path(true));
    const destination = this.router.parseUrl(
      this.i18n.alternateLanguagePath(targetLanguage)
    );
    destination.fragment = currentUrl.fragment;
    // Checkout context belongs only to the equivalent funding entry. In
    // particular, never copy a private follow-up token into another page.
    if (
      ['/', '/fonds-des-batisseurs'].includes(this.i18n.currentCanonicalPath())
    ) {
      for (const key of [
        'checkout',
        'intent',
        'contributionType',
        'reference',
        'session_id',
        'followup_token'
      ]) {
        const values = currentUrl.queryParamMap.getAll(key);
        if (values.length) destination.queryParams[key] = values;
      }
    }
    void this.router.navigateByUrl(destination);
  }
}
