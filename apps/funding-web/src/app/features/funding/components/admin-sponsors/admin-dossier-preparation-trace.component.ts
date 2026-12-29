import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  resource,
  signal
} from '@angular/core';
import type { AdminSponsorshipProgress } from '@openg7/funding-core';
import { TranslatePipe } from '@ngx-translate/core';

import { registerPreparationTranslations } from '../../services/admin-preparation-translations.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';
import { AdminPreparationTraceComponent } from '../admin-preparation/admin-preparation-trace.component.js';
import { preparationError } from '../admin-preparation/admin-preparation-error.js';

/** The agreement owns the terms. Only read the matching receipt on demand. */
@Component({
  selector: 'openg7-admin-dossier-preparation-trace',
  standalone: true,
  imports: [TranslatePipe, AdminPreparationTraceComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['../admin-ui/admin-controls.css'],
  styles: `
    details {
      margin: 0.75rem;
      padding-inline: 0.9rem;
      border: 1px solid var(--admin-border);
      border-radius: var(--admin-radius-card);
      background: var(--admin-panel);
      overflow-wrap: anywhere;
    }
    details[open] {
      padding-bottom: 1rem;
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.5rem;
      padding-block: 0.5rem;
      margin-bottom: 0.75rem;
      border-block: 1px solid var(--admin-border);
    }
    header p {
      flex: 1 1 18rem;
      font-size: 0.85rem;
      color: var(--admin-muted);
    }
    summary {
      min-height: 2.75rem;
      padding-block: 0.75rem;
      cursor: pointer;
      font-weight: var(--admin-label-weight);
    }
    summary:focus-visible {
      outline: 3px solid var(--admin-focus);
      outline-offset: 3px;
    }
    p {
      margin-block: 0.5rem;
    }
  `,
  template: `
    <details
      #panel
      data-og7="dossier-preparation-trace"
      (toggle)="open.set(panel.open)"
    >
      <summary>
        {{ 'admin.sponsorsCleanup.preparationTrace' | translate }}
      </summary>
      @if (open()) {
        @if (translations.failed()) {
          <p role="alert">
            {{ 'admin.guidance.automaticUnavailable' | translate }}
          </p>
        } @else if (translations.ready()) {
          <header>
            <p>{{ 'admin.sponsorsCleanup.preparationScope' | translate }}</p>
            <button
              type="button"
              class="admin-button"
              [disabled]="receipt.isLoading()"
              data-og7="dossier-trace-refresh"
              (click)="refresh()"
            >
              {{ 'admin.automatic.portfolio.receipt.refresh' | translate }}
            </button>
          </header>
          @if (receipt.isLoading()) {
            <p role="status">
              {{ 'admin.automatic.portfolio.receipt.loading' | translate }}
            </p>
          } @else if (receipt.hasValue()) {
            <openg7-admin-preparation-trace [receipt]="receipt.value()" />
          } @else {
            <p role="alert">
              {{
                'admin.automatic.portfolio.receipt.errors.' + error()
                  | translate
              }}
            </p>
          }
        }
      }
    </details>
  `
})
export class AdminDossierPreparationTraceComponent {
  readonly dossier = input.required<AdminSponsorshipProgress>();
  private readonly admin = inject(FundingAdminService);
  readonly translations = registerPreparationTranslations();
  readonly open = signal(false);
  private readonly attempt = signal(0);
  readonly receipt = resource({
    params: () =>
      this.open() && this.admin.hasValidAdminSession()
        ? {
            id: this.dossier().contributionId,
            version: this.dossier().version,
            revision: this.admin.dataRevision(),
            identity: this.admin.identityKey(),
            attempt: this.attempt()
          }
        : undefined,
    loader: async ({ params }) => {
      const result = await this.admin.getSponsorshipPreparation(params.id);
      if (result.context !== 'dossier' || result.contributionId !== params.id)
        throw new Error('PREPARATION_RESPONSE_MISMATCH');
      return result;
    }
  });

  refresh(): void {
    // Change the request key so the previous private version disappears immediately.
    this.attempt.update((value) => value + 1);
  }

  error(): string {
    return this.receipt.error()
      ? preparationError(this.receipt.error(), 'read')
      : 'forbidden';
  }
}
