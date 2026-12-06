import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AdminSandboxService } from '../../services/admin-sandbox.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { registerAdminEngineRoomTranslations } from '../../services/admin-engine-room-translations.js';

/** Presentation of the isolated environment; record access still belongs to its native page and API. */
@Component({
  selector: 'openg7-engine-sandbox-dossier-banner',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (sandbox.available()) {
      <aside data-og7="simulation-dossier-banner" role="note">
        <strong>{{ t('badge') }}</strong>
        <a
          data-og7="simulation-return"
          routerLink="/admin/fundraiser/engine-room"
          [queryParams]="{ simulation: '1' }"
          >{{ t('back') }}</a
        >
      </aside>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    aside {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      margin-block: 1rem;
      padding: 0.85rem 1rem;
      border: 1px solid var(--admin-border, #8093aa);
      border-radius: 0.75rem;
      background: var(--admin-panel, #fff);
    }
    strong {
      color: var(--admin-text, #173251);
    }
    a {
      color: var(--admin-link, #24598b);
      text-decoration: underline;
      text-underline-offset: 0.2em;
    }
    a:focus-visible {
      outline: 3px solid currentColor;
      outline-offset: 4px;
    }
  `
})
export class EngineSandboxDossierBannerComponent {
  readonly sandbox = inject(AdminSandboxService);
  private readonly i18n = inject(FundingI18nService);
  constructor() {
    registerAdminEngineRoomTranslations();
  }
  t(key: string): string {
    return this.i18n.t('admin.engineRoom.cockpit.simulation.dossier.' + key);
  }
}
