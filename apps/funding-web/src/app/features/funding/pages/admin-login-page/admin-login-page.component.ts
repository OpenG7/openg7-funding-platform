import { TranslatePipe } from '@ngx-translate/core';
import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';
import { AdminIconComponent } from '../../components/admin-ui/admin-icon.component.js';

@Component({
  selector: 'openg7-admin-login-page',
  standalone: true,
  imports: [TranslatePipe, CommonModule, RouterLink, AdminIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="admin-login-shell">
      <picture class="login-landscape" aria-hidden="true">
        <source
          media="(max-width: 48rem)"
          srcset="/assets/admin-login-nordic-960.webp"
        />
        <img
          src="/assets/admin-login-nordic-1920.webp"
          alt=""
          width="1920"
          height="1080"
          fetchpriority="high"
        />
      </picture>
      <section
        class="admin-login-panel"
        aria-labelledby="admin-login-title"
        data-og7="admin-login-panel"
      >
        <header class="login-header">
          <div class="login-brand">
            <div class="login-wordmark">
              <svg viewBox="0 0 100 64" aria-hidden="true" focusable="false">
                <path
                  fill="#f3c775"
                  d="m8 48 18-13-4-9 11 3 5-16 8 9L56 3l6 18 10-5-3 16 14 12-22-7-13 8-18 6Z"
                />
                <path
                  fill="#ffe1a1"
                  d="M3 56C31 52 48 31 57 10l-3 24 14-6 24 24-31-14C43 49 25 56 3 56Z"
                />
                <path
                  fill="#8fc7e6"
                  d="M31 61c28-20 42-20 66-8-28-5-43 1-66 8Z"
                />
              </svg>
              <div>
                <strong>OpenG7</strong>
                <span>{{ 'admin.login.platform' | translate }}</span>
              </div>
            </div>
            <button
              type="button"
              class="admin-button login-language"
              (click)="i18n.toggleLanguage()"
              data-og7="login-language"
              [attr.aria-label]="
                (i18n.currentLanguage() === 'fr-CA'
                  ? 'admin.shell.toEnglish'
                  : 'admin.shell.toFrench'
                ) | translate
              "
            >
              <openg7-admin-icon name="globe" />
              {{ i18n.currentLanguage() === 'fr-CA' ? 'FR' : 'EN' }}
              <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                <path d="m4 6 4 4 4-4" />
              </svg>
            </button>
          </div>
          <h1 id="admin-login-title">
            {{ 'admin.login.title' | translate }}
          </h1>
          <p class="login-subtitle">{{ 'admin.nav.subtitle' | translate }}</p>
          <svg
            class="login-mountains"
            viewBox="0 0 320 48"
            aria-hidden="true"
            focusable="false"
          >
            <path d="m3 44 66-22 24 9 47-26 44 24 27-11 40 14 66 12" />
            <path
              d="m69 22 4 10 20-1 47-26-12 27 17-14 39 11 27-11-3 13 43 1"
            />
          </svg>
        </header>

        <div class="login-content">
          @if (mode() === 'oidc') {
            <div class="login-introduction">
              <openg7-admin-icon name="building" />
              <div>
                <h2>{{ 'admin.access.signIn' | translate }}</h2>
                <p>{{ 'admin.access.signInHelp' | translate }}</p>
              </div>
            </div>
            <a
              class="admin-button admin-button--primary login-primary"
              [href]="identityUrl()"
              data-og7="identity-sign-in"
              aria-describedby="login-provider"
            >
              <openg7-admin-icon name="shieldCheck" />
              {{ 'admin.legacy.se_connecter' | translate }}
            </a>
            <p class="login-provider" id="login-provider">
              <openg7-admin-icon name="shieldCheck" />
              {{ 'admin.login.oidc' | translate }}
            </p>
          }
          @if (mode() === 'token') {
            <p id="login-token-help">
              {{
                'admin.legacy.entrez_le_jeton_admin_configure_cote_serveur_pour_ouvrir_une_sess'
                  | translate
              }}
            </p>
            <form (submit)="$event.preventDefault(); signIn()">
              <label>
                {{ 'admin.legacy.jeton_admin' | translate }}
                <input
                  type="password"
                  autocomplete="current-password"
                  [value]="token()"
                  (input)="setToken($event)"
                  aria-describedby="login-token-help"
                  [attr.aria-invalid]="state() === 'error' ? true : null"
                  [attr.aria-errormessage]="
                    state() === 'error' ? 'login-error' : null
                  "
                  required
                />
              </label>
              <button
                type="submit"
                class="admin-button admin-button--primary login-primary"
                [disabled]="state() === 'loading'"
              >
                <openg7-admin-icon name="shieldCheck" />
                {{
                  state() === 'loading'
                    ? ('admin.legacy.connexion' | translate)
                    : ('admin.legacy.se_connecter' | translate)
                }}
              </button>
            </form>
          }
          @if (!sessionExpired && mode() === null && state() !== 'error') {
            <p role="status" class="login-notice">
              {{ 'admin.access.loading' | translate }}
            </p>
          }
          @if (sessionExpired) {
            <p role="status" class="login-notice">
              {{ 'admin.access.sessionExpired' | translate }}
            </p>
          }
          <p
            id="login-error"
            role="alert"
            class="state-error"
            *ngIf="state() === 'error'"
          >
            {{
              (mode() === 'token'
                ? 'admin.legacy.connexion_refusee_verifiez_le_jeton_admin_et_la_configuration_api'
                : 'admin.access.signInError'
              ) | translate
            }}
          </p>
          <div class="login-divider">
            <span>{{ 'admin.login.or' | translate }}</span>
          </div>
          <a
            class="admin-button login-demo"
            routerLink="/demo/prestations"
            data-og7="open-service-demo"
          >
            <openg7-admin-icon name="play" />
            {{ 'admin.serviceDemo.open' | translate }}
          </a>
          <nav
            class="login-links"
            [attr.aria-label]="'admin.login.links' | translate"
          >
            <a
              class="admin-link"
              routerLink="/admin/oidc-setup"
              data-og7="identity-setup-link"
            >
              <openg7-admin-icon name="settings" />
              {{ 'admin.identitySetup.openGuide' | translate }}
            </a>
            <a
              class="admin-link"
              [routerLink]="i18n.localizedPath('/fonds-des-batisseurs')"
            >
              <openg7-admin-icon name="logout" />
              {{ 'admin.legacy.retour_au_fonds' | translate }}
            </a>
          </nav>
        </div>
        <footer class="login-values">
          <div>
            <openg7-admin-icon name="building" /><span>{{
              'admin.login.produce' | translate
            }}</span>
          </div>
          <div>
            <openg7-admin-icon name="shieldCheck" /><span>{{
              'admin.login.decide' | translate
            }}</span>
          </div>
          <div>
            <openg7-admin-icon name="expenses" /><span>{{
              'admin.login.measure' | translate
            }}</span>
          </div>
          <div>
            <openg7-admin-icon name="heartHandshake" /><span>{{
              'admin.login.buildTogether' | translate
            }}</span>
          </div>
        </footer>
      </section>
    </main>
  `,
  styleUrls: [
    '../../../../../styles/admin-fonts.css',
    '../../../../../styles/admin-type-tokens.css',
    '../../components/admin-ui/admin-theme.css',
    '../../components/admin-ui/admin-controls.css',
    '../../components/admin-ui/admin-forms.css',
    './admin-login-page.component.css'
  ]
})
export class AdminLoginPageComponent implements OnInit {
  readonly i18n = inject(FundingI18nService);
  private readonly admin = inject(FundingAdminService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly token = signal<string>('');
  readonly state = signal<'idle' | 'loading' | 'error'>('idle');
  readonly mode = signal<'oidc' | 'token' | null>(null);
  readonly sessionExpired =
    this.route.snapshot.queryParamMap.has('sessionExpired');
  identityUrl(): string {
    return this.admin.identitySignInUrl(this.returnUrl());
  }

  async ngOnInit(): Promise<void> {
    try {
      this.mode.set(await this.admin.authMode());
    } catch {
      this.state.set('error');
      return;
    }
    if (this.route.snapshot.queryParamMap.has('identityError'))
      this.state.set('error');
    if (await this.admin.restoreSession()) {
      void this.router.navigateByUrl(this.returnUrl());
    }
  }

  async signIn(): Promise<void> {
    const token = this.token().trim();
    if (!token) {
      this.state.set('error');
      return;
    }

    this.state.set('loading');
    try {
      await this.admin.signIn(token);
      await this.router.navigateByUrl(this.returnUrl());
    } catch {
      this.state.set('error');
    }
  }

  setToken(event: Event): void {
    this.token.set((event.target as HTMLInputElement | null)?.value ?? '');
  }

  private returnUrl(): string {
    const candidate =
      this.route.snapshot.queryParamMap.get('returnUrl') ?? '/admin/fundraiser';

    if (
      candidate === '/admin/fundraiser' ||
      candidate.startsWith('/admin/fundraiser/')
    ) {
      return candidate;
    }

    return '/admin/fundraiser';
  }
}
