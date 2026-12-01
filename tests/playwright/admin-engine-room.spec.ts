import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import type {
  PublicationAutomationCommand,
  PublicationAutomationState,
  PublicationFeedId
} from '@openg7/funding-core';
import { samePublicationFeedSettings } from '@openg7/funding-core';

import { expect, test } from './support/test.js';
import { reliabilityFixture } from './publication-reliability.ui.js';
import {
  engineRoomFixture,
  engineSponsorId,
  engineDeliveryId,
  goldenPathObservation,
  operationalQueueFixture
} from './support/engine-room.js';

const path = '/admin/fundraiser/engine-room';
type TurbineAudioTrace = {
  contexts: number;
  closed: number;
  started: number;
  pitches: { from: number; to: number }[];
};

for (const input of ['pointer', 'keyboard'] as const) {
  test(`turbine and destination selection retains scroll and URL scope with ${input}`, async ({
    page
  }) => {
    const { writes } = await engineRoomFixture(page);
    await page.setViewportSize({ width: 1536, height: 700 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path + '?sponsorshipId=' + engineSponsorId);
    const collapse = page.locator('[data-og7="engine-console-toggle"]');
    if ((await collapse.getAttribute('aria-expanded')) === 'true')
      await collapse.click();
    for (const selection of [
      {
        selector: '[data-og7="engine-preflight"]',
        key: 'engine',
        value: 'preflight'
      },
      {
        selector: '[data-og7="engine-publications"]',
        key: 'engine',
        value: null
      },
      {
        selector: '[data-og7="engine-feed"][data-og7-id="openg7:facebook"]',
        key: 'feedId',
        value: 'openg7:facebook'
      }
    ]) {
      const target = page.locator(selection.selector);
      await target.evaluate((el) => {
        el.scrollIntoView({ block: 'center', behavior: 'instant' });
        (el as HTMLElement).focus({ preventScroll: true });
      });
      const before = await page.evaluate(() => window.scrollY);
      expect(before).toBeGreaterThan(100);
      if (input === 'pointer') await target.click();
      else await page.keyboard.press('Enter');
      await expect
        .poll(() => new URL(page.url()).searchParams.get(selection.key))
        .toBe(selection.value);
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
          )
      );
      const after = await page.evaluate(() => ({
        scroll: window.scrollY,
        maximum: document.documentElement.scrollHeight - window.innerHeight
      }));
      expect(
        Math.abs(after.scroll - Math.min(before, after.maximum)),
        selection.selector
      ).toBeLessThan(3);
      await expect(target).toBeFocused();
      await expect(target).toHaveAttribute('aria-pressed', 'true');
      expect(new URL(page.url()).searchParams.get('sponsorshipId')).toBe(
        engineSponsorId
      );
    }
    expect(writes).toEqual([]);
  });
}

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`Preflight turbine follows healthy service observations with ${reducedMotion} motion`, async ({
    page
  }) => {
    const { options, writes } = await engineRoomFixture(page);
    options.snapshot = {
      ...options.snapshot,
      observedAt: new Date(Date.now() - 600_000).toISOString()
    };
    await page.emulateMedia({ reducedMotion });
    await page.route('**/api/admin/engine-room/preflight-runtime*', (route) =>
      route.fulfill({
        json: {
          environment: 'development',
          target: 'preflight',
          state: 'running',
          observedAt: new Date().toISOString(),
          operation: null
        }
      })
    );
    await page.goto(path);
    const turbine = page.locator('[data-og7="engine-preflight"]');
    await expect(turbine.locator('openg7-engine-motor')).toHaveAttribute(
      'data-state',
      'running'
    );
    await expect(
      turbine.locator('[data-og7="status-light"]').first()
    ).toHaveAttribute('data-tone', 'running');
    await expect(turbine).toContainText('En service');
    await expect(page.locator('[data-og7="preflight-runtime"]')).toBeHidden();
    const rotor = turbine.locator('[data-og7="motor-rotor"]');
    if (reducedMotion === 'reduce')
      await expect(rotor).toHaveCSS('animation-name', 'none');
    else await expect(rotor).toHaveCSS('animation-duration', '2s');
    if (reducedMotion === 'reduce') {
      await turbine.locator('openg7-engine-motor').screenshot({
        path: '.codex-logs/turbine-svg-running.png'
      });
    }
    expect(writes).toHaveLength(0);
  });
}

test('Preflight turbine drops operational motion for stopped, uncertain, stale or unavailable services', async ({
  page
}) => {
  const { writes } = await engineRoomFixture(page);
  let state = 'running';
  let stale = false;
  let unavailable = false;
  await page.route('**/api/admin/engine-room/preflight-runtime*', (route) =>
    route.fulfill(
      unavailable
        ? { status: 503, json: {} }
        : {
            json: {
              environment: 'development',
              target: 'preflight',
              state,
              observedAt: new Date(
                Date.now() - (stale ? 120000 : 0)
              ).toISOString(),
              operation: null
            }
          }
    )
  );
  await page.goto(path + '?engine=preflight');
  const motor = page.locator(
    '[data-og7="engine-preflight"] openg7-engine-motor'
  );
  const refresh = page.locator('[data-og7="preflight-runtime-refresh"]');
  await expect(motor).toHaveAttribute('data-state', 'running');
  for (const next of ['stopped', 'running', 'unknown']) {
    state = next;
    await refresh.click();
    await expect(motor).toHaveAttribute(
      'data-state',
      next === 'stopped' ? 'off' : next
    );
  }
  state = 'running';
  stale = true;
  await refresh.click();
  await expect(motor).toHaveAttribute('data-state', 'unknown');
  stale = false;
  await refresh.click();
  await expect(motor).toHaveAttribute('data-state', 'running');
  unavailable = true;
  await refresh.click();
  await expect(motor).toHaveAttribute('data-state', 'unknown');
  expect(writes).toHaveLength(0);
});

test('Preflight service polling recovers its turbine after a temporary agent outage without a start command', async ({
  page
}) => {
  const { writes } = await engineRoomFixture(page);
  await page.clock.install();
  let unavailable = true;
  await page.route('**/api/admin/engine-room/preflight-runtime*', (route) =>
    route.fulfill(
      unavailable
        ? { status: 503, json: {} }
        : {
            json: {
              environment: 'development',
              target: 'preflight',
              state: 'running',
              observedAt: new Date().toISOString(),
              operation: null
            }
          }
    )
  );
  await page.goto(path + '?engine=preflight');
  await expect(page.locator('[data-og7="preflight-runtime"]')).toContainText(
    'Agent indisponible'
  );
  unavailable = false;
  await page.clock.fastForward(15000);
  await expect(
    page.locator('[data-og7="engine-preflight"] openg7-engine-motor')
  ).toHaveAttribute('data-state', 'running');
  expect(writes).toHaveLength(0);
});

test('Preflight runtime confirms a local start once and displays the observed result', async ({
  page
}) => {
  await engineRoomFixture(page);
  const commands: Record<string, unknown>[] = [];
  await page.route(
    '**/api/admin/engine-room/preflight-runtime*',
    async (route) => {
      if (route.request().method() === 'POST')
        commands.push(route.request().postDataJSON());
      const command = commands.at(-1);
      return route.fulfill({
        json: {
          environment: 'development',
          target: 'preflight',
          state: command ? 'running' : 'stopped',
          observedAt: new Date().toISOString(),
          operation: command
            ? {
                requestId: command.requestId,
                state: 'succeeded',
                startedAt: new Date().toISOString(),
                finishedAt: new Date().toISOString()
              }
            : null
        }
      });
    }
  );
  await page.goto(path + '?engine=preflight');
  const control = page.locator('[data-og7="preflight-runtime"]');
  await expect(control).toContainText('Développement local');
  await control.locator('[data-og7="preflight-runtime-start"]').click();
  expect(commands).toHaveLength(0);
  await control.locator('[data-og7="preflight-runtime-confirm"]').focus();
  await page.keyboard.press('Escape');
  await expect(
    control.locator('[data-og7="preflight-runtime-start"]')
  ).toBeFocused();
  await control.locator('[data-og7="preflight-runtime-start"]').click();
  await control
    .locator('[data-og7="preflight-runtime-confirm"]')
    .press('Enter');
  await expect(control).toContainText('En service');
  await expect(
    control.locator('[data-og7="preflight-runtime-start"]')
  ).toBeDisabled();
  expect(commands).toHaveLength(1);
  await expect(
    control.locator('[data-og7="preflight-runtime-refresh"]')
  ).toBeFocused();
  expect(commands[0]).toMatchObject({
    confirmation: 'START_PREFLIGHT',
    environment: 'development',
    target: 'preflight'
  });
});

test('Preflight runtime remains read-only for readers and clears an unavailable observation', async ({
  page
}) => {
  const { writes } = await destinationFixture(page, true);
  let unavailable = false;
  await page.route('**/api/admin/engine-room/preflight-runtime*', (route) =>
    route.fulfill(
      unavailable
        ? {
            status: 503,
            json: { code: 'PREFLIGHT_RUNTIME_NOT_CONFIGURED' }
          }
        : {
            json: {
              environment: 'production',
              target: 'funding-connector',
              state: 'stopped',
              observedAt: new Date().toISOString(),
              operation: null
            }
          }
    )
  );
  await page.goto(path + '?engine=preflight');
  const control = page.locator('[data-og7="preflight-runtime"]');
  await expect(control).toContainText('Services arrêtés');
  await expect(
    control.locator('[data-og7="preflight-runtime-start"]')
  ).toHaveCount(0);
  unavailable = true;
  await control.locator('[data-og7="preflight-runtime-refresh"]').click();
  await expect(control.getByRole('alert')).toContainText('Agent indisponible');
  await expect(control).not.toContainText('Services arrêtés');
  expect(writes).toHaveLength(0);
});

for (const width of [390, 1440]) {
  test(`Preflight already running remains read-only and accessible at ${width}`, async ({
    page
  }) => {
    const { writes } = await engineRoomFixture(page);
    await page.setViewportSize({ width, height: 1000 });
    await page.route('**/api/admin/engine-room/preflight-runtime*', (route) =>
      route.fulfill({
        json: {
          environment: 'production',
          target: 'funding-connector',
          state: 'running',
          observedAt: new Date().toISOString(),
          operation: null
        }
      })
    );
    await page.goto(path + '?engine=preflight');
    const control = page.locator('[data-og7="preflight-runtime"]');
    await expect(control).toContainText('En service');
    await expect(control).toContainText('Relais Funding');
    await expect(
      page.locator('[data-og7="engine-preflight"] openg7-engine-motor')
    ).not.toHaveAttribute('data-state', 'running');
    await expect(
      control.locator('[data-og7="preflight-runtime-start"]')
    ).toBeDisabled();
    await control.locator('[data-og7="preflight-runtime-refresh"]').click();
    await expect(control).toHaveAttribute('aria-busy', 'false');
    expect(writes).toHaveLength(0);
    const accessibility = await new AxeBuilder({ page })
      .include('[data-og7="preflight-runtime"]')
      .analyze();
    expect(accessibility.violations).toEqual([]);
  });
}

test('Preflight reconciles a lost response without replaying the start', async ({
  page
}) => {
  await engineRoomFixture(page);
  let command: Record<string, unknown> | null = null;
  let posts = 0;
  let recovered = false;
  await page.route(
    '**/api/admin/engine-room/preflight-runtime*',
    async (route) => {
      if (route.request().method() === 'POST') {
        command = route.request().postDataJSON();
        posts++;
        return route.abort();
      }
      return route.fulfill({
        json: {
          environment: 'development',
          target: 'preflight',
          state: recovered ? 'running' : 'stopped',
          observedAt: new Date().toISOString(),
          operation: command
            ? {
                requestId: command.requestId,
                state: recovered ? 'succeeded' : 'uncertain',
                startedAt: new Date().toISOString(),
                finishedAt: null
              }
            : null
        }
      });
    }
  );
  await page.goto(path + '?engine=preflight');
  const control = page.locator('[data-og7="preflight-runtime"]');
  await control.locator('[data-og7="preflight-runtime-start"]').click();
  await control.locator('[data-og7="preflight-runtime-confirm"]').click();
  await expect(control).toContainText('Résultat incertain');
  await expect(
    control.locator('[data-og7="preflight-runtime-start"]')
  ).toBeDisabled();
  recovered = true;
  await control.locator('[data-og7="preflight-runtime-refresh"]').click();
  await expect(control).toContainText('En service');
  expect(posts).toBe(1);
});

test('electric blue means an actual pending check and green stays scoped to its dated result', async ({
  page
}) => {
  const { state, commands } = await destinationFixture(page);
  state.feeds[0].mode = 'live';
  const dialog = await openRadialConfiguration(page, 'access');
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    /\/api\/admin\/publication-automation(?:\?|$)/,
    async (route) => {
      if (route.request().method() === 'POST') await gate;
      await route.fallback();
    }
  );
  await dialog.locator('[data-og7="destination-check"]').click();
  const progress = dialog.locator('[data-og7="engine-verification-progress"]');
  await expect(progress).toContainText('en cours');
  await expect(progress.locator('[data-og7="status-light"]')).toHaveAttribute(
    'data-tone',
    'running'
  );
  await expect(
    configurationNode(page, 'access').locator('[data-og7="status-light"]')
  ).toHaveAttribute('data-tone', 'running');
  const lens = progress.locator('[data-og7="status-light"]');
  expect(
    (
      await lens.evaluate((element) =>
        getComputedStyle(element).getPropertyValue('--lens-color')
      )
    ).trim()
  ).toBe('#8585ff');
  state.feeds[0].connection = 'ready';
  state.feeds[0].checkedAt = new Date().toISOString();
  release();
  await expect(progress).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(
    configurationNode(page, 'access').locator('[data-og7="status-light"]')
  ).toHaveAttribute('data-tone', 'ready');
  await expect(
    page.locator(
      '[data-og7="engine-observation"][data-og7-id="verification"] [data-og7="status-light"]'
    )
  ).toHaveAttribute('data-tone', 'ready');
  await expect(
    page.locator(
      '[data-og7="engine-observation"][data-og7-id="execution"] [data-og7="status-light"]'
    )
  ).toHaveAttribute('data-tone', 'unknown');
  await page.locator('[data-og7="engine-light-legend"] summary').click();
  const legend = page.locator('[data-og7="engine-light-legend"]');
  await expect(legend.locator('li')).toHaveCount(5);
  await expect(legend).toContainText('Bleu électrique');
  await expect(legend).not.toContainText('Cyan');
  expect(commands.map((command) => command.action)).toEqual(['check']);
});

for (const width of [390, 1920]) {
  test(`status lights on turbines distinguish disabled, errors, pauses and unknown observations at ${width}`, async ({
    page
  }) => {
    const { options, writes } = await engineRoomFixture(page);
    await page.setViewportSize({ width, height: 1080 });
    const snapshot = options.snapshot;
    const base = snapshot.publications.feeds[0];
    const cases = [
      {
        mode: 'disabled',
        configured: false,
        connection: 'unchecked',
        paused: true,
        tone: 'off'
      },
      {
        mode: 'live',
        configured: false,
        connection: 'unchecked',
        paused: false,
        tone: 'error'
      },
      {
        mode: 'live',
        configured: true,
        connection: 'error',
        paused: false,
        tone: 'error'
      },
      {
        mode: 'live',
        configured: true,
        connection: 'unchecked',
        paused: false,
        tone: 'attention'
      },
      {
        mode: 'live',
        configured: true,
        connection: 'ready',
        paused: true,
        tone: 'off'
      },
      {
        mode: 'live',
        configured: true,
        connection: 'ready',
        paused: false,
        tone: 'unknown'
      }
    ] as const;
    for (const scenario of cases) {
      options.snapshot = {
        ...snapshot,
        observedAt: new Date().toISOString(),
        publications: {
          ...snapshot.publications,
          feeds: [
            {
              ...base,
              mode: scenario.mode,
              configured: scenario.configured,
              connection: scenario.connection,
              paused: scenario.paused,
              checkedAt: new Date().toISOString()
            }
          ]
        }
      };
      await page.goto(path + '?feedId=openg7:facebook');
      const motor = page.locator(
        '[data-og7="engine-feed"] openg7-engine-motor'
      );
      const lamp = motor.locator('[data-og7="status-light"]');
      await expect(lamp).toHaveAttribute('data-tone', scenario.tone);
      await expect(lamp).toHaveAttribute('aria-hidden', 'true');
      const box = (await lamp.boundingBox())!;
      expect(box.width).toBeGreaterThan(0);
      expect(box.height).toBeGreaterThan(0);
    }
    options.snapshot = {
      ...options.snapshot,
      observedAt: new Date(Date.now() - 240_000).toISOString()
    };
    await page.locator('[data-og7="engine-room-refresh"]').click();
    await expect(
      page.locator(
        '[data-og7="engine-feed"] openg7-engine-motor [data-og7="status-light"]'
      )
    ).toHaveAttribute('data-tone', 'unknown');
    expect(writes).toEqual([]);
  });
}

