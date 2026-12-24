import { signal } from '@angular/core';
import { pendingSponsorshipSocialChannels } from '@openg7/funding-core';
import type {
  AdminSponsorshipRecord,
  SponsorshipWebsiteVisibilityRequest,
  SponsorFeedChannel,
  SponsorFeedTarget
} from '@openg7/funding-core';

import type {
  AdminSponsorPublicationPorts,
  SponsorshipPublicationChannel,
  SponsorshipPublicationDraft,
  SponsorshipPublicationTextField
} from '../models/admin-sponsor-workflow.ports.js';

import { AdminDashboardRequestError } from './funding-admin-session.js';

/** Both the dossier and the engine room confirm the exact same saved profile. */
export async function confirmWebsiteVisibility(
  ports: Pick<AdminSponsorPublicationPorts, 'progress' | 'confirm' | 't'> & {
    canAct(): boolean;
    onInvalidated?(): void;
    submit(command: SponsorshipWebsiteVisibilityRequest): Promise<void>;
  },
  contributionId: string,
  label: string,
  visible: boolean
): Promise<void> {
  const eligibleVersion = () => {
    const progress = ports.progress();
    const site =
      progress?.contributionId === contributionId ? progress.website : null;
    return site && (!visible || site.canPublish) && ports.canAct()
      ? site.version
      : null;
  };
  const expectedVersion = eligibleVersion();
  if (!expectedVersion) return;
  const site = (key: string) =>
    ports.t('admin.dossier.publicationBridge.site.' + key);
  const action = visible ? 'confirmPublish' : 'confirmHide';
  if (
    !(await ports.confirm(site(action + '.effect'), {
      title: site(action + '.title'),
      acceptLabel: site(action + '.accept'),
      icon: 'globe',
      label: site('sponsor'),
      name: label,
      notice: site(action + '.notice')
    }))
  )
    return;
  if (eligibleVersion() !== expectedVersion) {
    ports.onInvalidated?.();
    return;
  }
  await ports.submit({
    contributionId,
    expectedVersion,
    visible,
    confirmed: true
  });
}

export function websiteVisibilityErrorKey(error: unknown): string {
  if (error instanceof AdminDashboardRequestError) {
    if (
      [
        'MEDIA_STORAGE_UNAVAILABLE',
        'MEDIA_UNAVAILABLE',
        'MEDIA_CHANGED'
      ].includes(error.code ?? '')
    )
      return 'admin.dossier.publicationBridge.site.mediaErrors.' + error.code;
    if (error.status === 409) return 'admin.dossier.conflict';
  }
  return 'admin.dossier.publicationBridge.site.failed';
}

/** Local publication forms; the page owns selection, permissions and the shared lock. */
export class AdminSponsorPublicationWorkflow {
  readonly publicationDrafts = signal<
    Record<string, SponsorshipPublicationDraft>
  >({});
  readonly publicationMessages = signal<Record<string, string>>({});
  readonly websiteMessages = signal<Record<string, string>>({});
  private readonly websiteRefreshes = signal<
    Record<
      string,
      {
        command: SponsorshipWebsiteVisibilityRequest;
        identity: string;
      }
    >
  >({});
  private disposed = false;

  constructor(private readonly ports: AdminSponsorPublicationPorts) {}

  private websiteIdentity(): string {
    return this.ports.identityKey?.() ?? this.ports.adminToken();
  }

  pendingWebsiteRefresh(
    id: string
  ): SponsorshipWebsiteVisibilityRequest | null {
    const pending = this.websiteRefreshes()[id];
    return pending?.identity === this.websiteIdentity()
      ? pending.command
      : null;
  }

  websiteRefreshTarget(sponsorship: AdminSponsorshipRecord) {
    const progress = this.ports.progress();
    if (
      progress?.contributionId !== sponsorship.id ||
      !progress.website?.visible ||
      !progress.website.canPublish ||
      !progress.website.refreshObligationId
    )
      return null;
    return (
      progress.commitment?.obligations.find(
        (obligation) =>
          obligation.channel === 'website' &&
          obligation.target === 'openg7' &&
          obligation.id === progress.website!.refreshObligationId &&
          (obligation.state === 'pending' ||
            (obligation.state === 'blocked' &&
              ['required_elements_missing', 'duration_unsupported'].includes(
                obligation.blockedReason ?? ''
              )))
      ) ?? null
    );
  }

