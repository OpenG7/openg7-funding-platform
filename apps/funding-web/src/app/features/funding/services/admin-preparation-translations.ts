import { effect, inject, signal } from '@angular/core';

import { FundingI18nService } from './funding-i18n.service.js';

/** Load the receipt dictionary only for a mounted review or trace. */
export function registerPreparationTranslations() {
  const i18n = inject(FundingI18nService);
  const ready = signal(false);
  const failed = signal(false);
  effect((onCleanup) => {
    const language = i18n.currentLanguage();
    let current = true;
    onCleanup(() => (current = false));
    ready.set(false);
    failed.set(false);
    const locale =
      language === 'en'
        ? import('../../../../assets/i18n/admin-automatic.en.json')
        : import('../../../../assets/i18n/admin-automatic.fr-CA.json');
    void locale
      .then(({ default: translations }) => {
        if (!current) return;
        i18n.mergeTranslations(language, {
          admin: { automatic: translations }
        });
        ready.set(true);
      })
      .catch(() => {
        if (current) failed.set(true);
      });
  });
  return { ready: ready.asReadonly(), failed: failed.asReadonly() };
}