test('status lights on checkpoint cards and relay match the observed states without implying activity', async ({
  page
}) => {
  const { options, writes } = await engineRoomFixture(page);
  options.snapshot = {
    ...options.snapshot,
    preflight: {
      ...options.snapshot.preflight,
      connectorEnabled: false,
      localPreparationEnabled: true,
      lastWorkerSeenAt: null
    }
  };
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(path + '?engine=preflight');
  await expect(
    configurationNode(page, 'connector').locator('[data-og7="status-light"]')
  ).toHaveAttribute('data-tone', 'off');
  await expect(
    configurationNode(page, 'preparation').locator('[data-og7="status-light"]')
  ).toHaveAttribute('data-tone', 'attention');
  await expect(
    page.locator('[data-og7="engine-business-requirement"]')
  ).toContainText('Validation indispensable');
  await expect(
    configurationNode(page, 'relay').locator('[data-og7="status-light"]')
  ).toHaveAttribute('data-tone', 'off');
  await expect(
    page.locator('[data-og7="engine-relay"] [data-og7="status-light"]')
  ).toHaveAttribute('data-tone', 'off');
  await expect(
    page.locator(
      '[data-og7="engine-observation"][data-og7-id="execution"] [data-og7="status-light"]'
    )
  ).toHaveAttribute('data-tone', 'unknown');
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-og7="engine-room"]')
        .analyze()
    ).violations
  ).toEqual([]);
  await page.screenshot({
    path: test.info().outputPath('status-lights-preflight.png'),
    fullPage: true
  });
  const scene = page.locator('[data-og7="engine-scene"]');
  expect(
    await scene.evaluate(
      (element) => element.scrollWidth <= element.clientWidth + 1
    )
  ).toBe(true);
  await scene.screenshot({
    path: test.info().outputPath('status-lights-scene.png')
  });
  options.snapshot = {
    ...options.snapshot,
    preflight: {
      ...options.snapshot.preflight,
      connectorEnabled: true,
      lastWorkerSeenAt: new Date().toISOString()
    }
  };
  await page.locator('[data-og7="engine-room-refresh"]').click();
  await expect(
    page.locator('[data-og7="engine-relay"] [data-og7="status-light"]')
  ).toHaveAttribute('data-tone', 'ready');
  expect(writes).toEqual([]);
});

