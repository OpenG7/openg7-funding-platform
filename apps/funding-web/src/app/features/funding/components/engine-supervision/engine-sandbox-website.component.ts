import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import type {
  AdminSponsorshipProgress,
  AdminSponsorshipRecord
} from '@openg7/funding-core';

import { AdminConfirmationService } from '../../services/admin-confirmation.service.js';
import { AdminSponsorPublicationWorkflow } from '../../services/admin-sponsor-publication-workflow.js';
import { fundingAdminIdentityKey } from '../../services/funding-admin-identity-key.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';

/** Private Web preparation only. No publish or delivery command is exposed here. */
@Component({
  selector: 'openg7-engine-sandbox-website',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: [
    '../admin-ui/admin-controls.css',
    './engine-sandbox-website.component.css'
  ],
  templateUrl: './engine-sandbox-website.component.html'
})
export class EngineSandboxWebsiteComponent {
  readonly dossier = input.required<AdminSponsorshipProgress>();
  readonly changed = output<void>();
  private readonly admin = inject(FundingAdminService);
  private readonly i18n = inject(FundingI18nService);
  private readonly confirmation = inject(AdminConfirmationService);
  private readonly destroy = inject(DestroyRef);
  private readonly identity = fundingAdminIdentityKey(this.admin);
  readonly record = signal<AdminSponsorshipRecord | null>(null);
  readonly busy = signal(false);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly writable = computed(
    () =>
      this.admin.identity()?.role !== 'reader' &&
      this.admin.hasValidAdminSession()
  );
  readonly workflow = new AdminSponsorPublicationWorkflow({
    admin: this.admin,
    adminToken: () => this.admin.getSavedAdminToken(),
    t: (key, params) => this.i18n.t(key, params),
    confirm: (message, detail) => this.confirmation.confirm(message, detail),
    identityKey: () => fundingAdminIdentityKey(this.admin),
    selectionRevision: () => this.admin.sessionGeneration(),
    isCurrentSelection: (id) => this.current(id),
    canActOn: (item) =>
      this.current(item.id) &&
      this.record() === item &&
      this.writable() &&
      !this.busy() &&
      !this.loading() &&
      !this.failed(),
    actionPending: () => this.busy(),
    setActionState: (action) => this.busy.set(!!action),
    messageFromError: (_, fallback) => fallback || this.t('error'),
    paymentEligibilityMessage: () => '',
    progress: () => this.dossier(),
    sponsorships: () => (this.record() ? [this.record()!] : []),
    reloadSponsorships: async () => {
      this.changed.emit();
      await this.load();
    }
  });

  constructor() {
    this.destroy.onDestroy(() => this.workflow.dispose());
  }
  ngOnInit(): void {
    void this.load();
  }
  private current(id: string): boolean {
    return (
      !this.destroy.destroyed &&
      this.dossier().contributionId === id &&
      this.identity === fundingAdminIdentityKey(this.admin) &&
      this.admin.hasValidAdminSession()
    );
  }
  async load(): Promise<void> {
    const id = this.dossier().contributionId;
    if (!this.current(id) || this.loading()) return;
    this.loading.set(true);
    this.failed.set(false);
    try {
      const result = await this.admin.getSponsorships(
        this.admin.getSavedAdminToken(),
        { search: id, page: 1, pageSize: 10 }
      );
      if (!this.current(id)) return;
      const record = result.items.find((item) => item.id === id);
      if (!record) {
        this.failed.set(true);
        return;
      }
      this.record.set(record);
      this.workflow.useRecordedPublication(record);
    } catch {
      if (this.current(id)) this.failed.set(true);
    } finally {
      if (this.current(id)) this.loading.set(false);
    }
  }
  canLeave(): boolean | Promise<boolean> {
    if (this.busy()) return false;
    const record = this.record();
    return (
      !record ||
      !this.workflow.publicationDirtyFor(record) ||
      this.confirmation.confirm(this.t('discard'), this.dossier().reference)
    );
  }
  t(key: string): string {
    return this.i18n.t(
      'admin.engineRoom.cockpit.simulation.publications.webSettings.' + key
    );
  }
}