  async refreshWebsite(sponsorship: AdminSponsorshipRecord): Promise<void> {
    if (
      this.disposed ||
      !this.ports.isCurrentSelection(sponsorship.id) ||
      !(
        this.ports.canReplayWebsite?.(sponsorship) ??
        this.ports.canActOn(sponsorship)
      )
    )
      return;
    let command = this.pendingWebsiteRefresh(sponsorship.id);
    const identity = this.websiteIdentity();
    const revision = this.ports.selectionRevision();
    if (!command) {
      const target = this.websiteRefreshTarget(sponsorship);
      const site = this.ports.progress()?.website;
      if (!target || !site || !this.ports.canActOn(sponsorship)) return;
      if (
        !(await this.ports.confirm(
          this.ports.t('admin.dossier.publicationBridge.site.confirmRefresh'),
          sponsorship.sponsor_company_name ?? sponsorship.id
        ))
      )
        return;
      const current = this.websiteRefreshTarget(sponsorship);
      if (
        !this.isCurrent(sponsorship.id, revision) ||
        identity !== this.websiteIdentity() ||
        !this.ports.canActOn(sponsorship) ||
        current?.id !== target.id ||
        current.version !== target.version ||
        this.ports.progress()?.website?.version !== site.version
      )
        return;
      command = {
        contributionId: sponsorship.id,
        expectedVersion: site.version,
        visible: true,
        confirmed: true,
        refresh: {
          requestId: crypto.randomUUID(),
          obligationId: target.id,
          expectedVersion: target.version
        }
      };
      this.websiteRefreshes.update((values) => ({
        ...values,
        [sponsorship.id]: { command: command!, identity }
      }));
    }
    const captured = command;
    const operation = 'website-refresh:' + captured.refresh!.requestId;
    this.ports.setActionState(operation);
    this.setWebsiteMessage(
      sponsorship.id,
      this.ports.t('admin.dossier.publicationBridge.site.saving')
    );
    const clear = () =>
      this.websiteRefreshes.update((values) => {
        if (
          values[sponsorship.id]?.command.refresh?.requestId !==
          captured.refresh?.requestId
        )
          return values;
        const next = { ...values };
        delete next[sponsorship.id];
        return next;
      });
    try {
      await this.ports.admin.setSponsorshipWebsiteVisibility(
        this.ports.adminToken(),
        captured
      );
      clear();
      if (
        !this.isCurrent(sponsorship.id, revision) ||
        identity !== this.websiteIdentity()
      )
        return;
      await this.ports.reloadSponsorships();
      if (this.isCurrent(sponsorship.id, revision))
        this.setWebsiteMessage(
          sponsorship.id,
          this.ports.t('admin.dossier.publicationBridge.site.refreshSaved')
        );
    } catch (error) {
      const definite =
        error instanceof AdminDashboardRequestError &&
        [400, 403, 404, 409, 422].includes(error.status);
      if (definite) clear();
      if (
        !this.isCurrent(sponsorship.id, revision) ||
        identity !== this.websiteIdentity()
      )
        return;
      this.ports.messageFromError(error, '');
      this.setWebsiteMessage(
        sponsorship.id,
        this.ports.t(
          definite
            ? error instanceof AdminDashboardRequestError &&
              [
                'WEBSITE_VISIBILITY_BLOCKED',
                'REQUIRED_ELEMENTS_MISSING'
              ].includes(error.code ?? '')
              ? 'admin.dossier.publicationBridge.site.refreshBlocked'
              : error instanceof AdminDashboardRequestError &&
                  error.status === 409
                ? 'admin.dossier.conflict'
                : 'admin.dossier.publicationBridge.site.failed'
            : 'admin.dossier.publicationBridge.site.refreshUncertain'
        )
      );
    } finally {
      if (!this.ports.currentAction || this.ports.currentAction() === operation)
        this.ports.setActionState(null);
    }
  }

  reconcile(
    previous: readonly AdminSponsorshipRecord[],
    next: readonly AdminSponsorshipRecord[],
    preserveDrafts = false
  ): void {
    const beforeById = new Map(previous.map((item) => [item.id, item]));
    const publications = this.publicationDrafts();
    this.publicationDrafts.set(
      Object.fromEntries(
        next.map((item) => {
          const refreshed = this.toPublicationDraft(item);
          const before = beforeById.get(item.id);
          const draft = publications[item.id];
          if (!preserveDrafts || !before || !draft) return [item.id, refreshed];
          // Generated defaults are form values too: preserve only fields edited locally.
          const baseline = this.toPublicationDraft(before);
          const edits = Object.fromEntries(
            Object.entries(draft).filter(
              ([key, value]) =>
                value !== baseline[key as keyof SponsorshipPublicationDraft]
            )
          );
          return [item.id, { ...refreshed, ...edits }];
        })
      )
    );
  }