for (const [locale, width] of [
  ['fr-CA', 1920],
  ['fr-CA', 768],
  ['en', 390]
] as const) {
  test(`preflight checkpoints explain actual capabilities without commands in ${locale} at ${width}`, async ({
    page
  }) => {
    const { writes, reads } = await engineRoomFixture(page);
    await page.addInitScript(
      (value) => localStorage.setItem('openg7.language', value),
      locale
    );
    await page.setViewportSize({ width, height: 1080 });
    const remoteReads: string[] = [];
    page.on('request', (request) => {
      if (/\/api\/admin\/preflight\//.test(request.url()))
        remoteReads.push(request.url());
    });
    await page.goto(path + '?engine=preflight');
    await expect(page.locator('[data-og7="engine-preflight"]')).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await expect(
      page.locator('[data-og7="engine-configuration-node"]')
    ).toHaveCount(3);
    const dialog = page.getByRole('dialog').filter({
      has: page.locator('[data-og7="engine-preflight-diagnostics"]')
    });
    for (const section of ['connector', 'preparation', 'relay']) {
      await configurationNode(page, section).click();
      const content = dialog.locator(
        '[data-og7="engine-preflight-diagnostics"]'
      );
      await expect(content).toHaveAttribute('data-og7-id', section);
      await expect(content.locator('input, select, textarea')).toHaveCount(0);
      await expect(content).toContainText(
        locale === 'en'
          ? 'server-provisioned connection'
          : 'raccordement préparé côté serveur'
      );
      if (section === 'relay') {
        await expect(
          content.locator('[data-og7="preflight-pending"]')
        ).toHaveText('2');
        await expect(
          content.locator('[data-og7="preflight-quarantined"]')
        ).toHaveText('1');
        await expect(content).toContainText(
          locale === 'en' ? 'global tenant' : 'tenant global'
        );
        expect(
          (
            await new AxeBuilder({ page })
              .include('[data-og7="admin-drawer"]')
              .analyze()
          ).violations
        ).toEqual([]);
        await page.screenshot({
          path: test.info().outputPath('preflight-relay.png'),
          fullPage: true
        });
      }
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(configurationNode(page, section)).toBeFocused();
    }
    const motor = (await page
      .locator('[data-og7="engine-preflight"]')
      .boundingBox())!;
    for (const node of await page
      .locator('[data-og7="engine-configuration-node"]')
      .all()) {
      const box = (await node.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(48);
      expect(
        box.x + box.width <= motor.x ||
          motor.x + motor.width <= box.x ||
          box.y + box.height <= motor.y ||
          motor.y + motor.height <= box.y
      ).toBe(true);
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1
      )
    ).toBe(true);
    await page
      .locator('[data-og7="engine-guidance-action"]')
      .click({ trial: true });
    await page
      .locator('[data-og7="engine-interventions"]')
      .getByRole('link')
      .first()
      .click({ trial: true });
    await page.screenshot({
      path: test.info().outputPath('preflight-crown.png'),
      fullPage: true
    });
    await page.reload();
    await expect(page.locator('[data-og7="engine-preflight"]')).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(reads.every((query) => !query.includes('engine='))).toBe(true);
    expect(writes).toEqual([]);
    expect(remoteReads).toEqual([]);
  });
}

test('preflight checkpoint rereads preserve selection and distinguish unknown counts from zero', async ({
  page
}) => {
  const { options, writes } = await engineRoomFixture(page);
  options.snapshot = {
    ...options.snapshot,
    preflight: {
      ...options.snapshot.preflight,
      pending: null,
      quarantined: null,
      lastWorkerSeenAt: new Date(Date.now() + 60_000).toISOString()
    }
  };
  await page.goto(
    path +
      '?engine=preflight&sponsorshipId=' +
      engineSponsorId +
      '&feedId=openg7:facebook'
  );
  await expect(
    page.locator('[data-og7="engine-console-identity"] h2')
  ).toContainText('Preflight');
  await expect(
    page.locator('[data-og7="engine-feed"][aria-pressed="true"]')
  ).toHaveCount(0);
  await configurationNode(page, 'relay').click();
  const dialog = page
    .getByRole('dialog')
    .filter({ has: page.locator('[data-og7="engine-preflight-diagnostics"]') });
  await expect(dialog.locator('[data-og7="preflight-pending"]')).toHaveText(
    '—'
  );
  await expect(dialog.locator('[data-og7="preflight-relay-date"]')).toHaveText(
    'Aucune observation disponible'
  );
  options.snapshot = {
    ...options.snapshot,
    preflight: {
      ...options.snapshot.preflight,
      pending: 0,
      quarantined: 0,
      lastWorkerSeenAt: new Date().toISOString()
    }
  };
  await dialog.locator('[data-og7="preflight-reread"]').click();
  await expect(dialog.locator('[data-og7="preflight-pending"]')).toHaveText(
    '0'
  );
  await expect(
    dialog.locator('[data-og7="preflight-observed-state"]')
  ).toContainText('Signal récent');
  await expect(page).toHaveURL(/engine=preflight.*sponsorshipId=/);
  await page.keyboard.press('Escape');
  await expect(configurationNode(page, 'relay')).toBeFocused();
  expect(writes).toEqual([]);
});

for (const scenario of [
  { locale: 'fr-CA', width: 390 },
  { locale: 'en', width: 1440 }
]) {
  test(`relay surveillance station preserves evidence and scope in ${scenario.locale} at ${scenario.width}`, async ({
    page
  }) => {
    const { options, writes } = await engineRoomFixture(page);
    const now = Date.now();
    await page.clock.install({ time: now });
    await page.clock.setFixedTime(now);
    await page.addInitScript(
      (locale) => localStorage.setItem('openg7.language', locale),
      scenario.locale
    );
    await page.setViewportSize({ width: scenario.width, height: 1000 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    options.snapshot = {
      ...options.snapshot,
      observedAt: new Date(now).toISOString(),
      preflight: {
        ...options.snapshot.preflight,
        connectorEnabled: true,
        lastWorkerSeenAt: null,
        pending: null,
        quarantined: null
      }
    };
    await page.goto(
      path + '?engine=preflight&sponsorshipId=' + engineSponsorId
    );
    await configurationNode(page, 'relay').click();
    const dialog = page.getByRole('dialog');
    const station = dialog.locator('[data-og7="relay-signal-station"]');
    const pulse = dialog.locator('[data-og7="relay-reception-pulse"]');
    await expect(station).toHaveAttribute('data-state', 'unknown');
    await expect(dialog.locator('[data-og7="preflight-pending"]')).toHaveText(
      '—'
    );
    for (const state of [
      { at: 'invalid-date', tone: 'unknown', value: null },
      { at: new Date(now + 60000).toISOString(), tone: 'unknown', value: null },
      { at: new Date(now - 45001).toISOString(), tone: 'stale', value: 0 },
      { at: new Date(now - 45000).toISOString(), tone: 'recent', value: 4 }
    ]) {
      options.snapshot = {
        ...options.snapshot,
        preflight: {
          ...options.snapshot.preflight,
          lastWorkerSeenAt: state.at,
          pending: state.value,
          quarantined: state.value
        }
      };
      await dialog.locator('[data-og7="preflight-reread"]').click();
      await expect(station).toHaveAttribute('data-state', state.tone);
      await expect(dialog.locator('[data-og7="preflight-pending"]')).toHaveText(
        state.value === null ? '—' : String(state.value)
      );
      await expect(
        dialog.locator('[data-og7="relay-quarantined-module"]')
      ).toHaveAttribute(
        'data-count-state',
        state.value === null
          ? 'unknown'
          : state.value === 0
            ? 'empty'
            : 'positive'
      );
      expect(await pulse.evaluate((el) => el.getAnimations().length)).toBe(0);
    }
    await expect(dialog).toContainText(
      scenario.locale === 'en' ? 'Global scope' : 'Périmètre global'
    );
    expect(
      (
        await new AxeBuilder({ page })
          .include('[data-og7="admin-drawer"]')
          .analyze()
      ).violations
    ).toEqual([]);
    await dialog.screenshot({
      path: test.info().outputPath('relay-station.png')
    });
    await station.screenshot({
      path: test.info().outputPath('relay-radar.png')
    });
    expect(
      await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
    ).toBe(true);
    options.snapshot = {
      ...options.snapshot,
      preflight: { ...options.snapshot.preflight, connectorEnabled: false }
    };
    await dialog.locator('[data-og7="preflight-reread"]').click();
    await expect(station).toHaveAttribute('data-state', 'unknown');
    await dialog.locator('[data-og7="relay-open-connector-control"]').click();
    await expect(
      dialog.locator('[data-og7="engine-preflight-diagnostics"]')
    ).toHaveAttribute('data-og7-id', 'connector');
    await expect(
      dialog.locator('[data-og7="preflight-connector-control"]')
    ).toBeVisible();
    expect(writes).toEqual([]);
  });
}

test('relay radar pulses only for a changed valid observation', async ({
  page
}) => {
  const { options, writes } = await engineRoomFixture(page);
  const now = Date.now();
  options.snapshot = {
    ...options.snapshot,
    preflight: { ...options.snapshot.preflight, lastWorkerSeenAt: null }
  };
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(path + '?engine=preflight');
  await configurationNode(page, 'relay').click();
  const dialog = page.getByRole('dialog');
  const pulse = dialog.locator('[data-og7="relay-reception-pulse"]');
  expect(await pulse.evaluate((el) => el.getAnimations().length)).toBe(0);
  for (const at of ['invalid-date', new Date(now + 60000).toISOString()]) {
    options.snapshot = {
      ...options.snapshot,
      preflight: { ...options.snapshot.preflight, lastWorkerSeenAt: at }
    };
    await dialog.locator('[data-og7="preflight-reread"]').click();
    expect(await pulse.evaluate((el) => el.getAnimations().length)).toBe(0);
  }
  options.snapshot = {
    ...options.snapshot,
    preflight: {
      ...options.snapshot.preflight,
      lastWorkerSeenAt: new Date(now).toISOString()
    }
  };
  await dialog.locator('[data-og7="preflight-reread"]').click();
  await expect
    .poll(() => pulse.evaluate((el) => el.getAnimations().length))
    .toBe(1);
  await expect
    .poll(() => pulse.evaluate((el) => el.getAnimations().length))
    .toBe(0);
  await dialog.locator('[data-og7="preflight-reread"]').click();
  expect(await pulse.evaluate((el) => el.getAnimations().length)).toBe(0);
  options.snapshot = {
    ...options.snapshot,
    preflight: {
      ...options.snapshot.preflight,
      connectorEnabled: false,
      lastWorkerSeenAt: new Date(now - 1000).toISOString()
    }
  };
  await dialog.locator('[data-og7="preflight-reread"]').click();
  expect(await pulse.evaluate((el) => el.getAnimations().length)).toBe(0);
  await page.keyboard.press('Escape');
  await configurationNode(page, 'relay').click();
  expect(await pulse.evaluate((el) => el.getAnimations().length)).toBe(0);
  expect(writes).toEqual([]);
});

test('preflight checkpoints clear private observations after a failed reread', async ({
  page
}) => {
  const { options } = await engineRoomFixture(page);
  await page.goto(path + '?engine=preflight');
  await configurationNode(page, 'relay').click();
  options.fail = true;
  await page.locator('[data-og7="preflight-reread"]').click();
  await expect(
    page.locator('[data-og7="engine-preflight-diagnostics"]')
  ).toHaveCount(0);
  await expect(page.locator('[data-og7="engine-observation"]')).toHaveCount(0);
  await expect(page.getByRole('alert')).toBeVisible();
});

test('preflight checkpoint opens the native proposals workspace without launching a mission', async ({
  page
}) => {
  const { writes } = await engineRoomFixture(page);
  await page.goto(path + '?engine=preflight');
  await configurationNode(page, 'relay').click();
  await page.route('**/api/admin/preflight/**', (route) =>
    route.fulfill({ status: 503, json: {} })
  );
  await page.locator('[data-og7="preflight-open-workspace"]').click();
  await expect(page).toHaveURL(/\/preflight\?view=proposals/);
  expect(writes).toEqual([]);
});

for (const reason of [
  'missing',
  'expired',
  'connectionError',
  'disabled'
] as const) {
  test(`cockpit guidance opens the supported access panel for ${reason} without a check`, async ({
    page
  }) => {
    const { state, commands } = await destinationFixture(page);
    Object.assign(state.feeds[0], {
      configured: reason !== 'missing',
      mode: reason === 'disabled' ? 'disabled' : 'live',
      connection:
        reason === 'expired'
          ? 'expired'
          : reason === 'connectionError'
            ? 'error'
            : 'unchecked',
      paused: false
    });
    await page.goto(path + '?feedId=openg7:facebook');
    await expect(
      page.locator('[data-og7="engine-guidance-primary"]')
    ).toHaveAttribute('data-og7-id', reason);
    await page.locator('[data-og7="engine-guidance-action"]').click();
    const dialog = page
      .getByRole('dialog')
      .filter({ has: page.locator('[data-og7="destination-settings"]') });
    await expect(
      dialog.locator('[data-og7="destination-connection-scope"]')
    ).toBeVisible();
    await expect(
      dialog.locator('[data-og7="engine-configuration-guidance"]')
    ).toBeVisible();
    expect(commands).toEqual([]);
  });
}

test('cockpit guidance gives uncertain deliveries priority over account correction without offering retries', async ({
  page
}) => {
  const { options, writes } = await engineRoomFixture(page);
  const delivery = {
    ...options.snapshot.publications.deliveries[0],
    status: 'uncertain' as const
  };
  options.snapshot = {
    ...options.snapshot,
    publications: { ...options.snapshot.publications, deliveries: [delivery] }
  };
  await page.goto(path + '?feedId=openg7:facebook');
  const guidance = page.locator('[data-og7="engine-guidance-primary"]');
  await expect(guidance).toHaveAttribute('data-og7-id', 'uncertain');
  await expect(guidance).toContainText('Réconciliez');
  await expect(guidance.getByRole('button')).toHaveCount(1);
  await page.route('**/api/admin/publication-automation*', (route) =>
    route.fulfill({ status: 503, json: {} })
  );
  await guidance.getByRole('button').click();
  await expect(page).toHaveURL(
    new RegExp('/publications/automation\\?deliveryId=' + engineDeliveryId)
  );
  expect(writes).toEqual([]);
});

test('cockpit observations separate simulation and activation from unmeasured execution', async ({
  page
}) => {
  const { commands } = await destinationFixture(page, true);
  await page.goto(path + '?feedId=openg7:facebook');
  const observations = page.locator('[data-og7="engine-evidence"]');
  await expect(
    observations.locator('[data-og7-id="configuration"]')
  ).toContainText('Configuration enregistrée');
  await expect(
    observations.locator('[data-og7-id="verification"]')
  ).toContainText('simulation');
  await expect(
    observations.locator('[data-og7-id="activation"]')
  ).toContainText('En pause');
  await expect(observations.locator('[data-og7-id="execution"]')).toContainText(
    'non mesuré'
  );
  await configurationNode(page, 'access').click();
  await expect(
    page.locator('[data-og7="destination-read-only"]')
  ).toContainText('propriétaire');
  expect(commands).toEqual([]);
});

test('cockpit guidance selects a known dependency without starting a configuration or operation', async ({
  page
}) => {
  const { writes } = await engineRoomFixture(page);
  await page.goto(path);
  await expect(
    page.locator('[data-og7="engine-guidance-primary"]')
  ).toHaveAttribute('data-og7-id', 'destination');
  await page.locator('[data-og7="engine-guidance-action"]').click();
  await expect(
    page.locator('[data-og7="engine-feed"][data-og7-id="openg7:facebook"]')
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(writes).toEqual([]);
});

test('cockpit stale guidance rereads without converting a missing verification date into success', async ({
  page
}) => {
  const { options, writes } = await engineRoomFixture(page);
  options.snapshot = {
    ...options.snapshot,
    observedAt: new Date(Date.now() - 240_000).toISOString()
  };
  await page.goto(path + '?feedId=openg7:facebook');
  await expect(
    page.locator('[data-og7="engine-guidance-primary"]')
  ).toHaveAttribute('data-og7-id', 'stale');
  options.snapshot = {
    ...options.snapshot,
    observedAt: new Date().toISOString()
  };
  await page.locator('[data-og7="engine-guidance-action"]').click();
  await expect(
    page.locator('[data-og7="engine-guidance-primary"]')
  ).toHaveAttribute('data-og7-id', 'unchecked');
  await expect(
    page.locator('[data-og7="engine-observation"][data-og7-id="execution"]')
  ).toContainText('non mesuré');
  await page.locator('[data-og7="engine-light-legend"] summary').click();
  await expect(page.locator('[data-og7="engine-light-legend"]')).toContainText(
    'Rouge'
  );
  expect(writes).toEqual([]);
});

for (const locale of ['fr-CA', 'en']) {
  for (const mode of ['mock', 'disabled', 'live'] as const) {
    test(`destination connection qualification distinguishes ${mode} in ${locale}`, async ({
      page
    }) => {
      const { state, commands } = await destinationFixture(page);
      state.feeds.forEach((feed) => {
        feed.mode = mode;
      });
      await page.addInitScript(
        (value) => localStorage.setItem('openg7.language', value),
        locale
      );
      await page.setViewportSize({
        width: locale === 'en' ? 390 : 1536,
        height: 1000
      });
      for (const channel of ['facebook', 'linkedin']) {
        await page.goto(
          `/admin/fundraiser/publications/destinations/openg7:${channel}?tab=access`
        );
        const scope = page.locator('[data-og7="destination-connection-scope"]');
        await expect(scope).toContainText(
          channel === 'facebook' ? 'Facebook' : 'LinkedIn'
        );
        await expect(scope).toContainText('OAuth');
        await expect(scope).toContainText(
          locale === 'en'
            ? 'does not verify every permission'
            : 'ne vérifie pas toutes les permissions'
        );
        if (mode === 'mock')
          await expect(scope.getByRole('status')).toContainText('Simulation');
        else if (mode === 'disabled')
          await expect(
            page.locator('[data-og7="destination-check"]')
          ).toBeDisabled();
        else await expect(scope.getByRole('status')).toHaveCount(0);
      }
      expect(commands).toEqual([]);
    });
  }
}

async function destinationFixture(page: Page, reader = false) {
  const fixture = await engineRoomFixture(page);
  const base = fixture.options.snapshot.publications.feeds[0];
  const feeds = (
    [
      'openg7:facebook',
      'openg7:linkedin',
      'openg20:facebook',
      'openg20:linkedin'
    ] as PublicationFeedId[]
  ).map((id) => ({ ...base, id }));
  fixture.options.snapshot = {
    ...fixture.options.snapshot,
    publications: { ...fixture.options.snapshot.publications, feeds }
  };
  const state: PublicationAutomationState = {
    feeds,
    workerEnabled: false,
    workerVersion: 1,
    summary: {
      awaitingApproval: 1,
      scheduled: 0,
      exceptions: 0,
      publishedToday: 0
    },
    deliveries: [...fixture.options.snapshot.publications.deliveries]
  };
  const commands: PublicationAutomationCommand[] = [];
  const failures = {
    read: false,
    write: false,
    reads: 0,
    loseResponse: false,
    failConfirm: false,
    dropBeforeWrite: false,
    expire: false
  };
  await page.route('**/api/admin/auth/current', (route) =>
    route.fulfill({
      json: {
        id: 'synthetic-operator',
        sessionId: 'synthetic-session',
        displayName: 'Synthetic operator',
        role: reader ? 'reader' : 'owner',
        expiresAt: '2099-01-01T00:00:00Z'
      }
    })
  );
  await page.route(
    /\/api\/admin\/publication-automation(?:\?|$)/,
    async (route) => {
      if (route.request().method() === 'GET') {
        failures.reads++;
        const id = new URL(route.request().url()).searchParams.get(
          'deliveryId'
        );
        return route.fulfill(
          failures.read
            ? { status: 503, json: {} }
            : {
                json: {
                  ...state,
                  deliveries: state.deliveries.filter(
                    (delivery) => !id || delivery.id === id
                  )
                }
              }
        );
      }
      const command = route
        .request()
        .postDataJSON() as PublicationAutomationCommand;
      commands.push(command);
      if (failures.expire) return route.fulfill({ status: 401, json: {} });
      if (failures.dropBeforeWrite) return route.abort('failed');
      if (failures.write)
        return route.fulfill({
          status: 409,
          json: { code: 'SETTINGS_CONFLICT' }
        });
      if (command.action === 'settings') {
        if (!command.expectedSettings)
          return route.fulfill({
            status: 428,
            json: { code: 'SETTINGS_PRECONDITION_REQUIRED' }
          });
        const feed = feeds.find((feed) => feed.id === command.settings.id)!;
        if (
          !samePublicationFeedSettings(feed, command.settings) &&
          !samePublicationFeedSettings(feed, command.expectedSettings)
        )
          return route.fulfill({
            status: 409,
            json: { code: 'SETTINGS_CONFLICT' }
          });
        Object.assign(
          feeds.find((feed) => feed.id === command.settings.id)!,
          command.settings
        );
      }
      if (failures.failConfirm) failures.read = true;
      if (failures.loseResponse) return route.abort('failed');
      return route.fulfill({ json: {} });
    }
  );
  await page.route('**/api/admin/publication-automation/media*', (route) =>
    route.fulfill({ json: [] })
  );
  if (reader)
    await page.addInitScript(() =>
      sessionStorage.setItem(
        'openg7-admin-session-token',
        'openg7-admin-session.cookie'
      )
    );
  return { ...fixture, state, commands, failures };
}

const configurationNode = (page: Page, id: string) =>
  page.locator(`[data-og7="engine-configuration-node"][data-og7-id="${id}"]`);

async function openRadialConfiguration(page: Page, section = 'rules') {
  await page.goto(path);
  await page
    .locator('[data-og7="engine-feed"][data-og7-id="openg7:facebook"]')
    .click();
  await configurationNode(page, section).click();
  return page
    .getByRole('dialog')
    .filter({ has: page.locator('[data-og7="destination-settings"]') });
}

for (const [locale, width] of [
  ['fr-CA', 1920],
  ['fr-CA', 768],
  ['en', 1280],
  ['en', 390]
] as const) {
  test(`radial configuration saves shared settings and restores focus in ${locale} at ${width}`, async ({
    page
  }) => {
    const { commands, state, reads } = await destinationFixture(page);
    await page.addInitScript(
      (value) => localStorage.setItem('openg7.language', value),
      locale
    );
    await page.setViewportSize({ width, height: 1080 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const dialog = await openRadialConfiguration(page);
    await expect(dialog).toContainText('Facebook · OPENG7');
    expect(commands).toEqual([]);
    await expect(dialog.locator('input[type="password"]')).toHaveCount(0);
    const capacity = dialog.locator('[formControlName="capacity"]');
    await expect(capacity).toHaveValue('3');
    await capacity.fill('4');
    await page.screenshot({
      path: test.info().outputPath('radial-configuration-dialog.png'),
      fullPage: true
    });
    expect(
      (
        await new AxeBuilder({ page })
          .include('[data-og7="admin-drawer"]')
          .analyze()
      ).violations
    ).toEqual([]);
    const initialReads = reads.length;
    await dialog.locator('[data-og7="destination-save"]').click();
    await expect(dialog).toHaveCount(0);
    await expect(configurationNode(page, 'rules')).toBeFocused();
    await expect(
      page.locator('[data-og7="engine-configuration-result"]')
    ).not.toBeEmpty();
    expect(reads.length).toBeGreaterThan(initialReads);
    expect(commands).toEqual([
      expect.objectContaining({
        action: 'settings',
        expectedSettings: expect.objectContaining({
          capacity: 3,
          paused: true
        }),
        settings: expect.objectContaining({ capacity: 4, paused: true })
      })
    ]);
    expect(state.feeds[0].capacity).toBe(4);
    await expect(page).toHaveURL(/engine-room\?feedId=openg7/);
    await expect(
      page.locator('[data-og7="engine-configuration-ring"]')
    ).toHaveCount(1);
    const turbine = await page
      .locator('[data-og7="engine-feed"][data-og7-id="openg7:facebook"]')
      .boundingBox();
    expect(turbine).not.toBeNull();
    const nodes = page.locator('[data-og7="engine-configuration-node"]');
    for (const node of await nodes.all()) {
      const box = (await node.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(48);
      expect(box.height).toBeGreaterThanOrEqual(48);
      expect(
        box.x + box.width <= turbine!.x ||
          turbine!.x + turbine!.width <= box.x ||
          box.y + box.height <= turbine!.y ||
          turbine!.y + turbine!.height <= box.y
      ).toBe(true);
    }
    await configurationNode(page, 'rules').press('Enter');
    await expect(dialog.locator('[formControlName="capacity"]')).toHaveValue(
      '4'
    );
    await page.keyboard.press('Escape');
    await expect(configurationNode(page, 'rules')).toBeFocused();
    await page.screenshot({
      path: test.info().outputPath('radial-configuration.png'),
      fullPage: true
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1
      )
    ).toBe(true);
  });
}

test('radial configuration keeps a rejected draft and requires review of conflicting settings', async ({
  page
}) => {
  const { commands, failures } = await destinationFixture(page);
  const dialog = await openRadialConfiguration(page);
  const capacity = dialog.locator('[formControlName="capacity"]');
  await capacity.fill('11');
  await expect(dialog.locator('[data-og7="destination-save"]')).toBeDisabled();
  await capacity.fill('4');
  failures.write = true;
  await dialog.locator('[data-og7="destination-save"]').click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await expect(capacity).toHaveValue('4');
  await expect(dialog.locator('[data-og7="destination-save"]')).toBeDisabled();
  await page.keyboard.press('Escape');
  const confirmation = page
    .getByRole('dialog')
    .filter({ hasNot: page.locator('[data-og7="destination-settings"]') });
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole('button').first().click();
  await expect(capacity).toHaveValue('4');
  await page.keyboard.press('Escape');
  await confirmation.getByRole('button').last().click();
  await expect(dialog).toHaveCount(0);
  await expect(configurationNode(page, 'rules')).toBeFocused();
  expect(commands).toHaveLength(1);
});

test('radial uncertain writes stay open until reconciliation without duplicate settings commands', async ({
  page
}) => {
  const { commands, failures } = await destinationFixture(page);
  const dialog = await openRadialConfiguration(page);
  await dialog.locator('[formControlName="capacity"]').fill('4');
  failures.failConfirm = true;
  failures.loseResponse = true;
  await dialog.locator('[data-og7="destination-save"]').click();
  await expect(
    dialog.locator('[data-og7="destination-reconcile"]')
  ).toBeVisible();
  await expect(dialog.locator('[data-og7="destination-save"]')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  failures.read = false;
  await dialog.locator('[data-og7="destination-reconcile"]').click();
  await expect(dialog).toHaveCount(0);
  await expect(configurationNode(page, 'rules')).toBeFocused();
  expect(commands).toHaveLength(1);
  await expect(
    page.locator('[data-og7="engine-configuration-result"]')
  ).toContainText('observ');
});

test('radial connection and pause are separate explicit commands with native confirmation', async ({
  page
}) => {
  const { commands } = await destinationFixture(page);
  const dialog = await openRadialConfiguration(page, 'access');
  expect(commands).toEqual([]);
  await expect(dialog.locator('[data-og7="destination-save"]')).toHaveCount(0);
  await expect(dialog).toContainText('OAuth');
  await dialog.locator('[data-og7="destination-check"]').click();
  await expect(dialog.locator('[data-og7="destination-check"]')).toBeEnabled();
  expect(commands.map((command) => command.action)).toEqual(['check']);
  await page.keyboard.press('Escape');
  await expect(configurationNode(page, 'access')).toBeFocused();
  await configurationNode(page, 'activation').click();
  await dialog.locator('[data-og7="destination-pause"]').click();
  const confirmation = page
    .getByRole('dialog')
    .filter({ hasNot: page.locator('[data-og7="destination-settings"]') });
  await expect(confirmation).toBeVisible();
  expect(commands).toHaveLength(1);
  await confirmation.getByRole('button').last().click();
  await expect(dialog).toHaveCount(0);
  await expect(configurationNode(page, 'activation')).toBeFocused();
  expect(commands).toEqual([
    expect.objectContaining({ action: 'check' }),
    expect.objectContaining({
      action: 'settings',
      settings: expect.objectContaining({ paused: false })
    })
  ]);
});

test('radial reader sees settings without mutations and disabled destinations cannot be checked or resumed', async ({
  page
}) => {
  const { commands, state } = await destinationFixture(page, true);
  state.feeds[0].mode = 'disabled';
  const dialog = await openRadialConfiguration(page);
  await expect(dialog.locator('[formControlName="capacity"]')).toBeDisabled();
  await expect(dialog.locator('[data-og7="destination-save"]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await configurationNode(page, 'access').click();
  await expect(dialog.locator('[data-og7="destination-check"]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await configurationNode(page, 'activation').click();
  await expect(dialog.locator('[data-og7="destination-pause"]')).toHaveCount(0);
  expect(commands).toEqual([]);
});

test('radial expired sessions remove the contextual editor without reporting success', async ({
  page
}) => {
  const { failures } = await destinationFixture(page);
  const dialog = await openRadialConfiguration(page);
  await dialog.locator('[formControlName="capacity"]').fill('4');
  failures.expire = true;
  await dialog.locator('[data-og7="destination-save"]').click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.locator('[data-og7="engine-configuration-result"]')
  ).toHaveCount(0);
  await expect(page.locator('[data-og7="engine-feed"]')).toHaveCount(0);
});

test('radial browser history protects a draft before changing the selected turbine', async ({
  page
}) => {
  const { commands } = await destinationFixture(page);
  await page.goto(path + '?feedId=openg20:linkedin');
  await page.evaluate(() => {
    history.pushState(
      history.state,
      '',
      location.pathname + '?feedId=openg7:facebook'
    );
    dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
  });
  await configurationNode(page, 'rules').click();
  const dialog = page
    .getByRole('dialog')
    .filter({ has: page.locator('[data-og7="destination-settings"]') });
  const capacity = dialog.locator('[formControlName="capacity"]');
  await capacity.fill('4');
  await page.evaluate(() => history.back());
  const confirmation = page
    .getByRole('dialog')
    .filter({ hasNot: page.locator('[data-og7="destination-settings"]') });
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole('button').first().click();
  await expect(capacity).toHaveValue('4');
  expect(commands).toEqual([]);
});

test('radial pending saves block repeated submissions and a disabled provider stays explicit', async ({
  page
}) => {
  const { commands, state } = await destinationFixture(page);
  state.feeds[0].mode = 'disabled';
  const dialog = await openRadialConfiguration(page, 'access');
  await expect(dialog.locator('[data-og7="destination-check"]')).toBeDisabled();
  await page.keyboard.press('Escape');
  await configurationNode(page, 'activation').click();
  await expect(dialog.locator('[data-og7="destination-pause"]')).toBeDisabled();
  await page.keyboard.press('Escape');
  await configurationNode(page, 'rules').click();
  await dialog.locator('[formControlName="capacity"]').fill('4');
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let posts = 0;
  await page.route(
    /\/api\/admin\/publication-automation(?:\?|$)/,
    async (route) => {
      if (route.request().method() === 'POST') {
        posts++;
        await gate;
      }
      await route.fallback();
    }
  );
  await dialog.locator('[data-og7="destination-save"]').click();
  await expect(dialog.locator('[data-og7="destination-save"]')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  expect(posts).toBe(1);
  release();
  await expect(dialog).toHaveCount(0);
  expect(commands).toHaveLength(1);
});

test('radial confirmed settings do not imply successful supervision when its reread fails', async ({
  page
}) => {
  const { commands, options } = await destinationFixture(page);
  const dialog = await openRadialConfiguration(page);
  await dialog.locator('[formControlName="capacity"]').fill('4');
  options.fail = true;
  await dialog.locator('[data-og7="destination-save"]').click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.locator('[data-og7="engine-configuration-result"]')
  ).toContainText('Enregistré');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.locator('[data-og7="engine-feed"]')).toHaveCount(0);
  expect(commands).toHaveLength(1);
});

test('radial session expiration during the supervision reread permits sign-in navigation', async ({
  page
}) => {
  await destinationFixture(page);
  const dialog = await openRadialConfiguration(page);
  await dialog.locator('[formControlName="capacity"]').fill('4');
  await page.route(/\/api\/admin\/engine-room(?:\?|$)/, (route) =>
    route.fulfill({ status: 401, json: {} })
  );
  await dialog.locator('[data-og7="destination-save"]').click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/\/admin\/login/);
  await expect(page.locator('[data-og7="engine-feed"]')).toHaveCount(0);
});

test('radial connection states distinguish missing credentials, provider errors and disabled mode', async ({
  page
}) => {
  const { commands, state } = await destinationFixture(page);
  const feed = state.feeds[0];
  feed.mode = 'live';
  feed.configured = false;
  await page.goto(path + '?feedId=openg7:facebook');
  await expect(configurationNode(page, 'access')).toContainText(
    'Incomplète ou indisponible'
  );
  await expect(configurationNode(page, 'access')).toHaveAttribute(
    'data-tone',
    'error'
  );
  feed.configured = true;
  feed.connection = 'error';
  await page.locator('[data-og7="engine-room-refresh"]').click();
  await expect(configurationNode(page, 'access')).toContainText('erreur');
  feed.mode = 'disabled';
  await page.locator('[data-og7="engine-room-refresh"]').click();
  await expect(configurationNode(page, 'activation')).toContainText(
    'Désactivé'
  );
  expect(commands).toEqual([]);
});

test.describe('radial touch interaction', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('a destination can be configured by tapping without hover', async ({
    page
  }) => {
    const { commands } = await destinationFixture(page);
    await page.goto(path);
    await page
      .locator('[data-og7="engine-feed"][data-og7-id="openg7:facebook"]')
      .tap();
    await configurationNode(page, 'rules').tap();
    const dialog = page
      .getByRole('dialog')
      .filter({ has: page.locator('[data-og7="destination-settings"]') });
    await dialog.locator('[formControlName="capacity"]').fill('4');
    await dialog.locator('[data-og7="destination-save"]').tap();
    await expect(dialog).toHaveCount(0);
    await configurationNode(page, 'access').tap();
    await expect(
      dialog.locator('[data-og7="destination-check"]')
    ).toBeVisible();
    expect(commands).toHaveLength(1);
    expect(commands[0].action).toBe('settings');
  });

  test('preflight diagnostics support tapping and a read-only refresh', async ({
    page
  }) => {
    const { writes } = await engineRoomFixture(page);
    await page.goto(path + '?engine=preflight');
    await configurationNode(page, 'relay').tap();
    await page.locator('[data-og7="preflight-reread"]').tap();
    const dialog = page.getByRole('dialog').filter({
      has: page.locator('[data-og7="engine-preflight-diagnostics"]')
    });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Fermer la configuration' }).tap();
    await expect(dialog).toHaveCount(0);
    expect(writes).toEqual([]);
  });
});

for (const locale of ['fr-CA', 'en']) {
  for (const id of [
    'openg7:facebook',
    'openg7:linkedin',
    'openg20:facebook',
    'openg20:linkedin'
  ]) {
    test(`destination navigation retains ${id} in ${locale}`, async ({
      page
    }) => {
      const { commands } = await destinationFixture(page);
      await page.addInitScript(
        (value) => localStorage.setItem('openg7.language', value),
        locale
      );
      await page.setViewportSize({
        width: locale === 'en' ? 390 : 1536,
        height: 1000
      });
      await page.goto(path);
      const module = page.locator(
        `[data-og7="engine-feed"][data-og7-id="${id}"]`
      );
      await module.click();
      await page.locator('[data-og7="engine-settings-link"]').click();
      const root = page.locator('[data-og7="destination-settings"]');
      const name = `${id.endsWith('facebook') ? 'Facebook' : 'LinkedIn'} · ${id.split(':')[0].toUpperCase()}`;
      await expect(root.getByRole('heading', { level: 1 })).toHaveText(name);
      await page.goBack();
      await expect(module).toHaveAttribute('aria-pressed', 'true');
      await page.locator('[data-og7="engine-settings-link"]').click();
      await page.reload();
      await expect(root.getByRole('heading', { level: 1 })).toHaveText(name);
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-og7="destination-settings"]')
            .analyze()
        ).violations
      ).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1
        )
      ).toBe(true);
      if (id === 'openg20:facebook')
        await page.screenshot({
          path: test.info().outputPath('destination-settings.png'),
          fullPage: true
        });
      await root.locator('footer a').click();
      await expect(module).toHaveAttribute('aria-pressed', 'true');
      expect(commands).toEqual([]);
    });
  }
}

test('destination settings preserve drafts after failure and separate check, save and resume', async ({
  page
}) => {
  const { commands, failures } = await destinationFixture(page);
  await page.goto(
    '/admin/fundraiser/publications/destinations/openg7:facebook'
  );
  const capacity = page.locator('[formControlName="capacity"]');
  await expect(capacity).toHaveValue('3');
  await capacity.fill('4');
  await page.locator('[data-og7="destination-check"]').click();
  await expect(capacity).toHaveValue('4');
  expect(commands.map((command) => command.action)).toEqual(['check']);
  failures.write = true;
  await page.locator('[data-og7="destination-save"]').click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(capacity).toHaveValue('4');
  await expect(page.locator('[data-og7="destination-save"]')).toBeDisabled();
  await page.locator('[data-og7="destination-reload-settings"]').click();
  await page.getByRole('dialog').getByRole('button').last().click();
  await expect(capacity).toHaveValue('3');
  failures.write = false;
  await capacity.fill('4');
  await page.locator('[data-og7="destination-save"]').click();
  await expect(page.locator('[data-og7="destination-save"]')).toBeDisabled();
  expect(commands.map((command) => command.action)).toEqual([
    'check',
    'settings',
    'settings'
  ]);
  const saved = commands.at(-1);
  expect(saved).toEqual({
    action: 'settings',
    expectedSettings: expect.objectContaining({ capacity: 3, paused: true }),
    settings: expect.objectContaining({
      id: 'openg7:facebook',
      capacity: 4,
      paused: true
    })
  });
  await page.locator('[data-og7="destination-pause"]').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button').last().click();
  await expect(page.locator('[data-og7="destination-pause"]')).toContainText(
    'pause'
  );
  expect(commands.at(-1)).toEqual({
    action: 'settings',
    expectedSettings: expect.objectContaining({ capacity: 4, paused: true }),
    settings: expect.objectContaining({ paused: false })
  });
});

test('destination conflict retains entries and the original reference after another administrator changes settings', async ({
  page
}) => {
  const { state, commands } = await destinationFixture(page);
  await page.setViewportSize({ width: 390, height: 1000 });
  await page.goto(
    '/admin/fundraiser/publications/destinations/openg7:facebook'
  );
  const capacity = page.locator('[formControlName="capacity"]');
  await capacity.fill('4');
  state.feeds[0].capacity = 6;
  await page.locator('[data-og7="destination-save"]').click();
  await expect(page.getByRole('alert')).toContainText(
    'Les réglages ont changé'
  );
  await expect(capacity).toHaveValue('4');
  expect(state.feeds[0].capacity).toBe(6);
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-og7="destination-settings"]')
        .analyze()
    ).violations
  ).toEqual([]);
  await page.screenshot({
    path: test.info().outputPath('destination-conflict.png'),
    fullPage: true
  });
  await expect(page.locator('[data-og7="destination-save"]')).toBeDisabled();
  expect(commands[0]).toMatchObject({
    action: 'settings',
    expectedSettings: { capacity: 3 },
    settings: { capacity: 4 }
  });
  await page.locator('[data-og7="destination-reload-settings"]').click();
  await page.getByRole('dialog').getByRole('button').last().click();
  await expect(capacity).toHaveValue('6');
  await capacity.fill('7');
  await page.locator('[data-og7="destination-save"]').click();
  await expect(page.locator('[data-og7="destination-save"]')).toBeDisabled();
  expect(commands[1]).toMatchObject({
    expectedSettings: { capacity: 6 },
    settings: { capacity: 7 }
  });
});

