import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import type {
  AdminEmailQueueMessageRecord,
  AdminEmailQueueResponse
} from '@openg7/funding-core';

import { expect, test } from './support/test.js';
import { registerEmailPaginationTests } from './admin-email-pagination.ui.js';
import { registerEmailDetailTests } from './admin-email-detail.ui.js';
import { installAdminTokenSession } from './support/setup-fixtures.js';
import {
  captureAdminDesign,
  expectAdminPageFits,
  prepareAdminDesignReview
} from './support/admin-design-review.js';

const date = '2026-09-23T12:00:00Z';
const refreshedDate = '2026-09-24T12:00:00Z';
const failedMessage: AdminEmailQueueMessageRecord = {
  id: '10000000-0000-4000-8000-000000000701',
  template_key: 'sponsorship_access_recovery',
  recipient_email: 'company@example.test',
  from_email: 'sender@example.test',
  reply_to_email: null,
  subject: 'Private access',
  status: 'failed',
  attempts: 1,
  max_attempts: 5,
  next_attempt_at: date,
  sent_at: null,
  last_error: 'EMAIL_CONNECTION_ERROR',
  metadata: {},
  created_at: date,
  updated_at: date
};
const sentMessage: AdminEmailQueueMessageRecord = {
  ...failedMessage,
  status: 'sent',
  attempts: 2,
  next_attempt_at: refreshedDate,
  sent_at: refreshedDate,
  last_error: null,
  updated_at: refreshedDate
};

// The scoped row is only one message; these server totals include the whole queue.
const queueSnapshot = (sent: boolean): AdminEmailQueueResponse => ({
  data_source: 'database',
  messages: [sent ? sentMessage : failedMessage],
  last_updated_at: sent ? refreshedDate : date,
  summary: {
    queued_count: 11,
    sending_count: 3,
    ...(sent
      ? { sent_count: 41, failed_count: 6, retryable_count: 20 }
      : { sent_count: 40, failed_count: 7, retryable_count: 21 }),
    last_failed_at: date,
    last_error: null
  }
});

async function preparePage(page: Page, language: string, width: number) {
  await page.setViewportSize({ width, height: 950 });
  await installAdminTokenSession(
    page,
    'openg7-admin-session.email-fixture',
    language
  );
}

registerEmailPaginationTests({ preparePage, queueSnapshot });
registerEmailDetailTests(preparePage, queueSnapshot(false));

const emailPalettes = {
  mineral: {
    panel: 'rgb(255, 255, 255)',
    raised: 'rgb(240, 244, 249)',
    neutralBackground: 'rgb(245, 247, 251)',
    successBackground: 'rgb(234, 246, 238)',
    text: 'rgb(23, 43, 80)',
    muted: 'rgb(82, 98, 123)',
    border: 'rgb(216, 224, 236)',
    danger: 'rgb(165, 45, 62)',
    dangerBackground: 'rgb(252, 236, 239)',
    warning: 'rgb(128, 84, 17)',
    warningBackground: 'rgb(255, 244, 214)',
    success: 'rgb(35, 99, 66)'
  },
  night: {
    panel: 'rgb(20, 35, 56)',
    raised: 'rgb(27, 45, 68)',
    neutralBackground: 'rgb(16, 32, 51)',
    successBackground: 'rgb(22, 60, 46)',
    text: 'rgb(241, 245, 252)',
    muted: 'rgb(189, 203, 224)',
    border: 'rgb(64, 86, 111)',
    danger: 'rgb(255, 181, 188)',
    dangerBackground: 'rgb(64, 38, 48)',
    warning: 'rgb(255, 218, 133)',
    warningBackground: 'rgb(59, 48, 32)',
    success: 'rgb(161, 231, 177)'
  },
  graphite: {
    panel: 'rgb(37, 41, 47)',
    raised: 'rgb(50, 56, 65)',
    neutralBackground: 'rgb(32, 36, 41)',
    successBackground: 'rgb(38, 60, 50)',
    text: 'rgb(243, 244, 246)',
    muted: 'rgb(196, 203, 213)',
    border: 'rgb(86, 97, 110)',
    danger: 'rgb(255, 188, 201)',
    dangerBackground: 'rgb(70, 44, 53)',
    warning: 'rgb(245, 212, 148)',
    warningBackground: 'rgb(65, 55, 37)',
    success: 'rgb(167, 223, 188)'
  }
} as const;