  /** Editing only the Web profile must not add suggested channels or a generated slug. */
  useRecordedPublication(record: AdminSponsorshipRecord): void {
    this.publicationDrafts.set({
      [record.id]: this.toPublicationDraft(record, false, false)
    });
  }

  async changeWebsiteVisibility(
    sponsorship: AdminSponsorshipRecord,
    visible: boolean
  ): Promise<void> {
    const revision = this.ports.selectionRevision();
    return confirmWebsiteVisibility(
      {
        progress: () => this.ports.progress(),
        confirm: (message, label) => this.ports.confirm(message, label),
        t: (key) => this.ports.t(key),
        canAct: () =>
          this.isCurrent(sponsorship.id, revision) &&
          this.canActOn(sponsorship) &&
          (this.ports.canReplayWebsite?.(sponsorship) ?? true),
        submit: (command) => this.submitWebsiteVisibility(command, revision)
      },
      sponsorship.id,
      sponsorship.sponsor_company_name ??
        sponsorship.public_reference ??
        sponsorship.id,
      visible
    );
  }

  private async submitWebsiteVisibility(
    command: SponsorshipWebsiteVisibilityRequest,
    revision: number
  ): Promise<void> {
    const id = command.contributionId;
    this.ports.setActionState('website:' + id);
    const pendingMessage = this.ports.t(
      'admin.dossier.publicationBridge.site.saving'
    );
    this.setWebsiteMessage(id, pendingMessage);
    try {
      await this.ports.admin.setSponsorshipWebsiteVisibility(
        this.ports.adminToken(),
        command
      );
      if (!this.isCurrent(id, revision)) return;
      await this.ports.reloadSponsorships();
      if (!this.isCurrent(id, revision)) return;
      this.setWebsiteMessage(
        id,
        this.ports.t('admin.dossier.publicationBridge.site.saved')
      );
    } catch (error) {
      if (!this.isCurrent(id, revision)) return;
      this.ports.messageFromError(error, '');
      this.setWebsiteMessage(
        id,
        this.ports.t(websiteVisibilityErrorKey(error))
      );
    } finally {
      if (!this.isCurrent(id, revision)) {
        this.websiteMessages.update((messages) =>
          this.withoutPendingMessage(messages, id, pendingMessage)
        );
      }
      this.ports.setActionState(null);
    }
  }

  async savePublication(sponsorship: AdminSponsorshipRecord): Promise<void> {
    if (!this.canActOn(sponsorship)) return;
    const draft = this.publicationDraftFor(sponsorship.id);
    const slugError = this.slugErrorFor(sponsorship);
    if (!this.publicationDirtyFor(sponsorship) || slugError) {
      this.setPublicationMessage(
        sponsorship.id,
        slugError ||
          this.ports.t('admin.messages.aucune_modification_a_enregistrer')
      );
      return;
    }
    if (!this.canSavePublication(sponsorship)) {
      this.setPublicationMessage(
        sponsorship.id,
        this.ports.paymentEligibilityMessage(sponsorship) ||
          this.ports.t(
            'admin.messages.publication_bloquee_le_paiement_n_est_pas_admissible'
          )
      );
      return;
    }

    const revision = this.ports.selectionRevision();
    if (
      draft.feedStatus !== sponsorship.sponsor_feed_status &&
      (draft.feedStatus === 'published' ||
        sponsorship.sponsor_feed_status === 'published')
    ) {
      if (
        !(await this.ports.confirm(
          this.ports.t(
            draft.feedStatus === 'published'
              ? 'admin.dossier.publicationBridge.confirmDeclaration'
              : 'admin.confirmation.cancelPublication'
          ),
          sponsorship.public_reference ?? sponsorship.id
        ))
      )
        return;
    }
    if (
      !this.isCurrent(sponsorship.id, revision) ||
      !this.canActOn(sponsorship) ||
      !this.canSavePublication(sponsorship) ||
      Object.entries(draft).some(
        ([key, value]) =>
          value !==
          this.publicationDraftFor(sponsorship.id)[
            key as keyof SponsorshipPublicationDraft
          ]
      ) ||
      this.hasSlugError(sponsorship)
    )
      return;

    this.ports.setActionState(this.publicationActionId(sponsorship.id));
    const pendingMessage = this.ports.t(
      'admin.messages.enregistrement_en_cours'
    );
    this.setPublicationMessage(sponsorship.id, pendingMessage);
    try {
      await this.ports.admin.updateSponsorshipPublication(
        this.ports.adminToken(),
        {
          contributionId: sponsorship.id,
          expectedVersion: sponsorship.version,
          publicSlug: draft.publicSlug.trim() || undefined,
          publicSummary: draft.publicSummary.trim() || undefined,
          feedTarget: draft.feedTarget || null,
          feedChannels: [
            ...(draft.facebook ? ['facebook' as const] : []),
            ...(draft.linkedin ? ['linkedin' as const] : [])
          ],
          feedStatus: draft.feedStatus,
          confirmation: sponsorship.id,
          feedPublicUrl: draft.feedPublicUrl.trim() || undefined,
          feedNotes: draft.feedNotes.trim() || undefined
        }
      );
      if (this.disposed) return;
      await this.ports.reloadSponsorships();
      if (!this.isCurrent(sponsorship.id, revision)) return;
      this.setPublicationMessage(
        sponsorship.id,
        this.ports.t('admin.dossier.publicationBridge.trackingSaved')
      );
    } catch (error) {
      if (this.disposed) return;
      const message = this.ports.messageFromError(
        error,
        this.ports.t(
          'admin.messages.les_donnees_de_publication_n_ont_pas_pu_etre_enregistrees'
        )
      );
      if (this.isCurrent(sponsorship.id, revision)) {
        this.setPublicationMessage(sponsorship.id, message);
      }
    } finally {
      if (!this.isCurrent(sponsorship.id, revision)) {
        this.publicationMessages.update((messages) =>
          this.withoutPendingMessage(messages, sponsorship.id, pendingMessage)
        );
      }
      this.ports.setActionState(null);
    }
  }

