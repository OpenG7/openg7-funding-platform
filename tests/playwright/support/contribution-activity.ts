import { expect, type Page } from '@playwright/test';

/** Open the persistent history rather than relying on an arrival notification. */
export async function openContributionActivity(page: Page, id?: string) {
  await page.locator('[data-og7="contribution-activity-open"]').click();
  const drawer = page.getByRole('dialog', {
    name: /^(Contributions reçues|Contributions received)$/
  });
  await expect(drawer).toBeVisible();
  const rows = drawer.locator('button[data-og7-id]');
  await (
    id ? drawer.locator(`button[data-og7-id="${id}"]`) : rows.first()
  ).click();
  return drawer;
}
