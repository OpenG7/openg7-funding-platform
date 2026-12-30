import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import type { AdminEmailQueueResponse } from '@openg7/funding-core';

import { expect, test } from './support/test.js';
import {
  captureAdminDesign,
  prepareAdminDesignReview
} from './support/admin-design-review.js';

type PreparePage = (
  page: Page,
  language: string,
  width: number
) => Promise<void>;
const route = '/admin/fundraiser/email-queue';
const queue = '**/api/admin/email-queue*';
const sentAt = '2026-09-23T12:41:27Z';
const next = '2026-09-23T13:00:00Z';

function sampleMessages(snapshot: AdminEmailQueueResponse, english: boolean) {
  const row = {
    ...snapshot.messages[0],
    id: '10000000-0000-4000-8000-000000009721',
    recipient_email: 'equipe@example.test',
    subject: english
      ? 'Your sponsorship access link'
      : 'Votre lien d’accès au dossier de commandite',
    metadata: { hidden: 'synthetic-private-field' },
    from_email: 'hidden@example.test',
    created_at: '2026-09-23T12:00:00Z',
    updated_at: '2026-09-23T12:42:00Z',
    attempts: 3,
    next_attempt_at: next
  };
  return {
    failed: row,
    uncertain: { ...row, status: 'uncertain', last_error: null },
    exhausted: { ...row, attempts: 5 },
    sent: { ...row, status: 'sent', sent_at: sentAt, last_error: null },
    sending: { ...row, status: 'sending', last_error: null },
    queued: { ...row, status: 'queued', attempts: 0, last_error: null }
  } as const;
}

export function registerEmailDetailTests(
  prepare: PreparePage,
  snapshot: AdminEmailQueueResponse
) {
  for (const language of ['fr-CA', 'en']) {
    for (const width of [390, 1536]) {
      test(`email detail explains the observed state without sending in ${language} at ${width}px`, async ({
        page
      }, testInfo) => {
        await prepareAdminDesignReview(page);
        await prepare(page, language, width);
        await page.setViewportSize({ width, height: 1000 });
        const english = language === 'en';
        const sample = sampleMessages(snapshot, english);
        const calls: string[] = [];
        let row: (typeof sample)[keyof typeof sample] = sample.failed;
        await page.route(queue, (request) => {
          calls.push(request.request().method());
          return request.fulfill({ json: { ...snapshot, messages: [row] } });
        });
        await page.goto(route);
        const search = page.getByRole('searchbox', {
          name: english ? 'Search' : 'Recherche',
          exact: true
        });
        await search.fill('equipe');
        const opener = page.getByRole('button', {
          name: row.recipient_email,
          exact: true
        });
        const drawer = page.getByRole('dialog');
        const status = drawer.locator('[data-og7="email-delivery-status"]');
        const dates = drawer.locator('[data-og7="email-delivery-dates"]');
        const refresh = page.getByRole('button', {
          name: english ? 'Refresh' : 'Actualiser',
          exact: true
        });
        for (const [name, tone] of [
          ['failed', 'danger'],
          ['uncertain', 'danger'],
          ['sent', 'success'],
          ['exhausted', 'danger'],
          ['sending', 'neutral'],
          ['queued', 'warning']
        ] as const) {
          row = sample[name];
          if (name !== 'failed') {
            await refresh.click();
            await expect(refresh).toBeEnabled();
          }
          await opener.press('Enter');
          await expect(status).toHaveAttribute('data-tone', tone);
          await expect(drawer).toContainText(row.subject);
          await expect(drawer).not.toContainText(
            /synthetic-private-field|hidden@example|admin\.inspector/
          );
          await expect(drawer.getByRole('link')).toHaveAttribute(
            'href',
            route + '?messageId=' + row.id
          );
          await expect(dates.locator('li')).toHaveCount(
            name === 'sent' ? 3 : 2
          );
          await expect(
            dates.locator('time[datetime="' + sentAt + '"]')
          ).toHaveCount(name === 'sent' ? 1 : 0);
          await expect(
            drawer.locator('time[datetime="' + next + '"]')
          ).toHaveCount(['failed', 'queued'].includes(name) ? 1 : 0);
          await expect(
            drawer.locator('[data-og7="email-delivery-error"]')
          ).toHaveCount(row.last_error ? 1 : 0);
          if (name === 'exhausted')
            await expect(status).toContainText(
              english ? 'manual confirmation' : 'confirmation manuelle'
            );
          if (name === 'uncertain') {
            await expect(status).toContainText(
              english ? 'Retries are on hold' : 'Les relances sont suspendues'
            );
            const audit = await new AxeBuilder({ page })
              .include('dialog[open]')
              .analyze();
            expect(audit.violations).toEqual([]);
          }
          if (['failed', 'uncertain', 'sent', 'exhausted'].includes(name)) {
            await captureAdminDesign(
              page,
              testInfo,
              `delivery-${name}-${width}`
            );
          }
          if (name === 'queued' && width === 390) {
            await page.evaluate(() => {
              document.documentElement.style.fontSize = '200%';
            });
            expect(
              await drawer.evaluate(
                (el) => el.scrollWidth <= el.clientWidth + 1
              )
            ).toBe(true);
          }
          await page.keyboard.press('Escape');
          await expect(opener).toBeFocused();
          await expect(search).toHaveValue('equipe');
        }
        expect(calls).toEqual(Array(6).fill('GET'));
      });
    }
  }
  registerRefreshTests(prepare, snapshot);
}

