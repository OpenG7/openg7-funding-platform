import { expect, type Page } from '@playwright/test';

export function shellGuide(page: Page) {
  return page.locator('[data-og7="admin-shell-guide"]');
}

/** Reach the guide through the same toolbar disclosure as a keyboard user. */
export async function revealShellGuide(page: Page) {
  const guide = shellGuide(page);
  await guide.waitFor({ state: 'attached' });
  const tools = page.locator('[aria-controls="admin-shell-tools"]');
  if (
    (await tools.isVisible()) &&
    (await tools.getAttribute('aria-expanded')) === 'false'
  ) {
    await tools.press('Enter');
    await expect(tools).toHaveAttribute('aria-expanded', 'true');
  }
  await expect(guide).toBeVisible();
}

/** Exercise a retained personal bookmark after its menu entry has been retired. */
export async function restoreLegacyGuideMode(
  page: Page,
  mode: 'payment' | 'automatic' | 'workflows'
) {
  await revealShellGuide(page);
  const reload = await page.evaluate(async (selectedMode) => {
    const response = await fetch('/api/admin/auth/current');
    if (!response.ok)
      throw new Error('The bookmark fixture requires a session');
    const identity = (await response.json()) as { id: string };
    const key = `og7-admin-guidance:v1:${identity.id}`;
    const snapshot = JSON.parse(localStorage.getItem(key) ?? 'null') as Record<
      string,
      unknown
    > | null;
    if (snapshot?.['enabled'] === true && snapshot['mode'] === selectedMode)
      return false;
    localStorage.setItem(
      key,
      JSON.stringify({
        bookmark: null,
        ...snapshot,
        enabled: true,
        mode: selectedMode
      })
    );
    return true;
  }, mode);
  if (reload) await page.reload();
  await expect(page.locator('[data-og7="admin-guidance-panel"]')).toBeVisible();
}
