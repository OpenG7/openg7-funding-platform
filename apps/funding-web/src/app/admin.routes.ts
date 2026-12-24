import { Injectable, inject } from '@angular/core';
import { CanMatchFn, Router, Routes } from '@angular/router';
import type { Route } from '@angular/router';
import { provideStore } from '@ngrx/store';

import enTranslations from '../assets/i18n/admin-base.en.json' with { type: 'json' };
import frCaTranslations from '../assets/i18n/admin-base.fr-CA.json' with { type: 'json' };

import { AdminCampaignsStore } from './features/funding/services/admin-campaigns-store.service.js';
import { adminCampaignsFeature } from './features/funding/services/admin-campaigns.store.js';
import { FundingAdminService } from './features/funding/services/funding-admin.service.js';
import { FundingI18nService } from './features/funding/services/funding-i18n.service.js';
import { adminPublicationNavigationGuard } from './features/funding/services/admin-publication-navigation.service.js';
import { adminWorkspaceNavigationGuard } from './features/funding/services/admin-guide-navigation.service.js';
import { adminPreflightNavigationGuard } from './features/funding/services/admin-preflight-navigation.guard.js';

/** Register once per application, before an administrative page or auth guard. */
@Injectable({ providedIn: 'root' })
class AdminBaseTranslations {
  constructor() {
    const i18n = inject(FundingI18nService);
    i18n.mergeTranslations('fr-CA', frCaTranslations);
    i18n.mergeTranslations('en', enTranslations);
  }
}

const adminTranslationsReady: CanMatchFn = () => {
  inject(AdminBaseTranslations);
  return true;
};

const adminSessionRequired: CanMatchFn = async (_route, segments) => {
  inject(AdminBaseTranslations);
  const admin = inject(FundingAdminService);
  const router = inject(Router);
  if (await admin.restoreSession()) {
    return true;
  }

  const destination = router.currentNavigation()?.extractedUrl;
  const returnUrl = destination
    ? router.serializeUrl(destination)
    : `/admin/${segments.map((segment) => segment.path).join('/')}`;
  return router.createUrlTree(['/admin/login'], {
    queryParams: {
      returnUrl: returnUrl || '/admin/fundraiser'
    }
  });
};

function protectWorkspaceNavigation(
  routes: Routes,
  insideWorkspace = false
): Routes {
  return routes.map((route): Route => {
    const workspace =
      insideWorkspace ||
      route.path === 'fundraiser' ||
      route.path?.startsWith('fundraiser/') === true;
    return {
      ...route,
      ...(route.children
        ? { children: protectWorkspaceNavigation(route.children, workspace) }
        : {}),
      ...(workspace && route.loadComponent
        ? {
            canDeactivate: [
              adminWorkspaceNavigationGuard,
              ...(route.canDeactivate ?? []).filter(
                (guard) => guard !== adminPublicationNavigationGuard
              )
            ]
          }
        : {})
    };
  });
}

