import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import type {
  SponsorOrganizationDossier,
  SponsorOrganizationWorkspace
} from '@openg7/funding-core';

import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { FundingService } from '../../services/funding.service.js';

import { SponsorLibraryComponent } from './sponsorship-followup-library.component.js';

@Component({
  selector: 'openg7-sponsorship-organization',
  standalone: true,
  imports: [TranslatePipe, SponsorLibraryComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sponsorship-followup-organization.component.html',
  styleUrl: './sponsorship-followup-organization.component.css'
})
export class SponsorshipOrganizationComponent {
  readonly token = input.required<string>();
  readonly canImport = input.required<boolean>();
  readonly librarySelection = output<ReadonlyMap<File, string>>();
  readonly canFill = input.required<boolean>();
  readonly reuse = output<NonNullable<SponsorOrganizationDossier['details']>>();
  private readonly api = inject(FundingService);
  private readonly i18n = inject(FundingI18nService);
  private readonly destroy = inject(DestroyRef);
  readonly key = 'funding.followup.journey.returning.';
  readonly workspace = signal<SponsorOrganizationWorkspace | null>(null);
  readonly state = signal<'idle' | 'loading' | 'sent' | 'error' | 'ready'>(
    'idle'
  );
  readonly chosen = signal<SponsorOrganizationDossier | null>(null);
  readonly current = computed(() =>
    this.workspace()?.dossiers.find((d) => d.id === this.workspace()?.currentId)
  );
  readonly choices = computed(() =>
    (this.workspace()?.dossiers ?? []).filter((d) =>
      this.linked()
        ? d.organizationId === this.linked() &&
          (!!d.details || d.id !== this.current()?.id)
        : !!d.details
    )
  );
  readonly unlinked = computed(
    () =>
      this.workspace()?.dossiers.filter(
        (d) => !d.organizationId && (d.reference || d.details)
      ) ?? []
  );
  readonly groupName = computed(
    () =>
      this.choices().find((d) => d.details)?.details?.companyName ??
      this.current()?.reference
  );
  readonly linked = computed(() => this.current()?.organizationId);
  readonly history = computed(
    () =>
      this.workspace()?.dossiers.filter(
        (d) =>
          this.linked() &&
          d.organizationId === this.linked() &&
          d.id !== this.workspace()?.currentId
      ) ?? []
  );
  private expiry?: ReturnType<typeof setTimeout>;
  readonly opened = signal(false);
  constructor() {
    this.destroy.onDestroy(() => clearTimeout(this.expiry));
    afterNextRender(() => {
      // Prefix controls presentation only. The API verifies the dedicated delivery.
      if (this.token().startsWith('org_')) {
        this.opened.set(true);
        void this.load();
      }
    });
  }
  async request() {
    if (this.state() === 'loading') return;
    this.state.set('loading');
    try {
      await this.api.requestOrganizationAccess(
        this.token(),
        this.i18n.currentLanguage()
      );
      this.state.set('sent');
    } catch {
      this.state.set('error');
    }
  }
  async load(source?: SponsorOrganizationDossier) {
    if (this.state() === 'loading') return;
    this.state.set('loading');
    try {
      const token = this.token();
      const workspace = await this.api.organizationWorkspace(
        source
          ? {
              action: 'link',
              token,
              confirmed: true,
              sourceId: source.id,
              expectedOrganizationId: this.linked() ?? source.organizationId
            }
          : { action: 'read', token }
      );
      if (this.destroy.destroyed) return;
      clearTimeout(this.expiry);
      this.expiry = setTimeout(
        () => {
          this.workspace.set(null);
          this.chosen.set(null);
          this.state.set('error');
        },
        Math.max(0, Date.parse(workspace.expiresAt) - Date.now())
      );
      this.workspace.set(workspace);
      this.chosen.set(null);
      this.state.set('ready');
    } catch {
      this.workspace.set(null);
      this.chosen.set(null);
      this.state.set('error');
    }
  }
}