  setPublicationField(
    id: string,
    field: SponsorshipPublicationTextField,
    event: Event
  ): void {
    const value = this.valueFromEvent(event);
    this.publicationDrafts.update((drafts) => ({
      ...drafts,
      [id]: {
        ...(drafts[id] ?? this.emptyPublicationDraft()),
        [field]: field === 'publicSlug' ? this.normalizeSlug(value) : value
      }
    }));
  }

  setPublicationChannel(
    id: string,
    channel: SponsorshipPublicationChannel,
    event: Event
  ): void {
    const sponsorship = this.ports
      .sponsorships()
      .find((item) => item.id === id);
    const checked =
      (sponsorship && this.isPromisedFeedChannel(sponsorship, channel)) ||
      ((event.target as HTMLInputElement | null)?.checked ?? false);
    this.publicationDrafts.update((drafts) => ({
      ...drafts,
      [id]: {
        ...(drafts[id] ?? this.emptyPublicationDraft()),
        [channel]: checked
      }
    }));
  }

  publicationDraftFor(id: string): SponsorshipPublicationDraft {
    return this.publicationDrafts()[id] ?? this.emptyPublicationDraft();
  }

  promisedFeedChannelsFor(
    sponsorship: AdminSponsorshipRecord
  ): readonly SponsorshipPublicationChannel[] {
    return pendingSponsorshipSocialChannels(
      sponsorship.commitment,
      this.recordedFeedTarget(sponsorship)
    );
  }

  private recordedFeedTarget(
    sponsorship: AdminSponsorshipRecord
  ): SponsorFeedTarget {
    const targets = (['openg7', 'openg20'] as const).filter(
      (target) =>
        pendingSponsorshipSocialChannels(sponsorship.commitment, target)
          .length > 0
    );
    return targets.length === 1
      ? targets[0]!
      : (sponsorship.sponsor_feed_target ?? 'openg7');
  }

  isPromisedFeedChannel(
    sponsorship: AdminSponsorshipRecord,
    channel: SponsorshipPublicationChannel
  ): boolean {
    return this.promisedFeedChannelsFor(sponsorship).includes(channel);
  }

  canSavePublication(sponsorship: AdminSponsorshipRecord): boolean {
    return (
      sponsorship.payment_status === 'paid' &&
      sponsorship.sponsorship_refund_status !== 'processing'
    );
  }

  publicationActionId(id: string): string {
    return `publication:${id}`;
  }

  publicationDirtyFor(sponsorship: AdminSponsorshipRecord): boolean {
    const draft = this.publicationDraftFor(sponsorship.id);
    const original = this.toPublicationDraft(sponsorship, false, false);
    return Object.entries(draft).some(
      ([key, value]) =>
        value !== original[key as keyof SponsorshipPublicationDraft]
    );
  }