test('destination lost responses are reconciled without replaying an already observed save', async ({
  page
}) => {
  const { failures, commands } = await destinationFixture(page);
  await page.goto(
    '/admin/fundraiser/publications/destinations/openg7:facebook'
  );
  await page.locator('[formControlName="capacity"]').fill('4');
  failures.loseResponse = true;
  await page.locator('[data-og7="destination-save"]').click();
  await expect(
    page.locator('[data-og7="destination-settings"] > p[role="status"]')
  ).toContainText('retrouvés côté serveur');
  await expect(page.locator('[data-og7="destination-reconcile"]')).toHaveCount(
    0
  );
  expect(commands).toHaveLength(1);
});

test('destination unconfirmed saves freeze the exact request until an explicit reread', async ({
  page
}) => {
  const { failures, commands } = await destinationFixture(page);
  await page.goto(
    '/admin/fundraiser/publications/destinations/openg7:facebook'
  );
  const capacity = page.locator('[formControlName="capacity"]');
  await capacity.fill('4');
  failures.failConfirm = true;
  await page.locator('[data-og7="destination-save"]').click();
  await expect(page.getByRole('alert')).toContainText('n’est pas confirmé');
  await expect(capacity).toHaveValue('4');
  await expect(capacity).toBeDisabled();
  await expect(page.locator('[data-og7="destination-retry"]')).toHaveCount(0);
  failures.read = false;
  await page.locator('[data-og7="destination-reconcile"]').click();
  await expect(
    page.locator('[data-og7="destination-settings"] > p[role="status"]')
  ).toContainText('retrouvés côté serveur');
  await expect(capacity).toBeEnabled();
  expect(commands).toHaveLength(1);
});

test('destination retry reuses the same conditional request after a baseline reread', async ({
  page
}) => {
  const { failures, commands } = await destinationFixture(page);
  await page.goto(
    '/admin/fundraiser/publications/destinations/openg7:facebook'
  );
  await page.locator('[formControlName="capacity"]').fill('4');
  failures.dropBeforeWrite = true;
  await page.locator('[data-og7="destination-save"]').click();
  await expect(page.locator('[data-og7="destination-retry"]')).toBeEnabled();
  await expect(page.locator('[data-og7="destination-save"]')).toBeDisabled();
  failures.dropBeforeWrite = false;
  await page.locator('[data-og7="destination-retry"]').click();
  await expect(page.locator('[data-og7="destination-retry"]')).toHaveCount(0);
  expect(commands).toHaveLength(2);
  expect(commands[1]).toEqual(commands[0]);
});

test('destination session expiration clears pending state without a success notice', async ({
  page
}) => {
  const { failures, commands } = await destinationFixture(page);
  await page.goto(
    '/admin/fundraiser/publications/destinations/openg7:facebook'
  );
  await page.locator('[formControlName="capacity"]').fill('4');
  failures.expire = true;
  await page.locator('[data-og7="destination-save"]').click();
  await expect(page.locator('[data-og7="destination-save"]')).toHaveCount(0);
  await expect(page.locator('[data-og7="destination-reconcile"]')).toHaveCount(
    0
  );
  await expect(page).toHaveURL(/\/admin\/login\?/);
  expect(new URL(page.url()).searchParams.get('returnUrl')).toBe(
    '/admin/fundraiser/publications/destinations/openg7:facebook'
  );
  await expect(
    page.getByRole('status').filter({ hasText: /session a expiré|révoquée/ })
  ).toBeVisible();
  await expect(
    page.getByRole('status').filter({ hasText: 'Enregistré' })
  ).toHaveCount(0);
  expect(commands).toHaveLength(1);
});

test('destination settings reject invalid input and protect unsaved departure', async ({
  page
}) => {
  await destinationFixture(page);
  await page.goto(
    '/admin/fundraiser/publications/destinations/openg7:facebook?sponsorshipId=synthetic&decisionId=synthetic-decision'
  );
  const capacity = page.locator('[formControlName="capacity"]');
  await capacity.fill('11');
  await expect(page.locator('[data-og7="destination-save"]')).toBeDisabled();
  await page.locator('[data-og7="destination-settings"] footer a').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button').first().click();
  await expect(capacity).toHaveValue('11');
  await page
    .locator('[data-og7="destination-settings"] footer button')
    .first()
    .click();
  await expect(capacity).toHaveValue('3');
  await page.locator('[data-og7="destination-settings"] footer a').click();
  await expect(page).toHaveURL(
    /sponsorshipId=synthetic.*decisionId=synthetic-decision.*feedId=openg7/
  );
});

test('destination settings show unknown observations and a reader cannot mutate', async ({
  page
}) => {
  const { commands } = await destinationFixture(page, true);
  await page.goto(
    '/admin/fundraiser/publications/destinations/openg7:facebook'
  );
  await expect(page.locator('[formControlName="capacity"]')).toBeDisabled();
  await expect(page.locator('[data-og7="destination-check"]')).toHaveCount(0);
  await expect(page.locator('[data-og7="destination-save"]')).toHaveCount(0);
  await expect(page.locator('[data-og7="destination-settings"]')).toContainText(
    'Non disponible'
  );
  expect(commands).toEqual([]);
});

test('destination missing and failed reads do not invent a state', async ({
  page
}) => {
  const { failures, commands } = await destinationFixture(page);
  await page.goto('/admin/fundraiser/publications/destinations/invalid');
  await expect(
    page.getByRole('heading', { name: 'Destination introuvable' })
  ).toBeVisible();
  failures.read = true;
  await page.goto(
    '/admin/fundraiser/publications/destinations/openg7:facebook'
  );
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.locator('[data-og7="destination-save"]')).toHaveCount(0);
  expect(commands).toEqual([]);
});

test('destination execution and diagnostic links reuse filtered publishing operations', async ({
  page
}) => {
  const { commands } = await destinationFixture(page);
  await page.goto(
    '/admin/fundraiser/publications/destinations/openg7:facebook'
  );
  const root = page.locator('[data-og7="destination-settings"]');
  await root
    .getByRole('button', { name: 'File et exécutions', exact: true })
    .click();
  await root
    .getByRole('link', { name: 'Ouvrir les opérations de cette destination' })
    .click();
  await expect(page.locator('h1')).toHaveText('Opérations de publication');
  await expect(page.locator('.delivery-controls select')).toHaveValue(
    'openg7:facebook'
  );
  await expect(page.locator('.job')).toHaveCount(1);
  const link = page.locator(
    '[data-og7="publication-destination-link"][data-og7-id="openg7:facebook"]'
  );
  await link.click();
  await root
    .getByRole('button', { name: 'Journal et diagnostics', exact: true })
    .click();
  await root
    .getByRole('link', { name: 'Voir les exceptions de cette destination' })
    .click();
  await expect(page.locator('.delivery-controls select')).toHaveValue(
    'openg7:facebook'
  );
  await expect(page.locator('.job')).toHaveCount(0);
  expect(commands).toEqual([]);
});

for (const locale of ['fr-CA', 'en']) {
  test(`destination operational return preserves its tab and supervision context in ${locale}`, async ({
    page
  }) => {
    const { commands, state } = await destinationFixture(page);
    const originalDeliveryId = '44444444-4444-4444-8444-444444444444';
    state.deliveries[0] = {
      ...state.deliveries[0],
      kind: 'news',
      sponsors: []
    };
    await page.addInitScript(
      (value) => localStorage.setItem('openg7.language', value),
      locale
    );
    await page.setViewportSize({
      width: locale === 'en' ? 390 : 1536,
      height: 1000
    });
    await page.goto(
      `/admin/fundraiser/publications/destinations/openg7:facebook?tab=executions&sponsorshipId=${engineSponsorId}&deliveryId=${originalDeliveryId}&decisionId=synthetic-decision`
    );
    const root = page.locator('[data-og7="destination-settings"]');
    await expect(
      root.locator('[data-og7="destination-executions"] li')
    ).toHaveCount(1);
    await root.locator('[data-og7="destination-executions"] a').click();
    const dialog = page.getByRole('dialog', {
      name: locale === 'en' ? 'Final publication' : 'Publication finale'
    });
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    const back = page.locator('[data-og7="publication-destination-return"] a');
    await expect(back).toBeVisible();
    await back.click();
    await expect(root.locator('[aria-current="page"]')).toHaveText(
      locale === 'en' ? 'Queue and executions' : 'File et exécutions'
    );
    await expect(root.locator('footer a')).toHaveAttribute(
      'href',
      new RegExp(
        `sponsorshipId=${engineSponsorId}.*deliveryId=${originalDeliveryId}.*decisionId=synthetic-decision`
      )
    );
    await page.reload();
    await expect(
      root.locator('[data-og7="destination-executions"]')
    ).toBeVisible();
    const motor = await root.locator('openg7-engine-motor').boundingBox();
    expect(motor!.width).toBeGreaterThanOrEqual(64);
    expect(motor!.height).toBeGreaterThanOrEqual(64);
    await page.screenshot({
      path: test.info().outputPath('destination-executions.png'),
      fullPage: true
    });
    expect(
      (
        await new AxeBuilder({ page })
          .include('[data-og7="destination-settings"]')
          .analyze()
      ).violations
    ).toEqual([]);
    expect(commands).toEqual([]);
  });
}

