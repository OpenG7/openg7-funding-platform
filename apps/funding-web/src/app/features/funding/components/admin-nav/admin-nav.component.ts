import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink, isActive } from '@angular/router';
import type { PilotState } from '@openg7/funding-core';
import { TranslatePipe } from '@ngx-translate/core';

import { FundingAdminService } from '../../services/funding-admin.service.js';
import { AdminWorkQueueRefreshService } from '../../services/admin-work-queue-refresh.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminSponsorsQualityI18nService } from '../../services/admin-sponsors-quality-i18n.service.js';
import { AdminGlobalSearchComponent } from '../admin-search/admin-global-search.component.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';

import { AdminCitadelComponent } from './admin-citadel.component.js';
import { AdminPersonalSpaceComponent } from './admin-personal-space.component.js';
import {
  adminNavigation,
  governanceDestinations,
  type NavigationBadge,
  type NavigationVisibility
} from './admin-navigation.js';

@Component({
  selector: 'openg7-admin-nav',
  standalone: true,
  imports: [
    AdminCitadelComponent,
    AdminPersonalSpaceComponent,
    RouterLink,
    TranslatePipe,
    AdminIconComponent,
    AdminGlobalSearchComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside
      [class.collapsible]="collapsible()"
      [class.expanded]="expanded()"
      [attr.aria-label]="'admin.nav.label' | translate"
      (keydown.escape)="closeMenu(toggle)"
    >
      <header class="brand">
        <a
          routerLink="/admin/fundraiser"
          class="brand-link"
          (click)="expanded.set(false)"
          [attr.aria-label]="'admin.nav.home' | translate"
          aria-describedby="admin-subtitle"
        >
          <span class="brand-mark" aria-hidden="true">G7</span>
          <span
            ><strong>Open G7</strong
            ><small id="admin-subtitle" data-og7="admin-subtitle">{{
              'admin.nav.subtitle' | translate
            }}</small></span
          >
        </a>
        <button
          #toggle
          class="admin-button menu-toggle"
          type="button"
          (click)="expanded.set(!expanded())"
          [attr.aria-expanded]="expanded()"
          aria-controls="admin-navigation-content"
          [attr.aria-label]="
            (expanded() ? 'admin.nav.close' : 'admin.nav.open') | translate
          "
        >
          <openg7-admin-icon [name]="expanded() ? 'close' : 'menu'" />
          {{ 'admin.nav.menu' | translate }}
        </button>
      </header>
      @if (!collapsible()) {
        <openg7-admin-global-search />
      }
      <div id="admin-navigation-content" class="navigation-content">
        @if (queueReturn(); as destination) {
          <a
            class="admin-link"
            [routerLink]="destination"
            data-og7="return-to-attention"
            >{{
              (destination.toString() === '/admin/fundraiser/sponsors/quality'
                ? 'admin.sponsorsQuality.backToQuality'
                : destination
                      .toString()
                      .startsWith('/admin/fundraiser/assistant')
                  ? 'admin.assistantOverview.return'
                  : 'admin.attention.back'
              ) | translate
            }}</a
          >
        }
        <nav [attr.aria-label]="'admin.nav.label' | translate">
          @for (group of navigation; track group.key) {
            <section [attr.aria-labelledby]="'admin-group-' + group.key">
              <h2 [id]="'admin-group-' + group.key">
                @if (group.key === 'governance') {
                  <button
                    type="button"
                    class="citadel-trigger"
                    #citadelTrigger
                    data-og7="citadel-open"
                    aria-haspopup="dialog"
                    [title]="'admin.citadel.title' | translate"
                    (click)="citadelSession.set(admin.identityKey())"
                  >
                    {{ 'admin.nav.governance' | translate }}
                    <openg7-admin-icon name="grid" />
                  </button>
                } @else {
                  {{ 'admin.nav.' + group.key | translate }}
                }
              </h2>
              @for (link of group.links; track link.url) {
                @if (visible(link.visibility)) {
                  @let active = link.active();
                  @let count = badge(link.badgeKey);
                  <a
                    [routerLink]="link.url"
                    [class.active]="active"
                    [attr.aria-current]="active ? 'page' : null"
                    (click)="closeMenu(toggle)"
                    [attr.aria-describedby]="
                      count ? 'admin-count-' + link.key : null
                    "
                  >
                    <openg7-admin-icon [name]="link.icon" />{{
                      link.labelKey ?? 'admin.nav.' + link.key | translate
                    }}
                    @if (count) {
                      <span
                        class="action-count"
                        aria-hidden="true"
                        [attr.title]="
                          link.key === 'email'
                            ? ('admin.emailDelivery.failedCount'
                              | translate: { count })
                            : null
                        "
                        data-og7="nav-count"
                        [attr.data-og7-id]="link.badgeKey"
                        >{{ count }}</span
                      >
                    }
                  </a>
                  @if (count) {
                    <span
                      class="count-description"
                      [id]="'admin-count-' + link.key"
                      >{{
                        (link.key === 'email'
                          ? 'admin.emailDelivery.failedCount'
                          : 'admin.dossier.actionCount'
                        ) | translate: { count }
                      }}</span
                    >
                  }
                }
              }
            </section>
          }
        </nav>
        <footer>
          <button
            class="personal-trigger"
            #profileButton
            type="button"
            data-og7="profile-open"
            aria-haspopup="dialog"
            (click)="openPersonal('profile', profileButton)"
          >
            <openg7-admin-icon name="person" />
            <span
              ><strong>{{ 'admin.personal.profile' | translate }}</strong>
              @if (admin.identity(); as identity) {
                <small>
                  {{ identity.displayName }} ·
                  {{ 'admin.access.roles.' + identity.role | translate }}
                </small>
              }
            </span>
          </button>
          @if (admin.identity()?.role === 'reader') {
            <p role="status">{{ 'admin.access.readOnly' | translate }}</p>
          }
          <button
            #helpButton
            type="button"
            data-og7="help-open"
            aria-haspopup="dialog"
            (click)="openPersonal('help', helpButton)"
          >
            <openg7-admin-icon name="info" />{{
              'admin.personal.help' | translate
            }}
          </button>
          @if (logoutFailed()) {
            <p role="alert">{{ 'admin.access.logoutFailed' | translate }}</p>
          }
          <div class="signature">
            <openg7-admin-icon name="mountain" />
            <p>{{ 'admin.nav.motto' | translate }}</p>
          </div>
          <button
            type="button"
            [disabled]="signingOut()"
            (click)="clearSession()"
          >
            <openg7-admin-icon name="logout" />{{
              'admin.nav.signOut' | translate
            }}
          </button>
          <a [routerLink]="i18n.localizedPath('/fonds-des-batisseurs')"
            ><openg7-admin-icon name="arrow" />{{
              'admin.nav.public' | translate
            }}</a
          >
        </footer>
      </div>
    </aside>
    @if (personal(); as space) {
      @if (space.key === admin.identityKey()) {
        <openg7-admin-personal-space
          [start]="space.start"
          [guideAvailable]="guideAvailable()"
          [signingOut]="signingOut()"
          [logoutFailed]="logoutFailed()"
          (closed)="closePersonal(space.trigger)"
          (signOut)="clearSession()"
          (openGuide)="
            personal.set(null); closeMenu(toggle); guideRequested.emit()
          "
        />
      }
    }
    @if (
      citadelSession() !== null && citadelSession() === admin.identityKey()
    ) {
      <openg7-admin-citadel
        [destinations]="citadelLinks()"
        (closed)="closeCitadel()"
        (navigated)="citadelSession.set(null); closeMenu(toggle)"
      />
    }
  `,
  styleUrls: [
    '../admin-ui/admin-theme.css',
    '../admin-ui/admin-controls.css',
    './admin-nav.component.css'
  ]
})
export class AdminNavComponent implements OnInit {
  readonly pilotageCounts = input<PilotState['attentionActionCounts']>();
  readonly admin = inject(FundingAdminService);
  readonly qualityLabels = inject(AdminSponsorsQualityI18nService);
  readonly logoutFailed = signal(false);
  readonly signingOut = signal(false);
  readonly guideAvailable = input(false);
  readonly guideRequested = output<void>();
  readonly personal = signal<{
    start: 'profile' | 'help';
    key: string;
    trigger: HTMLButtonElement;
  } | null>(null);

  openPersonal(start: 'profile' | 'help', trigger: HTMLButtonElement): void {
    if (!this.admin.hasValidAdminSession()) {
      void this.router.navigateByUrl('/admin/login');
      return;
    }
    this.personal.set({ start, key: this.admin.identityKey(), trigger });
  }
  closePersonal(trigger: HTMLButtonElement): void {
    this.personal.set(null);
    afterNextRender(() => trigger.focus(), { injector: this.injector });
  }
  private readonly router = inject(Router);
  private readonly queryParams = toSignal(inject(ActivatedRoute).queryParamMap);
  readonly queueReturn = computed(() => {
    const value = this.queryParams()?.get('returnTo');
    return value &&
      (/^\/admin\/fundraiser\/(?:attention|assistant)(?:\?|$)/.test(value) ||
        value === '/admin/fundraiser/sponsors/quality')
      ? this.router.parseUrl(value)
      : null;
  });
  readonly i18n = inject(FundingI18nService);
  readonly collapsible = input(false);
  readonly expanded = signal(false);
  readonly citadelSession = signal<string | null>(null);
  private readonly injector = inject(Injector);
  private readonly citadelTrigger =
    viewChild<ElementRef<HTMLButtonElement>>('citadelTrigger');
  closeCitadel(): void {
    this.citadelSession.set(null);
    afterNextRender(() => this.citadelTrigger()?.nativeElement.focus(), {
      injector: this.injector
    });
  }
  readonly citadelLinks = computed(() =>
    governanceDestinations.filter(({ entry }) => this.visible(entry.visibility))
  );
  private readonly queueRefresh = inject(AdminWorkQueueRefreshService);
  private readonly destroy = inject(DestroyRef);
  ngOnInit(): void {
    if (this.pilotageCounts() !== undefined) return;
    this.destroy.onDestroy(this.queueRefresh.connect());
    // The cockpit and queue page already load the same projection.
    const globalAssistant =
      this.router.url.startsWith('/admin/fundraiser/assistant') &&
      !this.queryParams()?.get('sponsorshipId');
    if (
      typeof window !== 'undefined' &&
      !globalAssistant &&
      !/^\/admin\/fundraiser(?:\?|$)|^\/admin\/fundraiser\/attention(?:\?|$)/.test(
        this.router.url
      )
    )
      void this.admin.refreshWorkQueue();
  }

  visible(visibility: NavigationVisibility): boolean {
    switch (visibility) {
      case 'session':
        return true;
      case 'ownerActions':
        return this.admin.canUseOwnerActions();
      case 'identifiedOwner':
        return this.admin.identity()?.role === 'owner';
    }
  }

  badge(key: NavigationBadge | undefined): number {
    if (!key) return 0;
    const pilotage = this.pilotageCounts();
    const counts =
      pilotage === undefined ? this.admin.workQueue()?.actionCounts : pilotage;
    if (!counts) return 0;
    if (key === 'attention')
      return Object.values(counts).reduce((sum, n) => sum + (n ?? 0), 0);
    if (key === 'sponsors')
      return (
        (counts.sponsorship_needs_info ?? 0) +
        (counts.sponsorship_needs_commitment ?? 0) +
        (counts.sponsorship_needs_review ?? 0) +
        (counts.sponsorship_media_review ?? 0) +
        (counts.sponsorship_needs_fulfilment ?? 0) +
        (counts.sponsorship_refund_followup ?? 0) +
        (counts.sponsorship_credit_missing ?? 0) +
        (counts.sponsorship_timing_review ?? 0)
      );
    if (key === 'email') return counts.email_delivery_failed ?? 0;
    if (key === 'invoices')
      return (
        (counts.invoice_missing ?? 0) + (counts.sponsorship_credit_missing ?? 0)
      );
    if (key === 'publications')
      return (
        (counts.publication_needs_preparation ?? 0) +
        (counts.publication_late ?? 0) +
        (counts.publication_ready ?? 0) +
        (counts.publication_slot_upcoming ?? 0) +
        (counts.publication_reliability_incident ?? 0)
      );
    return 0;
  }

  readonly navigation = adminNavigation.map((group) => ({
    key: group.key,
    links: group.links.map((link) => {
      const matches = [link.url, ...(link.workspacePaths ?? [])].map((path) =>
        isActive(path, this.router, {
          paths: link.includeChildren && path === link.url ? 'subset' : 'exact',
          queryParams: 'ignored',
          fragment: 'ignored',
          matrixParams: 'ignored'
        })
      );
      return {
        ...link,
        active: computed(() => matches.some((match) => match()))
      };
    })
  }));

  closeMenu(toggle: HTMLButtonElement): void {
    if (this.collapsible() && this.expanded()) {
      this.expanded.set(false);
      toggle.focus();
    }
  }

  async clearSession(): Promise<void> {
    if (this.signingOut()) return;
    this.signingOut.set(true);
    this.logoutFailed.set(false);
    try {
      await this.admin.signOut();
      await this.router.navigateByUrl('/admin/login');
    } catch {
      this.logoutFailed.set(true);
    } finally {
      this.signingOut.set(false);
    }
  }
}
