import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';

import { expect, test } from './support/test.js';
import { engineRoomFixture, engineSponsorId } from './support/engine-room.js';

const ids = Array.from(
  { length: 5 },
  (_, index) => `30000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`
);
const channels = ['facebook', 'facebook', 'linkedin', 'linkedin', 'website'];
const formats = [
  'collective_text',
  'individual_text',
  'collective_text',
  'individual_text',
  null
];
const benefits = [
  'facebook_batch',
  'facebook_individual',
  'linkedin_batch',
  'linkedin_individual',
  'website_mention'
];

async function fixture(
  page: Page,
  locale: string,
  width: number,
  machine: {
    available?: boolean;
    enabled?: boolean;
    runtime?: 'running' | 'stopped' | 'unknown';
    processing?: boolean;
    runtimeAge?: number;
    snapshotAge?: number;
    missionStatus?: string;
    missionError?: string;
  } = {}
) {
  const { writes, options } = await engineRoomFixture(page);
  options.snapshot = {
    ...options.snapshot,
    observedAt: new Date(Date.now() - (machine.snapshotAge ?? 0)).toISOString(),
    preflight: {
      ...options.snapshot.preflight,
      available: machine.available ?? true,
      connectorEnabled: machine.enabled ?? true
    }
  };
  await page.route('**/api/admin/engine-room/preflight-runtime', (route) =>
    route.fulfill({
      json: {
        environment: 'development',
        target: 'preflight',
        state: machine.runtime ?? 'running',
        observedAt: new Date(
          Date.now() - (machine.runtimeAge ?? 0)
        ).toISOString(),
        operation: null
      }
    })
  );
  const state = {
    version: 1,
    count: 5,
    complete: false,
    denied: false,
    unavailable: false,
    unknown: false,
    simulated: false,
    reads: 0,
    examined: ''
  };
  const obligations = () =>
    ids.slice(0, state.count).map((id, index) => ({
      id,
      contributionId: engineSponsorId,
      commitmentId: 'synthetic-agreement',
      benefitId: benefits[index],
      channel: channels[index],
      target: 'openg7',
      ordinal: 1,
      state: state.complete ? 'fulfilled' : 'pending',
      version: 1,
      blockedReason: null,
      format: formats[index],
      fulfilmentEvidenceId: state.complete ? 'proof-' + id : null
    }));
  const progress = () => ({
    contributionId: engineSponsorId,
    reference: 'SYNTHETIC-PUBLICATIONS',
    companyName: 'Synthetic publisher',
    version: 'dossier-v1',
    amountMinor: 1500,
    currency: 'CAD',
    paymentStatus: 'paid',
    reviewStatus: 'approved',
    publicConsent: true,
    publicEligible: false,
    feedStatus: 'hidden',
    commitment: state.unknown
      ? null
      : {
          id: 'synthetic-agreement',
          contributionId: engineSponsorId,
          state: 'active',
          provenance: 'accepted_offer',
          version: 1,
          offer: { benefits: [] },
          obligations: obligations()
        },
    milestones: [],
    next: {
      tab: 'publication',
      reason: 'publication_preparation_required',
      adminUrl: '/admin/fundraiser/sponsors'
    },
    documents: [],
    publications: state.simulated
      ? [
          {
            id: 'simulated-draft',
            obligationId: ids[1],
            channel: 'facebook',
            target: 'openg7',
            status: 'published',
            deliveryStatus: 'published',
            deliveryMode: 'mock',
            scheduledAt: null,
            publishedAt: '2026-12-05T12:00:00Z'
          }
        ]
      : [],
    publicationWorkflow: {
      state: state.complete ? 'complete' : 'action_required',
      responsibility: state.complete ? 'none' : 'admin',
      reason: 'publication_preparation_required',
      obligations: obligations().map((o) => ({
        obligationId: o.id,
        channel: o.channel,
        target: o.target,
        ordinal: o.ordinal,
        state: state.complete ? 'complete' : 'action_required',
        responsibility: state.complete ? 'none' : 'admin',
        reason: 'publication_preparation_required',
        deliveryId: null,
        scheduledAt: null
      }))
    },
    qualifiedFulfilmentEvidenceIds: state.complete
      ? obligations().map((o) => 'proof-' + o.id)
      : [],
    fulfilmentEvidence: state.complete
      ? obligations().map((o) => ({
          id: 'proof-' + o.id,
          obligationId: o.id,
          deliveryId: null,
          channel: o.channel,
          target: o.target,
          provenance:
            o.channel === 'website' ? 'website_verified' : 'provider_verified',
          deliveredAt: '2026-12-05T12:00:00Z',
          externalPostUrl: null,
          visibility: 'visible',
          visibilityObservedAt: '2026-12-05T12:00:00Z'
        }))
      : [],
    refund: {
      workflow: 'none',
      state: 'not_required',
      confirmedAmountMinor: 0,
      creditMissing: false,
      hasError: false
    },
    failedEmails: [],
    failedStripeEvents: []
  });
  await page.addInitScript((language) => {
    localStorage.setItem('openg7.language', language);
    sessionStorage.setItem(
      'og7-admin-sandbox-checkout:v1',
      JSON.stringify({
        checkoutId: 'cs_test_publication_cards',
        kind: 'sponsorship_interest',
        amountMinor: 1500,
        publicConsent: true
      })
    );
  }, locale);
  await page.route('**/openg7-sandbox.json', (route) =>
    route.fulfill({
      json: {
        version: 1,
        enabled: true,
        stripeBasePath: '/__sandbox/stripe',
        preflight: true
      }
    })
  );
  await page.route('**/api/admin/contributions*', (route) =>
    route.fulfill({
      json: {
        contributions: [
          {
            id: engineSponsorId,
            stripe_session_id: 'cs_test_publication_cards',
            currency: 'CAD',
            payment_status: 'paid'
          }
        ]
      }
    })
  );
  await page.route('**/api/admin/payment-journey*', (route) =>
    route.fulfill({
      json: {
        status: 'ok',
        generatedAt: new Date().toISOString(),
        journey: {
          contributionId: engineSponsorId,
          reference: 'SYNTHETIC-PUBLICATIONS',
          contributionType: 'sponsorship_interest',
          amountMinor: 1500,
          currency: 'CAD',
          paymentStatus: 'paid',
          state: state.complete ? 'complete' : 'action_required',
          completed: 6,
          total: 7,
          steps: [
            {
              id: 'publication',
              state: state.complete ? 'complete' : 'pending',
              reason: 'publication_preparation_required',
              responsibility: 'admin',
              adminUrl:
                '/admin/fundraiser/sponsors?sponsorshipId=' +
                engineSponsorId +
                '&tab=publication'
            }
          ],
          next: null
        }
      }
    })
  );
  await page.route('**/api/admin/sponsorships/progress?*', (route) => {
    state.reads++;
    return route.fulfill({
      status: state.denied ? 403 : state.unavailable ? 503 : 200,
      json: state.denied
        ? { code: 'FORBIDDEN' }
        : { status: 'ok', dossier: progress() }
    });
  });
  await page.route('**/api/admin/preflight/desk?*', (route) =>
    route.fulfill({
      json: {
        orders: [],
        generatedAt: new Date().toISOString(),
        summary: {
          total: 0,
          toPrepare: 0,
          toReview: 0,
          toDeliver: 0,
          delivered: 0,
          excludedAdjusted: 0,
          orders: 0,
          scope: 'recorded_promised_services',
          preflightLink: 'unverified'
        },
        pagination: { page: 1, pageSize: 50, totalItems: 0, totalPages: 1 }
      }
    })
  );
  await page.route(
    '**/api/admin/sponsorships/publication-workshop?*',
    (route) =>
      route.fulfill({
        json: {
          contributionId: engineSponsorId,
          enabled: true,
          sourceVersion: 1,
          sourceSnapshotDigest: 'synthetic-digest',
          mission: machine.processing
            ? {
                id: 'synthetic-mission',
                status: machine.missionStatus ?? 'running',
                delivery: 'acknowledged',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                errorCode: machine.missionError ?? null
              }
            : null,
          history: [],
          canPrepare: true,
          canAdopt: true,
          proposal: machine.processing
            ? null
            : {
                id: 'synthetic-proposal',
                version: state.version,
                sourceVersion: 1,
                obsolete: false,
                adoptedAt: null,
                provenance: { simulated: true, provider: 'mock' },
                editorialPreparation: {
                  sourceVersion: 1,
                  sourceSnapshotDigest: 'synthetic-digest',
                  sourceCommitmentId: 'synthetic-agreement',
                  commitmentVersion: 1,
                  state: 'ready_for_review',
                  publicationAuthorized: false,
                  common: { missingInformation: [] },
                  variants: obligations()
                    .filter((_, index) => index % 2 === 0)
                    .map((o) => ({
                      obligationId: o.id,
                      obligationVersion: 1,
                      destination: o.channel,
                      version: state.version,
                      summary: 'Synthetic existing proposal for ' + o.channel,
                      title: 'Synthetic title',
                      body: 'Synthetic saved content'
                    }))
                }
              }
        }
      })
  );
  await page.route(
    '**/api/admin/sponsorships/preparation/service?*',
    (route) => {
      state.examined =
        new URL(route.request().url()).searchParams.get('obligationId') ?? '';
      return route.fulfill({ status: 404, json: { code: 'NOT_FOUND' } });
    }
  );
  await page.setViewportSize({ width, height: 1100 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/admin/fundraiser/engine-room?simulation=1');
  await page
    .locator(
      '[data-og7="simulation-launch-panel"] [data-og7="sandbox-payment-accept"]'
    )
    .check();
  await page
    .locator(
      '[data-og7="simulation-launch-panel"] [data-og7="sandbox-payment-create"]'
    )
    .click();
  const panel = page.locator('[data-og7="sandbox-publications"]');
  await expect(
    panel.locator('[data-og7="sandbox-publication-shortcut"]')
  ).toHaveCount(5);
  return { state, panel, writes };
}

export function registerSandboxPublicationShortcutsTests() {
  for (const locale of ['fr-CA', 'en'])
    for (const width of [390, 1440]) {
      test(`Sandbox publication shortcuts preserve each service and its exact navigation in ${locale} at ${width}`, async ({
        page
      }, info) => {
        const { state, panel, writes } = await fixture(page, locale, width);
        const cards = panel.locator(
          '[data-og7="sandbox-publication-shortcut"]'
        );
        const turbine = panel.locator(
          '[data-og7="sandbox-publication-turbine"]'
        );
        await panel
          .locator('[data-og7="sandbox-preflight-machine"] summary')
          .click();
        await expect(turbine).toBeVisible();
        await expect(turbine).toContainText('Preflight');
        const turbineUrl = new URL(
          (await turbine.getAttribute('href'))!,
          page.url()
        );
        expect(turbineUrl.pathname).toBe('/admin/fundraiser/preflight');
        expect(turbineUrl.searchParams.get('workshopSponsorshipId')).toBe(
          engineSponsorId
        );
        expect(turbineUrl.searchParams.get('simulationReturn')).toBe('1');
        await expect(panel.locator('progress')).toHaveAttribute('value', '0');
        await expect(cards.nth(0)).toHaveAttribute('data-state', 'proposal');
        await expect(cards.nth(1)).toHaveAttribute('data-state', 'waiting');
        await expect(cards.nth(0)).toContainText(
          locale === 'en' ? 'Collective text' : 'Texte collectif'
        );
        await expect(cards.nth(1)).toContainText(
          locale === 'en' ? 'Individual text' : 'Texte individuel'
        );
        await expect(cards.nth(0)).toContainText('v1');
        await expect(cards.nth(1)).not.toContainText('v1');
        const names = await cards.evaluateAll((elements) =>
          elements.map((el) => el.getAttribute('aria-label'))
        );
        expect(new Set(names).size).toBe(5);
        const originalHeight = await cards
          .nth(0)
          .evaluate((el) => el.getBoundingClientRect().height);
        if (width >= 1440)
          expect(
            await cards.evaluateAll(
              (elements) =>
                new Set(
                  elements.map((el) =>
                    Math.round(el.getBoundingClientRect().top)
                  )
                ).size
            )
          ).toBe(1);
        await cards.nth(0).focus();
        await expect(cards.nth(0).getByRole('tooltip')).toBeVisible();
        await expect(cards.nth(0).getByRole('tooltip')).toContainText(
          'Synthetic existing proposal'
        );
        expect(
          await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
        ).toBe(true);
        expect(
          (
            await new AxeBuilder({ page })
              .include('[data-og7="sandbox-publications"]')
              .analyze()
          ).violations
        ).toEqual([]);
        await cards.nth(0).evaluate((el) => (el as HTMLElement).blur());
        // Capture the whole workspace without the drawer's fixed footer covering it.
        await page.setViewportSize({ width, height: 2500 });
        await panel.evaluate((el) => el.scrollIntoView({ block: 'start' }));
        await panel.screenshot({
          path: info.outputPath(`publication-shortcuts-${locale}-${width}.png`)
        });
        await page.setViewportSize({ width, height: 1100 });
        const expected = new URL(
          (await cards.nth(1).getAttribute('href'))!,
          page.url()
        );
        expect(expected.pathname).toBe('/admin/fundraiser/preflight');
        expect(expected.searchParams.get('sponsorshipId')).toBe(
          engineSponsorId
        );
        expect(expected.searchParams.get('obligationId')).toBe(ids[1]);
        await cards.nth(1).focus();
        await page.keyboard.press('Enter');
        await expect.poll(() => state.examined).toBe(ids[1]);
        const back = page.locator('[data-og7="publication-simulation-return"]');
        await expect(back).toBeVisible();
        state.version = 2;
        await back.click();
        await expect(cards.nth(0)).toContainText('v2');
        state.simulated = true;
        await page.locator('[data-og7="simulation-refresh"]').click();
        await expect(cards.nth(1)).toHaveAttribute('data-state', 'simulated');
        await expect(panel.locator('progress')).toHaveAttribute('value', '0');
        state.complete = true;
        await page.locator('[data-og7="simulation-refresh"]').click();
        await expect(panel.locator('progress')).toHaveAttribute('value', '5');
        await expect(cards).toHaveCount(5);
        await expect(cards.nth(0)).toHaveAttribute('data-state', 'delivered');
        await expect
          .poll(() =>
            cards.nth(0).evaluate((el) => el.getBoundingClientRect().height)
          )
          .toBeLessThan(originalHeight);
        await expect(
          panel.locator('[data-og7="sandbox-publication-open"]')
        ).toBeVisible();
        await panel
          .locator('[data-og7="sandbox-publication-diagnostic-open"]')
          .focus();
        await page.keyboard.press('Enter');
        await expect(
          page.locator('[data-og7="sandbox-publications"]')
        ).toHaveCount(0);
        await expect(page).toHaveURL(/engine=preflight/);
        expect(writes).toEqual([]);
      });
    }

  for (const scenario of [
    {
      name: 'human intervention keeps the machine idle without a technical alert',
      machine: {},
      expected: 'verified',
      error: false,
      moving: false
    },
    {
      name: 'confirmed processing animates the conveyor and turbine',
      machine: { processing: true },
      expected: 'running',
      error: false,
      moving: true
    },
    {
      name: 'stopped service exposes a mechanical diagnostic',
      machine: { runtime: 'stopped' as const, processing: true },
      expected: 'error',
      error: true,
      moving: false
    },
    {
      name: 'disabled integration exposes a mechanical diagnostic',
      machine: { enabled: false },
      expected: 'error',
      error: true,
      moving: false
    },
    {
      name: 'unavailable integration stops the conveyor',
      machine: { available: false, processing: true },
      expected: 'error',
      error: true,
      moving: false
    },
    {
      name: 'stale runtime never animates processing',
      machine: { runtimeAge: 60000, processing: true },
      expected: 'unknown',
      error: false,
      moving: false
    },
    {
      name: 'stale integration observation never animates processing',
      machine: { snapshotAge: 240000, processing: true },
      expected: 'verified',
      error: false,
      moving: false
    },
    {
      name: 'missing source information is an operational intervention',
      machine: { processing: true, missionStatus: 'waiting_input' },
      expected: 'verified',
      error: false,
      moving: false
    },
    {
      name: 'updated source does not claim a mechanical failure',
      machine: {
        processing: true,
        missionStatus: 'superseded',
        missionError: 'SOURCE_UPDATED'
      },
      expected: 'verified',
      error: false,
      moving: false
    },
    {
      name: 'failed preparation exposes a technical diagnostic',
      machine: {
        processing: true,
        missionStatus: 'failed',
        missionError: 'PREFLIGHT_LEASE_EXPIRED'
      },
      expected: 'verified',
      error: true,
      moving: false
    }
  ])
    test('Sandbox production line ' + scenario.name, async ({ page }, info) => {
      const { panel, writes } = await fixture(
        page,
        'fr-CA',
        1440,
        scenario.machine
      );
      const motor = panel.locator('[data-og7="sandbox-preflight-machine"]');
      await expect(motor).toHaveAttribute('data-state', scenario.expected);
      await expect(
        panel.locator('[data-og7="sandbox-publication-diagnostics"]')
      ).toHaveAttribute('data-error', String(scenario.error));
      await expect(
        panel.locator(
          '[data-og7="sandbox-publication-shortcut"][data-moving="true"]'
        )
      ).toHaveCount(scenario.moving ? 2 : 0);
      await expect(panel.locator('progress')).toHaveAttribute('value', '0');
      if (scenario.moving) {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await expect
          .poll(() =>
            panel
              .locator('[data-og7="chain-preflight-motor"]')
              .evaluate((el) => el.getAnimations({ subtree: true }).length)
          )
          .toBeGreaterThan(0);
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await expect
          .poll(() =>
            panel
              .locator('[data-og7="chain-preflight-motor"]')
              .evaluate((el) => el.getAnimations({ subtree: true }).length)
          )
          .toBe(0);
      }
      await panel.screenshot({ path: info.outputPath('production-line.png') });
      expect(writes).toEqual([]);
    });
  test('Sandbox publication shortcuts follow changed membership and clear unavailable or forbidden data', async ({
    page
  }) => {
    const { state, panel, writes } = await fixture(page, 'fr-CA', 390);
    const cards = panel.locator('[data-og7="sandbox-publication-shortcut"]');
    state.count = 2;
    await page.locator('[data-og7="simulation-refresh"]').click();
    await expect(cards).toHaveCount(2);
    state.unavailable = true;
    await page.locator('[data-og7="simulation-refresh"]').click();
    await expect(panel.getByRole('alert')).toBeVisible();
    await expect(cards).toHaveCount(0);
    state.unavailable = false;
    state.unknown = true;
    await page.locator('[data-og7="simulation-refresh"]').click();
    await expect(cards).toHaveCount(0);
    await expect(
      panel.getByRole('status').filter({ hasText: 'Accord à vérifier' })
    ).toBeVisible();
    await expect(panel.locator('progress')).toHaveCount(0);
    state.unknown = false;
    state.count = 0;
    await page.locator('[data-og7="simulation-refresh"]').click();
    await expect(
      panel.getByRole('status').filter({ hasText: 'Aucune prestation' })
    ).toBeVisible();
    await expect(panel.locator('progress')).toHaveCount(0);
    state.denied = true;
    await page.locator('[data-og7="simulation-refresh"]').click();
    await expect(panel.getByRole('alert')).toBeVisible();
    await expect(cards).toHaveCount(0);
    expect(writes).toEqual([]);
  });
}