test('destination diagnostics require exact delivery correlation and preserve global limits', async ({
  page
}) => {
  const { state, commands } = await destinationFixture(page, true);
  await page.setViewportSize({ width: 390, height: 1000 });
  const otherId = '33333333-3333-4333-8333-333333333333';
  state.deliveries.push({
    ...state.deliveries[0],
    id: otherId,
    feedId: 'openg20:linkedin'
  });
  state.reliability = {
    ...reliabilityFixture(),
    incidents: [
      {
        code: 'ACCOUNT_RESULT_UNCERTAIN',
        subjectType: 'delivery',
        subjectId: engineDeliveryId,
        deliveryId: engineDeliveryId
      },
      {
        code: 'ACCOUNT_RESULT_UNCERTAIN',
        subjectType: 'delivery',
        subjectId: otherId,
        deliveryId: otherId
      },
      {
        code: 'ACCOUNT_LEASE_MISMATCH',
        subjectType: 'delivery',
        subjectId: 'synthetic-missing',
        deliveryId: 'synthetic-missing'
      },
      {
        code: 'SLOT_CAPACITY_EXCEEDED',
        subjectType: 'slot',
        subjectId: 'synthetic-global'
      }
    ]
  };
  await page.goto(
    '/admin/fundraiser/publications/destinations/openg7:facebook?tab=diagnostics'
  );
  const incidents = page.locator('[data-og7="destination-incidents"]');
  await expect(incidents.locator('li')).toHaveCount(1);
  await expect(incidents.locator('li')).toHaveAttribute(
    'data-og7-id',
    'ACCOUNT_RESULT_UNCERTAIN:' + engineDeliveryId
  );
  await expect(page.locator('[data-og7="destination-settings"]')).toContainText(
    'cette liste n’est pas exhaustive'
  );
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-og7="destination-settings"]')
        .analyze()
    ).violations
  ).toEqual([]);
  await page.screenshot({
    path: test.info().outputPath('destination-diagnostics.png'),
    fullPage: true
  });
  await incidents.getByRole('link').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('[data-og7="publication-destination-return"] a').click();
  await expect(incidents).toBeVisible();
  state.reliability = undefined;
  await page.locator('[data-og7="destination-refresh"]').click();
  await expect(incidents).toHaveCount(0);
  await expect(page.locator('[data-og7="destination-settings"]')).toContainText(
    'Le diagnostic de fiabilité n’est pas disponible'
  );
  expect(commands).toEqual([]);
});

test('destination observation age and refresh never overwrite a draft or imply a provider check', async ({
  page
}) => {
  await page.clock.install();
  const { failures, commands, state } = await destinationFixture(page);
  await page.goto(
    '/admin/fundraiser/publications/destinations/openg7:facebook'
  );
  const observation = page.locator('[data-og7="destination-observation"]');
  await expect(observation).toContainText('Données relues à');
  await page.clock.fastForward(210000);
  await expect(observation).toContainText('Observation ancienne');
  const capacity = page.locator('[formControlName="capacity"]');
  await capacity.fill('4');
  await expect(page.locator('[data-og7="destination-refresh"]')).toBeDisabled();
  expect(failures.reads).toBe(1);
  await page
    .locator('[data-og7="destination-settings"] footer button')
    .first()
    .click();
  state.feeds[0].connection = 'ready';
  await page.locator('[data-og7="destination-refresh"]').click();
  await expect(observation).not.toContainText('Observation ancienne');
  expect(state.feeds[0].checkedAt).toBeNull();
  failures.read = true;
  await page.locator('[data-og7="destination-refresh"]').click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(observation).toContainText('Aucune relecture confirmée');
  await expect(page.locator('[data-og7="destination-executions"]')).toHaveCount(
    0
  );
  expect(commands).toEqual([]);
});

test('a failed confirming reread does not advertise a fresh destination or successful check', async ({
  page
}) => {
  await page.clock.install();
  const { failures, commands } = await destinationFixture(page);
  await page.goto(
    '/admin/fundraiser/publications/destinations/openg7:facebook'
  );
  const observation = page.locator('[data-og7="destination-observation"]');
  await expect(observation).toContainText('Données relues à');
  const previous = await observation.textContent();
  await page.clock.fastForward(60000);
  failures.read = true;
  await page.locator('[data-og7="destination-check"]').click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(observation).toHaveText(previous!);
  await expect(
    page.locator('[data-og7="destination-settings"] > p[role="status"]')
  ).toHaveText('');
  expect(commands.map((command) => command.action)).toEqual(['check']);
});

test('legacy destination settings redirect safely and invalid return identities do not create links', async ({
  page
}) => {
  const { commands } = await destinationFixture(page);
  await page.goto(
    '/admin/fundraiser/publications/automation?settings=feeds&feedId=openg7:facebook&decisionId=synthetic'
  );
  await expect(page).toHaveURL(
    /\/destinations\/openg7:facebook\?decisionId=synthetic$/
  );
  await expect(page.locator('h1')).toHaveText('Facebook · OPENG7');
  await page.goto(
    '/admin/fundraiser/publications/automation?returnFeedId=https://example.invalid&returnTab=invalid'
  );
  await expect(
    page.locator('[data-og7="publication-destination-link"]')
  ).toHaveCount(4);
  await expect(
    page.locator('[data-og7="publication-destination-return"]')
  ).toHaveCount(0);
  expect(commands).toEqual([]);
});

for (const language of ['fr-CA', 'en'])
  test(`engine exception priorities preserve human and platform reasons in ${language}`, async ({
    page
  }) => {
    const { options, writes } = await engineRoomFixture(page);
    options.snapshot = {
      ...options.snapshot,
      workQueue: operationalQueueFixture()
    };
    await page.addInitScript(
      (locale) => localStorage.setItem('openg7.language', locale),
      language
    );
    await page.setViewportSize({ width: 390, height: 1000 });
    await page.goto(path);
    const panel = page.locator('[data-og7="engine-queue-panel"]');
    await expect(panel).not.toHaveAttribute('open', '');
    await page.locator('[data-og7="engine-queue-toggle"]').click();
    const queue = page.locator('[data-og7="operational-queue"]');
    await expect(
      queue.locator('[data-og7="operational-human-count"]')
    ).toHaveText('1');
    await expect(
      queue.locator('[data-og7="operational-platform-count"]')
    ).toHaveText('1');
    await expect(
      queue.locator('[data-og7="operational-intervention"]')
    ).toHaveCount(1);
    await expect(
      queue.locator('[data-og7="operational-platform-item"]')
    ).toHaveCount(1);
    await expect(
      queue.locator('[data-og7="operational-intervention"]')
    ).toContainText(language === 'en' ? 'uncertain' : 'incertain');
    await expect(
      queue.locator('[data-og7="operational-platform-item"]')
    ).toContainText(language === 'en' ? 'scheduled' : 'programmée');
    await expect(
      queue.locator('[data-og7="operational-intervention"] a').last()
    ).toHaveAttribute(
      'href',
      '/admin/fundraiser/attention?itemId=synthetic-human-exception'
    );
    expect(
      (
        await new AxeBuilder({ page })
          .include('[data-og7="operational-queue"]')
          .analyze()
      ).violations
    ).toEqual([]);
    const rail = page.locator('[data-og7="queue-carousel"]');
    await page.locator('[data-og7="queue-next"]').click();
    await expect
      .poll(() => rail.evaluate((el) => el.scrollLeft))
      .toBeGreaterThan(0);
    await page.locator('[data-og7="queue-previous"]').click();
    await expect
      .poll(() =>
        rail.evaluate((el) => {
          const card = el.querySelector(
            '[data-og7="operational-intervention"]'
          )!;
          const bounds = el.getBoundingClientRect();
          const item = card.getBoundingClientRect();
          return item.left >= bounds.left - 1 && item.right <= bounds.right + 1;
        })
      )
      .toBe(true);
    await page.locator('[data-og7="engine-queue-toggle"]').focus();
    await page.keyboard.press('Enter');
    await expect(queue).not.toBeVisible();
    await page.keyboard.press('Enter');
    await expect(queue).toBeVisible();
    const stats = await page.locator('[data-og7="engine-kpis"]').boundingBox();
    const panelBox = await panel.boundingBox();
    expect(panelBox!.y).toBeGreaterThanOrEqual(stats!.y + stats!.height);
    await page.setViewportSize({ width: 1536, height: 1000 });
    await expect(queue).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1
      )
    ).toBe(true);
    expect(writes).toEqual([]);
  });

for (const language of ['fr-CA', 'en']) {
  for (const width of [390, 1536]) {
    test(`GP1 retains qualified proof, a simulated next passage and native links in ${language} at ${width}`, async ({
      page
    }, info) => {
      const { options, writes } = await engineRoomFixture(page);
      options.snapshot = {
        ...options.snapshot,
        goldenPath: goldenPathObservation()
      };
      await page.addInitScript(
        (locale) => localStorage.setItem('openg7.language', locale),
        language
      );
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(path + '?sponsorshipId=' + engineSponsorId);
      const cycle = page.locator('[data-og7="sponsorship-golden-path"]');
      await expect(cycle.getByRole('heading', { level: 2 })).toHaveText(
        language === 'en'
          ? 'Sponsorship recognition cycle'
          : 'Cycle de reconnaissance de la commandite'
      );
      await expect(cycle).toContainText('SYNTHETIC-GP1');
      await expect(
        cycle.locator('[data-og7="golden-path-service"]')
      ).toHaveCount(2);
      const next = cycle.locator('[data-og7="golden-path-next"]');
      await expect(next).toContainText(
        language === 'en'
          ? 'Platform processing'
          : 'Traitement par la plateforme'
      );
      await expect(next.getByRole('link')).toHaveAttribute(
        'href',
        `/admin/fundraiser/publications/automation?deliveryId=${engineDeliveryId}`
      );
      const services = cycle.locator('[data-og7="golden-path-service"]');
      await services.first().locator('summary').focus();
      await page.keyboard.press('Enter');
      await expect(
        cycle.locator('[data-og7="golden-path-proof"]')
      ).toContainText('2026');
      await services.nth(1).locator('summary').click();
      await expect(services.nth(1)).toContainText('Simulation');
      await expect(services.nth(1)).toContainText(
        language === 'en' ? 'No qualified evidence' : 'Aucune preuve qualifiée'
      );
      await expect(cycle.locator('[data-og7="golden-path-proof"]')).toHaveCount(
        1
      );
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-og7="sponsorship-golden-path"]')
            .analyze()
        ).violations
      ).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1
        )
      ).toBe(true);
      await page.screenshot({
        path: info.outputPath('sponsorship-golden-path.png'),
        fullPage: true
      });
      expect(writes).toEqual([]);
    });
  }
}

test('GP1 source failures, older APIs and partial coverage never become a successful empty cycle', async ({
  page
}) => {
  const { options, writes } = await engineRoomFixture(page);
  options.snapshot = {
    ...options.snapshot,
    goldenPath: goldenPathObservation()
  };
  options.snapshot = {
    ...options.snapshot,
    goldenPath: {
      status: 'available',
      path: { ...options.snapshot.goldenPath!.path!, partial: true }
    }
  };
  await page.goto(path + '?sponsorshipId=' + engineSponsorId);
  await expect(page.locator('[data-og7="golden-path-partial"]')).toBeVisible();
  options.snapshot = {
    ...options.snapshot,
    goldenPath: { status: 'unavailable', path: null }
  };
  await page.locator('[data-og7="engine-room-refresh"]').click();
  await expect(page.locator('[data-og7="golden-path-empty"]')).toContainText(
    'indisponible'
  );
  await expect(page.locator('[data-og7="golden-path-counts"]')).toHaveCount(0);
  options.snapshot = { ...options.snapshot, goldenPath: undefined };
  await page.locator('[data-og7="engine-room-refresh"]').click();
  await expect(page.locator('[data-og7="golden-path-empty"]')).toContainText(
    'Non observé'
  );
  options.fail = true;
  await page.locator('[data-og7="engine-room-refresh"]').click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(
    page.locator('[data-og7="sponsorship-golden-path"]')
  ).toHaveCount(0);
  expect(writes).toEqual([]);
});

test('a collective opens the chosen participant cycle and retains decision return context', async ({
  page
}) => {
  const { options, reads, writes } = await engineRoomFixture(page);
  options.snapshot = {
    ...options.snapshot,
    goldenPath: goldenPathObservation()
  };
  await page.goto(
    path +
      '?deliveryId=' +
      engineDeliveryId +
      '&decisionId=publication:synthetic'
  );
  await expect(
    page.locator('[data-og7="sponsorship-golden-path"]')
  ).toHaveCount(0);
  const participant = page
    .locator('[data-og7="golden-path-participants"] a')
    .first();
  await expect(participant).toContainText('Entreprise synthétique');
  await participant.click();
  await expect(
    page.locator('[data-og7="sponsorship-golden-path"]')
  ).toContainText('SYNTHETIC-GP1');
  expect(reads.at(-1)).toBe('?sponsorshipId=' + engineSponsorId);
  await expect(
    page.locator('[data-og7="engine-room-scope"] a').first()
  ).toHaveAttribute(
    'href',
    '/admin/fundraiser/pilotage?decisionId=publication:synthetic'
  );
  expect(writes).toEqual([]);
});
for (const language of ['fr-CA', 'en'])
  for (const width of [390, 1024, 1536]) {
    test(`engine room distinguishes settings, destinations and relay evidence in ${language} at ${width}`, async ({
      page
    }, info) => {
      const { writes } = await engineRoomFixture(page);
      await page.addInitScript(
        (locale) => localStorage.setItem('openg7.language', locale),
        language
      );
      await page.setViewportSize({ width, height: 1000 });
      const navigation = await page.goto(path);
      expect(navigation?.status()).toBe(200);
      await expect(page.locator('[data-og7="engine-feed"]')).toHaveCount(2);
      const facebook = page.locator(
        '[data-og7="engine-feed"][data-og7-id="openg7:facebook"]'
      );
      const linkedin = page.locator(
        '[data-og7="engine-feed"][data-og7-id="openg7:linkedin"]'
      );
      await expect(facebook).toContainText('Simulation');
      await expect(linkedin).toContainText(
        language === 'fr-CA' ? 'Réel' : 'Live'
      );
      await expect(page.locator('[data-og7="engine-detail"]')).toContainText(
        language === 'fr-CA' ? 'n’est pas mesurée' : 'is not measured'
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1
        )
      ).toBe(true);
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-og7="engine-room"]')
            .analyze()
        ).violations
      ).toEqual([]);
      await page.screenshot({
        path: info.outputPath('engine-room.png'),
        fullPage: true
      });
      const scene = await page
        .locator('[data-og7="engine-scene"]')
        .boundingBox();
      const inspector = page.locator('[data-og7="engine-detail"]');
      const inspectionBox = await inspector.boundingBox();
      if (width >= 768)
        expect(inspectionBox!.x).toBeGreaterThanOrEqual(
          scene!.x + scene!.width
        );
      else
        expect(inspectionBox!.y).toBeGreaterThanOrEqual(
          scene!.y + scene!.height
        );
      await facebook.click();
      await expect(facebook).toHaveAttribute('aria-pressed', 'true');
      await expect(
        page.locator('[data-og7="engine-console-identity"] h2')
      ).toHaveText('Facebook · OPENG7');
      await page.locator('[data-og7="engine-diagnostic-tab"]').click();
      await expect(inspector).toContainText('sandbox-page');
      const settings = new URL(
        (await page
          .locator('[data-og7="engine-settings-link"]')
          .getAttribute('href'))!,
        page.url()
      );
      expect(settings.searchParams.get('feedId')).toBe('openg7:facebook');
      await page
        .locator(
          width === 390
            ? '[data-og7="engine-switch-preflight"]'
            : '[data-og7="engine-preflight"]'
        )
        .click();
      if (width === 390) {
        await expect(
          page.locator('[data-og7="engine-publications"]')
        ).not.toBeVisible();
        await expect(
          page.locator('[data-og7="engine-preflight"]')
        ).toBeVisible();
      }
      await expect(page.locator('[data-og7="engine-detail"]')).toContainText(
        language === 'fr-CA' ? 'Aucun signal exploitable' : 'No usable signal'
      );
      await expect(page.locator('[data-og7="engine-detail"]')).toContainText(
        language === 'fr-CA' ? 'Non vérifiée' : 'Not verified'
      );
      expect(writes).toEqual([]);
    });
  }