async function styleQueueFixture(page: Page) {
  const messages: AdminEmailQueueMessageRecord[] = (
    ['failed', 'sent', 'queued', 'sending'] as const
  ).map((status, index) => ({
    ...failedMessage,
    id: `10000000-0000-4000-8000-00000000070${index + 1}`,
    recipient_email: `style-${status}@example.test`,
    status,
    sent_at: status === 'sent' ? refreshedDate : null
  }));
  const options = { status: 200 };
  const mutations: string[] = [];
  await page.route('**/api/**', (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() !== 'GET') {
      mutations.push(`${request.method()} ${path}`);
      return route.fulfill({ status: 405, json: {} });
    }
    if (path.endsWith('/email-queue'))
      return route.fulfill({
        status: options.status,
        json:
          options.status === 200
            ? { ...queueSnapshot(false), messages }
            : { error: 'Synthetic queue style read failure' }
      });
    return route.fulfill({ status: 503, json: {} });
  });
  return { options, mutations };
}

for (const language of ['fr-CA', 'en'] as const)
  for (const width of [390, 1536]) {
    test(`email composition keeps queue totals, filters and message inspection accessible in ${language} at ${width}px`, async ({
      page
    }, testInfo) => {
      await prepareAdminDesignReview(page);
      await preparePage(page, language, width);
      const { mutations } = await styleQueueFixture(page);
      await page.setViewportSize({
        width,
        height: width === 1536 ? 864 : 1000
      });
      await page.goto('/admin/fundraiser/email-queue');
      const summary = page.getByRole('region', {
        name:
          language === 'en'
            ? 'Email queue summary'
            : 'Résumé de la file de courriels',
        exact: true
      });
      const filters = page.getByRole('region', {
        name:
          language === 'en'
            ? 'Email queue filters'
            : 'Filtres de la file de courriels',
        exact: true
      });
      const messages = page.getByRole('region', {
        name: language === 'en' ? 'Email messages' : 'Messages courriel',
        exact: true
      });
      await expect(summary.getByRole('article')).toHaveCount(5);
      await expect(
        summary.getByRole('article').first().locator('strong')
      ).toHaveText('11');
      await expect(messages.getByRole('row')).toHaveCount(5);
      await captureAdminDesign(page, testInfo, `email-queue-${width}`);
      if (width === 1536) {
        for (const metric of await summary.getByRole('article').all())
          await expect(metric).toBeInViewport({ ratio: 1 });
        await expect(filters).toBeInViewport({ ratio: 1 });
        await expect(messages.getByRole('heading')).toBeInViewport({
          ratio: 1
        });
      }
      const inspect = messages.getByRole('button', {
        name: 'style-failed@example.test',
        exact: true
      });
      await inspect.scrollIntoViewIfNeeded();
      await inspect.focus();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('dialog')).toContainText(
        'style-failed@example.test'
      );
      await page.keyboard.press('Escape');
      await expect(inspect).toBeFocused();
      const sentRow = messages
        .getByRole('row')
        .filter({ hasText: 'style-sent@example.test' });
      await expect(sentRow.getByRole('cell').nth(6)).toHaveText(
        language === 'en' ? 'Missing' : 'Absent'
      );
      await sentRow
        .getByRole('button', { name: 'style-sent@example.test' })
        .click();
      const preview = page.getByRole('dialog');
      await expect(preview).toContainText(
        language === 'en' ? 'Sent at' : 'Envoyé le'
      );
      await expect(preview).not.toContainText(
        language === 'en' ? 'Next attempt' : 'Prochaine tentative'
      );
      await page.keyboard.press('Escape');
      if (language === 'en') {
        await page.evaluate(() => {
          document.documentElement.style.fontSize = '200%';
        });
        await expectAdminPageFits(page);
        const search = filters.getByRole('searchbox');
        await search.fill('synthetic-no-match');
        await expect(messages.getByRole('row')).toHaveCount(0);
        await search.clear();
        await expect(messages.getByRole('row')).toHaveCount(5);
        await expectAdminPageFits(page);
      }
      expect(mutations).toEqual([]);
    });
  }

