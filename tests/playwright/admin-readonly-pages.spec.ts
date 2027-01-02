import { expect, test } from './support/test.js';
import { signInAsAdmin } from './support/admin-auth.js';

// Real authenticated reads for dashboard, audit and transparency. Only error
// responses are intercepted. Cockpit blocks load independently, so a dashboard
// failure may coexist with successfully loaded metrics and activity.

test.describe('Docker admin dashboard', () => {
  test('renders fund metrics and recent activity with the contributions link', async ({
    page
  }) => {
    await signInAsAdmin(page);
    await page.goto('/admin/fundraiser');

    await expect(
      page.getByRole('heading', { name: 'Vue d’ensemble' })
    ).toBeVisible();
    await expect(
      page.locator('[data-og7="cockpit-metrics"] [data-og7-id="finance"]')
    ).toBeVisible();
    await page.locator('[data-og7="metrics-toggle"]').click();
    await page.getByRole('tab', { name: /^(Opérations|Operations)$/ }).click();
    const review = page.locator('[data-og7-id="review"]');
    for (const [name, type] of [
      ['Fiches attendues du commanditaire', 'awaiting_sponsor_form'],
      ['Revues à faire par l’administration', 'sponsorship_needs_review']
    ] as const) {
      const link = review.getByRole('link', { name, exact: true });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute(
        'href',
        '/admin/fundraiser/attention?type=' + type
      );
    }
    await page.getByRole('tab', { name: /^(Activité|Activity)$/ }).click();
    const activity = page.locator('[data-og7="cockpit-activity-feed"]');
    await expect(
      activity.getByRole('heading', { name: 'Activité récente' })
    ).toBeVisible();
    await expect(
      activity.getByRole('link', { name: 'Contributions' })
    ).toHaveAttribute('href', '/admin/fundraiser/contributions');
  });

  test('shows an error state when the dashboard request fails and recovers on refresh', async ({
    page
  }) => {
    await signInAsAdmin(page);

    await page.route('**/admin/dashboard?view=overview', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: '{}'
      })
    );
    await page.goto('/admin/fundraiser');

    await expect(
      page
        .getByRole('alert')
        .filter({ hasText: /Impossible de charger le tableau de bord/i })
    ).toBeVisible();

    await page.unroute('**/admin/dashboard?view=overview');
    await page.locator('[data-og7="dashboard-refresh"]').click();

    await expect(
      page
        .getByRole('alert')
        .filter({ hasText: /Impossible de charger le tableau de bord/i })
    ).not.toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Vue d’ensemble' })
    ).toBeVisible();
    await expect(
      page.locator('[data-og7="cockpit-metrics"] [data-og7-id="finance"]')
    ).toBeVisible();
  });
});

test.describe('Docker admin audit log', () => {
  test('lists audit entries and narrows them with the search box', async ({
    page
  }) => {
    await signInAsAdmin(page);
    await page.goto('/admin/fundraiser/audit');

    await expect(
      page.getByRole('heading', { name: 'Journal admin' })
    ).toBeVisible();

    const entryCount = page.locator('[data-og7="audit-count"]');
    const initialCountText = (await entryCount.textContent()) ?? '';
    const search = page.getByLabel('Recherche', { exact: true });

    await search.fill('e2e-playwright-audit-search-no-match');
    await expect(
      page.getByRole('heading', { name: 'Aucune entrée trouvée' })
    ).toBeVisible();
    await expect(entryCount).toHaveText('0 entrées');

    await search.fill('');
    await expect(entryCount).toHaveText(initialCountText);
  });

  test('shows an error state when the audit log request fails and recovers on refresh', async ({
    page
  }) => {
    await signInAsAdmin(page);

    await page.route('**/admin/audit-log', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: '{}'
      })
    );
    await page.goto('/admin/fundraiser/audit');

    await expect(
      page.getByText(/Impossible de charger le journal d'audit/i)
    ).toBeVisible();

    await page.unroute('**/admin/audit-log');
    await page.getByRole('button', { name: 'Actualiser', exact: true }).click();

    await expect(
      page.getByText(/Impossible de charger le journal d'audit/i)
    ).not.toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Journal admin' })
    ).toBeVisible();
  });
});

test.describe('Docker admin transparency snapshot', () => {
  test('renders the summary and published expenses panel', async ({ page }) => {
    await signInAsAdmin(page);
    await page.goto('/admin/fundraiser/transparency');

    await expect(
      page.getByRole('heading', { name: 'Transparence' })
    ).toBeVisible();
    const summary = page.locator('[data-og7="transparency-summary"]');
    await expect(summary.getByText(/^\s*Total recu\s+CAD\s*$/)).toBeVisible();
    await expect(
      summary.getByText(/^\s*Alloue publie\s+CAD\s*$/)
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Snapshot public courant' })
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Depenses visibles publiquement' })
    ).toBeVisible();
  });

  test('shows an error state when the transparency request fails and recovers on refresh', async ({
    page
  }) => {
    await signInAsAdmin(page);

    await page.route('**/admin/transparency', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: '{}'
      })
    );
    await page.goto('/admin/fundraiser/transparency');

    await expect(
      page.getByText(/Impossible de charger la transparence admin/i)
    ).toBeVisible();

    await page.unroute('**/admin/transparency');
    await page.getByRole('button', { name: 'Actualiser', exact: true }).click();

    await expect(
      page.getByText(/Impossible de charger la transparence admin/i)
    ).not.toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Transparence' })
    ).toBeVisible();
    const summary = page.locator('[data-og7="transparency-summary"]');
    await expect(summary.getByText(/^\s*Total recu\s+CAD\s*$/)).toBeVisible();
  });
});