test('stale and partial observations remain explicit and do not animate a false running engine', async ({
  page
}) => {
  const { options, writes } = await engineRoomFixture(page);
  options.snapshot = {
    ...options.snapshot,
    observedAt: '2020-01-01T00:00:00Z',
    publications: { ...options.snapshot.publications, partial: true }
  };
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(path);
  await expect(
    page.locator('[data-og7="engine-consultation"] [role="status"]')
  ).toBeVisible();
  const blade = page.locator('[data-og7="motor-rotor"]').first();
  expect(
    await blade.evaluate((element) => getComputedStyle(element).animationName)
  ).toBe('none');
  expect(
    await page
      .locator('openg7-engine-motor')
      .evaluateAll((motors) =>
        motors.every((motor) => motor.getAttribute('data-state') === 'unknown')
      )
  ).toBe(true);
  await page.locator('[data-og7="engine-feed"]').first().click();
  await expect(page.locator('[data-og7="engine-detail"]')).toContainText(
    'Observation ancienne'
  );
  expect(writes).toEqual([]);
});

test('immersive mobile shell keeps global tools and language accessible without hiding the room', async ({
  page
}) => {
  const { writes } = await engineRoomFixture(page);
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(path);
  await expect(page.locator('[data-og7="engine-publications"]')).toBeVisible();
  const tools = page.getByRole('button', { name: 'Outils', exact: true });
  await expect(tools).toHaveAttribute('aria-expanded', 'false');
  await tools.click();
  await expect(tools).toHaveAttribute('aria-expanded', 'true');
  await page
    .getByRole('button', { name: 'Switch administration language to English' })
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Intelligent engine room'
  );
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-og7="admin-layout"]')
        .analyze()
    ).violations
  ).toEqual([]);
  expect(writes).toEqual([]);
});

test('disabled delivery modules and configured local preparation never become confirmed activity', async ({
  page
}) => {
  const { options, writes } = await engineRoomFixture(page);
  options.snapshot = {
    ...options.snapshot,
    publications: {
      ...options.snapshot.publications,
      workerEnabled: false,
      feeds: options.snapshot.publications.feeds.map((feed) => ({
        ...feed,
        mode: 'disabled',
        configured: false,
        accountId: null,
        connection: 'unchecked',
        paused: true
      }))
    },
    preflight: {
      ...options.snapshot.preflight,
      connectorEnabled: false,
      localPreparationEnabled: true
    }
  };
  await page.goto(path);
  await expect(page.locator('[data-og7="engine-publications"]')).toContainText(
    'Configuration à examiner'
  );
  await page.locator('[data-og7="engine-feed"]').first().click();
  await expect(page.locator('[data-og7="engine-detail"]')).toContainText(
    'La diffusion est désactivée pour cette destination.'
  );
  await page.locator('[data-og7="engine-diagnostic-tab"]').click();
  await expect(page.locator('[data-og7="engine-diagnostics"]')).toContainText(
    'Aucun compte configuré'
  );
  await page.locator('[data-og7="engine-preflight"]').click();
  await expect(page.locator('[data-og7="engine-detail"]')).toContainText(
    'Atelier Funding disponible'
  );
  expect(writes).toEqual([]);
});

test('dossier entry preserves scope and exact return without loading unrelated destinations', async ({
  page
}) => {
  const { reads, writes } = await engineRoomFixture(page);
  await page.goto(
    path +
      '?sponsorshipId=' +
      engineSponsorId +
      '&decisionId=publication%3Asynthetic'
  );
  await expect(page.locator('[data-og7="engine-feed"]')).toHaveCount(1);
  expect(reads[0]).toBe('?sponsorshipId=' + engineSponsorId);
  await expect(
    page.locator('[data-og7="engine-room-scope"] a').first()
  ).toHaveAttribute(
    'href',
    '/admin/fundraiser/pilotage?decisionId=publication:synthetic'
  );
  await page.locator('[data-og7="engine-room-scope"] a').last().click();
  await expect(page.locator('[data-og7="engine-feed"]')).toHaveCount(2);
  expect(writes).toEqual([]);
});

test('partial owner failure keeps Preflight visible and a failed refresh clears private observations', async ({
  page
}) => {
  const { options, writes } = await engineRoomFixture(page);
  options.snapshot = {
    ...options.snapshot,
    publications: {
      available: false,
      workerEnabled: null,
      feeds: [],
      deliveries: [],
      partial: false
    }
  };
  await page.goto(path);
  await expect(
    page
      .locator('[data-og7="engine-detail"]')
      .getByRole('status')
      .filter({ hasText: 'Les publications sont indisponibles.' })
  ).toBeVisible();
  await page.locator('[data-og7="engine-preflight"]').click();
  await expect(page.locator('[data-og7="engine-detail"]')).toContainText(
    'Preflight'
  );
  options.fail = true;
  await page.locator('[data-og7="engine-room-refresh"]').click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.locator('[data-og7="engine-detail"]')).toHaveCount(0);
  expect(writes).toEqual([]);
});

test('an old dossier response cannot replace a newer route context', async ({
  page
}) => {
  const { writes } = await engineRoomFixture(page);
  let release!: () => void;
  let entered!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const started = new Promise<void>((resolve) => {
    entered = resolve;
  });
  let first = true;
  await page.route(/\/api\/admin\/engine-room(?:\?|$)/, async (route) => {
    if (!first) return route.fallback();
    first = false;
    entered();
    await gate;
    return route.fulfill({ status: 503, json: {} });
  });
  await page.goto(path + '?sponsorshipId=' + engineSponsorId);
  await started;
  await page.locator('[data-og7="engine-room-scope"] a').last().click();
  await expect(page.locator('[data-og7="engine-feed"]')).toHaveCount(2);
  const late = page.waitForResponse(
    (response) =>
      response.url().includes('/engine-room') && response.status() === 503
  );
  release();
  await late;
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.locator('[data-og7="engine-feed"]')).toHaveCount(2);
  expect(writes).toEqual([]);
});

for (const language of ['fr-CA', 'en']) {
  for (const width of [390, 1536]) {
    test(`floating action console preserves context, keyboard and modal priority in ${language} at ${width}`, async ({
      page
    }, info) => {
      const { options, writes } = await engineRoomFixture(page);
      options.snapshot = {
        ...options.snapshot,
        preflight: { ...options.snapshot.preflight, connectorEnabled: false }
      };
      await page.addInitScript(
        (locale) => localStorage.setItem('openg7.language', locale),
        language
      );
      await page.setViewportSize({ width, height: 1000 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
      const consolePanel = page.locator('[data-og7="engine-action-console"]');
      await expect(consolePanel).toBeVisible();
      await expect(page.locator('[data-og7="engine-guidance"]')).toHaveCount(1);
      await expect(
        page.locator('[data-og7="engine-detail"] [data-og7="engine-guidance"]')
      ).toHaveCount(0);
      await expect(
        page.locator('[data-og7="engine-detail"] [data-og7="engine-evidence"]')
      ).toBeVisible();
      expect(
        await consolePanel.evaluate((el) => getComputedStyle(el).position)
      ).toBe('fixed');
      await expect(
        page.locator('[data-og7="engine-console-identity"]')
      ).toHaveCount(1);
      await expect(
        page.locator(
          '[data-og7="engine-detail"] [data-og7="engine-overview-tab"]'
        )
      ).toHaveCount(0);
      await page.locator('[data-og7="engine-diagnostic-tab"]').click();
      await expect(
        page.locator('[data-og7="engine-diagnostics"]')
      ).toBeVisible();
      await page.locator('[data-og7="engine-overview-tab"]').click();
      await expect(
        page.locator('[data-og7="engine-diagnostics"]')
      ).not.toBeVisible();
      const first = (await consolePanel.boundingBox())!;
      expect(Math.abs(first.x + first.width / 2 - width / 2)).toBeLessThan(2);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      expect(
        Math.abs((await consolePanel.boundingBox())!.y - first.y)
      ).toBeLessThan(2);
      const toggle = page.locator('[data-og7="engine-console-toggle"]');
      await toggle.focus();
      await page.keyboard.press('Enter');
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(
        page.locator('[data-og7="engine-console-identity"] h2')
      ).toBeVisible();
      await expect(
        page.locator('[data-og7="engine-console-identity"]')
      ).toHaveCount(1);
      await expect(
        page.locator('[data-og7="engine-guidance-action"]')
      ).not.toBeVisible();
      expect((await consolePanel.boundingBox())!.height).toBeLessThan(
        first.height
      );
      await page
        .locator(
          width < 768
            ? '[data-og7="engine-switch-preflight"]'
            : '[data-og7="engine-preflight"]'
        )
        .click();
      await expect(
        page.locator('[data-og7="engine-guidance-primary"]')
      ).toHaveAttribute('data-og7-id', 'connectorOff');
      await expect(
        page.locator('[data-og7="engine-console-miniature"]')
      ).toHaveAttribute('data-symbol', 'PF');
      await expect(
        page.locator('[data-og7="engine-console-identity"]')
      ).toContainText('Preflight');
      await toggle.focus();
      await page.keyboard.press('Enter');
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      expect((await consolePanel.boundingBox())!.height).toBeLessThan(550);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1
        )
      ).toBe(true);
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-og7="engine-action-console"]')
            .analyze()
        ).violations
      ).toEqual([]);
      await page.screenshot({
        path: info.outputPath('floating-console.png'),
        fullPage: true
      });
      await page.locator('[data-og7="engine-guidance-action"]').click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      expect(
        await dialog.evaluate((el) => {
          const rect = el.getBoundingClientRect();
          return el.contains(
            document.elementFromPoint(
              rect.x + rect.width / 2,
              rect.y + rect.height / 2
            )
          );
        })
      ).toBe(true);
      await page.keyboard.press('Escape');
      await expect(dialog).not.toBeVisible();
      await expect(
        page.locator('[data-og7="engine-guidance-action"]')
      ).toBeFocused();
      expect(writes).toEqual([]);
    });
  }
}

for (const width of [390, 1536]) {
  test(`command console reuses destination identity and inspector selection at ${width}`, async ({
    page
  }) => {
    const { state, commands } = await destinationFixture(page);
    Object.assign(state.feeds[0], { mode: 'disabled', configured: false });
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(path + '?feedId=openg7:facebook');
    const identity = page.locator('[data-og7="engine-console-identity"]');
    await expect(identity.locator('h2')).toContainText('Facebook');
    await expect(
      page.locator('[data-og7="engine-console-miniature"]')
    ).toHaveAttribute('data-symbol', 'f');
    await expect(
      page.locator('[data-og7="engine-console-miniature"]')
    ).toHaveAttribute('data-state', 'off');
    await expect(
      page.locator('[data-og7="engine-overview-tab"]')
    ).toHaveAttribute('aria-pressed', 'true');
    await page.locator('[data-og7="engine-diagnostic-tab"]').click();
    await expect(page.locator('[data-og7="engine-diagnostics"]')).toBeVisible();
    await page
      .locator('[data-og7="engine-feed"][data-og7-id="openg7:linkedin"]')
      .click();
    await expect(identity.locator('h2')).toContainText('LinkedIn');
    await expect(
      page.locator('[data-og7="engine-console-miniature"]')
    ).toHaveAttribute('data-symbol', 'in');
    await expect(
      page.locator('[data-og7="engine-overview-tab"]')
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-og7="engine-detail"] h2')).toHaveCount(0);
    expect(commands).toEqual([]);
  });
}

for (const width of [390, 1536]) {
  test(`industrial console exposes real accents and keyboard secondary commands at ${width}`, async ({
    page
  }, info) => {
    const { options, writes } = await engineRoomFixture(page);
    options.snapshot = {
      ...options.snapshot,
      observedAt: new Date(Date.now() - 181000).toISOString(),
      preflight: { ...options.snapshot.preflight, connectorEnabled: false }
    };
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path + '?engine=preflight');
    const consolePanel = page.locator('[data-og7="engine-action-console"]');
    const frame = page.locator('[data-og7="engine-guidance"]');
    await expect(frame).toHaveAttribute('data-tone', 'attention');
    await expect(
      page.locator('[data-og7="engine-console-chassis"]')
    ).toHaveAttribute('aria-hidden', 'true');
    await expect(
      page.locator('[data-og7="engine-guidance-primary"]')
    ).toHaveAttribute('data-og7-id', 'stale');
    const more = page.locator('[data-og7="engine-guidance-more"]');
    await more.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(more).toHaveAttribute('open', '');
    await more.getByRole('button').last().click({ trial: true });
    expect((await consolePanel.boundingBox())!.height).toBeLessThan(550);
    expect(
      (
        await new AxeBuilder({ page })
          .include('[data-og7="engine-action-console"]')
          .analyze()
      ).violations
    ).toEqual([]);
    await more.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(more).not.toHaveAttribute('open', '');
    await page.screenshot({
      path: info.outputPath('industrial-console.png'),
      fullPage: true
    });
    options.snapshot = {
      ...options.snapshot,
      observedAt: new Date().toISOString()
    };
    await page.locator('[data-og7="engine-guidance-action"]').click();
    await expect(
      page.locator('[data-og7="engine-guidance-primary"]')
    ).toHaveAttribute('data-og7-id', 'connectorOff');
    await expect(frame).toHaveAttribute('data-tone', 'off');
    expect(writes).toEqual([]);
  });
}

for (const width of [390, 1536]) {
  test(`turbine selection rotates only blades once and respects reduced motion at ${width}`, async ({
    page
  }) => {
    const { options, writes } = await engineRoomFixture(page);
    options.snapshot = {
      ...options.snapshot,
      preflight: {
        ...options.snapshot.preflight,
        connectorEnabled: false,
        localPreparationEnabled: false
      }
    };
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(path);
    const motor = page.locator(
      '[data-og7="engine-preflight"] openg7-engine-motor'
    );
    const rotor = motor.locator('[data-og7="motor-rotor"]');
    await expect(motor.locator('svg')).toHaveAttribute(
      'viewBox',
      '0 0 320 224'
    );
    expect(await motor.locator('use').count()).toBe(24);
    const svgReferences = await page
      .locator('openg7-engine-motor svg')
      .evaluateAll((svgs) => {
        const ids = svgs.flatMap((svg) =>
          Array.from(svg.querySelectorAll('[id]'), (el) => el.id)
        );
        const references = svgs.flatMap((svg) =>
          Array.from(svg.querySelectorAll('use'), (el) =>
            el.getAttribute('href')?.slice(1)
          )
        );
        return {
          unique: new Set(ids).size === ids.length,
          resolved: references.every((id) => !!id && ids.includes(id))
        };
      });
    expect(svgReferences).toEqual({ unique: true, resolved: true });
    await expect(motor).toHaveCSS('--motor-intensity', /^0?\.16$/);
    await expect
      .poll(() => rotor.evaluate((el) => el.getAnimations().length))
      .toBe(0);
    await page
      .locator(
        width < 768
          ? '[data-og7="engine-switch-preflight"]'
          : '[data-og7="engine-preflight"]'
      )
      .click();
    await expect
      .poll(() =>
        rotor.evaluate((el) =>
          el.getAnimations().some((a) => a.playState === 'running')
        )
      )
      .toBe(true);
    expect(
      await rotor.evaluate(
        (el) => el.getAnimations()[0].effect!.getTiming().iterations
      )
    ).toBe(1);
    expect(
      await motor
        .locator('[data-og7="motor-hub"]')
        .evaluate((el) => el.getAnimations().length)
    ).toBe(0);
    expect(
      await motor
        .locator('[data-og7="motor-housing"]')
        .evaluate((el) => el.getAnimations().length)
    ).toBe(0);
    await expect(motor).toHaveAttribute('data-state', 'off');
    await expect
      .poll(() => rotor.evaluate((el) => el.getAnimations().length))
      .toBe(0);
    await page.locator('[data-og7="engine-room-refresh"]').click();
    await expect(motor).toBeVisible();
    await expect
      .poll(() => rotor.evaluate((el) => el.getAnimations().length))
      .toBe(0);
    await expect
      .poll(() =>
        page
          .locator(
            '[data-og7="engine-console-miniature"] [data-og7="motor-rotor"]'
          )
          .evaluate((el) => el.getAnimations().length)
      )
      .toBe(0);
    // Re-selecting restarts finite feedback, never a background process.
    await page
      .locator(
        width < 768
          ? '[data-og7="engine-switch-preflight"]'
          : '[data-og7="engine-preflight"]'
      )
      .click();
    await expect
      .poll(() => rotor.evaluate((el) => el.getAnimations().length))
      .toBe(1);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect
      .poll(() => rotor.evaluate((el) => el.getAnimations().length))
      .toBe(0);
    await page
      .locator(
        width < 768
          ? '[data-og7="engine-switch-preflight"]'
          : '[data-og7="engine-preflight"]'
      )
      .focus();
    await page.keyboard.press('Enter');
    await expect
      .poll(() => rotor.evaluate((el) => el.getAnimations().length))
      .toBe(0);
    await expect(motor).toHaveAttribute('data-state', 'off');
    await motor.screenshot({
      path: `.codex-logs/turbine-svg-off-${width}.png`
    });
    expect(writes).toEqual([]);
  });
}

