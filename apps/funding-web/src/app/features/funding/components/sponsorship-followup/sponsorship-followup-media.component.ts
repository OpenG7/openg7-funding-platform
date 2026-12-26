import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnChanges,
  OnInit,
  PLATFORM_ID,
  type SimpleChanges,
  inject,
  input,
  output,
  signal,
  computed,
  effect,
  untracked,
  afterRenderEffect,
  viewChild
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import type {
  SponsorMediaAsset,
  SponsorMediaTermsAcceptance
} from '@openg7/funding-core';

import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { FundingService } from '../../services/funding.service.js';
import { SponsorshipMediaUsageController } from '../../services/sponsorship-media-usage-controller.js';
import { SponsorMediaUsageEditorComponent } from '../sponsor-media-usage/sponsor-media-usage-editor.component.js';
import {
  SponsorshipFollowupMediaController,
  type SponsorshipMediaUploadAttempt
} from '../../services/sponsorship-followup-media-controller.js';

@Component({
  selector: 'openg7-sponsorship-followup-media',
  host: { '(document:keydown.escape)': 'escape($event)' },
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TranslatePipe,
    SponsorMediaUsageEditorComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sponsorship-followup-media.component.html',
  styleUrls: [
    './sponsorship-followup.css',
    './sponsorship-followup-media.component.css'
  ]
})
export class SponsorshipFollowupMediaComponent implements OnInit, OnChanges {
  readonly token = input.required<string>();
  readonly canUploadMedia = input(false);
  readonly uploadDisabledMessage = input('funding.followup.media.disabled');
  readonly mediaConsentRequested = input(false);
  readonly refreshKey = input(0);
  readonly busyChange = output<boolean>();
  readonly i18n = inject(FundingI18nService);
  private readonly service = inject(FundingService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  readonly uploadUsage = signal<
    import('@openg7/funding-core').SponsorMediaUsageRights | null
  >(null);
  readonly uploadAcceptance = signal<SponsorMediaTermsAcceptance | null>(null);
  readonly selectedUpload = signal<{
    files: readonly File[];
    descriptions?: ReadonlyMap<File, string>;
  } | null>(null);
  private readonly controller = new SponsorshipFollowupMediaController({
    service: this.service,
    token: () => this.token(),
    canUploadMedia: () => this.canUploadMedia(),
    isBrowser: () => isPlatformBrowser(this.platformId),
    busyChange: (value) =>
      this.busyChange.emit(value || this.usageController.busy()),
    confirmDelete: () =>
      window.confirm(this.i18n.t('funding.followup.media.deleteConfirm'))
  });
  readonly assets = this.controller.assets;
  readonly attempts = this.controller.attempts;
  readonly hasUnresolvedUpload = this.controller.hasUnresolvedUpload;
  readonly previews = this.controller.previews;
  readonly limits = this.controller.limits;
  readonly acceptedFormats = computed(() =>
    new Intl.ListFormat(this.i18n.currentLanguage(), {
      type: 'disjunction'
    }).format(
      this.limits().acceptedMimeTypes.map(
        (mime) =>
          ({
            'image/jpeg': 'JPEG',
            'image/png': 'PNG',
            'image/webp': 'WebP'
          })[mime] ?? mime
      )
    )
  );
  readonly usageController = new SponsorshipMediaUsageController({
    service: this.service,
    token: () => this.token(),
    assets: () => this.assets(),
    preference: () => this.controller.preference(),
    isBrowser: () => isPlatformBrowser(this.platformId),
    refresh: () => this.controller.refresh(),
    busyChange: (busy) => this.busyChange.emit(busy || this.controller.busy()),
    confirmWithdrawal: () =>
      window.confirm(
        this.i18n.t('funding.followup.media.usage.withdrawConfirm')
      )
  });
  readonly preference = this.controller.preference;
  readonly busy = computed(
    () => this.controller.busy() || this.usageController.busy()
  );
  readonly loadError = this.controller.loadError;
  readonly loaded = this.controller.loaded;
  readonly message = this.controller.message;

  readonly hasActiveLogo = this.controller.hasActiveLogo;
  readonly photoCount = this.controller.photoCount;
  readonly canAddSupportingImage = this.controller.canAddSupportingImage;
  private readonly mediaSection =
    viewChild<ElementRef<HTMLElement>>('mediaSection');
  private focusedMediaConsentToken: string | null = null;
  private readonly refreshPending = signal(false);

  readonly selectedId = signal<string | null>(null);
  readonly selectedAsset = computed(() =>
    this.assets().find((a) => a.id === this.selectedId())
  );
  readonly actionId = signal<string | null>(null);
  readonly mobile = signal(false);
  readonly copy = 'funding.followup.media.';
  readonly drafts = new Map<string, string>();
  private readonly inspector =
    viewChild<ElementRef<HTMLDialogElement>>('inspector');
  private anchorOffset = 0;
  private trigger?: HTMLButtonElement;

  selectAsset(id: string, card: HTMLButtonElement) {
    if (!this.selectedId())
      this.anchorOffset =
        card.getBoundingClientRect().top -
        card.parentElement!.getBoundingClientRect().top;
    this.trigger = card;
    this.selectedId.set(id);
  }

  escape(event: Event) {
    if (this.selectedId() && !event.defaultPrevented) this.closeInspector();
  }

  private alignCard(card: HTMLButtonElement) {
    const grid = card.parentElement!;
    const offset =
      card.getBoundingClientRect().top - grid.getBoundingClientRect().top;
    grid.scrollTop += offset - this.anchorOffset;
  }

  closeInspector() {
    if (!this.selectedId()) return;
    const panel = this.inspector()?.nativeElement;
    panel?.removeAttribute('data-active');
    panel?.close();
    if (this.trigger?.isConnected && !this.mobile())
      this.alignCard(this.trigger);
    this.selectedId.set(null);
    const target = this.trigger?.isConnected
      ? this.trigger
      : this.mediaSection()?.nativeElement;
    target?.focus({ preventScroll: true });
    if (target && target.getBoundingClientRect().top < 0)
      target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    this.trigger = undefined;
  }

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      const screen = window.matchMedia('(max-width: 900px)');
      const update = () => this.mobile.set(screen.matches);
      update();
      screen.addEventListener('change', update);
      this.destroyRef.onDestroy(() =>
        screen.removeEventListener('change', update)
      );
    }
    afterRenderEffect(() => {
      const panel = this.inspector()?.nativeElement;
      const id = this.selectedId();
      if (!id) return;
      if (!panel || !this.selectedAsset()) {
        this.closeInspector();
        return;
      }
      const modal = this.mobile();
      if (panel.open && panel.matches(':modal') !== modal) panel.close();
      if (!panel.open) {
        if (modal) panel.showModal();
        else {
          panel.show();
          if (this.trigger) this.alignCard(this.trigger);
        }
      }
      if (panel.dataset['active'] !== id) {
        panel.dataset['active'] = id;
        panel.scrollTop = 0;
        panel.querySelector('button')?.focus({ preventScroll: true });
        if (!modal && this.trigger) {
          const grid = this.trigger.parentElement!;
          const card = this.trigger.getBoundingClientRect();
          const bounds = grid.getBoundingClientRect();
          if (card.bottom > bounds.bottom)
            grid.scrollTop += card.bottom - bounds.bottom;
          if (card.top < bounds.top) grid.scrollTop += card.top - bounds.top;
        }
      }
    });
    effect(() => {
      if (!this.refreshPending() || this.busy()) return;
      this.refreshPending.set(false);
      untracked(() => void this.refresh());
    });
    afterRenderEffect(() => {
      if (
        !isPlatformBrowser(this.platformId) ||
        !this.mediaConsentRequested() ||
        !this.loaded() ||
        this.loadError() ||
        this.busy()
      )
        return;
      const token = this.token();
      const section = this.mediaSection()?.nativeElement;
      if (this.focusedMediaConsentToken === token || !section) return;
      this.focusedMediaConsentToken = token;
      section.focus({ preventScroll: true });
      section.scrollIntoView({ block: 'start' });
    });
  }

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => {
      this.controller.dispose();
      this.usageController.dispose();
    });
    void this.refresh();
  }

  ngOnChanges(changes: SimpleChanges): void {
    const tokenChanged = changes['token'] && !changes['token'].firstChange;
    if (tokenChanged) {
      this.closeInspector();
      this.drafts.clear();
      this.actionId.set(null);
      this.refreshPending.set(false);
      this.usageController.reset();
      this.uploadUsage.set(null);
      this.uploadAcceptance.set(null);
      this.selectedUpload.set(null);
      void this.refresh();
    } else if (changes['refreshKey'] && !changes['refreshKey'].firstChange)
      this.refreshPending.set(true);
  }

  refresh(): Promise<void> {
    return this.controller.refresh();
  }

  readonly dragging = signal(false);
  readonly disabled = computed(
    () =>
      !this.canUploadMedia() ||
      this.busy() ||
      !this.loaded() ||
      this.loadError() ||
      !this.canAddSupportingImage() ||
      this.hasUnresolvedUpload()
  );
  drag(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(!this.disabled());
    if (event.dataTransfer)
      event.dataTransfer.dropEffect = this.disabled() ? 'none' : 'copy';
  }
  drop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    this.selectMedia(event.dataTransfer?.files ?? null);
  }
  selectMedia(list: FileList | null): void {
    if (!list?.length || this.disabled()) return;
    this.cancelSelection();
    this.selectedUpload.set({ files: Array.from(list) });
  }
  correct(asset: SponsorMediaAsset, value: string): void {
    this.usageController.correction.set('[' + asset.id + '] ' + value.trim());
    this.actionId.set(asset.id);
    void this.usageController.propose(null);
    this.usageController.correction.set('');
  }
  async sendMedia(): Promise<void> {
    const selected = this.selectedUpload();
    const usage = this.uploadUsage();
    const acceptance = this.uploadAcceptance();
    if (
      !selected ||
      !usage ||
      !acceptance ||
      !this.canUploadMedia() ||
      this.busy() ||
      !this.loaded() ||
      this.loadError() ||
      !this.canAddSupportingImage() ||
      this.hasUnresolvedUpload()
    )
      return;
    try {
      await this.controller.uploadMedia(
        'supporting_image',
        selected.files,
        usage,
        acceptance,
        3,
        selected.descriptions
      );
    } finally {
      this.cancelSelection();
    }
  }

  cancelSelection(): void {
    this.selectedUpload.set(null);
    this.uploadUsage.set(null);
    this.uploadAcceptance.set(null);
  }

  retryUpload(attempt: SponsorshipMediaUploadAttempt): Promise<void> {
    return this.controller.retryUpload(attempt);
  }

  deleteMedia(asset: SponsorMediaAsset): Promise<boolean> {
    return this.controller.deleteMedia(asset);
  }

  dismiss(attempt: SponsorshipMediaUploadAttempt): Promise<void> {
    return this.controller.dismiss(attempt);
  }

  size(bytes: number): string {
    return new Intl.NumberFormat(this.i18n.currentLanguage(), {
      maximumFractionDigits: 1
    }).format(bytes / (1024 * 1024));
  }
}