  publicationStateLabel(sponsorship: AdminSponsorshipRecord): string {
    const message = this.publicationMessages()[sponsorship.id];
    if (message) return message;
    const paymentMessage = this.ports.paymentEligibilityMessage(sponsorship);
    if (paymentMessage) return paymentMessage;
    const slugError = this.slugErrorFor(sponsorship);
    if (slugError) return slugError;
    return this.publicationDirtyFor(sponsorship)
      ? this.ports.t('admin.messages.modifications_non_enregistrees')
      : this.ports.t('admin.dossier.publicationBridge.trackingSaved');
  }

  slugErrorFor(sponsorship: AdminSponsorshipRecord): string {
    const slug = this.publicationDraftFor(sponsorship.id).publicSlug.trim();
    if (!slug) return '';
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      return this.ports.t(
        'admin.messages.utilisez_seulement_des_lettres_chiffres_et_tirets'
      );
    }
    const duplicate = this.ports
      .sponsorships()
      .some(
        (item) =>
          item.id !== sponsorship.id &&
          this.normalizeSlug(item.sponsor_public_slug ?? '') === slug
      );
    return duplicate
      ? this.ports.t('admin.messages.ce_slug_est_deja_utilise')
      : '';
  }

  hasSlugError(sponsorship: AdminSponsorshipRecord): boolean {
    return Boolean(this.slugErrorFor(sponsorship));
  }

  dispose(): void {
    this.disposed = true;
    this.websiteRefreshes.set({});
  }

  private canActOn(sponsorship: AdminSponsorshipRecord): boolean {
    return (
      !this.disposed &&
      !this.pendingWebsiteRefresh(sponsorship.id) &&
      this.ports.canActOn(sponsorship)
    );
  }

  private isCurrent(id: string, revision: number): boolean {
    return (
      !this.disposed &&
      revision === this.ports.selectionRevision() &&
      this.ports.isCurrentSelection(id)
    );
  }

  private toPublicationDraft(
    sponsorship: AdminSponsorshipRecord,
    useGeneratedSlug = true,
    includePromisedChannels = true
  ): SponsorshipPublicationDraft {
    const defaultSlug = this.normalizeSlug(
      useGeneratedSlug
        ? sponsorship.sponsor_public_slug ||
            sponsorship.public_name ||
            sponsorship.sponsor_company_name ||
            sponsorship.public_reference ||
            ''
        : sponsorship.sponsor_public_slug || ''
    );
    const feedChannels = new Set<SponsorFeedChannel>([
      ...sponsorship.sponsor_feed_channels,
      ...(includePromisedChannels
        ? this.promisedFeedChannelsFor(sponsorship)
        : [])
    ]);
    return {
      publicSlug: defaultSlug,
      publicSummary: sponsorship.sponsor_public_summary ?? '',
      feedTarget:
        includePromisedChannels &&
        this.promisedFeedChannelsFor(sponsorship).length
          ? this.recordedFeedTarget(sponsorship)
          : (sponsorship.sponsor_feed_target ?? ''),
      facebook: feedChannels.has('facebook'),
      linkedin: feedChannels.has('linkedin'),
      feedStatus: sponsorship.sponsor_feed_status,
      feedPublicUrl: sponsorship.sponsor_feed_public_url ?? '',
      feedNotes: sponsorship.sponsor_feed_notes ?? ''
    };
  }

  private emptyPublicationDraft(): SponsorshipPublicationDraft {
    return {
      publicSlug: '',
      publicSummary: '',
      feedTarget: '',
      facebook: false,
      linkedin: false,
      feedStatus: 'not_planned',
      feedPublicUrl: '',
      feedNotes: ''
    };
  }

  private setPublicationMessage(id: string, message: string): void {
    this.publicationMessages.update((messages) => ({
      ...messages,
      [id]: message
    }));
  }

  private setWebsiteMessage(id: string, message: string): void {
    this.websiteMessages.update((messages) => ({ ...messages, [id]: message }));
  }

  private withoutPendingMessage(
    messages: Record<string, string>,
    id: string,
    pendingMessage: string
  ): Record<string, string> {
    if (messages[id] !== pendingMessage) return messages;
    const next = { ...messages };
    delete next[id];
    return next;
  }

  private normalizeSlug(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .replace(/-{2,}/g, '-');
  }

  private valueFromEvent(event: Event): string {
    return (
      (
        event.target as
          HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null
      )?.value ?? ''
    );
  }
}