test.describe('Preflight commissioning instrument', () => {
  test.use({ timezoneId: 'America/Toronto' });
  for (const language of ['fr-CA', 'en']) {
    for (const width of [390, 1536]) {
      test(`localizes observations and scopes healthy service feedback in ${language} at ${width}`, async ({
        page
      }, info) => {
        const { options, writes } = await engineRoomFixture(page);
        const observedAt = '2026-11-29T05:53:59.532Z';
        await page.clock.install({ time: new Date('2026-11-29T05:54:00Z') });
        options.snapshot = {
          ...options.snapshot,
          observedAt,
          preflight: {
            ...options.snapshot.preflight,
            connectorEnabled: false,
            localPreparationEnabled: true
          }
        };
        await page.addInitScript(
          (locale) => localStorage.setItem('openg7.language', locale),
          language
        );
        await page.setViewportSize({ width, height: 1000 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        let reads = 0;
        let hold = false;
        let release!: () => void;
        const gate = new Promise<void>((resolve) => {
          release = resolve;
        });
        await page.route(
          '**/api/admin/engine-room/preflight-runtime*',
          async (route) => {
            if (route.request().method() !== 'GET')
              throw new Error('Unexpected runtime mutation');
            reads++;
            if (hold) await gate;
            await route.fulfill({
              json: {
                environment: 'development',
                target: 'preflight',
                state: 'running',
                observedAt,
                operation: null
              }
            });
          }
        );
        await page.goto(path + '?engine=preflight');
        const control = page.locator('[data-og7="preflight-runtime"]');
        const time = control.locator('[data-og7="preflight-runtime-observed"]');
        await expect(time).toHaveAttribute('datetime', observedAt);
        await expect(time).toHaveAttribute('title', observedAt);
        await expect(time).toContainText(
          language === 'fr-CA' ? '00 h 53' : '12:53 AM'
        );
        await expect(time).not.toHaveText(observedAt);
        await expect(
          control.locator(
            '[data-og7="preflight-runtime-health"] [data-og7="status-light"]'
          )
        ).toHaveAttribute('data-tone', 'ready');
        await expect(
          configurationNode(page, 'connector').locator(
            '[data-og7="status-light"]'
          )
        ).toHaveAttribute('data-tone', 'off');
        await expect(
          control.locator('[data-og7="preflight-runtime-start"]')
        ).toBeDisabled();
        await expect(
          control.locator('[data-og7="preflight-runtime-start"]')
        ).toHaveAttribute('aria-describedby', 'preflight-runtime-start-reason');
        expect(
          (
            await new AxeBuilder({ page })
              .include('[data-og7="preflight-runtime"]')
              .analyze()
          ).violations
        ).toEqual([]);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1
          )
        ).toBe(true);
        await page.screenshot({
          path: info.outputPath('preflight-commissioning.png'),
          fullPage: true
        });
        hold = true;
        await control.locator('[data-og7="preflight-runtime-refresh"]').click();
        await expect(control).toHaveAttribute('aria-busy', 'true');
        await expect(
          control.locator('[data-og7="preflight-runtime-refresh"]')
        ).toBeDisabled();
        expect(
          await control
            .locator('[data-og7="preflight-runtime-refresh"] openg7-admin-icon')
            .evaluate((el) => getComputedStyle(el).animationName)
        ).toBe('none');
        release();
        await expect(control).toHaveAttribute('aria-busy', 'false');
        expect(reads).toBe(2);
        expect(writes).toEqual([]);
      });
    }
  }
});

test('Preflight connector activates only after confirmation, suspends and reconciles a lost response inside the connection modal', async ({
  page
}) => {
  await engineRoomFixture(page);
  let enabled = false;
  let version = 0;
  let receipt: { requestId: string; enabled: boolean; version: number } | null =
    null;
  const commands: Record<string, unknown>[] = [];
  let loseResponse = false;
  await page.route(
    '**/api/admin/engine-room/preflight-connector*',
    async (route) => {
      const request = route.request();
      if (request.method() === 'POST') {
        const input = request.postDataJSON();
        commands.push(input);
        enabled = input.enabled;
        version++;
        receipt = { requestId: input.requestId, enabled, version };
        if (loseResponse) return route.abort('failed');
        return route.fulfill({ json: { receipt } });
      }
      return route.fulfill({
        json: {
          enabled,
          version,
          target: 'synthetic-tenant',
          observedAt: new Date().toISOString(),
          canChange: true,
          blockers: [],
          receipt:
            new URL(request.url()).searchParams.get('requestId') ===
            receipt?.requestId
              ? receipt
              : null
        }
      });
    }
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(path + '?engine=preflight');
  await configurationNode(page, 'connector').click();
  await page.locator('[data-og7="preflight-open-connector-control"]').click();
  const panel = page
    .getByRole('dialog')
    .locator('[data-og7="preflight-connector-control"]');
  const toggle = panel.locator('[data-og7="connector-toggle"]');
  await expect(toggle).toHaveText('Activer le connecteur');
  const light = panel.locator('[data-og7="connector-control-light"]');
  await expect(light).toHaveAttribute('data-state', 'disabled');
  await toggle.click();
  await expect(light).toHaveAttribute('data-state', 'confirmationRequired');
  await expect(panel.locator('[data-og7="connector-confirm"]')).toBeFocused();
  expect(commands).toHaveLength(0);
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await toggle.click();
  await panel.locator('[data-og7="connector-confirm"]').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(toggle).toHaveText('Suspendre le connecteur');
  await expect(light).toHaveAttribute('data-state', 'enabled');
  await expect(
    panel.locator('[data-og7="connector-control-status"]')
  ).toHaveText('Activé');
  expect(commands).toHaveLength(1);
  expect(commands[0]).toMatchObject({
    enabled: true,
    expectedVersion: 0,
    target: 'synthetic-tenant',
    confirmation: 'ACTIVATE_PREFLIGHT_CONNECTOR'
  });
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-og7="preflight-connector-control"]')
        .analyze()
    ).violations
  ).toEqual([]);
  await page.screenshot({
    path: test.info().outputPath('preflight-connector-mobile.png')
  });
  loseResponse = true;
  await toggle.click();
  await panel.locator('[data-og7="connector-confirm"]').click();
  await expect(toggle).toHaveText('Activer le connecteur');
  await expect(light).toHaveAttribute('data-state', 'disabled');
  expect(commands).toHaveLength(2);
  expect(commands[1]).toMatchObject({
    enabled: false,
    expectedVersion: 1,
    confirmation: 'SUSPEND_PREFLIGHT_CONNECTOR'
  });
  await expect(
    panel.locator('[data-og7="connector-attempt-report"]')
  ).toHaveAttribute('data-outcome', 'reconciled');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true);
});