function registerRefreshTests(
  prepare: PreparePage,
  snapshot: AdminEmailQueueResponse
) {
  for (const outcome of ['sent', 'missing', 503, 403, 401] as const) {
    test(`email detail follows the same ID during a pending refresh with outcome ${outcome}`, async ({
      page
    }) => {
      await prepare(page, 'en', 1280);
      const { failed, sent } = sampleMessages(snapshot, true);
      const other = {
        ...sent,
        id: '10000000-0000-4000-8000-000000009722',
        recipient_email: 'unrelated@example.test'
      };
      const reads: string[] = [];
      let finish!: () => void;
      const pending = new Promise<void>((resolve) => {
        finish = resolve;
      });
      await page.route(queue, async (request) => {
        reads.push(request.request().method());
        if (reads.length === 1)
          return request.fulfill({ json: { ...snapshot, messages: [failed] } });
        await pending;
        if (typeof outcome === 'number')
          return request.fulfill({ status: outcome, json: {} });
        return request.fulfill({
          json: {
            ...snapshot,
            messages: outcome === 'sent' ? [other, sent] : [other]
          }
        });
      });
      await page.goto(route);
      const opener = page.getByRole('button', {
        name: failed.recipient_email,
        exact: true
      });
      await expect(opener).toBeVisible();
      await page.getByRole('button', { name: 'Refresh', exact: true }).click();
      const drawer = page.getByRole('dialog');
      try {
        await opener.click();
        await expect(drawer).toContainText('Refreshing the queue');
      } finally {
        finish();
      }
      if (outcome === 401 || outcome === 403) {
        await expect(drawer.locator('[data-og7="email-detail"]')).toHaveCount(
          0
        );
        await expect(opener).toHaveCount(0);
        await expect(page.locator('body')).not.toContainText(
          failed.recipient_email
        );
      } else {
        if (outcome === 'sent')
          await expect(
            drawer.locator('[data-og7="email-delivery-status"]')
          ).toHaveAttribute('data-tone', 'success');
        if (outcome === 'missing')
          await expect(drawer).toContainText('no longer on the refreshed page');
        if (outcome === 503) {
          await expect(
            drawer.locator('[data-og7="email-detail-freshness"]')
          ).toBeVisible();
          await expect(drawer).not.toContainText('Refreshing the queue');
        }
        await expect(drawer).not.toContainText(other.recipient_email);
        await expect(
          drawer.getByText(failed.recipient_email, { exact: true })
        ).toHaveCount(outcome === 'missing' ? 0 : 1);
      }
      expect(reads).toEqual(['GET', 'GET']);
    });
  }
}
