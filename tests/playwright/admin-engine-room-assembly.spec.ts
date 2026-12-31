import { AxeBuilder } from '@axe-core/playwright';

import { expect, test } from './support/test.js';
import { engineRoomFixture, engineSponsorId } from './support/engine-room.js';

const path = '/admin/fundraiser/engine-room';
const inspectorSelector = '[data-og7="engine-detail"]';

for (const width of [390, 1440]) {
  test(`turbine panels share Calendar AI geometry at ${width}`, async ({
    page
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await engineRoomFixture(page);
    await page.goto(path + '?engine=calendar');
    const panel = page.locator(inspectorSelector);
    const choice = panel.locator('[data-og7="engine-inspection-choice"]');
    await expect(choice).toBeVisible();
    const frame = await panel.boundingBox();
    expect(frame?.width).toBeGreaterThan(width === 390 ? 330 : 1100);
    for (const lane of ['groups', 'publications', 'validation', 'calendar']) {
      await choice.selectOption(lane);
      await expect(choice).toHaveValue(lane);
      await expect.poll(() => panel.boundingBox()).toEqual(frame);
      await expect
        .poll(() =>
          panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
        )
        .toBe(true);
    }
  });
}
for (const viewport of [390, 1440])
  test(`Read-only supervision and schedules at ${viewport}`, async ({
    page
  }) => {
    await page.setViewportSize({ width: viewport, height: 950 });
    const { writes, options } = await engineRoomFixture(page, 'cookie');
    await page.addInitScript(() => {
      const original = window.fetch;
      window.fetch = async (input, options) => {
        if (!String(input).endsWith('/admin/sandbox-events'))
          return original(input, options);
        const stream = new ReadableStream({
          start(controller) {
            const send = (event: string) =>
              controller.enqueue(
                new TextEncoder().encode('data: ' + event + '\n\n')
              );
            const changed = () => send('changed');
            window.addEventListener('test-worker-change', changed);
            options?.signal?.addEventListener(
              'abort',
              () => {
                window.removeEventListener('test-worker-change', changed);
                controller.close();
              },
              { once: true }
            );
            send('ready');
          }
        });
        return new Response(stream, {
          headers: { 'Content-Type': 'text/event-stream' }
        });
      };
    });
    const now = new Date().toISOString();
    const publications = options.snapshot.publications;
    options.snapshot = {
      ...options.snapshot,
      publications: {
        ...publications,
        workerActivity: {
          available: true,
          lastSeenAt: now,
          lastCycleStartedAt: now,
          lastCycleCompletedAt: now,
          lastPausedAt: null,
          lastErrorAt: null,
          lastErrorCode: null
        },
        feeds: publications.feeds.map((feed, i) => ({
          ...feed,
          mode:
            viewport === 390 && i === 0
              ? ('disabled' as const)
              : ('mock' as const)
        }))
      }
    };
    await page.route('**/api/admin/auth/current', (route) =>
      route.fulfill({
        json: {
          id: 'synthetic-owner',
          sessionId: 'synthetic-session',
          displayName: 'Synthetic owner',
          role: 'owner',
          expiresAt: '2099-01-01T00:00:00Z'
        }
      })
    );
    await page.route('**/openg7-sandbox.json', (route) =>
      route.fulfill({
        json: {
          version: 1,
          enabled: true,
          stripeBasePath: '/__sandbox/stripe',
          preflight: true,
          preflightProvider: 'mock'
        }
      })
    );
    await page.route('https://media.example.test/post.svg', (route) =>
      route.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="240"><rect width="600" height="240" fill="#088"/></svg>'
      })
    );
    const feedId = 'openg7:facebook';
    const publicationFormat = 'collective_text';
    const entries = [1, 2].map((i) => ({
      draftId: 'draft-' + i,
      sponsorshipId: 'synthetic-' + i,
      name: 'Partner ' + i,
      feedId,
      publicationFormat
    }));
    const members = entries.map((entry) => ({
      draftId: entry.draftId,
      obligationId: entry.sponsorshipId + '-collective'
    }));
    await page.route(
      '**/api/admin/publication-automation?queueOffset=0',
      (route) =>
        route.fulfill({
          json: {
            feeds: [{ id: feedId, mode: 'mock' }],
            deliveries: [
              {
                id: 'ready',
                kind: 'sponsorship',
                mode: 'mock',
                status: 'approved',
                feedId,
                publicationFormat: 'individual_text',
                sponsors: [{ name: 'Scheduled partner' }],
                scheduledAt: '2030-05-11T12:00:00Z',
                message: 'Prepared',
                mediaUrl: 'https://media.example.test/post.svg',
                mediaAlt: 'Media test'
              },
              {
                id: 'history',
                kind: 'sponsorship',
                mode: 'mock',
                status: 'published',
                feedId,
                publicationFormat: 'individual_text',
                sponsors: [{ id: 'old', name: 'Past partner' }],
                message: 'Old post',
                publishedAt: '2030-05-01T10:00:00Z'
              }
            ],
            queue: {
              scope: 'global',
              offset: 0,
              limit: 200,
              total: 4,
              evaluatedAt: '2030-05-10T00:00:00Z',
              hasMore: false,
              entries: [
                ...entries.map((entry) => ({
                  ...entry,
                  simulation: {
                    reservedAt: '2030-05-09T00:00:00Z',
                    text: 'Approved copy'
                  }
                })),
                {
                  ...entries[0],
                  draftId: 'expired',
                  simulation: {
                    obligationId: 'expired-individual',
                    reservedAt: '2030-05-09T18:00:00Z',
                    cohereSlot: true
                  },
                  scheduledAt: '2030-05-09T18:00:00Z',
                  publicationFormat: 'individual_text'
                },
                {
                  ...entries[0],
                  draftId: 'single',
                  name: 'Individual partner',
                  feedId: 'openg7:linkedin',
                  publicationFormat: 'individual_text'
                }
              ],
              collectivePlans: [{ feedId, publicationFormat, members }]
            }
          }
        })
    );
    let answer!: () => void;
    const waitForAnswer = new Promise<void>((resolve) => {
      answer = resolve;
    });
    const calendarReads: string[] = [];
    await page.route(
      '**/api/admin/sponsorships/publication-workshop?*',
      async (route) => {
        await waitForAnswer;
        const contributionId = new URL(route.request().url()).searchParams.get(
          'contributionId'
        );
        calendarReads.push(contributionId ?? '');
        if (calendarReads.length > 1)
          return route.fulfill({ status: 503, json: { error: 'unavailable' } });
        const slots = ['expired-individual', 'other-individual'].map(
          (obligationId) => ({
            id: 'slot-' + obligationId,
            obligationId,
            feedId,
            publicationFormat: 'individual_text',
            timezone: 'America/Toronto',
            startsAt: '2020-05-09T18:00:00Z',
            expired: true,
            canReplan: true,
            reason: 'Synthetic'
          })
        );
        return route.fulfill({
          json: {
            contributionId,
            enabled: true,
            canPrepare: true,
            canAdopt: false,
            sourceVersion: 1,
            history: [],
            proposal: null,
            calendarAi: {
              available: true,
              partial: false,
              jobs: [
                {
                  id: contributionId,
                  contributionId,
                  provider: 'mock',
                  simulated: true,
                  requiresConfirmation: true,
                  state: 'review_ready',
                  planDigest: 'a'.repeat(64),
                  slots
                }
              ]
            }
          }
        });
      }
    );
    await page.goto(path);
    const cards = page.locator('[data-og7="queue-card"]');
    await page.locator('[data-og7="engine-publications"]').click();
    const preview = page.locator('[data-og7="publication-preview"]');
    const schedule = page.locator('[data-og7="schedule-tab"]');
    await expect(preview).toBeVisible();
    const fire = () =>
      page.evaluate(() =>
        window.dispatchEvent(new Event('test-worker-change'))
      );
    const motor = page.locator('[data-og7="engine-publications"]');
    const enabled = options.snapshot.publications;
    options.snapshot = {
      ...options.snapshot,
      publications: { ...enabled, workerEnabled: false }
    };
    await fire();
    await expect(motor).toContainText('Moteur arrêté', { timeout: 3000 });
    options.snapshot = {
      ...options.snapshot,
      publications: {
        ...enabled,
        workerActivity: { ...enabled.workerActivity!, lastPausedAt: now }
      }
    };
    await fire();
    await expect(motor).toContainText('En attente du prochain cycle', {
      timeout: 3000
    });
    options.snapshot = { ...options.snapshot, publications: enabled };
    await fire();
    await expect(motor).not.toContainText('En attente du prochain cycle', {
      timeout: 3000
    });
    const activity = page.locator('[data-og7="engine-worker-activity"]');
    const diagnostics = page.locator('[data-og7="engine-diagnostic-tab"]');
    const monitor = page.locator('[data-og7="monitor-tab"]');
    const alert = page.locator('[data-og7="monitor-incident"]');
    await expect(activity).toBeHidden();
    await expect(
      page.locator('[data-og7="monitor-cycle"] time')
    ).toHaveAttribute('datetime', now);
    if (viewport === 390) {
      await expect(alert).toHaveCount(0);
      await diagnostics.click();
    } else {
      await expect(alert).toContainText('En pause');
      await alert.locator('button').click();
    }
    await expect(activity).toBeVisible();
    await expect(preview).toBeHidden();
    await expect(page.locator('[data-og7="engine-diagnostics"]')).toBeVisible();
    await monitor.click();
    await expect(activity).toBeHidden();
    await expect(preview).toBeVisible();
    await expect(
      preview.getByRole('img', { name: 'Media test' })
    ).toBeVisible();
    await page
      .locator(inspectorSelector)
      .getByRole('button', { name: 'Historique', exact: true })
      .click();
    await expect(preview).toContainText('Old post');
    await expect(
      page.locator(inspectorSelector + ' .steps li.done')
    ).toHaveCount(4);
    await page
      .locator(inspectorSelector)
      .getByRole('button', { name: 'File active', exact: true })
      .click();
    const shortcut = page.locator('[data-og7="queue-replan"]');
    await expect(shortcut).toHaveCount(0);
    await page
      .getByRole('button', { name: 'Publication suivante', exact: true })
      .click();
    await expect(shortcut).toContainText('Replanifier');
    await expect(page.locator(inspectorSelector + ' .facts')).toContainText(
      'Créneau expiré'
    );
    expect(calendarReads).toEqual([]);
    const facts = page.locator(inspectorSelector + ' .facts');
    await expect
      .poll(() => facts.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
      .toBe(true);
    await facts.evaluate((el) =>
      el.scrollIntoView({ block: 'center', behavior: 'instant' })
    );
    await facts.screenshot({ path: test.info().outputPath('shortcut.png') });
    await shortcut.click();
    const calendar = page.locator('[data-og7="calendar-exchange"]');
    await expect(calendar).toHaveAttribute('data-phase', 'transmit');
    await expect(shortcut.locator('openg7-engine-motor')).toHaveAttribute(
      'data-state',
      'running'
    );
    await expect(page.locator('[data-og7="admin-drawer"]:visible')).toHaveCount(
      0
    );
    answer();
    await expect(calendar).toHaveAttribute('data-phase', 'received');
    await expect(shortcut.locator('openg7-engine-motor')).not.toHaveAttribute(
      'data-state',
      'running'
    );
    await expect(
      calendar.locator('[data-og7="calendar-obligation"]')
    ).toHaveCount(1);
    await expect(
      calendar.locator('[data-og7="calendar-replan"]')
    ).toBeVisible();
    expect(calendarReads).toEqual(['synthetic-1']);
    await shortcut.click();
    await expect(calendar).toHaveCount(0);
    await expect(shortcut).toBeVisible();
    await shortcut.click();
    await expect(calendar).toHaveAttribute('data-phase', 'lost');
    await expect(shortcut.locator('openg7-engine-motor')).toHaveAttribute(
      'data-state',
      'error'
    );
    await shortcut.click();
    await expect(calendar).toHaveCount(0);
    await schedule.click();
    await expect(cards).toHaveCount(3);
    await expect(cards.first()).toContainText('Scheduled partner');
    await expect(cards.first().locator('time')).toHaveAttribute(
      'datetime',
      '2030-05-11T12:00:00Z'
    );
    await expect(cards.nth(1)).toContainText('Créneau expiré');
    await expect(cards.last()).toContainText('Individual partner');
    await expect(cards.locator('button')).toHaveCount(0);
    await expect(cards.locator('[data-og7="cohere-slot"]')).toHaveCount(1);
    await expect(cards.nth(1)).toContainText('Créneau choisi par Cohere');
    await expect(
      page.getByRole('heading', { name: 'Sans horaire' })
    ).toBeVisible();
    await page
      .getByRole('button', { name: 'Programmée (1)', exact: true })
      .click();
    await expect(cards).toHaveCount(1);
    await expect(cards).toContainText('Scheduled partner');
    await page.keyboard.press('Escape');
    await page.locator('[data-og7="engine-groups"]').click();
    await expect(preview).toContainText('Partner 1');
    await expect(preview).toContainText('Approved copy');
    await expect(preview).toContainText('2 partenaires');
    await page.screenshot({ path: test.info().outputPath('supervision.png') });
    await page
      .getByRole('button', { name: 'Publication suivante', exact: true })
      .click();
    await expect(preview.locator('h3')).toHaveText('Partner 2');
    await diagnostics.click();
    await expect(activity).toBeVisible();
    await monitor.click();
    await expect(activity).toBeHidden();
    await expect(preview.locator('h3')).toHaveText('Partner 2');
    await page
      .locator(inspectorSelector)
      .getByRole('button', { name: 'Actualiser', exact: true })
      .click();
    await expect(preview.locator('h3')).toHaveText('Partner 2');
    await expect
      .poll(() =>
        page
          .locator(inspectorSelector)
          .evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
      )
      .toBe(true);
    await schedule.click();
    await expect(cards).toHaveCount(2);
    await expect(cards.first()).toContainText('Créneau expiré');
    await cards.first().locator('summary').click();
    await expect(cards.first().locator('.copy')).toBeVisible();
    await page
      .getByRole('button', { name: 'LinkedIn (0)', exact: true })
      .click();
    await expect(cards).toHaveCount(0);
    await page
      .getByRole('button', { name: 'Facebook (2)', exact: true })
      .click();
    await expect(cards).toHaveCount(2);
    expect(writes).toEqual([]);
  });