for (const theme of ['mineral', 'night', 'graphite'] as const) {
  for (const { language, width } of [
    { language: 'fr-CA', width: 390 },
    { language: 'en', width: 1536 }
  ] as const) {
    test(`email queue CSS preserves ${theme} surfaces, statuses and cancelled retry in ${language} at ${width}px`, async ({
      page
    }) => {
      const english = language === 'en';
      const palette = emailPalettes[theme];
      await preparePage(page, language, width);
      await page.addInitScript((theme) => {
        localStorage.setItem(
          'openg7.pilotage.appearance.v1',
          JSON.stringify({
            theme,
            system: false,
            density: 'comfortable'
          })
        );
      }, theme);
      const { options, mutations } = await styleQueueFixture(page);
      await page.goto('/admin/fundraiser/email-queue');
      const summary = page.getByRole('region', {
        name: english
          ? 'Email queue summary'
          : 'Résumé de la file de courriels',
        exact: true
      });
      const filters = page.getByRole('region', {
        name: english
          ? 'Email queue filters'
          : 'Filtres de la file de courriels',
        exact: true
      });
      const messages = page.getByRole('region', {
        name: english ? 'Email messages' : 'Messages courriel',
        exact: true
      });
      await expect(summary.getByRole('article')).toHaveCount(5);
      await expect(page.locator('html')).toHaveAttribute('lang', language);
      await expect(page.locator('html')).toHaveAttribute(
        'data-og7-pilot-theme',
        theme
      );
      for (const panel of [
        summary.getByRole('article').first(),
        filters,
        messages
      ]) {
        await expect(panel).toHaveCSS('background-color', palette.panel);
      }
      const search = filters.getByRole('searchbox');
      expect((await search.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await expect(search).toHaveCSS('color', palette.text);
      const table = messages.getByRole('table');
      await expect(table).toHaveCSS('min-width', '1248px');
      await expect(table).toHaveCSS('border-collapse', 'collapse');
      const scrolling = table.locator('..');
      await expect(scrolling).toHaveCSS('overflow-x', 'auto');
      expect(
        await scrolling.evaluate((node) => node.scrollWidth > node.clientWidth)
      ).toBe(true);
      for (const [status, color, background] of [
        ['failed', palette.danger, palette.dangerBackground],
        ['sent', palette.success, palette.successBackground],
        ['queued', palette.warning, palette.warningBackground],
        ['sending', palette.muted, palette.neutralBackground]
      ] as const) {
        const row = messages
          .getByRole('row')
          .filter({ hasText: `style-${status}@example.test` });
        const pill = row.getByRole('cell').nth(1).locator('span');
        await expect(pill).toHaveCSS('color', color);
        await expect(pill).toHaveCSS('background-color', background);
        if (status === 'failed' || status === 'sent') {
          const inspect = row.getByRole('button', {
            name: `style-${status}@example.test`,
            exact: true
          });
          await inspect.click();
          const detail = page
            .getByRole('dialog')
            .locator('[data-og7="email-delivery-status"]');
          await expect(detail).toHaveCSS('color', color);
          await expect(detail).toHaveCSS('background-color', background);
          await page.keyboard.press('Escape');
          await expect(inspect).toBeFocused();
        }
        const retry = row.getByRole('button', {
          name: english ? 'Retry' : 'Relancer',
          exact: true
        });
        expect((await retry.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        if (status === 'sent' || status === 'sending') {
          await expect(retry).toBeDisabled();
        }
      }
      const retry = messages
        .getByRole('row')
        .filter({ hasText: 'style-failed@example.test' })
        .getByRole('button', {
          name: english ? 'Retry' : 'Relancer',
          exact: true
        });
      await retry.focus();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('dialog')).toContainText(
        'style-failed@example.test'
      );
      await page.keyboard.press('Escape');
      await expect(retry).toBeFocused();
      await search.fill('synthetic-missing@example.test');
      const empty = messages.getByRole('article');
      await expect(empty).toHaveCSS('display', 'grid');
      await expect(empty).toHaveCSS(
        'background-color',
        palette.neutralBackground
      );
      options.status = 503;
      await page
        .getByRole('button', {
          name: english ? 'Refresh' : 'Actualiser',
          exact: true
        })
        .click();
      const error = page.getByText('Synthetic queue style read failure', {
        exact: true
      });
      await expect(error).toHaveCSS('color', palette.danger);
      expect(mutations).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1
        )
      ).toBe(true);
    });
  }
}

test('queue status deep links and selector refresh the server scope, keeping search local', async ({
  page
}) => {
  await preparePage(page, 'fr-CA', 1280);
  const scopes: (string | null)[] = [];
  await page.route('**/api/**', (route) => {
    const url = new URL(route.request().url());
    if (!url.pathname.endsWith('/email-queue'))
      return route.fulfill({ status: 503, json: {} });
    const status = url.searchParams.get('status');
    scopes.push(status);
    const snapshot = queueSnapshot(false);
    const uncertain = {
      ...failedMessage,
      status: 'uncertain',
      subject: 'Old delivery'
    };
    return route.fulfill({
      json: {
        ...snapshot,
        summary: { ...snapshot.summary, uncertain_count: 1 },
        messages: status === 'uncertain' ? [uncertain] : [failedMessage]
      }
    });
  });
  await page.goto(
    '/admin/fundraiser/email-queue?status=uncertain&returnTo=%2Fadmin%2Ffundraiser%2Fattention'
  );
  const select = page
    .getByRole('region', { name: 'Filtres de la file de courriels' })
    .getByRole('combobox');
  await expect(select).toHaveValue('uncertain');
  await expect(page.getByText('Old delivery', { exact: true })).toBeVisible();
  const search = page
    .getByRole('region', { name: 'Filtres de la file de courriels' })
    .getByRole('searchbox');
  await search.fill('company');
  await select.selectOption('failed');
  await expect(
    page.getByText(failedMessage.subject, { exact: true })
  ).toBeVisible();
  await expect(search).toHaveValue('company');
  await select.selectOption('all');
  await expect.poll(() => scopes).toEqual(['uncertain', 'failed', null]);
  expect(new URL(page.url()).searchParams.has('status')).toBe(false);
  const shortcut = page.locator(
    '[data-og7="metric-filter"][data-og7-id="uncertain"]'
  );
  await shortcut.focus();
  await shortcut.press('Enter');
  await expect(shortcut).toHaveAttribute('aria-pressed', 'true');
  await expect(select).toHaveValue('uncertain');
  await expect(page.getByText('Old delivery', { exact: true })).toBeVisible();
  await expect(shortcut).toBeFocused();
  await shortcut.press('Space');
  await expect(select).toHaveValue('all');
  await expect(search).toHaveValue('company');
  await expect
    .poll(() => scopes)
    .toEqual(['uncertain', 'failed', null, 'uncertain', null]);
  expect(new URL(page.url()).searchParams.get('returnTo')).toBe(
    '/admin/fundraiser/attention'
  );
});

test('email queue metrics, filters and local register fit resized viewports', async ({
  page
}) => {
  await preparePage(page, 'fr-CA', 1280);
  await styleQueueFixture(page);
  await page.goto('/admin/fundraiser/email-queue');
  const summary = page.getByRole('region', {
    name: 'Résumé de la file de courriels',
    exact: true
  });
  const filters = page.getByRole('region', {
    name: 'Filtres de la file de courriels',
    exact: true
  });
  const messages = page.getByRole('region', {
    name: 'Messages courriel',
    exact: true
  });
  await expect(summary.getByRole('article')).toHaveCount(5);
  for (const width of [390, 620, 621, 860, 861, 1080, 1081, 1536]) {
    await test.step(`${width}px`, async () => {
      await page.setViewportSize({ width, height: 950 });
      await expect(summary.getByRole('article')).toHaveCount(5);
      await expectAdminPageFits(page);
      for (const control of await filters.locator('input, select').all()) {
        const bounds = (await control.boundingBox())!;
        expect(bounds.x).toBeGreaterThanOrEqual(-1);
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(width + 1);
        expect(bounds.height).toBeGreaterThanOrEqual(44);
      }
      await expect(messages.getByRole('table')).toHaveCSS(
        'min-width',
        '1248px'
      );
    });
  }
});

async function expectSentQueue(page: Page, english: boolean) {
  const row = page
    .getByRole('row')
    .filter({ hasText: failedMessage.recipient_email });
  await expect(
    row.getByRole('cell', { name: english ? 'Sent' : 'Envoyé', exact: true })
  ).toBeVisible();
  await expect(row.locator('[data-og7="email-retry-result"]')).toHaveText(
    english ? 'Message sent.' : 'Message envoyé.'
  );
  await expect(
    row.getByRole('button', {
      name: english ? 'Retry' : 'Relancer',
      exact: true
    })
  ).toBeDisabled();
  await expect(
    row.getByText('EMAIL_CONNECTION_ERROR', { exact: true })
  ).toHaveCount(0);
}

async function expectReconciledTotals(page: Page, english: boolean) {
  const summary = page.getByRole('region', {
    name: english ? 'Email queue summary' : 'Résumé de la file de courriels',
    exact: true
  });
  for (const [label, total] of [
    [english ? 'Queued' : 'En file', '11'],
    [english ? 'Sending' : 'Envoi', '3'],
    [english ? 'Sent' : 'Envoyés', '41'],
    [english ? 'Failures' : 'Échecs', '6']
  ]) {
    await expect(
      summary
        .locator('article')
        .filter({ has: page.getByText(label, { exact: true }) })
        .locator('strong')
    ).toHaveText(total);
  }
  await expect(
    summary.getByText(
      english ? 'Queued or failed (20)' : 'En file ou en échec (20)',
      {
        exact: true
      }
    )
  ).toBeVisible();
  await expect(snapshotDate(page, english)).toContainText('24');
}

function snapshotDate(page: Page, english: boolean) {
  return page
    .getByRole('region', {
      name: english ? 'Email queue summary' : 'Résumé de la file de courriels',
      exact: true
    })
    .locator('[data-og7="email-queue-updated"]');
}

for (const language of ['fr-CA', 'en']) {
  for (const width of [390, 1280]) {
    test(`email retries preserve confirmation, in-flight state and accepted outcome in ${language} at ${width}px`, async ({
      page
    }) => {
      const english = language === 'en';
      await preparePage(page, language, width);
      let message = { ...failedMessage };
      let mode: 'sending' | 'sent' | 'failed' = 'sending';
      let calls = 0;
      let release: (() => void) | undefined;
      await page.route('**/api/**', async (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/email-queue/retry')) {
          calls++;
          await new Promise<void>((resolve) => {
            release = resolve;
          });
          message = {
            ...message,
            status: mode,
            sent_at: mode === 'sent' ? refreshedDate : null,
            last_error: mode === 'failed' ? 'EMAIL_CONNECTION_ERROR' : null
          };
          return route.fulfill({
            json: {
              attempted: mode === 'failed' ? 1 : 0,
              sent: 0,
              failed: mode === 'failed' ? 1 : 0,
              messageIds: [],
              sentMessageIds: [],
              failedMessageIds: [],
              message
            }
          });
        }
        if (path.endsWith('/email-queue'))
          return route.fulfill({
            json: {
              data_source: 'database',
              messages: [message],
              last_updated_at: date,
              summary: {
                queued_count: 0,
                sending_count: message.status === 'sending' ? 1 : 0,
                sent_count: message.status === 'sent' ? 1 : 0,
                failed_count: message.status === 'failed' ? 1 : 0,
                retryable_count: message.status === 'sent' ? 0 : 1,
                last_failed_at: date,
                last_error: null
              }
            }
          });
        return route.fulfill({ status: 503, json: {} });
      });
      await page.goto('/admin/fundraiser/email-queue');
      const row = page
        .getByRole('row')
        .filter({ hasText: message.recipient_email });
      const retry = row.getByRole('button', {
        name: english ? 'Retry' : 'Relancer',
        exact: true
      });
      await retry.focus();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('dialog')).toContainText(
        message.recipient_email
      );
      await expect(page.getByRole('dialog')).toHaveCount(1);
      await page
        .getByRole('dialog')
        .getByRole('button', {
          name: english ? 'Cancel' : 'Annuler',
          exact: true
        })
        .filter({ hasText: english ? 'Cancel' : 'Annuler' })
        .click();
      expect(calls).toBe(0);
      await expect(retry).toBeEnabled();
      await expect(retry).toBeFocused();
      const result = row.locator('[data-og7="email-retry-result"]');
      for (const outcome of ['sending', 'failed', 'sent'] as const) {
        mode = outcome;
        await retry.click();
        await page.locator('[data-og7="confirm-action"]').click();
        await expect
          .poll(() => calls)
          .toBe(['sending', 'failed', 'sent'].indexOf(outcome) + 1);
        await expect(
          row.getByRole('button', {
            name: english ? 'Retrying…' : 'Relance en cours…',
            exact: true
          })
        ).toBeDisabled();
        release!();
        const expected =
          outcome === 'sending'
            ? english
              ? 'Delivery is already in progress'
              : 'Un envoi est déjà en cours'
            : outcome === 'failed'
              ? english
                ? 'the message is still failing'
                : 'le message reste en échec'
              : english
                ? 'Message sent.'
                : 'Message envoyé.';
        await expect(result).toContainText(expected);
        await expect(result).toHaveAttribute('role', 'status');
        if (outcome === 'sending') {
          await expect(retry).toBeDisabled();
          // A sending claim requires consultation before another manual attempt.
          message = { ...message, status: 'failed' };
          await page
            .getByRole('button', {
              name: english ? 'Refresh' : 'Actualiser',
              exact: true
            })
            .click();
          await expect(retry).toBeEnabled();
        }
      }
      await expect(retry).toBeDisabled();
      expect(calls).toBe(3);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      ).toBe(true);
      const axe = await new AxeBuilder({ page }).include('main').analyze();
      expect(axe.violations).toEqual([]);
    });

    for (const scenario of ['stale refresh', 'failed reconciliation'] as const)
      test(`email queue retry keeps accepted results through ${scenario} in ${language} at ${width}px`, async ({
        page
      }) => {
        const english = language === 'en';
        await preparePage(page, language, width);
        const scopes: (string | null)[] = [];
        const retries: unknown[] = [];
        const readFailure = 'Synthetic queue read failure';
        let releaseOld: (() => void) | undefined;
        await page.route('**/api/**', async (route) => {
          const url = new URL(route.request().url());
          if (url.pathname.endsWith('/email-queue/retry')) {
            retries.push(route.request().postDataJSON());
            return route.fulfill({
              json: {
                attempted: 1,
                sent: 1,
                failed: 0,
                messageIds: [failedMessage.id],
                sentMessageIds: [failedMessage.id],
                failedMessageIds: [],
                message: sentMessage
              }
            });
          }
          if (url.pathname.endsWith('/email-queue')) {
            scopes.push(url.searchParams.get('messageId'));
            const ordinal = scopes.length;
            if (ordinal === 2) {
              if (scenario === 'failed reconciliation')
                return route.fulfill({
                  status: 503,
                  json: { error: readFailure }
                });
              await new Promise<void>((resolve) => {
                releaseOld = resolve;
              });
              return width === 1280
                ? route.fulfill({ status: 503, json: { error: readFailure } })
                : route.fulfill({ json: queueSnapshot(false) });
            }
            return route.fulfill({ json: queueSnapshot(ordinal > 1) });
          }
          return route.fulfill({ status: 503, json: {} });
        });
        await page.goto(
          `/admin/fundraiser/email-queue?messageId=${failedMessage.id}`
        );
        const row = page
          .getByRole('row')
          .filter({ hasText: failedMessage.recipient_email });
        const refresh = page.getByRole('button', {
          name: english ? 'Refresh' : 'Actualiser',
          exact: true
        });
        await expect(
          page.locator('[data-og7="attention-object-target"]')
        ).toContainText(failedMessage.id);
        if (scenario === 'stale refresh') {
          await refresh.click();
          await expect.poll(() => releaseOld !== undefined).toBe(true);
        }
        await row
          .getByRole('button', {
            name: english ? 'Retry' : 'Relancer',
            exact: true
          })
          .click();
        await page.locator('[data-og7="confirm-action"]').click();
        await expectSentQueue(page, english);
        const statusFilter = page.getByRole('combobox', {
          name: english ? 'Status' : 'Statut',
          exact: true
        });
        await statusFilter.selectOption('failed');
        await expect(row).toHaveCount(0);
        await statusFilter.selectOption('all');
        const search = page.getByRole('searchbox', {
          name: english ? 'Search' : 'Recherche',
          exact: true
        });
        await search.fill('synthetic-missing@example.test');
        await expect(row).toHaveCount(0);
        await search.fill(' COMPANY@EXAMPLE.TEST ');
        await expectSentQueue(page, english);
        await search.fill('');
        const expectedRetries = [
          {
            messageId: failedMessage.id,
            requestId: expect.stringMatching(
              /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
            )
          }
        ];
        expect(retries).toEqual(expectedRetries);
        const error = page.getByText(readFailure, { exact: true });
        if (scenario === 'stale refresh') {
          await expect.poll(() => scopes.length).toBe(3);
          await expectReconciledTotals(page, english);
          const olderResponse = page.waitForResponse((response) =>
            new URL(response.url()).pathname.endsWith('/email-queue')
          );
          releaseOld!();
          await (await olderResponse).finished();
        } else {
          await expect(error).toBeVisible();
          await expect(row.getByText(readFailure, { exact: true })).toHaveCount(
            0
          );
          await expectSentQueue(page, english);
          await expect(snapshotDate(page, english)).toContainText('23');
          await refresh.click();
        }
        await expectSentQueue(page, english);
        await expectReconciledTotals(page, english);
        await expect(error).toHaveCount(0);
        expect(scopes).toEqual([
          failedMessage.id,
          failedMessage.id,
          failedMessage.id
        ]);
        expect(retries).toEqual(expectedRetries);
        expect(new URL(page.url()).searchParams.get('messageId')).toBe(
          failedMessage.id
        );
      });

    for (const scenario of ['sent', 'read unavailable'] as const)
      test(`uncertain email retry reads its target before another attempt when ${scenario} in ${language} at ${width}px`, async ({
        page
      }) => {
        const english = language === 'en';
        await preparePage(page, language, width);
        const scopes: (string | null)[] = [];
        let retryCalls = 0;
        let releaseRead: (() => void) | undefined;
        await page.route('**/api/**', async (route) => {
          const url = new URL(route.request().url());
          if (url.pathname.endsWith('/email-queue/retry')) {
            retryCalls++;
            return route.abort('failed');
          }
          if (url.pathname.endsWith('/email-queue')) {
            scopes.push(url.searchParams.get('messageId'));
            if (scopes.length === 1)
              return route.fulfill({ json: queueSnapshot(false) });
            await new Promise<void>((resolve) => {
              releaseRead = resolve;
            });
            return scenario === 'sent'
              ? route.fulfill({ json: queueSnapshot(true) })
              : route.fulfill({
                  status: 503,
                  json: { error: 'Synthetic uncertain status unavailable' }
                });
          }
          return route.fulfill({ status: 503, json: {} });
        });
        await page.goto(
          `/admin/fundraiser/email-queue?messageId=${failedMessage.id}`
        );
        const row = page
          .getByRole('row')
          .filter({ hasText: failedMessage.recipient_email });
        const retry = row.getByRole('button', {
          name: english ? 'Retry' : 'Relancer',
          exact: true
        });
        await retry.click();
        await page.locator('[data-og7="confirm-action"]').click();
        const result = row.locator('[data-og7="email-retry-result"]');
        await expect(result).toBeVisible();
        await expect(retry).toBeEnabled();
        expect(retryCalls).toBe(1);
        expect(scopes).toEqual([failedMessage.id]);

        await retry.click();
        await expect.poll(() => releaseRead !== undefined).toBe(true);
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await retry.click();
        expect(retryCalls).toBe(1);
        expect(scopes).toEqual([failedMessage.id, failedMessage.id]);
        releaseRead!();
        if (scenario === 'sent') {
          await expectSentQueue(page, english);
          await expectReconciledTotals(page, english);
        } else {
          await expect(
            page.getByText('Synthetic uncertain status unavailable', {
              exact: true
            })
          ).toBeVisible();
          await expect(result).toBeVisible();
          await expect(retry).toBeEnabled();
        }
        expect(retryCalls).toBe(1);
        await expect(page.getByRole('dialog')).toHaveCount(0);
        expect(new URL(page.url()).searchParams.get('messageId')).toBe(
          failedMessage.id
        );
      });
  }
}

