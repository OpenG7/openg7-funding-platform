import type { Page } from '@playwright/test';

import { expect } from './test.js';

/** Reveal optional fields through the same keyboard interaction as the user. */
export function openFollowupPresentation(page: Page): Promise<void> {
  return openFollowupPanel(page, 'presentation');
}
export async function openFollowupPanel(
  page: Page,
  section:
    | 'presentation'
    | 'organization'
    | 'media-section'
    | 'contributions'
    | 'publication'
): Promise<void> {
  const panel = page.locator(`[data-og7="followup-${section}"]`);
  await expect(panel).toBeVisible();
  if (!(await panel.evaluate((node) => (node as HTMLDetailsElement).open))) {
    await panel.locator(':scope > summary').focus();
    await page.keyboard.press('Enter');
  }
  await expect(panel).toHaveJSProperty('open', true);
}
