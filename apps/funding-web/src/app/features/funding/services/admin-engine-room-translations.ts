import { effect, inject, untracked } from '@angular/core';

import en from '../../../../assets/i18n/admin-engine-room.en.json' with { type: 'json' };
import fr from '../../../../assets/i18n/admin-engine-room.fr-CA.json' with { type: 'json' };

import { FundingI18nService } from './funding-i18n.service.js';

export function registerAdminEngineRoomTranslations(): void {
  const i18n = inject(FundingI18nService);
  effect(() => {
    const language = i18n.currentLanguage();
    untracked(() =>
      i18n.mergeTranslations(language, {
        admin: { engineRoom: { cockpit: language === 'en' ? en : fr } }
      })
    );
  });
}