for (const language of ['fr-CA', 'en']) {
  for (const width of [390, 768, 1024, 1440, 1920]) {
    test(`assembly reads in order and inspects without writes in ${language} at ${width}`, async ({
      page
    }, info) => {
      const { options, writes, reads } = await engineRoomFixture(page);
      options.snapshot = {
        ...options.snapshot,
        publications: {
          ...options.snapshot.publications,
          preparation: { individual: 0, collective: 3, waitingForGroup: 2 },
          deliveries: options.snapshot.publications.deliveries.map((job) => ({
            ...job,
            publicationFormat: 'individual_text' as const,
            status: 'approved' as const
          })),
          feeds: [
            ...options.snapshot.publications.feeds,
            ...options.snapshot.publications.feeds.map((feed) => ({
              ...feed,
              id: feed.id.replace('openg7:', 'openg20:') as typeof feed.id
            }))
          ]
        }
      };
      await page.addInitScript(
        (locale) => localStorage.setItem('openg7.language', locale),
        language
      );
      await page.setViewportSize({ width, height: 1000 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
      const inspector = page.locator(inspectorSelector);
      const line = page.locator('[data-og7="engine-assembly-line"]');
      await expect(line.locator(':scope > li')).toHaveCount(9);
      await expect(inspector).toBeHidden();
      await expect(line.locator('[aria-pressed="true"]')).toHaveCount(0);
      await expect(page.locator('[data-og7="engine-feed"]')).toHaveCount(4);
      await expect(
        page.locator('[data-og7="engine-light-legend"]')
      ).toHaveCount(1);
      await expect(
        page.locator('[data-og7="engine-secondary-supervision"]')
      ).not.toHaveAttribute('open', '');
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1
        )
      ).toBe(true);
      const boxes = await line.locator(':scope > li').evaluateAll((items) =>
        items.map((item) => {
          const box = item.getBoundingClientRect();
          return { x: box.x, y: box.y, width: box.width, height: box.height };
        })
      );
      for (let i = 1; i < boxes.length; i++) {
        if (width >= 1440)
          expect(boxes[i].x).toBeGreaterThanOrEqual(
            boxes[i - 1].x + boxes[i - 1].width - 1
          );
        else
          expect(boxes[i].y).toBeGreaterThanOrEqual(
            boxes[i - 1].y + boxes[i - 1].height - 1
          );
      }
      const violations = (
        await new AxeBuilder({ page })
          .include('[data-og7="engine-room"]')
          .analyze()
      ).violations;
      expect(violations).toEqual([]);
      await page.screenshot({
        path: info.outputPath('assembly-room.png'),
        fullPage: true
      });
      const readCount = reads.length;
      const jump = page.locator('#engine-jump-select');
      const inspect = page.locator('[data-og7="engine-jump-open"]');
      const choice = inspector.locator('[data-og7="engine-inspection-choice"]');
      await expect(jump).toBeInViewport();
      await expect(jump).toHaveValue('preflight');
      const live = language === 'en' ? 'Live' : 'Réel';
      await expect(jump.locator('optgroup option')).toHaveText([
        'Facebook · OPENG7 · Simulation',
        `LinkedIn · OPENG7 · ${live}`,
        'Facebook · OPENG20 · Simulation',
        `LinkedIn · OPENG20 · ${live}`
      ]);
      const destination = options.snapshot.publications.feeds[3]!.id;
      await jump.selectOption(destination);
      await expect(jump.locator('option:checked')).toContainText(live);
      await expect(inspector).toBeHidden();
      await inspect.press('Enter');
      await expect(inspector.locator('header h2')).toBeFocused();
      await expect(choice).toHaveValue(destination);
      await choice.selectOption('validation');
      await expect(
        inspector.locator('[data-og7="engine-validation-details"]')
      ).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(inspect).toBeFocused();
      await expect(inspector).toBeHidden();
      const groups = line.locator('[data-og7="engine-groups"]');
      await expect(groups).toContainText(
        language === 'en' ? '2 waiting' : '2 en attente'
      );
      await expect(
        line.locator('[data-og7="engine-publications"]')
      ).toContainText(language === 'en' ? 'Scheduled' : 'Envoi programmé');
      await groups.click();
      await expect(
        inspector.locator('[data-og7="engine-groups-details"]')
      ).toContainText(
        language === 'en'
          ? 'Of which waiting for a group'
          : 'Dont en regroupement'
      );
      await page.keyboard.press('Escape');
      await expect(groups).toBeFocused();
      const preflight = page.locator('[data-og7="engine-preflight"]');
      await preflight.focus();
      await page.keyboard.press('Enter');
      await expect(inspector).toBeVisible();
      await expect(inspector.locator('header h2')).toBeFocused();
      expect(
        await inspector.evaluate(
          (element) => element.scrollWidth <= element.clientWidth + 1
        )
      ).toBe(true);
      expect(
        (await new AxeBuilder({ page }).include('#room-inspector').analyze())
          .violations
      ).toEqual([]);
      await page.screenshot({
        path: info.outputPath('assembly-inspection.png'),
        fullPage: true
      });
      await page.keyboard.press('Escape');
      await expect(inspector).toBeHidden();
      await expect(preflight).toBeFocused();
      const calendar = page.locator(
        '[data-og7="engine-assembly-line"] [data-og7="engine-calendar-ai"] button'
      );
      await calendar.click();
      await expect(inspector.locator('header h2')).toContainText(
        'Calendrier AI'
      );
      // A second stage can replace the open inspection without another API read.
      const gate = page.locator('[data-og7="engine-validation"]');
      await gate.focus();
      await page.keyboard.press('Enter');
      await expect(
        inspector.locator('[data-og7="engine-validation-details"]')
      ).toContainText(
        language === 'en' ? 'remain separate' : 'restent distinctes'
      );
      await expect(
        inspector.locator('[data-og7="engine-validation-details"] a')
      ).toHaveCount(2);
      await page.locator('[data-og7="engine-inspector-close"]').click();
      await expect(gate).toBeFocused();
      await expect(inspector).toBeHidden();
      expect(reads).toHaveLength(readCount);
      expect(writes).toEqual([]);
    });
  }
}

