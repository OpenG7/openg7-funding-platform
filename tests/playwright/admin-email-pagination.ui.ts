import type { Page } from '@playwright/test';
import type { AdminEmailQueueResponse } from '@openg7/funding-core';

import { expect, test } from './support/test.js';
import {
  captureAdminDesign,
  expectAdminPageFits,
  prepareAdminDesignReview
} from './support/admin-design-review.js';

interface EmailPageFixture {
  preparePage(page: Page, language: string, width: number): Promise<void>;
  queueSnapshot(sent: boolean): AdminEmailQueueResponse;
}

export function registerEmailPaginationTests({
  preparePage,
  queueSnapshot
}: EmailPageFixture): void {
  for (const [language, width] of [
    ['fr-CA', 390],
    ['en', 1536],
    ['fr-CA', 1536],
    ['en', 390]
  ] as const) {
    test(`email pagination keeps local search and global counts in ${language} at ${width}px`, async ({
      page
    }, testInfo) => {
      await prepareAdminDesignReview(page);
      await preparePage(page, language, width);
      const english = language === 'en';
      const writes: string[] = [];
      const reads: string[] = [];
      const snapshot = queueSnapshot(false);
      const first = snapshot.messages[0];
      const messages = Array.from({ length: 152 }, (_, index) => ({
        ...first,
        id: '10000000-0000-4000-8000-' + String(5000 + index).padStart(12, '0'),
        subject: (index % 50 === 0 ? 'Dossier ' : 'Confirmation ') + (index + 1)
      }));
      let failure = 0;
      await page.route('**/api/**', (route) => {
        const request = route.request();
        const url = new URL(request.url());
        if (request.method() !== 'GET') writes.push(url.pathname);
        if (!url.pathname.endsWith('/email-queue'))
          return route.fulfill({ status: 503, json: {} });
        reads.push(url.search);
        if (failure) return route.fulfill({ status: failure, json: {} });
        const older = url.searchParams.get('cursor') === 'page_B';
        const failed = url.searchParams.get('status') === 'failed';
        return route.fulfill({
          json: {
            ...snapshot,
            summary: {
              ...snapshot.summary,
              failed_count: 152,
              retryable_count: 163
            },
            messages: failed
              ? older
                ? messages.slice(150)
                : messages.slice(0, 150)
              : [],
            ...(failed && !older ? { next_cursor: 'page_B' } : {})
          }
        });
      });
      const address =
        '/admin/fundraiser/email-queue?status=failed&returnTo=%2Fadmin%2Ffundraiser%2Fattention';
      await page.goto(address);
      const top = page.locator('[data-og7="email-pages"]');
      const older = top.locator('[data-og7="email-older"]');
      const newer = top.locator('[data-og7="email-newer"]');
      const label = top.getByRole('status');
      const search = page.getByRole('searchbox', {
        name: english ? 'Search' : 'Recherche',
        exact: true
      });
      const totals = page.locator('article[data-og7-id="failed"] strong');
      await expect(totals).toHaveText('152');
      await expect(newer).toBeDisabled();
      await expect(older).toHaveAccessibleName(
        english ? 'Older messages' : 'Plus anciens'
      );
      await expect(page.locator('[data-og7="email-pages-end"]')).toBeVisible();
      await search.fill('Dossier');
      await expect(label).toContainText(english ? '3 of 150' : '3 sur 150');
      await captureAdminDesign(page, testInfo, `email-page-one-${width}`, true);
      await older.press('Enter');
      await expect(label).toContainText('Page 2');
      await expect(label).toBeFocused();
      await expect(older).toBeDisabled();
      await expect(search).toHaveValue('Dossier');
      await expect(
        page.getByText('Dossier 151', { exact: true })
      ).toBeVisible();
      await expect(totals).toHaveText('152');
      await expect(page.locator('[data-og7="email-pages-end"]')).toHaveCount(0);
      expect(reads).toEqual(['?status=failed', '?status=failed&cursor=page_B']);
      expect(new URL(page.url()).search).toBe(
        new URL(address, page.url()).search
      );
      await captureAdminDesign(page, testInfo, `email-page-two-${width}`, true);
      await search.fill('Dossier 1X');
      await expect(label).toContainText(english ? '0 of 2' : '0 sur 2');
      await expect(newer).toBeEnabled();
      await search.fill('Dossier');
      await newer.press('Space');
      await expect(label).toContainText('Page 1');
      await expect(label).toBeFocused();
      await search.clear();
      await page
        .locator('[data-og7="email-pages-end"] [data-og7="email-older"]')
        .click();
      await expect(label).toContainText('Page 2');
      await expect(label).toBeFocused();
      await expect(label).toBeInViewport();
      await search.fill('Dossier');
      if (width === 390) {
        await page
          .locator('[data-og7="metric-filter"][data-og7-id="sent"]')
          .click();
        await expect(top).toHaveCount(0);
        await expect(search).toHaveValue('Dossier');
        expect(reads.at(-1)).toBe('?status=sent');
      } else {
        failure = 503;
        await newer.click();
        await expect(
          page.getByRole('button', {
            name: english ? 'Refresh' : 'Actualiser',
            exact: true
          })
        ).toBeEnabled();
        await expect(newer).toBeDisabled();
        await expect(label).toContainText('Page 2');
        await expect(
          page.getByRole('button', {
            name: english ? 'Retry' : 'Relancer',
            exact: true
          })
        ).toBeDisabled();
        failure = 403;
        await page
          .getByRole('button', {
            name: english ? 'Refresh' : 'Actualiser',
            exact: true
          })
          .click();
        await expect(search).toHaveCount(0);
        await expect(top).toHaveCount(0);
        await expect(page.getByText('Dossier 151')).toHaveCount(0);
        expect(reads.at(-1)).toBe('?status=failed&cursor=page_B');
      }
      await expectAdminPageFits(page);
      expect(writes).toEqual([]);
    });
  }
}
