import { expect, test } from './support/test.js';
import { EMAIL_QUEUE_FIXTURE } from './fixtures/e2e-fixtures.mjs';
import { signInAsAdmin } from './support/admin-auth.js';

// Covers admin-email-queue-page.component.ts. Unlike every other admin
// page, "Relancer" (retryMessage) is a real mutating call that attempts an
// actual send -- there is no dev-mode mock for it the way the Stripe refund
// panel has one. scripts/e2e-seed.mjs now seeds one fixture row directly
// into email_messages (status 'queued') so the retry test has a
// deterministic target instead of depending on another spec file having
// already queued something through a real sponsorship action.
//
// The tests run in file order (playwright.config.ts sets fullyParallel:
// false, workers: 1) so the filter test below -- which assumes the fixture
// is still 'queued' -- runs before the retry test changes its delivery state.
// Disposable acceptance uses a local SMTP sink; the default local stack has
// SMTP disabled. Neither scenario requires a real mail provider.

test.describe('Docker admin email queue', () => {
  test('renders the queue summary and message list', async ({ page }) => {
    await signInAsAdmin(page);
    await page.goto('/admin/fundraiser/email-queue');

    await expect(
      page.getByRole('heading', { name: 'File de courriels' })
    ).toBeVisible();
    await expect(
      page
        .getByLabel('Résumé de la file de courriels')
        .getByText('En file', { exact: true })
    ).toBeVisible();
    await expect(
      page
        .getByLabel('Résumé de la file de courriels')
        .getByText('Échecs', { exact: true })
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Messages de la file' })
    ).toBeVisible();
  });

  test('filters the fixture message by search and status', async ({ page }) => {
    await signInAsAdmin(page);
    await page.goto('/admin/fundraiser/email-queue');

    const row = page.locator('tbody tr', {
      hasText: EMAIL_QUEUE_FIXTURE.recipientEmail
    });
    const emptyState = page.getByText('Aucun courriel trouvé.', {
      exact: true
    });

    await page
      .getByLabel('Recherche', { exact: true })
      .fill(EMAIL_QUEUE_FIXTURE.recipientEmail);
    await expect(row).toBeVisible();

    await page.getByLabel('Statut').selectOption({ label: 'Envoyés' });
    await expect(emptyState).toBeVisible();

    await page.getByLabel('Statut').selectOption({ label: 'En file' });
    await expect(row).toBeVisible();

    await page.getByLabel('Statut').selectOption({ label: 'Tous' });
    await expect(row).toBeVisible();
  });

  test('retries the fixture message and reflects the configured delivery outcome', async ({
    page
  }) => {
    await signInAsAdmin(page);
    await page.goto('/admin/fundraiser/email-queue');

    const row = page.locator('tbody tr', {
      hasText: EMAIL_QUEUE_FIXTURE.recipientEmail
    });
    const statusCell = row.getByRole('cell').nth(1);
    const retryButton = row.getByRole('button', {
      name: 'Relancer',
      exact: true
    });
    const retryResult = row.locator('[data-og7="email-retry-result"]');

    await expect(statusCell).toHaveText('En file');

    await retryButton.click();
    await expect(page.getByRole('dialog')).toContainText(
      EMAIL_QUEUE_FIXTURE.recipientEmail
    );
    await page.locator('[data-og7="confirm-action"]').click();

    if (process.env.OPENG7_E2E_ISOLATED === '1') {
      await expect(retryResult).toHaveText('Message envoyé.');
      await expect(statusCell).toHaveText('Envoyé');
      await expect(retryButton).toBeDisabled();
    } else {
      await expect(retryResult).toHaveText(
        'Après la relance, le message reste en échec.'
      );
      await expect(statusCell).toHaveText('Échec');
      await expect(retryButton).toBeEnabled();
    }
  });

  test('shows an error state when the email queue request fails and recovers on refresh', async ({
    page
  }) => {
    await signInAsAdmin(page);

    await page.route('**/admin/email-queue', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: '{}'
      })
    );
    await page.goto('/admin/fundraiser/email-queue');

    await expect(
      page.getByText('Admin email queue could not be loaded.', {
        exact: true
      })
    ).toBeVisible();

    await page.unroute('**/admin/email-queue');
    await page.getByRole('button', { name: 'Actualiser', exact: true }).click();

    await expect(
      page.getByText('Admin email queue could not be loaded.', {
        exact: true
      })
    ).not.toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'File de courriels' })
    ).toBeVisible();
  });
});
