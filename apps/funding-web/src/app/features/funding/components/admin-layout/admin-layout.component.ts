import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
  TemplateRef,
  viewChild
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import type { PilotState } from '@openg7/funding-core';
import { TranslatePipe } from '@ngx-translate/core';

import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { registerAdminFinancialTranslations } from '../../services/admin-financial-translations.js';
import { PilotAppearanceService } from '../../services/pilot-appearance.service.js';
import { AdminNavComponent } from '../admin-nav/admin-nav.component.js';
import { AdminGuidanceComponent } from '../admin-guidance/admin-guidance.component.js';
import { AdminGlobalSearchComponent } from '../admin-search/admin-global-search.component.js';
import { AdminDrawerComponent } from '../admin-ui/admin-drawer.component.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';
import { PilotAppearanceComponent } from '../admin-ui/pilot-appearance.component.js';
import { AdminInspectorComponent } from '../admin-inspector/admin-inspector.component.js';
import { AdminConfirmationComponent } from '../admin-ui/admin-confirmation.component.js';
import { ContributionActivityComponent } from '../contribution-activity/contribution-activity.component.js';
import { FundingModerationPanelComponent } from '../admin-moderation/funding-moderation-panel.component.js';
import { AdminControllerComponent } from '../admin-controller/admin-controller.component.js';
import { AdminSandboxService } from '../../services/admin-sandbox.service.js';
import {
  AssistantDossierNavigation,
  assistantDossierQuery
} from '../../models/admin-assistant-navigation.js';

