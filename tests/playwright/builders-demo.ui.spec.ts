import { AxeBuilder } from '@axe-core/playwright';

import { expect, test } from './support/test.js';

const path = '/demo/batisseurs';

test('demo separates approval and proof and keeps each file independent', async ({
  page
}) => {
  const calls: string[] = [];
  page.on('request', (request) => {
    if (
      new URL(request.url()).pathname.startsWith('/api/') ||
      request.method() !== 'GET'
    )
      calls.push(request.method());
  });
  await page.goto(path);
  const action = page.locator('[data-og7="builders-action"]');
  const decisions = page.locator('[data-og7-id="decisions"] dd');
  const delivered = page.locator('[data-og7-id="proofs"] dd');
  const file = page.getByRole('combobox');
  await expect(decisions).toHaveText('1');
  await action.click();
  await page.keyboard.press('Escape');
  await expect(action).toBeFocused();
  await expect(decisions).toHaveText('1');
  await action.click();
  await page.getByRole('button', { name: 'Simuler l’autorisation' }).click();
  await expect(decisions).toHaveText('0');
  await expect(delivered).toHaveText('1');
  await page.locator('[data-og7-id="D-4588"]').click();
  await expect(file).toHaveValue('D-4588');
  await action.click();
  await expect(action).toHaveText('Préparer le texte');
  await action.click();
  await expect(decisions).toHaveText('1');
  await file.selectOption('D-4587');
  await expect(action).toHaveText('Simuler la preuve');
  await action.click();
  await expect(delivered).toHaveText('2');
  await page.getByRole('button', { name: 'Réinitialiser' }).click();
  await expect(delivered).toHaveText('1');
  await expect(file).toHaveValue('D-4587');
  await expect(action).toHaveText('Examiner la publication');
  expect(calls).toEqual([]);
});

test('map, list, keyboard and language keep the same selection', async ({
  page
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(path + '/');
  const step = page.locator('[data-og7-id="payment"]');
  await step.focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('heading', { name: 'Paiement confirmé' })
  ).toBeVisible();
  await page.getByRole('button', { name: 'Zoom avant' }).click();
  await expect(
    page.getByRole('button', { name: 'Recentrer la carte' })
  ).toHaveText('125%');
  await page.getByRole('button', { name: 'Liste' }).click();
  await expect(step).toHaveAttribute('aria-pressed', 'true');
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(
    page.getByText('Terminée', { exact: true }).first()
  ).toBeInViewport({ ratio: 1 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(360);
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await expect(
    page.getByRole('heading', { name: 'Payment confirmed' })
  ).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
  for (const width of [360, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 840 });
    await expect(page.locator('[data-og7="builders-station"]')).toHaveCount(5);
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);
  }
  const audit = await new AxeBuilder({ page })
    .include('[data-og7="builders-demo"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(
    audit.violations.map(({ id, nodes }) => ({
      id,
      targets: nodes.map((n) => n.target)
    }))
  ).toEqual([]);
  const unknown = await page.request.get(path + '/missing');
  expect(unknown.status()).toBe(404);
});