for (const outcome of ['sent', 'not_sent'] as const) {
  test(`uncertain SMTP requires provider evidence and confirmation for ${outcome}`, async ({
    page
  }) => {
    await preparePage(page, 'en', 1280);
    let message: AdminEmailQueueMessageRecord = {
      ...failedMessage,
      status: 'uncertain',
      last_error: 'EMAIL_DELIVERY_UNCERTAIN',
      updated_at: '2026-09-23 12:00:00.123456+00'
    };
    const requests: unknown[] = [];
    let retries = 0;
    await page.route('**/api/**', async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith('/email-queue/reconcile')) {
        requests.push(route.request().postDataJSON());
        message = {
          ...message,
          status: outcome === 'sent' ? 'sent' : 'failed',
          updated_at: refreshedDate
        };
        return route.fulfill({ json: { updated: true, message } });
      }
      if (path.endsWith('/email-queue/retry')) {
        retries++;
        return route.fulfill({
          status: 409,
          json: { code: 'UNEXPECTED_RETRY' }
        });
      }
      if (path.endsWith('/email-queue'))
        return route.fulfill({
          json: {
            ...queueSnapshot(false),
            messages: [message],
            summary: {
              ...queueSnapshot(false).summary,
              uncertain_count: message.status === 'uncertain' ? 1 : 0
            }
          }
        });
      return route.fulfill({ status: 503, json: {} });
    });
    await page.goto('/admin/fundraiser/email-queue');
    const row = page
      .getByRole('row')
      .filter({ hasText: failedMessage.recipient_email });
    const retry = row.getByRole('button', { name: 'Retry', exact: true });
    await expect(retry).toBeDisabled();
    await expect(
      row.getByText(
        'Automatic delivery is paused until the provider outcome is reconciled.'
      )
    ).toBeVisible();
    const action = row.locator(
      outcome === 'sent'
        ? '[data-og7="email-delivery-mark-sent"]'
        : '[data-og7="email-delivery-mark-not-sent"]'
    );
    await action.click();
    await expect(row.locator('[data-og7="email-retry-result"]')).toContainText(
      'non-secret reference'
    );
    expect(requests).toHaveLength(0);
    await row
      .locator('[data-og7="email-delivery-evidence"]')
      .fill('synthetic-provider:123');
    await action.click();
    await expect(page.getByRole('dialog')).toContainText(failedMessage.id);
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Cancel', exact: true })
      .filter({ hasText: 'Cancel' })
      .click();
    expect(requests).toHaveLength(0);
    await expect(action).toBeFocused();
    await action.click();
    await page.locator('[data-og7="confirm-action"]').click();
    await expect.poll(() => requests.length).toBe(1);
    expect(requests[0]).toEqual({
      messageId: failedMessage.id,
      confirmation: failedMessage.id,
      expectedUpdatedAt: '2026-09-23 12:00:00.123456+00',
      outcome,
      evidenceReference: 'synthetic-provider:123'
    });
    expect(retries).toBe(0);
    await expect(
      row.locator('[data-og7="email-delivery-evidence"]')
    ).toHaveCount(0);
    if (outcome === 'sent') await expect(retry).toBeDisabled();
    else await expect(retry).toBeEnabled();
    const axe = await new AxeBuilder({ page }).include('main').analyze();
    expect(axe.violations).toEqual([]);
  });
}

