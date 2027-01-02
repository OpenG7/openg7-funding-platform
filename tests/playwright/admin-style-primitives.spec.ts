import type { Locator, Page } from '@playwright/test';
import type {
  AdminContributionRecord,
  AdminContributionsResponse,
  AdminDashboardResponse
} from '@openg7/funding-core';

import { cockpitFixtures } from './support/cockpit-fixtures.js';
import { expect, test } from './support/test.js';
import {
  adminThemes,
  palettes,
  rgb,
  seedAdminTheme,
  setAppearanceInOtherTab,
  type PilotTheme
} from './support/admin-appearance.js';
import { expectAdminPageFits } from './support/admin-design-review.js';

type Language = 'fr-CA' | 'en';

async function expectPalette(
  element: Locator,
  [foreground, background]: readonly [string, string]
) {
  await expect(element).toHaveCSS('color', rgb(foreground));
  await expect(element).toHaveCSS('background-color', rgb(background));
}

async function fixtures(page: Page, theme: PilotTheme, language: Language) {
  const data = cockpitFixtures();
  const date = data.metrics.generatedAt;
  const contribution: AdminContributionRecord = {
    id: 'style-paid-fixture',
    public_reference: 'STYLE-PAID',
    contribution_type: 'personal_support',
    amount: 2500,
    currency: 'CAD',
    payment_status: 'paid',
    paid_at: date,
    public_name: 'Style fixture paid',
    email_private: null,
    public_display_consent: false,
    display_amount_consent: false,
    non_charity_acknowledged: true,
    sponsor_company_name: null,
    sponsor_contact_name: null,
    sponsor_contact_email: null,
    sponsor_review_status: null,
    sponsor_feed_status: null,
    stripe_session_id: null,
    stripe_payment_intent_id: null,
    created_at: date,
    updated_at: date
  };
  // Synthetic presentation data only; no payment or provider is exercised.
  const dashboard: AdminDashboardResponse = {
    data_source: 'database',
    data_available: true,
    totals: {
      total_received: 3500,
      total_refunded: 1000,
      total_disputed: 0,
      current_available_estimate: 2500,
      currency: 'CAD',
      contributions_count: 2,
      paid_contributions_count: 1
    },
    sponsorship_review: { total: 3, pending: 1, approved: 2, rejected: 0 },
    feed_publication: { planned: 1, drafted: 0, published: 0, active: 0 },
    stripe_events: { failed: 1, processing: 0, last_failed_at: date },
    recent_contributions: [
      contribution,
      {
        ...contribution,
        id: 'style-refunded-fixture',
        public_reference: 'STYLE-REFUNDED',
        public_name: 'Style fixture refunded',
        amount: 1000,
        payment_status: 'refunded'
      }
    ],
    last_updated_at: date
  };
  // The dashboard no longer embeds contribution rows. Exercise every badge
  // tone on the contribution list that actually owns those payment states.
  const contributions: AdminContributionsResponse = {
    data_source: 'database',
    contributions: ['paid', 'pending', 'failed', 'refunded'].map((status) => ({
      ...contribution,
      id: `style-${status}-fixture`,
      public_reference: `STYLE-${status.toUpperCase()}`,
      payment_status: status
    })),
    summary: {
      total_count: 4,
      paid_count: 1,
      pending_count: 1,
      sponsorship_count: 0,
      public_display_count: 0,
      total_received: 2500,
      total_refunded: 2500,
      total_disputed: 0,
      currency: 'CAD'
    },
    last_updated_at: date
  };
  const mutations: string[] = [];
  await seedAdminTheme(page, theme, language);
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() !== 'GET') {
      mutations.push(`${request.method()} ${path}`);
      return route.fulfill({ status: 405, json: {} });
    }
    if (path === '/api/admin/auth/config')
      return route.fulfill({ json: { mode: 'oidc' } });
    if (path === '/api/admin/auth/current')
      return route.fulfill({
        json: {
          id: 'style-owner-fixture',
          sessionId: 'style-session-fixture',
          displayName: 'Style owner fixture',
          role: 'owner',
          expiresAt: '2099-01-01T00:00:00Z'
        }
      });
    if (path === '/api/admin/dashboard')
      return route.fulfill({ json: dashboard });
    if (path === '/api/admin/contributions')
      return route.fulfill({ json: contributions });
    if (path.startsWith('/api/admin/cockpit/')) {
      const block = path.split('/').pop() as keyof typeof data;
      if (Object.hasOwn(data, block))
        return route.fulfill({ json: data[block] });
    }
    return route.fulfill({ status: 503, json: {} });
  });
  return mutations;
}