export const adminRoutes: Routes = protectWorkspaceNavigation([
  {
    path: 'fundraiser/publications/destinations/:feedId',
    canMatch: [adminSessionRequired],
    canDeactivate: [
      (component: { canLeave(): Promise<boolean> }) => component.canLeave()
    ],
    loadComponent: () =>
      import('./features/funding/pages/admin-destination-settings-page/admin-destination-settings-page.component.js').then(
        (m) => m.AdminDestinationSettingsPageComponent
      )
  },
  {
    path: 'fundraiser/engine-room',
    runGuardsAndResolvers: 'paramsOrQueryParamsChange',
    canDeactivate: [
      (component: { canLeave(): Promise<boolean> }) => component.canLeave()
    ],
    canMatch: [adminSessionRequired],
    loadComponent: () =>
      import('./features/funding/pages/admin-engine-room-page/admin-engine-room-page.component.js').then(
        (m) => m.AdminEngineRoomPageComponent
      )
  },
  {
    path: 'fundraiser/pilotage',
    canMatch: [adminSessionRequired],
    loadComponent: () =>
      import('./features/funding/pages/admin-pilotage-page/admin-pilotage-page.component.js').then(
        (m) => m.AdminPilotagePageComponent
      )
  },
  {
    path: 'fundraiser/access',
    canMatch: [adminSessionRequired],
    loadComponent: () =>
      import('./features/funding/pages/admin-access-page/admin-access-page.component.js').then(
        (m) => m.AdminAccessPageComponent
      )
  },
  {
    path: 'login',
    canMatch: [adminTranslationsReady],
    loadComponent: () =>
      import('./features/funding/pages/admin-login-page/admin-login-page.component.js').then(
        (m) => m.AdminLoginPageComponent
      )
  },
  {
    path: 'oidc-setup',
    canMatch: [adminTranslationsReady],
    loadComponent: () =>
      import('./features/funding/pages/admin-identity-setup-page/admin-identity-setup-page.component.js').then(
        (m) => m.AdminIdentitySetupPageComponent
      )
  },
  {
    path: 'fundraiser',
    pathMatch: 'full',
    canMatch: [adminSessionRequired],
    loadComponent: () =>
      import('./features/funding/pages/admin-dashboard-page/admin-dashboard-page.component.js').then(
        (m) => m.AdminDashboardPageComponent
      )
  },
  {
    path: 'fundraiser/attention',
    canMatch: [adminSessionRequired],
    loadComponent: () =>
      import('./features/funding/pages/admin-attention-page/admin-attention-page.component.js').then(
        (m) => m.AdminAttentionPageComponent
      )
  },
  {
    path: 'fundraiser/assistant',
    canMatch: [adminSessionRequired],
    loadComponent: () =>
      import('./features/funding/pages/admin-assistant-page/admin-assistant-page.component.js').then(
        (m) => m.AdminAssistantPageComponent
      )
  },
  {
    path: 'fundraiser/preflight',
    canMatch: [adminSessionRequired],
    canDeactivate: [adminPreflightNavigationGuard],
    runGuardsAndResolvers: 'paramsOrQueryParamsChange',
    loadComponent: () =>
      import('./features/funding/pages/admin-preflight-page/admin-preflight-page.component.js').then(
        (m) => m.AdminPreflightPageComponent
      )
  },
  {
    path: 'fundraiser/contributions',
    canMatch: [adminSessionRequired],
    loadComponent: () =>
      import('./features/funding/pages/admin-contributions-page/admin-contributions-page.component.js').then(
        (m) => m.AdminContributionsPageComponent
      )
  },
  {
    path: 'fundraiser/sponsors/quality',
    canMatch: [adminSessionRequired],
    loadComponent: () =>
      import('./features/funding/pages/admin-sponsors-quality-page/admin-sponsors-quality-page.component.js').then(
        (m) => m.AdminSponsorsQualityPageComponent
      )
  },
  {
    path: 'fundraiser/sponsors',
    canMatch: [adminSessionRequired],
    canDeactivate: [adminPublicationNavigationGuard],
    runGuardsAndResolvers: 'paramsOrQueryParamsChange',
    loadComponent: () =>
      import('./features/funding/pages/admin-sponsors-page/admin-sponsors-page.component.js').then(
        (m) => m.AdminSponsorsPageComponent
      )
  },
  {
    path: 'fundraiser/campaigns',
    canMatch: [adminSessionRequired],
    providers: [
      provideStore({
        [adminCampaignsFeature.name]: adminCampaignsFeature.reducer
      }),
      AdminCampaignsStore
    ],
    loadComponent: () =>
      import('./features/funding/pages/admin-campaigns-page/admin-campaigns-page.component.js').then(
        (m) => m.AdminCampaignsPageComponent
      )
  },
  {
    path: 'fundraiser/invoices',
    canMatch: [adminSessionRequired],
    loadComponent: () =>
      import('./features/funding/pages/admin-invoices-page/admin-invoices-page.component.js').then(
        (m) => m.AdminInvoicesPageComponent
      )
  },
  {
    path: 'fundraiser/publications',
    canMatch: [adminSessionRequired],
    children: [
      {
        path: 'programme',
        loadComponent: () =>
          import('./features/funding/pages/admin-editorial-programme-page/admin-editorial-programme-page.component.js').then(
            (m) => m.AdminEditorialProgrammePageComponent
          )
      },
      {
        path: 'automation',
        canDeactivate: [adminPublicationNavigationGuard],
        runGuardsAndResolvers: 'paramsOrQueryParamsChange',
        loadComponent: () =>
          import('./features/funding/pages/admin-publication-automation-page/admin-publication-automation-page.component.js').then(
            (m) => m.AdminPublicationAutomationPageComponent
          )
      },
      {
        // One route configuration preserves local edits between these pages.
        // Match only declared spaces so unknown admin URLs remain 404s.
        matcher: (segments) => {
          if (segments.length === 0) return { consumed: [] };
          if (
            segments.length === 1 &&
            ['drafts', 'batches', 'calendar'].includes(segments[0]!.path)
          ) {
            return {
              consumed: segments,
              posParams: { workspace: segments[0]! }
            };
          }
          return null;
        },
        loadComponent: () =>
          import('./features/funding/pages/admin-publications-page/admin-publications-page.component.js').then(
            (m) => m.AdminPublicationsPageComponent
          )
      }
    ]
  },
  {
    path: 'fundraiser/expenses',
    canMatch: [adminSessionRequired],
    loadComponent: () =>
      import('./features/funding/pages/admin-expenses-page/admin-expenses-page.component.js').then(
        (m) => m.AdminExpensesPageComponent
      )
  },
  {
    path: 'fundraiser/transparency',
    canMatch: [adminSessionRequired],
    loadComponent: () =>
      import('./features/funding/pages/admin-transparency-page/admin-transparency-page.component.js').then(
        (m) => m.AdminTransparencyPageComponent
      )
  },
  {
    path: 'fundraiser/audit',
    canMatch: [adminSessionRequired],
    loadComponent: () =>
      import('./features/funding/pages/admin-audit-page/admin-audit-page.component.js').then(
        (m) => m.AdminAuditPageComponent
      )
  },
  {
    path: 'fundraiser/email-queue',
    canMatch: [adminSessionRequired],
    loadComponent: () =>
      import('./features/funding/pages/admin-email-queue-page/admin-email-queue-page.component.js').then(
        (m) => m.AdminEmailQueuePageComponent
      )
  },
  {
    path: 'fundraiser/setup',
    canMatch: [adminSessionRequired],
    loadComponent: () =>
      import('./features/funding/pages/admin-setup-page/admin-setup-page.component.js').then(
        (m) => m.AdminSetupPageComponent
      )
  }
]);