/** Admin page template: placement and navigation, no business data loading. */
@Component({
  selector: 'openg7-admin-layout',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    RouterLink,
    TranslatePipe,
    AdminNavComponent,
    AdminGuidanceComponent,
    AdminDrawerComponent,
    AdminIconComponent,
    PilotAppearanceComponent,
    AdminGlobalSearchComponent,
    AdminInspectorComponent,
    AdminConfirmationComponent,
    FundingModerationPanelComponent,
    AdminControllerComponent,
    ContributionActivityComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a
      class="skip-link"
      href="#admin-main"
      (click)="$event.preventDefault(); main.focus()"
    >
      {{ 'admin.shell.skip' | translate }}
    </a>
    <div
      class="layout"
      [class.navigation-collapsed]="navigationCollapsed()"
      [class.pilotage-layout]="pilotage()"
      [class.immersive-layout]="immersive()"
      [class.collapsible-tools]="canCollapseTools()"
      [class.concentrated]="concentrated()"
      [class.controller-shell]="controllerRadial() && controllerDeck()"
      [class.controller-shell-expanded]="controllerExpanded()"
      [class.sandbox-controller-open]="
        sandbox.available() && sandbox.virtualOpen()
      "
      data-og7="admin-layout"
    >
      <openg7-admin-nav
        [guideAvailable]="guidance.guidance.available()"
        (guideRequested)="guidance.openDiscovery()"
        [pilotageCounts]="pilotageCounts()"
        id="admin-sidebar"
        [collapsible]="true"
      />
      <div class="workspace">
        <ng-template #languageSwitch>
          <button
            class="admin-button language-button"
            type="button"
            (click)="i18n.toggleLanguage()"
            [attr.aria-label]="
              (i18n.currentLanguage() === 'fr-CA'
                ? 'admin.shell.toEnglish'
                : 'admin.shell.toFrench'
              ) | translate
            "
          >
            {{ i18n.currentLanguage() === 'fr-CA' ? 'EN' : 'FR' }}
          </button>
        </ng-template>
        <header
          #topbar
          class="topbar"
          [class.direct-language]="collapsibleTools()"
        >
          <button
            class="admin-button navigation-toggle"
            type="button"
            data-og7="admin-navigation-toggle"
            (click)="navigationCollapsed.set(!navigationCollapsed())"
            [attr.aria-expanded]="!navigationCollapsed()"
            aria-controls="admin-sidebar"
            [attr.aria-label]="
              (navigationCollapsed() ? 'admin.nav.open' : 'admin.nav.close')
                | translate
            "
            [title]="
              (navigationCollapsed() ? 'admin.nav.open' : 'admin.nav.close')
                | translate
            "
          >
            <openg7-admin-icon name="menu" />
          </button>
          <openg7-admin-global-search />
          @if (canCollapseTools()) {
            <button
              type="button"
              class="admin-button tools-toggle"
              [attr.aria-expanded]="toolsOpen()"
              aria-controls="admin-shell-tools"
              (click)="toolsOpen.set(!toolsOpen())"
            >
              <openg7-admin-icon name="menu" />{{
                'admin.shell.moreTools' | translate
              }}
            </button>
          }
          <div
            class="tools"
            id="admin-shell-tools"
            [class.tools-open]="toolsOpen()"
          >
            @if (guidance.guidance.available()) {
              <button
                #guideButton
                class="admin-button admin-button--primary guide-button"
                type="button"
                data-og7="admin-shell-guide"
                [attr.aria-expanded]="guidance.guidance.enabled()"
                [attr.aria-controls]="
                  guidance.guidance.enabled() ? 'admin-guidance-panel' : null
                "
                (click)="guidance.openDiscovery()"
              >
                <openg7-admin-icon name="assistant" />
                <span>{{ 'admin.shell.guide' | translate }}</span>
              </button>
            }
            <openg7-contribution-activity />
            <a
              #assistantLink
              class="admin-button"
              data-og7="admin-shell-assistant"
              routerLink="/admin/fundraiser/assistant"
              [queryParams]="assistantQueryParams()"
              [info]="assistantNavigation()"
            >
              <openg7-admin-icon name="assistant" />{{
                'admin.nav.assistant' | translate
              }}
            </a>
            @if (!immersive()) {
              <button
                #appearanceButton
                class="admin-button appearance-button"
                type="button"
                data-og7="admin-shell-appearance"
                aria-haspopup="dialog"
                [disabled]="appearanceDisabled()"
                [attr.aria-label]="'admin.pilotage.appearance' | translate"
                [title]="
                  ('admin.pilotage.appearance' | translate) +
                  ' · ' +
                  ('admin.appearance.themes.' + appearance.resolved()
                    | translate)
                "
                (click)="showAppearance()"
              >
                <openg7-admin-icon name="palette" />
                <span>{{ 'admin.pilotage.appearance' | translate }}</span>
              </button>
            }
            @if (!collapsibleTools()) {
              <ng-container [ngTemplateOutlet]="languageSwitch" />
            }
            <span class="identity"
              ><openg7-admin-icon name="audit" /><span>{{
                'admin.shell.identity' | translate
              }}</span></span
            >
          </div>
          @if (collapsibleTools()) {
            <ng-container [ngTemplateOutlet]="languageSwitch" />
          }
        </header>
        <div class="guidance-tools" data-og7="admin-guidance-tools">
          <openg7-admin-guidance
            #guidance
            (collapsed)="restoreGuidanceFocus($event.restoreFocus)"
          />
          <openg7-admin-controller />
        </div>
        <main id="admin-main" #main tabindex="-1"><ng-content /></main>
        <openg7-admin-inspector />
        <openg7-admin-confirmation />
        <openg7-funding-moderation-panel />
      </div>
      @if (controllerRadial() && controllerDeck()) {
        <div class="controller-shell-surface" aria-hidden="true">
          <span class="controller-shell-corner"></span>
        </div>
        <div
          #controllerRadialSlot
          class="controller-radial-slot"
          data-og7="controller-radial-slot"
          [attr.data-og7-controller-owner]="controllerOwner()"
        >
          <ng-container [ngTemplateOutlet]="controllerRadial()" />
        </div>
        <div
          #controllerDeckSlot
          class="controller-deck-slot"
          data-og7="controller-deck-slot"
          [attr.data-og7-controller-owner]="controllerOwner()"
        >
          <ng-container [ngTemplateOutlet]="controllerDeck()" />
        </div>
      }
      @if (sandbox.available() && sandbox.virtualOpen()) {
        <aside
          class="sandbox-controller-dock"
          data-og7="sandbox-controller-dock"
          [attr.aria-label]="'admin.controller.simulator.open' | translate"
        ></aside>
      }
    </div>
    @if (!immersive() && !pilotage()) {
      <openg7-admin-drawer
        [opened]="appearanceOpen()"
        icon="palette"
        [title]="'admin.pilotage.appearance' | translate"
        [closeLabel]="'admin.pilotage.close' | translate"
        [restoreFocusTo]="appearanceButton()?.nativeElement ?? null"
        (closed)="appearanceOpen.set(false)"
      >
        @if (appearanceOpen()) {
          <openg7-pilot-appearance
            [settings]="appearance.settings()"
            [resolved]="appearance.resolved()"
            [storageUnavailable]="appearance.storageUnavailable()"
            (changed)="appearance.update($event)"
          />
        }
      </openg7-admin-drawer>
    }
  `,
  styleUrls: [
    '../../../../../styles/admin-fonts.css',
    '../../../../../styles/admin-type-tokens.css',
    '../admin-ui/admin-theme.css',
    '../admin-ui/admin-controls.css',
    './admin-layout.component.css'
  ]
})
export class AdminLayoutComponent {
  readonly pilotageCounts = input<PilotState['attentionActionCounts']>();
  readonly sponsorshipId = input<string>();
  readonly pilotage = input(false);
  readonly appearanceDisabled = input(false);
  readonly appearanceRequested = output<void>();
  readonly appearanceOpen = signal(false);
  readonly appearanceButton =
    viewChild<ElementRef<HTMLButtonElement>>('appearanceButton');
  readonly immersive = input(false);
  readonly collapsibleTools = input(false);
  readonly canCollapseTools = computed(
    () => this.immersive() || this.collapsibleTools()
  );
  readonly toolsOpen = signal(false);
  readonly concentrated = input(false);
  readonly controllerRadial = input<TemplateRef<unknown> | null>(null);
  readonly controllerDeck = input<TemplateRef<unknown> | null>(null);
  readonly controllerExpanded = input(true);
  readonly controllerOwner = input('pilotage');
  readonly i18n = inject(FundingI18nService);
  readonly appearance = inject(PilotAppearanceService);
  readonly navigationCollapsed = signal(false);
  readonly sandbox = inject(AdminSandboxService);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');
  private readonly topbar =
    viewChild.required<ElementRef<HTMLElement>>('topbar');
  private readonly radialSlot = viewChild<ElementRef<HTMLElement>>(
    'controllerRadialSlot'
  );
  private readonly deckSlot =
    viewChild<ElementRef<HTMLElement>>('controllerDeckSlot');
  private readonly router = inject(Router);
  private readonly assistantLink =
    viewChild<ElementRef<HTMLAnchorElement>>('assistantLink');
  private readonly guideButton =
    viewChild<ElementRef<HTMLButtonElement>>('guideButton');
  readonly assistantNavigation = computed(() => {
    const id = this.sponsorshipId();
    return id ? new AssistantDossierNavigation(id, 'shell') : undefined;
  });

  showAppearance(): void {
    // The control desk owns its panel stack, pending decisions and controller focus.
    if (this.pilotage()) this.appearanceRequested.emit();
    else this.appearanceOpen.set(true);
  }

  assistantQueryParams(): { sponsorshipId?: string; returnTo?: string } {
    return assistantDossierQuery(
      this.router,
      this.router.url,
      this.sponsorshipId()
    );
  }

  restoreAssistantFocus(): boolean {
    const link = this.assistantLink()?.nativeElement;
    if (!link) return false;
    link.focus({ preventScroll: true });
    link.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    return true;
  }

  restoreGuidanceFocus(restoreFocus: boolean): void {
    if (!restoreFocus) return;
    const button = this.guideButton()?.nativeElement;
    if (button?.getClientRects().length) button.focus();
    else this.main().nativeElement.focus({ preventScroll: true });
  }

  constructor() {
    registerAdminFinancialTranslations();
    afterRenderEffect((onCleanup) => {
      const root = this.element.nativeElement;
      const header = this.topbar().nativeElement;
      const view = root.ownerDocument.defaultView;
      if (!view) return;
      let previousTop = 0;
      let frame = 0;
      const updateGuideTop = (): void => {
        const top = Math.max(
          12,
          Math.ceil(header.getBoundingClientRect().bottom + 12)
        );
        if (top !== previousTop) {
          previousTop = top;
          root.style.setProperty('--admin-guidance-top', `${top}px`);
        }
      };
      const scheduleGuideTop = (): void => {
        if (frame) return;
        frame = view.requestAnimationFrame(() => {
          frame = 0;
          updateGuideTop();
        });
      };
      updateGuideTop();
      const observer =
        typeof ResizeObserver === 'undefined'
          ? null
          : new ResizeObserver(scheduleGuideTop);
      observer?.observe(header);
      const sidebar = root.querySelector<HTMLElement>('#admin-sidebar');
      if (sidebar) observer?.observe(sidebar);
      view.addEventListener('resize', scheduleGuideTop);
      view.addEventListener('scroll', scheduleGuideTop, {
        capture: true,
        passive: true
      });
      onCleanup(() => {
        observer?.disconnect();
        view.removeEventListener('resize', scheduleGuideTop);
        view.removeEventListener('scroll', scheduleGuideTop, true);
        if (frame) view.cancelAnimationFrame(frame);
        root.style.removeProperty('--admin-guidance-top');
      });
    });
    afterRenderEffect((onCleanup) => {
      const document = this.element.nativeElement.ownerDocument;
      // One Escape gesture closes one surface, even after focus returns to its parent.
      // Pilotage also renders dialogs beside the layout, so capture at page level.
      const ignoreHeldEscape = (event: KeyboardEvent): void => {
        if (event.key !== 'Escape' || !event.repeat) return;
        event.preventDefault();
        event.stopPropagation();
      };
      document.addEventListener('keydown', ignoreHeldEscape, true);
      onCleanup(() =>
        document.removeEventListener('keydown', ignoreHeldEscape, true)
      );
    });
    let disconnect = (): void => {};
    // Render effects run only in the browser and also follow dynamically supplied templates.
    afterRenderEffect((onCleanup) => {
      const radial = this.radialSlot()?.nativeElement;
      const deck = this.deckSlot()?.nativeElement;
      if (!radial || !deck || typeof ResizeObserver === 'undefined') return;
      const root = this.element.nativeElement;
      const document = root.ownerDocument;
      const slots = [radial, deck];
      let lastFocused: HTMLElement | null = null;
      const rememberFocus = (event: FocusEvent): void => {
        const target = event.target;
        lastFocused =
          target instanceof HTMLElement &&
          slots.some((slot) => slot.contains(target))
            ? target
            : null;
      };
      const forgetFocus = (event: FocusEvent): void => {
        if (event.target !== lastFocused) return;
        // A CSS-hidden control may blur to body before ResizeObserver is notified.
        // Remember only that case; intentional focus changes must never be reclaimed.
        if (event.relatedTarget || lastFocused?.getClientRects().length)
          lastFocused = null;
      };
      const restoreVisibleFocus = (): void => {
        const active = document.activeElement;
        const previous =
          active instanceof HTMLElement &&
          slots.some((slot) => slot.contains(active))
            ? active
            : active === document.body
              ? lastFocused
              : null;
        if (!previous || previous.getClientRects().length) return;
        lastFocused = null;
        const fallback = Array.from(
          radial.querySelectorAll<HTMLButtonElement>(
            'button:not(:disabled):not([aria-disabled="true"])'
          )
        ).find((button) => button.getClientRects().length > 0);
        if (fallback) fallback.focus();
        else this.main().nativeElement.focus({ preventScroll: true });
      };
      root.addEventListener('focusin', rememberFocus);
      root.addEventListener('focusout', forgetFocus);
      const observer = new ResizeObserver(restoreVisibleFocus);
      for (const slot of slots) observer.observe(slot);
      disconnect = (): void => {
        observer.disconnect();
        root.removeEventListener('focusin', rememberFocus);
        root.removeEventListener('focusout', forgetFocus);
      };
      onCleanup(disconnect);
    });
    inject(DestroyRef).onDestroy(() => disconnect());
  }
}