test('assembly preserves exact scope, destination settings and nested modal focus', async ({
  page
}) => {
  const { writes } = await engineRoomFixture(page);
  await page.goto(
    path + '?sponsorshipId=' + engineSponsorId + '&decisionId=decision-fixture'
  );
  await expect(page.locator(inspectorSelector)).toBeHidden();
  const destination = page.locator('[data-og7="engine-feed"]').first();
  await destination.click();
  const settings = page.locator('[data-og7="engine-settings-link"]');
  await expect(settings).toHaveAttribute('href', /sponsorshipId=/);
  await expect(settings).toHaveAttribute('href', /decisionId=decision-fixture/);
  const node = page.locator(
    '[data-og7="engine-configuration-node"][data-og7-id="rules"]'
  );
  await node.click();
  await expect(page.locator('dialog[open]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator(inspectorSelector)).toBeVisible();
  await expect(node).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator(inspectorSelector)).toBeHidden();
  await expect(destination).toBeFocused();
  expect(new URL(page.url()).searchParams.get('sponsorshipId')).toBe(
    engineSponsorId
  );
  expect(new URL(page.url()).searchParams.get('decisionId')).toBe(
    'decision-fixture'
  );
  expect(writes).toEqual([]);
});

for (const [language, width] of [
  ['fr-CA', 320],
  ['en', 390],
  ['fr-CA', 1440]
] as const) {
  test(`calendar slots and processing details are keyboard accessible in ${language} at ${width}`, async ({
    page
  }, info) => {
    const { options, writes } = await engineRoomFixture(page);
    const slot = {
      startsAt: '2030-03-10T22:00:00Z',
      timezone: 'America/Toronto',
      reason: 'Synthetic proposal'
    };
    const reservedAt = '2030-03-11T00:31:00Z';
    const model = 'synthetic-model-' + 'x'.repeat(60);
    options.snapshot = {
      ...options.snapshot,
      preflight: {
        ...options.snapshot.preflight,
        connectorEnabled: true,
        lastWorkerSeenAt: new Date().toISOString()
      },
      calendarAi: {
        available: true,
        partial: false,
        jobs: [
          {
            id: 'synthetic-job',
            contributionId: engineSponsorId,
            state: 'review_ready',
            errorCode: null,
            simulated: false,
            provider: 'synthetic-provider',
            model,
            estimatedCostUsd: null,
            slots: [
              { ...slot, id: 'first', feedId: 'openg7:facebook' },
              {
                ...slot,
                id: 'second',
                feedId: 'openg20:linkedin',
                reservation: {
                  slotId: 'reserved',
                  batchId: 'batch',
                  confirmedAt: '2030-03-09T12:00:00Z',
                  startsAt: reservedAt
                }
              },
              { ...slot, id: 'third', feedId: 'openg7:linkedin', expired: true }
            ]
          }
        ]
      }
    };
    await page.addInitScript(
      (locale) => localStorage.setItem('openg7.language', locale),
      language
    );
    await page.setViewportSize({ width, height: 900 });
    await page.goto(path + '?engine=calendar');
    const inspector = page.locator(inspectorSelector);
    const panel = inspector.locator('#calendar-ai-proposals');
    const en = language === 'en';
    await expect(panel.getByRole('link')).toHaveAccessibleName(
      en ? 'Open calendar' : 'Ouvrir le calendrier'
    );
    await expect(panel.getByText(en ? '3 slots' : '3 créneaux')).toBeVisible();
    const times = panel.locator('time');
    await expect(times.nth(1)).toHaveAttribute('datetime', reservedAt);
    await expect(times.nth(1)).toContainText(en ? '8:31 PM' : '20 h 31');
    await expect(times.nth(1)).toContainText(en ? 'Reserved' : 'Réservé');
    await expect(times.nth(2)).toContainText(en ? 'Expired' : 'Expiré');
    await inspector.screenshot({ path: info.outputPath('calendar.png') });
    const reason = panel.getByText(slot.reason).first();
    await expect(reason).toBeHidden();
    await panel.getByRole('link').focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(reason).toBeVisible();
    await expect(panel.getByText(model)).toBeHidden();
    await panel
      .getByText(en ? 'Processing details' : 'Détails du traitement')
      .press('Space');
    await expect(panel.getByText(model)).toBeVisible();
    await expect(
      panel.getByText(en ? /Cost unknown/ : /Coût inconnu/)
    ).toBeVisible();
    expect(
      await inspector.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
    ).toBe(true);
    expect(
      (
        await new AxeBuilder({ page })
          .include('#calendar-ai-proposals')
          .analyze()
      ).violations
    ).toEqual([]);
    expect(writes).toEqual([]);
  });
}

for (const state of [
  'review_ready',
  'blocked',
  'unavailable',
  'stale',
  'future-signal'
] as const) {
  test(`assembly calendar retains ${state} observations without reservation or sending`, async ({
    page
  }) => {
    const { options, writes } = await engineRoomFixture(page);
    options.snapshot = {
      ...options.snapshot,
      observedAt:
        state === 'stale' ? '2000-01-01T00:00:00Z' : new Date().toISOString(),
      preflight: {
        ...options.snapshot.preflight,
        connectorEnabled: true,
        lastWorkerSeenAt:
          state === 'future-signal'
            ? '2099-01-01T00:00:00Z'
            : new Date().toISOString()
      },
      calendarAi: {
        available: state !== 'unavailable',
        partial: true,
        jobs: [
          {
            id: 'synthetic-job',
            contributionId: engineSponsorId,
            state: state === 'blocked' ? 'blocked' : 'review_ready',
            errorCode: state === 'blocked' ? 'SOURCE_CHANGED' : null,
            simulated: true,
            slots: [
              {
                id: 'synthetic-slot',
                startsAt: '2030-03-10T22:00:00Z',
                timezone: 'America/Toronto',
                feedId: 'openg7:facebook',
                reason: 'Synthetic proposal'
              }
            ]
          }
        ]
      }
    };
    await page.goto(path);
    const turbine = page.locator(
      '[data-og7="engine-assembly-line"] [data-og7="engine-calendar-ai"]'
    );
    if (['unavailable', 'stale', 'future-signal'].includes(state)) {
      await expect(turbine.locator('openg7-engine-motor')).toHaveAttribute(
        'data-state',
        'unknown'
      );
    }
    await turbine.getByRole('button').click();
    const details = page.locator(inspectorSelector);
    if (state === 'blocked')
      await expect(details).toContainText('SOURCE_CHANGED');
    else await expect(details).toContainText('Synthetic proposal');
    await expect(details).toContainText('IA simulée');
    await expect(details.locator('#calendar-ai-proposals > a')).toHaveAttribute(
      'href',
      '/admin/fundraiser/publications/calendar'
    );
    expect(writes).toEqual([]);
  });
}

test('assembly fails explicitly, retains no private inspector and supports direct inspection links', async ({
  page
}) => {
  const { options, writes } = await engineRoomFixture(page);
  await page.goto(path + '?engine=preflight');
  await expect(page.locator(inspectorSelector)).toBeVisible();
  options.fail = true;
  await page.locator('[data-og7="engine-room-refresh"]').click();
  await expect(page.locator(inspectorSelector)).toHaveCount(0);
  await expect(
    page.locator('[data-og7="engine-room"] [role="alert"]')
  ).toBeVisible();
  expect(writes).toEqual([]);
});
