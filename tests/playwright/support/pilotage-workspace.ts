import { expect, type Page } from '@playwright/test';

import type { AdminController } from './admin-controller.js';

export async function openDecisionConsole(
  page: Page,
  controller?: AdminController
) {
  const consoleLink = page.locator(
    'openg7-admin-nav nav a[href="/admin/fundraiser/pilotage"]'
  );
  if (controller) await controller.activate(consoleLink);
  else await consoleLink.click();
  await expect(page).toHaveURL('/admin/fundraiser/pilotage');
}

export async function openInterventionQueue(
  page: Page,
  controller?: AdminController
) {
  await openDecisionConsole(page, controller);
  const queue = page.locator(
    '[data-og7="decision-view"][data-og7-id="prioritize"]'
  );
  if (controller) {
    await controller.ready();
    // In the carousel the bumpers change decisions. Down enters the view switcher.
    await controller.press('Down');
    await expect(queue).toBeFocused();
    await controller.activate(queue);
  } else await queue.click();
  await expect(page).toHaveURL('/admin/fundraiser/attention');
}

/** Follow the visible drawer entry before using its deferred controls. */
export async function openPilotageWorkspace(page: Page): Promise<void> {
  const spaces = page.locator('[data-og7="pilot-domains"]');
  if (!(await spaces.isVisible()))
    await page.locator('[data-og7="pilot-workspace-tools"]').click();
  await expect(spaces).toBeVisible();
}

export async function openPilotageProgramme(page: Page): Promise<void> {
  await openPilotageWorkspace(page);
  await page.locator('[data-og7="open-programme"]').click();
  await expect(page).toHaveURL(/\/publications\/programme(?:\?|$)/);
}
