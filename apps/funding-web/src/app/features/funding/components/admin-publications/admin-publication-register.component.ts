import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  output,
  resource,
  signal,
  untracked
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type {
  PublicationDelivery,
  PublicationDeliveryStatus
} from '@openg7/funding-core';

import fr from '../../../../../assets/i18n/admin-publication-register.fr-CA.json' with { type: 'json' };
import en from '../../../../../assets/i18n/admin-publication-register.en.json' with { type: 'json' };
import {
  deliveryEvidence,
  hasPublicationIncident,
  publicationRegisterRows
} from '../../models/admin-publication-register.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import {
  AdminDashboardRequestError,
  FundingAdminService
} from '../../services/funding-admin.service.js';
import { AdminLayoutComponent } from '../admin-layout/admin-layout.component.js';
import { AdminFulfilmentReferencesComponent } from '../admin-sponsors/admin-fulfilment-references.component.js';
import { publicationExternalUrl } from '../admin-sponsors/publication-monitor-navigation.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';

const initialFilters = { search: '', feed: '', state: '', mode: '' };

@Component({
  selector: 'openg7-admin-publication-register',
  standalone: true,
  imports: [
    AdminLayoutComponent,
    AdminIconComponent,
    AdminFulfilmentReferencesComponent,
    RouterLink
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-publication-register.component.html',
  styleUrls: [
    '../admin-ui/admin-theme.css',
    '../admin-ui/admin-controls.css',
    '../admin-ui/admin-forms.css',
    './admin-publication-register.component.css'
  ]
})
export class AdminPublicationRegisterComponent {
  private readonly admin = inject(FundingAdminService);
  private readonly router = inject(Router);
  readonly i18n = inject(FundingI18nService);
  readonly accessDenied = output<void>();
  readonly filters = signal(initialFilters);
  readonly states = [
    'published',
    'uncertain',
    'blocked',
    'publishing',
    'approved',
    'draft',
    'rejected',
    'cancelled'
  ] as const satisfies readonly PublicationDeliveryStatus[];
  readonly modes = ['live', 'mock', 'disabled'] as const;
  readonly incident = hasPublicationIncident;
  readonly externalUrl = publicationExternalUrl;
  readonly page = signal(1);
  readonly pageSize = 12;
  readonly selected = signal<string | null>(null);
  readonly sponsor = signal<string | null>(null);
  private readonly attempt = signal(0);
  readonly records = resource({
    params: () => ({
      attempt: this.attempt(),
      revision: this.admin.dataRevision()
    }),
    loader: async ({ abortSignal }) =>
      this.read(abortSignal, async () => {
        const response = await this.admin.publicationAutomation();
        if (!('deliveries' in response) || !Array.isArray(response.deliveries))
          throw new Error('UNAVAILABLE');
        return response.deliveries;
      })
  });
  readonly feeds = computed(() => {
    const feeds = new Set<string>(this.rows().map((item) => item.feedId));
    // A refresh can move the last matching delivery out of the API window.
    const selected = this.filters().feed;
    if (selected) feeds.add(selected);
    return [...feeds].sort();
  });
  readonly filtered = computed(() =>
    publicationRegisterRows(this.rows(), this.filters())
  );
  readonly pages = computed(() =>
    Math.max(1, Math.ceil(this.filtered().length / this.pageSize))
  );
  readonly position = computed(() => Math.min(this.page(), this.pages()));
  readonly visible = computed(() =>
    this.filtered().slice(
      (this.position() - 1) * this.pageSize,
      this.position() * this.pageSize
    )
  );
  readonly proofs = resource({
    params: () => {
      const item = this.visible().find((row) => row.id === this.selected());
      const id = this.sponsor();
      return item && id && item.sponsors.some((entry) => entry.id === id)
        ? { item, id }
        : undefined;
    },
    loader: ({ params, abortSignal }) =>
      this.read(abortSignal, async () => {
        const result = await this.admin.getSponsorshipProgress(
          this.admin.getSavedAdminToken(),
          params.id,
          abortSignal
        );
        if (
          result.status !== 'ok' ||
          result.dossier?.contributionId !== params.id
        )
          throw new Error('UNAVAILABLE');
        return deliveryEvidence(params.item, params.id, result.dossier);
      })
  });

  constructor() {
    effect(() => {
      const language = this.i18n.currentLanguage();
      untracked(() =>
        this.i18n.mergeTranslations(language, {
          admin: { publicationRegister: language === 'en' ? en : fr }
        })
      );
    });
  }

  private rows(): readonly PublicationDelivery[] {
    return this.records.hasValue() ? this.records.value() : [];
  }

  private async read<T>(
    signal: AbortSignal,
    load: () => Promise<T>
  ): Promise<T> {
    try {
      return await load();
    } catch (error) {
      if (!signal.aborted && error instanceof AdminDashboardRequestError) {
        if (error.status === 403) this.accessDenied.emit();
        if (error.status === 401) {
          this.admin.clearAdminSession();
          void this.router.navigate(['/admin/login'], {
            queryParams: { returnUrl: this.router.url, sessionExpired: '1' }
          });
        }
      }
      throw error;
    }
  }

  t(key: string, params?: Record<string, unknown>): string {
    return this.i18n.t('admin.publicationRegister.' + key, params);
  }

  date(value: string): string {
    return Number.isFinite(Date.parse(value))
      ? new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone: 'America/Toronto'
        }).format(new Date(value))
      : this.t('missing');
  }

  filter(key: keyof typeof initialFilters, value: string): void {
    this.filters.update((current) => ({ ...current, [key]: value }));
    this.move(1);
  }

  move(page: number): void {
    this.page.set(page);
    this.select(null);
  }

  select(id: string | null): void {
    this.selected.set(id === this.selected() ? null : id);
    this.sponsor.set(null);
  }

  refresh(): void {
    this.select(null);
    this.attempt.update((n) => n + 1);
  }
}
