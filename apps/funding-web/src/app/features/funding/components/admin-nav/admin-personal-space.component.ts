import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  viewChild
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { FundingAdminService } from '../../services/funding-admin.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { PilotAppearanceService } from '../../services/pilot-appearance.service.js';
import { FundingResourceIndexComponent } from '../funding-resource-index/funding-resource-index.component.js';
import { AdminDrawerComponent } from '../admin-ui/admin-drawer.component.js';
import {
  AdminIconComponent,
  type AdminIconName
} from '../admin-ui/admin-icon.component.js';
import { PilotAppearanceComponent } from '../admin-ui/pilot-appearance.component.js';

type PersonalView = 'profile' | 'preferences' | 'security' | 'help' | 'about';
const icons = {
  profile: 'person',
  preferences: 'palette',
  security: 'shieldCheck',
  help: 'info',
  about: 'mountain'
} as const satisfies Record<PersonalView, AdminIconName>;

/** Personal views never request the administrative account or session lists. */
@Component({
  selector: 'openg7-admin-personal-space',
  imports: [
    TranslatePipe,
    AdminDrawerComponent,
    AdminIconComponent,
    PilotAppearanceComponent,
    FundingResourceIndexComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-personal-space.component.html',
  styleUrls: [
    '../admin-ui/admin-theme.css',
    '../admin-ui/admin-controls.css',
    './admin-personal-space.component.css'
  ]
})
export class AdminPersonalSpaceComponent {
  readonly start = input.required<'profile' | 'help'>();
  readonly guideAvailable = input.required<boolean>();
  readonly signingOut = input.required<boolean>();
  readonly logoutFailed = input.required<boolean>();
  readonly closed = output<void>();
  readonly signOut = output<void>();
  readonly openGuide = output<void>();
  readonly appearance = inject(PilotAppearanceService);
  readonly i18n = inject(FundingI18nService);
  private readonly admin = inject(FundingAdminService);
  readonly identity = this.admin.identity;
  readonly view = linkedSignal<PersonalView>(() => this.start());
  readonly icons = icons;
  readonly destinations = ['preferences', 'security', 'help', 'about'] as const;
  readonly languages = ['fr-CA', 'en'] as const;
  // Verified against apps/funding-web/package.json in admin-personal-space.ui.spec.ts.
  // Keep the dependency manifest out of the browser bundle.
  readonly version = '0.1.0';
  readonly expiry = computed(() => {
    const value = this.identity()?.expiresAt;
    if (!value || !Number.isFinite(Date.parse(value))) return null;
    return new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      dateStyle: 'long',
      timeStyle: 'long'
    }).format(new Date(value));
  });
  private readonly injector = inject(Injector);
  private readonly content =
    viewChild.required<ElementRef<HTMLElement>>('content');
  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const expiry = this.identity()?.expiresAt;
      if (!expiry) return;
      const delay = Date.parse(expiry) - Date.now();
      if (!Number.isFinite(delay) || delay > 2147483646) return;
      const timer = setTimeout(
        () => {
          if (!this.admin.hasValidAdminSession()) this.closed.emit();
        },
        Math.max(0, delay + 1)
      );
      destroy.onDestroy(() => clearTimeout(timer));
    });
  }
  show(view: PersonalView): void {
    const last = this.view();
    this.view.set(view);
    afterNextRender(
      () => {
        const content = this.content().nativeElement;
        const previous =
          view === 'profile'
            ? content.querySelector<HTMLElement>('[data-og7-id="' + last + '"]')
            : null;
        const focus = previous ?? content;
        focus.focus({ preventScroll: true });
        focus.scrollIntoView({
          behavior: 'instant',
          block: previous ? 'nearest' : 'start'
        });
      },
      { injector: this.injector }
    );
  }
}