test('reader keeps the exact email target through a refusal and cannot retry or reconcile', async ({
  page
}) => {
  const ids: (string | null)[] = [];
  let status = 200;
  let role = 'operator';
  await page.route('**/api/**', (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/auth/current'))
      return route.fulfill({
        json: {
          id: 'synthetic-account',
          sessionId: 'synthetic-session',
          role,
          displayName: role,
          expiresAt: '2099-01-01T00:00:00Z'
        }
      });
    if (url.pathname.endsWith('/email-queue')) {
      ids.push(url.searchParams.get('messageId'));
      const snapshot = queueSnapshot(false);
      return route.fulfill({
        status,
        json:
          status === 200
            ? {
                ...snapshot,
                messages: [
                  {
                    ...failedMessage,
                    status: role === 'reader' ? 'uncertain' : 'failed'
                  }
                ]
              }
            : {}
      });
    }
    return route.fulfill({ status: 503, json: {} });
  });
  const target = '/admin/fundraiser/email-queue?messageId=' + failedMessage.id;
  const retry = page.getByRole('button', { name: 'Relancer', exact: true });
  const refresh = page.getByRole('button', { name: 'Actualiser', exact: true });
  await page.goto(target);
  await expect(retry).toBeEnabled();
  await expect(page.locator('[data-og7="metric-filter"]')).toHaveCount(0);
  const search = page.getByRole('searchbox', {
    name: 'Recherche',
    exact: true
  });
  await search.fill('company');
  await page.evaluate(() => {
    history.pushState(
      {},
      '',
      location.href + '&returnTo=/admin/fundraiser/attention'
    );
    dispatchEvent(new PopStateEvent('popstate'));
  });
  await expect(page.locator('[data-og7="return-to-attention"]')).toHaveCount(1);
  await expect(search).toHaveValue('company');
  expect(ids).toEqual([failedMessage.id]);
  status = 503;
  await refresh.click();
  await expect(refresh).toBeEnabled();
  await expect(retry).toBeDisabled();
  status = 403;
  await refresh.click();
  await expect(retry).toHaveCount(0);
  status = 200;
  await refresh.click();
  await expect(retry).toBeEnabled();
  role = 'reader';
  await page.evaluate(() => {
    history.pushState({}, '', location.href + '#reader');
    dispatchEvent(new PopStateEvent('popstate'));
  });
  await expect(retry).toHaveCount(0);
  await expect(
    page.getByText(failedMessage.recipient_email, { exact: true })
  ).toBeVisible();
  await expect(
    page.locator('[data-og7="email-delivery-evidence"]')
  ).toHaveCount(0);
  await expect(page.locator('a[href="/admin/fundraiser/setup"]')).toHaveCount(
    0
  );
  expect(ids).toEqual(Array(5).fill(failedMessage.id));
  const opener = page.getByRole('button', {
    name: failedMessage.recipient_email,
    exact: true
  });
  await opener.click();
  const dialog = page.getByRole('dialog');
  await expect(
    dialog.locator('[data-og7="email-delivery-status"]')
  ).toContainText('Les relances sont suspendues');
  await expect(dialog.getByRole('textbox')).toHaveCount(0);
  await expect(dialog.locator('[data-og7="email-delivery-next"]')).toHaveCount(
    0
  );
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  expect(ids).toEqual(Array(5).fill(failedMessage.id));
});