for (const [index, theme] of adminThemes.entries()) {
  for (const { language, width, sponsors } of [
    { language: 'fr-CA', width: 390, sponsors: 'Commandites' },
    { language: 'en', width: 1280, sponsors: 'Sponsorships' }
  ] as const) {
    test(`admin primitives retain dimensions and ${theme} colors in ${language} at ${width}px`, async ({
      page
    }) => {
      const mutations = await fixtures(page, theme, language);
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/admin/fundraiser/contributions');
      await expect(page.locator('html')).toHaveAttribute('lang', language);
      await expect(page.locator('html')).toHaveAttribute(
        'data-og7-pilot-theme',
        theme
      );

      const contributionList = page.locator('[data-og7="contributions-page"]');
      for (const tone of ['neutral', 'success', 'warning', 'danger'] as const) {
        const badge = contributionList
          .locator(`[data-og7="admin-badge"][data-tone="${tone}"]`)
          .first();
        await expect(badge).toBeVisible();
        await expectPalette(badge, palettes[theme][tone]);
        await expect(badge).toHaveCSS('font-size', '14px');
        await expect(badge).toHaveCSS('font-weight', '600');
        await expect(badge).toHaveCSS('padding-top', '4px');
        await expect(badge).toHaveCSS('padding-bottom', '4px');
        await expect(badge).toHaveCSS('padding-left', '9.6px');
        await expect(badge).toHaveCSS('padding-right', '9.6px');
        await expect(badge).toHaveCSS('border-top-width', '1px');
        await expect(badge).toHaveCSS('border-top-style', 'solid');
        await expect(badge).toHaveCSS('border-radius', '10px');
      }

      // Dashboard metrics use the compact embedded presentation on real components.
      await page.goto('/admin/fundraiser');
      const dashboard = page.locator('[data-og7="admin-dashboard"]');
      await page.locator('[data-og7="metrics-toggle"]').click();
      const metrics = dashboard.locator('[data-og7="admin-metric"]');
      await expect(metrics).toHaveCount(4);
      const sponsorships = dashboard.getByRole('article', {
        name: sponsors,
        exact: true
      });
      await expect(sponsorships).toContainText('48');
      const cards = dashboard
        .getByRole('tabpanel')
        .locator('openg7-fund-report-card');
      await expect(cards).toHaveCount(4);
      for (const card of await cards.all()) {
        await expect(card).toHaveCSS('display', 'flex');
        await expect(card).toHaveCSS('padding-left', '20px');
        await expect(card).toHaveCSS('border-top-width', '1px');
        await expect(card.getByRole('heading').first()).toBeVisible();
        await expect(card.getByRole('link')).toBeVisible();
      }
      const qualified = dashboard
        .locator('[data-og7="cockpit-obligations"] dd')
        .first();
      await expect(qualified).toHaveCSS(
        'color',
        rgb(palettes[theme].success[0])
      );
      await expect(sponsorships.locator('strong')).toHaveCSS(
        'font-variant-numeric',
        'tabular-nums'
      );

      // A different tab can change the inherited tokens after CSS compilation.
      const nextTheme = adminThemes[(index + 1) % adminThemes.length]!;
      await setAppearanceInOtherTab(page, { theme: nextTheme });
      await expect(page.locator('html')).toHaveAttribute(
        'data-og7-pilot-theme',
        nextTheme
      );
      await expect(qualified).toHaveCSS(
        'color',
        rgb(palettes[nextTheme].success[0])
      );
      await expect(sponsorships).toContainText('48');
      await page.goto('/admin/fundraiser/contributions');
      await expect(page.locator('html')).toHaveAttribute(
        'data-og7-pilot-theme',
        nextTheme
      );
      for (const tone of ['neutral', 'success', 'warning', 'danger'] as const)
        await expectPalette(
          contributionList
            .locator(`[data-og7="admin-badge"][data-tone="${tone}"]`)
            .first(),
          palettes[nextTheme][tone]
        );
      await expectAdminPageFits(page);
      expect(mutations).toEqual([]);
    });
  }
}