for (const scenario of [
  {
    locale: 'fr-CA',
    width: 390,
    enabled: false,
    canChange: true,
    blockers: []
  },
  { locale: 'en', width: 1440, enabled: true, canChange: true, blockers: [] },
  { locale: 'en', width: 1440, enabled: false, canChange: false, blockers: [] },
  {
    locale: 'fr-CA',
    width: 390,
    enabled: false,
    canChange: false,
    blockers: ['not_configured']
  }
] as const) {
  test(`Preflight connection diagnostic opens its control without mutation in ${scenario.locale} at ${scenario.width}, writable ${scenario.canChange}`, async ({
    page
  }) => {
    const { writes } = await engineRoomFixture(page);
    await page.addInitScript(
      (locale) => localStorage.setItem('openg7.language', locale),
      scenario.locale
    );
    await page.setViewportSize({ width: scenario.width, height: 1000 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/api/admin/engine-room/preflight-connector*', (route) =>
      route.fulfill({
        json: {
          enabled: scenario.enabled,
          version: 0,
          target: 'synthetic-tenant',
          observedAt: new Date().toISOString(),
          canChange: scenario.canChange,
          blockers: scenario.blockers,
          receipt: null
        }
      })
    );
    await page.goto(path + '?engine=preflight');
    let panel = page.locator('[data-og7="preflight-connector-control"]');
    await expect(panel.locator('[data-og7="connector-refresh"]')).toBeEnabled();
    await configurationNode(page, 'connector').click();
    const diagnostics = page.locator(
      '[data-og7="engine-preflight-diagnostics"]'
    );
    await expect(diagnostics).toBeVisible();
    const jump = diagnostics.locator(
      '[data-og7="preflight-open-connector-control"]'
    );
    await expect(jump).toHaveText(
      scenario.locale === 'en'
        ? 'Activate or suspend the connector'
        : 'Activer ou suspendre le connecteur'
    );
    await jump.focus();
    await page.keyboard.press('Enter');
    await expect(
      diagnostics.locator('[data-og7="connector-mechanism"]')
    ).toHaveAttribute('data-feedback', 'opening');
    await expect(jump).toBeDisabled();
    await expect(
      diagnostics.locator('[data-og7="connector-state-ring"]')
    ).toHaveCSS('animation-name', 'none');
    expect(writes).toEqual([]);
    await expect(diagnostics).toBeVisible();
    panel = page
      .getByRole('dialog')
      .locator('[data-og7="preflight-connector-control"]');
    await expect(panel).toBeVisible();
    const target = panel.locator(
      scenario.canChange
        ? '[data-og7="connector-toggle"]'
        : '[data-og7="connector-refresh"]'
    );
    await expect(target).toBeFocused();
    await expect(target).toBeInViewport();
    await expect(panel.locator('[data-og7="connector-confirm"]')).toHaveCount(
      0
    );
    if (scenario.canChange)
      await expect(target).toHaveText(
        scenario.enabled ? 'Suspend connector' : 'Activer le connecteur'
      );
    else
      await expect(panel).toContainText(
        scenario.blockers.length
          ? 'Le pilotage doit être autorisé'
          : 'Activation requires an owner'
      );
    expect(writes).toEqual([]);
  });
}

test('closing connector click feedback cancels the deferred control opening', async ({
  page
}) => {
  const { writes } = await engineRoomFixture(page);
  await page.goto(path + '?engine=preflight');
  await configurationNode(page, 'connector').click();
  const diagnostics = page.locator('[data-og7="engine-preflight-diagnostics"]');
  await expect(diagnostics).toBeVisible();
  await page.clock.install();
  await diagnostics
    .locator('[data-og7="preflight-open-connector-control"]')
    .click();
  await expect(
    diagnostics.locator('[data-og7="connector-mechanism"]')
  ).toHaveAttribute('data-feedback', 'opening');
  await page.keyboard.press('Escape');
  await expect(diagnostics).toHaveCount(0);
  await page.clock.runFor(1500);
  await expect(configurationNode(page, 'connector')).toBeFocused();
  expect(writes).toEqual([]);
});

for (const scenario of [
  {
    locale: 'fr-CA',
    width: 390,
    enabled: false,
    age: 0,
    tone: 'off',
    label: 'Désactivé'
  },
  {
    locale: 'en',
    width: 1440,
    enabled: true,
    age: 0,
    tone: 'configured',
    label: 'Enabled in configuration'
  },
  {
    locale: 'fr-CA',
    width: 1440,
    enabled: true,
    age: 240000,
    tone: 'unknown',
    label: 'Observation ancienne ou non datée'
  }
] as const) {
  test(`Preflight industrial connection console reports ${scenario.tone} honestly in ${scenario.locale} at ${scenario.width}`, async ({
    page
  }) => {
    const { options, writes } = await engineRoomFixture(page);
    options.snapshot = {
      ...options.snapshot,
      observedAt: new Date(Date.now() - scenario.age).toISOString(),
      preflight: {
        ...options.snapshot.preflight,
        connectorEnabled: scenario.enabled
      }
    };
    await page.addInitScript(
      (locale) => localStorage.setItem('openg7.language', locale),
      scenario.locale
    );
    await page.setViewportSize({ width: scenario.width, height: 1200 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path + '?engine=preflight');
    await configurationNode(page, 'connector').click();
    const console = page.locator('[data-og7="engine-preflight-diagnostics"]');
    const dialog = page.getByRole('dialog').filter({ has: console });
    await expect(dialog).toHaveAttribute('data-og7-appearance', 'industrial');
    await expect(console).toHaveAttribute('data-tone', scenario.tone);
    await expect(
      console.locator('[data-og7="preflight-observed-state"]')
    ).toHaveText(scenario.label);
    await expect(
      console.locator('[data-og7="connector-mechanism"]')
    ).toHaveAttribute('data-state', scenario.tone);
    await expect(
      console.locator('[data-og7="connector-state-ring"]')
    ).toHaveCSS('animation-name', 'none');
    const unverified =
      scenario.locale === 'en'
        ? 'Not verified in this snapshot'
        : 'Non vérifié dans ce relevé';
    await expect(console.getByText(unverified, { exact: true })).toHaveCount(3);
    const command = console.locator(
      '[data-og7="preflight-open-connector-control"]'
    );
    await expect(command).toBeVisible();
    await expect(command).toHaveCSS('display', 'flex');
    const primaryBox = (await command.boundingBox())!;
    const secondaryBox = (await console
      .locator('[data-og7="preflight-reread"]')
      .boundingBox())!;
    expect(primaryBox.height).toBeGreaterThan(secondaryBox.height);
    if (scenario.width >= 640)
      expect(primaryBox.width).toBeGreaterThan(secondaryBox.width * 1.5);
    await expect(
      console.locator('[data-og7="preflight-technical-details"]')
    ).not.toHaveAttribute('open', '');
    await console
      .locator('[data-og7="preflight-technical-details"] summary')
      .click();
    await expect(console).toContainText(
      scenario.locale === 'en'
        ? 'It verifies neither OAuth access'
        : 'Il ne vérifie ni l’accès OAuth'
    );
    await console
      .locator('[data-og7="preflight-technical-details"] summary')
      .click();
    await command.focus();
    expect(
      (
        await new AxeBuilder({ page })
          .include('[data-og7="admin-drawer"]')
          .analyze()
      ).violations
    ).toEqual([]);
    expect(
      await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
    ).toBe(true);
    await dialog.locator('[data-og7="admin-drawer-content"]').evaluate((el) => {
      el.scrollTop = 0;
    });
    await dialog.screenshot({
      path: test
        .info()
        .outputPath(`preflight-console-${scenario.tone}-${scenario.width}.png`)
    });
    await page.keyboard.press('Escape');
    await expect(configurationNode(page, 'connector')).toBeFocused();
    await configurationNode(page, 'preparation').click();
    await expect(
      page.getByRole('dialog').filter({ has: console })
    ).toHaveAttribute('data-og7-appearance', 'default');
    await expect(
      console.locator('[data-og7="connector-mechanism"]')
    ).toHaveCount(0);
    expect(writes).toEqual([]);
  });
}

test('Preflight industrial console distinguishes a Funding refresh from connector operation and respects reduced motion', async ({
  page
}) => {
  const { writes } = await engineRoomFixture(page);
  let hold = false;
  let finish = () => {};
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.route(/\/api\/admin\/engine-room(?:\?|$)/, async (route) => {
    if (hold) await pending;
    await route.fallback();
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(path + '?engine=preflight');
  await configurationNode(page, 'connector').click();
  const panel = page.locator('[data-og7="engine-preflight-diagnostics"]');
  hold = true;
  try {
    await panel.locator('[data-og7="preflight-reread"]').click();
    await expect(panel).toHaveAttribute('data-tone', 'attention');
    await expect(panel.getByRole('status')).toHaveText(
      'Actualisation du relevé…'
    );
    await expect(panel.locator('[data-og7="connector-state-ring"]')).toHaveCSS(
      'animation-name',
      'none'
    );
  } finally {
    finish();
  }
  await expect(panel).toHaveAttribute('data-tone', 'configured');
  await expect(
    panel.locator('[data-og7="preflight-observed-state"]')
  ).toHaveText('Activé dans la configuration');
  await expect(panel.locator('[data-og7="connector-state-ring"]')).toHaveCSS(
    'animation-name',
    'none'
  );
  expect(writes).toEqual([]);
});

test('Preflight connector lamp waits for server confirmation before illuminating', async ({
  page
}) => {
  await engineRoomFixture(page);
  let enabled = false;
  let finish = () => {};
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.route(
    '**/api/admin/engine-room/preflight-connector*',
    async (route) => {
      if (route.request().method() === 'POST') {
        await pending;
        enabled = true;
        const input = route.request().postDataJSON();
        return route.fulfill({
          json: { receipt: { requestId: input.requestId, enabled, version: 1 } }
        });
      }
      return route.fulfill({
        json: {
          enabled,
          version: enabled ? 1 : 0,
          target: 'synthetic-tenant',
          observedAt: new Date().toISOString(),
          canChange: true,
          blockers: [],
          receipt: null
        }
      });
    }
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(path + '?engine=preflight');
  const panel = page.locator('[data-og7="preflight-connector-control"]');
  const light = panel.locator('[data-og7="connector-control-light"]');
  await expect(light).toHaveAttribute('data-state', 'disabled');
  await panel.locator('[data-og7="connector-toggle"]').click();
  try {
    await panel.locator('[data-og7="connector-confirm"]').click();
    await expect(light).toHaveAttribute('data-state', 'activating');
    await expect(
      panel.locator('[data-og7="connector-control-status"]')
    ).toHaveText('Activation en cours…');
    await expect(light).toHaveCSS('animation-name', 'none');
    expect(enabled).toBe(false);
  } finally {
    finish();
  }
  await expect(light).toHaveAttribute('data-state', 'enabled');
  await expect(light).toHaveCSS('background-color', 'rgb(115, 233, 249)');
  await expect(
    panel.locator('[data-og7="connector-control-status"]')
  ).toHaveText('Activé');
  await expect(panel).toContainText(
    'Activation configurée confirmée côté serveur'
  );
});

test('Preflight turbine sound is opt-in, follows confirmations and stops on mute or departure', async ({
  page
}) => {
  await engineRoomFixture(page);
  await page.addInitScript(() => {
    const trace: TurbineAudioTrace = {
      contexts: 0,
      closed: 0,
      started: 0,
      pitches: []
    };
    (
      window as Window & { turbineAudioTrace?: TurbineAudioTrace }
    ).turbineAudioTrace = trace;
    const NativeContext = window.AudioContext;
    class TracedContext extends NativeContext {
      constructor() {
        super();
        trace.contexts++;
      }
      override createOscillator() {
        const oscillator = super.createOscillator();
        const setPitch = oscillator.frequency.setValueAtTime.bind(
          oscillator.frequency
        );
        const pitch = { from: 0, to: 0 };
        const rampPitch =
          oscillator.frequency.exponentialRampToValueAtTime.bind(
            oscillator.frequency
          );
        const start = oscillator.start.bind(oscillator);
        oscillator.frequency.setValueAtTime = (value, time) => {
          pitch.from = value;
          return setPitch(value, time);
        };
        oscillator.frequency.exponentialRampToValueAtTime = (value, time) => {
          pitch.to = value;
          trace.pitches.push({ ...pitch });
          return rampPitch(value, time);
        };
        oscillator.start = (when) => {
          trace.started++;
          start(when);
        };
        return oscillator;
      }
      override close() {
        trace.closed++;
        return super.close();
      }
    }
    Object.defineProperty(window, 'AudioContext', {
      value: TracedContext,
      configurable: true
    });
  });
  const trace = () =>
    page.evaluate(
      () =>
        (window as Window & { turbineAudioTrace?: TurbineAudioTrace })
          .turbineAudioTrace!
    );
  let enabled = false;
  let version = 0;
  let fail = false;
  let finish = () => {};
  const gate = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.route(
    '**/api/admin/engine-room/preflight-connector*',
    async (route) => {
      if (route.request().method() === 'POST') {
        if (fail)
          return route.fulfill({
            status: 503,
            json: { code: 'PREFLIGHT_CONTROL_CONNECTION_UNAVAILABLE' }
          });
        await gate;
        const input = route.request().postDataJSON();
        enabled = input.enabled;
        version++;
        return route.fulfill({
          json: { receipt: { requestId: input.requestId, enabled, version } }
        });
      }
      return route.fulfill({
        json: {
          enabled,
          version,
          target: 'synthetic-tenant',
          observedAt: new Date().toISOString(),
          canChange: true,
          blockers: [],
          receipt: null
        }
      });
    }
  );
  await page.goto(path + '?engine=preflight');
  const panel = page.locator('[data-og7="preflight-connector-control"]');
  const sound = panel.locator('[data-og7="connector-sound-toggle"]');
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  expect((await trace()).contexts).toBe(0);
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  expect((await trace()).contexts).toBe(1);
  await panel.locator('[data-og7="connector-toggle"]').click();
  try {
    await panel.locator('[data-og7="connector-confirm"]').click();
    await expect(
      panel.locator('[data-og7="connector-control-light"]')
    ).toHaveAttribute('data-state', 'activating');
    expect((await trace()).pitches).toEqual([]);
  } finally {
    finish();
  }
  await expect.poll(async () => (await trace()).started).toBe(2);
  expect((await trace()).pitches.every((pitch) => pitch.to > pitch.from)).toBe(
    true
  );
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(async () => (await trace()).closed).toBe(1);
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  fail = true;
  await panel.locator('[data-og7="connector-toggle"]').click();
  await panel.locator('[data-og7="connector-confirm"]').click();
  await expect(
    panel.locator('[data-og7="connector-control-error"]')
  ).toBeVisible();
  expect((await trace()).started).toBe(2);
  fail = false;
  await panel.locator('[data-og7="connector-toggle"]').click();
  await panel.locator('[data-og7="connector-confirm"]').click();
  await expect.poll(async () => (await trace()).started).toBe(4);
  expect(
    (await trace()).pitches.slice(2).every((pitch) => pitch.to < pitch.from)
  ).toBe(true);
  await panel.locator('[data-og7="connector-refresh"]').click();
  expect((await trace()).started).toBe(4);
  await page.locator('[data-og7="engine-publications"]').click();
  await expect.poll(async () => (await trace()).closed).toBe(2);
  await page.locator('[data-og7="engine-preflight"]').click();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
});

test('Preflight controls remain usable without browser audio support', async ({
  page
}) => {
  const { writes } = await engineRoomFixture(page);
  await page.addInitScript(() =>
    Object.defineProperty(window, 'AudioContext', { value: undefined })
  );
  await page.route('**/api/admin/engine-room/preflight-connector*', (route) =>
    route.fulfill({
      json: {
        enabled: false,
        version: 0,
        target: 'synthetic-tenant',
        observedAt: new Date().toISOString(),
        canChange: true,
        blockers: [],
        receipt: null
      }
    })
  );
  await page.goto(path + '?engine=preflight');
  const panel = page.locator('[data-og7="preflight-connector-control"]');
  await panel.locator('[data-og7="connector-sound-toggle"]').click();
  await expect(panel).toContainText('Le son est indisponible');
  await expect(
    panel.locator('[data-og7="connector-sound-toggle"]')
  ).toHaveAttribute('aria-pressed', 'false');
  await panel.locator('[data-og7="connector-toggle"]').click();
  await expect(panel.locator('[data-og7="connector-confirm"]')).toBeEnabled();
  expect(writes).toEqual([]);
});

test('Preflight connector presents provisioning and relay blockers without a mutation', async ({
  page
}) => {
  const { writes } = await engineRoomFixture(page);
  let blockers = ['not_configured'];
  let canChange = false;
  await page.route('**/api/admin/engine-room/preflight-connector*', (route) =>
    route.fulfill({
      json: {
        enabled: false,
        version: 0,
        target: 'synthetic-tenant',
        canChange,
        blockers,
        receipt: null,
        observedAt: new Date().toISOString()
      }
    })
  );
  await page.goto(path + '?engine=preflight');
  const panel = page.locator('[data-og7="preflight-connector-control"]');
  await expect(panel).toContainText('Le pilotage doit être autorisé');
  await expect(panel.locator('[data-og7="connector-toggle"]')).toHaveCount(0);
  canChange = true;
  blockers = ['relay_unavailable'];
  await panel.locator('[data-og7="connector-refresh"]').click();
  await expect(panel).toContainText('Aucun signal récent du relais');
  await expect(panel.locator('[data-og7="connector-toggle"]')).toHaveCount(0);
  expect(writes).toHaveLength(0);
});

for (const scenario of [
  { enabled: true, locale: 'fr-CA' },
  { enabled: false, locale: 'en' }
]) {
  test(`connector attempt report explains a rejected ${scenario.enabled ? 'suspension' : 'activation'} in ${scenario.locale}`, async ({
    page
  }) => {
    await engineRoomFixture(page);
    await page.addInitScript(
      (locale) => localStorage.setItem('openg7.language', locale),
      scenario.locale
    );
    await page.setViewportSize({ width: 390, height: 1000 });
    let posts = 0;
    await page.route(
      '**/api/admin/engine-room/preflight-connector*',
      (route) => {
        if (route.request().method() === 'POST') {
          posts++;
          return route.fulfill({
            status: 409,
            json: { code: 'PREFLIGHT_CONTROL_VERSION_CONFLICT' }
          });
        }
        return route.fulfill({
          json: {
            enabled: scenario.enabled,
            version: 1,
            target: 'synthetic-tenant',
            observedAt: new Date().toISOString(),
            canChange: true,
            blockers: [],
            receipt: null
          }
        });
      }
    );
    await page.goto(path + '?engine=preflight');
    await configurationNode(page, 'connector').click();
    await page.locator('[data-og7="preflight-open-connector-control"]').click();
    const dialog = page.getByRole('dialog');
    const panel = dialog.locator('[data-og7="preflight-connector-control"]');
    const report = panel.locator('[data-og7="connector-attempt-report"]');
    await expect(report).toHaveCount(0);
    await panel.locator('[data-og7="connector-toggle"]').click();
    await panel.locator('[data-og7="connector-confirm"]').click();
    await expect(report).toHaveAttribute('data-outcome', 'rejected');
    await expect(report).toContainText(
      scenario.enabled ? 'Suspendre le connecteur' : 'Activate connector'
    );
    await expect(report).toContainText(
      scenario.enabled ? 'Activé' : 'Disabled'
    );
    await expect(report).toContainText(
      scenario.locale === 'en'
        ? 'prerequisites changed'
        : 'prérequis ont changé'
    );
    await expect(report.locator('time')).toHaveAttribute('datetime', /^\d{4}-/);
    await expect(report.locator('code')).toHaveText(/^[a-f0-9-]{36}$/);
    const reference = await report.locator('code').textContent();
    await expect(
      report.locator('[data-og7="connector-repair-plan"]')
    ).toContainText(
      scenario.locale === 'en'
        ? 'If the intended state is already reached'
        : 'Si l’état souhaité est déjà atteint'
    );
    await report.locator('[data-og7="connector-report-refresh"]').click();
    await expect(report.locator('code')).toHaveText(reference!);
    await expect(dialog).toBeVisible();
    expect(
      (
        await new AxeBuilder({ page })
          .include('[data-og7="admin-drawer"]')
          .analyze()
      ).violations
    ).toEqual([]);
    await report.screenshot({
      path: test.info().outputPath('connector-attempt-report.png')
    });
    expect(posts).toBe(1);
  });
}

test('connector repair directions identify the responsible owner without issuing repair commands', async ({
  page
}) => {
  await engineRoomFixture(page);
  const failures = [
    {
      code: 'PREFLIGHT_CONTROL_AUDIT_UNAVAILABLE',
      status: 503,
      advice: 'droits d’écriture de l’audit'
    },
    {
      code: 'PREFLIGHT_CONTROL_NOT_CONFIGURED',
      status: 503,
      advice: 'pilotage administratif'
    },
    {
      code: 'PREFLIGHT_CONTROL_RELAY_UNAVAILABLE',
      status: 409,
      advice: 'Responsable du processus relais Funding'
    },
    { code: 'FORBIDDEN', status: 403, advice: 'Accès et sessions' },
    {
      code: 'INVALID_REQUEST',
      status: 400,
      advice: 'compatibilité de l’interface et de l’API'
    }
  ];
  let failure = failures[0];
  let posts = 0;
  await page.route('**/api/admin/engine-room/preflight-connector*', (route) => {
    if (route.request().method() === 'POST') {
      posts++;
      return route.fulfill({
        status: failure.status,
        json: { code: failure.code }
      });
    }
    return route.fulfill({
      json: {
        enabled: false,
        version: 1,
        target: 'synthetic-tenant',
        observedAt: new Date().toISOString(),
        canChange: true,
        blockers: [],
        receipt: null
      }
    });
  });
  await page.goto(path + '?engine=preflight');
  await configurationNode(page, 'connector').click();
  await page.locator('[data-og7="preflight-open-connector-control"]').click();
  const panel = page
    .getByRole('dialog')
    .locator('[data-og7="preflight-connector-control"]');
  const report = panel.locator('[data-og7="connector-attempt-report"]');
  for (const [index, item] of failures.entries()) {
    failure = item;
    await panel.locator('[data-og7="connector-toggle"]').click();
    await panel.locator('[data-og7="connector-confirm"]').click();
    await expect(report).toHaveAttribute('data-outcome', 'rejected');
    await expect(
      report.locator('[data-og7="connector-repair-plan"]')
    ).toContainText(item.advice);
    await report.locator('[data-og7="connector-report-refresh"]').click();
    expect(posts).toBe(index + 1);
  }
});

test('Preflight connector keeps an OAuth failure actionable and an unresolved response blocked in English', async ({
  page
}) => {
  const { options } = await engineRoomFixture(page);
  options.snapshot = {
    ...options.snapshot,
    preflight: { ...options.snapshot.preflight, connectorEnabled: false }
  };
  await page.addInitScript(() => localStorage.setItem('openg7.language', 'en'));
  await page.setViewportSize({ width: 1440, height: 1000 });
  let posts = 0;
  await page.route('**/api/admin/engine-room/preflight-connector*', (route) => {
    if (route.request().method() === 'POST') {
      posts++;
      return posts === 1
        ? route.fulfill({
            status: 503,
            json: { code: 'PREFLIGHT_CONTROL_CONNECTION_UNAVAILABLE' }
          })
        : route.abort('failed');
    }
    return route.fulfill({
      json: {
        enabled: false,
        version: 0,
        target: 'synthetic-tenant',
        observedAt: new Date().toISOString(),
        canChange: true,
        blockers: [],
        receipt: null
      }
    });
  });
  await page.goto(path + '?engine=preflight');
  let panel = page.locator('[data-og7="preflight-connector-control"]');
  let toggle = panel.locator('[data-og7="connector-toggle"]');
  await expect(toggle).toHaveText('Activate connector');
  await configurationNode(page, 'connector').click();
  const diagnostics = page.locator('[data-og7="engine-preflight-diagnostics"]');
  await diagnostics
    .locator('[data-og7="preflight-open-connector-control"]')
    .click();
  await expect(
    diagnostics.locator('[data-og7="connector-mechanism"]')
  ).toHaveAttribute('data-feedback', 'opening');
  await expect(
    diagnostics.locator('[data-og7="preflight-observed-state"]')
  ).toHaveText('Disabled');
  expect(posts).toBe(0);
  await expect(diagnostics).toBeVisible();
  panel = page
    .getByRole('dialog')
    .locator('[data-og7="preflight-connector-control"]');
  toggle = panel.locator('[data-og7="connector-toggle"]');
  await toggle.click();
  await panel.locator('[data-og7="connector-confirm"]').click();
  await expect(panel.getByRole('alert')).toContainText(
    'Preflight access verification failed'
  );
  const report = panel.locator('[data-og7="connector-attempt-report"]');
  await expect(report).toHaveAttribute('data-outcome', 'rejected');
  await expect(report).toContainText('Preflight access verification failed');
  await expect(
    report.locator('[data-og7="connector-repair-plan"]')
  ).toContainText('OAuth');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(
    panel.locator('[data-og7="connector-control-light"]')
  ).toHaveAttribute('data-state', 'disabled');
  await expect(toggle).toBeEnabled();
  await expect(report).toBeFocused();
  expect(posts).toBe(1);
  await toggle.click();
  await panel.locator('[data-og7="connector-confirm"]').click();
  await expect(panel).toContainText('Result requires reconciliation');
  await expect(report).toHaveAttribute('data-outcome', 'uncertain');
  await expect(
    report.locator('[data-og7="connector-repair-plan"]')
  ).toContainText('Do not try to activate or suspend again');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(
    panel.locator('[data-og7="connector-control-light"]')
  ).toHaveAttribute('data-state', 'uncertain');
  await expect(toggle).toHaveCount(0);
  await panel.locator('[data-og7="connector-refresh"]').click();
  await expect(panel).toContainText('Result requires reconciliation');
  await page.getByRole('dialog').locator('header button').click();
  await expect(panel).toBeHidden();
  await page.locator('[data-og7="connector-reopen"]').click();
  await expect(panel).toContainText('Result requires reconciliation');
  await expect(report).toHaveAttribute('data-outcome', 'uncertain');
  await expect(toggle).toHaveCount(0);
  expect(posts).toBe(2);
});
