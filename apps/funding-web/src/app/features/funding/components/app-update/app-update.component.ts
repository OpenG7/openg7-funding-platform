import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  DestroyRef,
  afterNextRender,
  effect,
  inject,
  untracked
} from '@angular/core';

import en from '../../../../../assets/i18n/app-update.en.json' with { type: 'json' };
import fr from '../../../../../assets/i18n/app-update.fr-CA.json' with { type: 'json' };
import { AppUpdateService } from '../../services/app-update.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';

/** Global Funding notice; the visitor decides when to leave the current page. */
@Component({
  selector: 'openg7-app-update',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="update-status"
      aria-live="polite"
      aria-atomic="true"
      data-og7="app-update-announcement"
    >
      {{ updates.available() ? t('title') : '' }}
    </span>
    @if (updates.available()) {
      <aside
        class="update-notice"
        aria-labelledby="app-update-title"
        data-og7="app-update-notice"
        (focusin)="rememberFocus($event)"
      >
        <header class="update-header">
          <span class="upgrade-icon" aria-hidden="true">&#8593;</span>
          <div>
            <span class="update-category">{{ t('category') }}</span>
            <strong id="app-update-title">{{ t('title') }}</strong>
          </div>
        </header>
        <p>{{ t('description') }}</p>
        <div class="update-actions">
          <button type="button" data-og7="app-update-later" (click)="dismiss()">
            {{ t('later') }}
          </button>
          <button
            type="button"
            class="refresh"
            data-og7="app-update-refresh"
            (click)="updates.refresh()"
          >
            <span aria-hidden="true">&#8635;</span>
            {{ t('refresh') }}
          </button>
        </div>
      </aside>
    }
  `,
  styleUrl: './app-update.component.css'
})
export class AppUpdateComponent {
  readonly updates = inject(AppUpdateService);
  private readonly i18n = inject(FundingI18nService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private returnFocus: HTMLElement | null = null;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const host = this.host.nativeElement;
      const document = host.ownerDocument;
      const view = document.defaultView;
      if (!view) return;
      const observed = new WeakSet<Element>();
      const updateTop = () => {
        const header = document.querySelector<HTMLElement>(
          'openg7-admin-layout .topbar, openg7-funding-header header'
        );
        const bottom = header?.getBoundingClientRect().bottom ?? 64;
        const top = Math.max(16, bottom + 16);
        const console = document.querySelector<HTMLElement>(
          'openg7-engine-next-action-console'
        );
        for (const element of [header, console]) {
          if (element && !observed.has(element)) {
            observer.observe(element);
            observed.add(element);
          }
        }
        const limit = console?.getBoundingClientRect().top ?? view.innerHeight;
        host.style.setProperty('--update-top', `${top}px`);
        host.style.setProperty(
          '--update-height',
          `${Math.max(0, limit - top - 16)}px`
        );
      };
      const observer = new ResizeObserver(updateTop);
      observer.observe(document.body);
      const mutations = new MutationObserver(updateTop);
      mutations.observe(document.body, { childList: true, subtree: true });
      view.addEventListener('scroll', updateTop, {
        capture: true,
        passive: true
      });
      view.addEventListener('resize', updateTop);
      updateTop();
      destroyRef.onDestroy(() => {
        observer.disconnect();
        mutations.disconnect();
        view.removeEventListener('scroll', updateTop, true);
        view.removeEventListener('resize', updateTop);
      });
    });
    effect(() => {
      const language = this.i18n.currentLanguage();
      untracked(() =>
        this.i18n.mergeTranslations(language, {
          appUpdate: language === 'en' ? en : fr
        })
      );
    });
  }

  t(key: string): string {
    return this.i18n.t(`appUpdate.${key}`);
  }

  rememberFocus(event: FocusEvent): void {
    const previous = event.relatedTarget;
    if (
      previous instanceof HTMLElement &&
      !this.host.nativeElement.contains(previous)
    )
      this.returnFocus = previous;
  }

  dismiss(): void {
    this.updates.dismiss();
    if (this.returnFocus?.isConnected) this.returnFocus.focus();
  }
}
