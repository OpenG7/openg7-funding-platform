import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import type {
  CalendarAiObservation,
  CalendarAiProvenance,
  SponsorshipProgressPublication,
  SponsorshipPublicationWorkflowObligation
} from '@openg7/funding-core';

import { expect, test } from './support/test.js';
import {
  serviceReceipt,
  webBody
} from './support/preparation-receipts-fixtures.js';
import {
  engineRoomFixture,
  engineSponsorId,
  engineDeliveryId,
  engineSnapshot
} from './support/engine-room.js';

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

function calendarSlots(): CalendarAiObservation {
  return {
    available: true,
    partial: false,
    jobs: [
      {
        id: 'synthetic-calendar',
        contributionId: engineSponsorId,
        sourceVersion: 1,
        state: 'review_ready',
        simulated: true,
        errorCode: null,
        requiresConfirmation: true,
        obligationIds: [ids[0]],
        slots: [
          {
            id: 'synthetic-slot',
            obligationId: ids[0],
            startsAt: '2030-03-10T22:00:00Z',
            feedId: 'openg7:facebook',
            timezone: 'America/Toronto',
            reason: 'Synthetic slot'
          }
        ]
      }
    ]
  };
}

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
    calendar?: CalendarAiObservation;
    signalAge?: number;
    laterPassage?: boolean;
    wrongProvider?: boolean;
    controls?: boolean;
    role?: 'owner' | 'operator' | 'reader';
  } = {}
) {
  const { writes, options } = await engineRoomFixture(
    page,
    machine.controls ? 'cookie' : 'token'
  );
  if (machine.controls) {
    await page.route('**/api/admin/auth/current', (route) =>
      route.fulfill({
        json: {
          id: 'synthetic-owner',
          sessionId: 'synthetic-session',
          displayName: 'Synthetic owner',
          role: machine.role ?? 'owner',
          expiresAt: '2099-01-01T00:00:00Z'
        }
      })
    );
    await page.route(
      '**/api/admin/sponsorships/media/approve-all/plan',
      (route) =>
        route.fulfill({
          json: {
            kind: 'approve_all',
            contributionId: engineSponsorId,
            revision: 'synthetic-media-v1',
            candidates: [],
            summary: { blocked: 0, notProcessable: 0 }
          }
        })
    );
  }
  await page.route('**/api/admin/sponsorships/media/workspace?*', (route) =>
    route.fulfill({
      json: {
        contributionId: engineSponsorId,
        revision: 'synthetic-media-v1',
        assets: [],
        preparationObligations: [],
        preparationAssignments: [],
        rules: [],
        batches: [],
        writable: false
      }
    })
  );
  const signalAt =
    machine.signalAge === undefined
      ? null
      : new Date(Date.now() - machine.signalAge).toISOString();
  options.snapshot = {
    ...options.snapshot,
    observedAt: new Date(Date.now() - (machine.snapshotAge ?? 0)).toISOString(),
    preflight: {
      ...options.snapshot.preflight,
      lastWorkerSeenAt: signalAt,
      available: machine.available ?? true,
      connectorEnabled: machine.enabled ?? true
    },
    publications: {
      ...options.snapshot.publications,
      workerActivity: signalAt
        ? {
            available: true,
            lastSeenAt: signalAt,
            lastCycleStartedAt: signalAt,
            lastCycleCompletedAt: null,
            lastPausedAt: null,
            lastErrorAt: null,
            lastErrorCode: null
          }
        : null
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
    publishing: false,
    publications: [] as SponsorshipProgressPublication[],
    workflow: new Map<
      string,
      Partial<SponsorshipPublicationWorkflowObligation>
    >(),
    proofUrls: new Map<string, string>(),
    drafts: [] as string[],
    blockers: [] as string[],
    reads: 0,
    examined: '',
    adoptions: 0,
    held: !machine.controls,
    summary: 'Synthetic initial summary'
  };
  const obligations = () =>
    ids.slice(0, state.count).map((id, index) => ({
      id,
      contributionId: engineSponsorId,
      commitmentId: 'synthetic-agreement',
      benefitId: benefits[index],
      channel: channels[index],
      target: 'openg7',
      ordinal: machine.laterPassage && index === 3 ? 2 : 1,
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
    reviewStatus: machine.controls ? 'pending_review' : 'approved',
    website: {
      visible: !state.held,
      held: state.held,
      version: state.held ? 'v2' : 'v1',
      canPublish: false,
      blockers: []
    },
    publicConsent: !machine.controls,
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
    publicationBlockers: state.blockers,
    publications:
      state.simulated || state.publishing
        ? [
            {
              id: 'simulated-draft',
              obligationId: ids[1],
              channel: 'facebook',
              target: 'openg7',
              status: state.publishing ? 'approved' : 'published',
              deliveryStatus: state.publishing ? 'publishing' : 'published',
              deliveryMode: 'mock',
              scheduledAt: null,
              publishedAt: state.publishing ? null : '2026-12-05T12:00:00Z'
            }
          ]
        : state.publications,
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
        scheduledAt: null,
        ...state.workflow.get(o.id)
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
          externalPostUrl: state.proofUrls.get(o.id) ?? null,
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
        preflightProvider: machine.wrongProvider ? 'cohere' : 'mock',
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
        orders: state.drafts.length
          ? [
              {
                contributionId: engineSponsorId,
                services: state.drafts.map((body, index) => ({
                  ...obligations()[index],
                  obligationState: 'pending',
                  stage: 'to_deliver',
                  blocked: false,
                  blockers: [],
                  preparation: {},
                  content: { title: '', body }
                }))
              }
            ]
          : [],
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
    /\/api\/admin\/sponsorships\/publication-workshop(?:\?.*|\/adopt)$/,
    (route) => {
      if (route.request().method() === 'POST') {
        expect(route.request().url()).toMatch(/\/adopt$/);
        expect(route.request().postDataJSON()).toMatchObject({
          contributionId: engineSponsorId,
          proposalId: 'synthetic-proposal',
          expectedSourceVersion: 1
        });
        state.adoptions++;
      }
      return route.fulfill({
        json: {
          contributionId: engineSponsorId,
          enabled: true,
          sourceVersion: 1,
          sourceSnapshotDigest: 'synthetic-digest',
          calendarAi: machine.calendar,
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
          canAdopt: state.adoptions === 0 && !machine.controls,
          proposal: machine.processing
            ? null
            : {
                id: 'synthetic-proposal',
                version: state.version,
                sourceVersion: 1,
                obsolete: false,
                adoptedAt: state.adoptions ? '2026-01-02T12:00:00Z' : null,
                provenance: { simulated: true, provider: 'mock' },
                editorialPreparation: {
                  sourceVersion: 1,
                  sourceSnapshotDigest: 'synthetic-digest',
                  sourceCommitmentId: 'synthetic-agreement',
                  commitmentVersion: 1,
                  state: 'ready_for_review',
                  publicationAuthorized: false,
                  common: { missingInformation: [], sourceFacts: [] },
                  variants: obligations()
                    .filter((_, index) => index % 2 === 0)
                    .map((o) => ({
                      obligationId: o.id,
                      obligationVersion: 1,
                      destination: o.channel,
                      format:
                        o.format === 'collective_text'
                          ? 'collective'
                          : 'individual',
                      version: state.version,
                      summary: 'Synthetic existing proposal for ' + o.channel,
                      title: 'Synthetic title',
                      body: 'Synthetic saved content'
                    }))
                }
              }
        }
      });
    }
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

async function missingDraft(
  page: Page,
  locale: string,
  width: number,
  machine: Parameters<typeof fixture>[3] = {}
) {
  const { panel, writes, state } = await fixture(page, locale, width, machine);
  const selected = machine.laterPassage ? ids[3] : ids[2];
  await page.route('**/api/admin/preflight/work-sessions*', (route) =>
    route.fulfill({ json: { current: null, recent: [], command: null } })
  );
  await page.route(
    '**/api/admin/sponsorships/preparation/service?*',
    (route) => {
      const params = new URL(route.request().url()).searchParams;
      expect(params.get('sponsorshipId')).toBe(engineSponsorId);
      const id = params.get('obligationId')!;
      expect([selected, ids[2]]).toContain(id);
      state.examined = id;
      const receipt = serviceReceipt(1, engineSponsorId, [ids[4], id]);
      const service = {
        ...receipt.service,
        channel: 'linkedin',
        workflow: { ...receipt.service.workflow, channel: 'linkedin' },
        content: null
      };
      return route.fulfill({
        json: state.adoptions
          ? {
              ...receipt,
              service,
              siblings: [receipt.siblings[0], service],
              draft: {
                ...receipt.draft,
                channel: 'linkedin',
                status: 'draft',
                body: 'Synthetic adopted LinkedIn text'
              }
            }
          : {
              ...receipt,
              service,
              siblings: [receipt.siblings[0], service],
              dossier: { ...receipt.dossier, drafts: [] },
              draft: null,
              status: 'not_ready',
              canDecide: false,
              canApprove: false,
              blockers: machine.controls
                ? [
                    'service_draft_missing',
                    'sponsor_review_required',
                    'public_consent_missing'
                  ]
                : ['service_draft_missing'],
              checks: [
                {
                  code: 'public_consent',
                  state: machine.controls ? 'missing' : 'complete'
                },
                {
                  code: 'sponsor_review',
                  state: machine.controls ? 'missing' : 'complete'
                },
                { code: 'draft_moderation_review', state: 'missing' },
                { code: 'service_draft_identified', state: 'missing' }
              ]
            }
      });
    }
  );
  await panel
    .locator(
      `[data-og7="sandbox-publication-shortcut"][data-og7-id="${selected}"]`
    )
    .click();
  return { writes, state };
}

export function registerSandboxPublicationShortcutsTests() {
  for (const role of ['operator', 'reader'] as const) {
    test(`Engine workspace keeps website settings scoped to the ${role} role`, async ({
      page
    }) => {
      const { writes, panel } = await fixture(page, 'en', 1440, {
        controls: true,
        role
      });
      const url = page.url();
      await page.route(/\/api\/admin\/sponsorships\?/, (route) =>
        route.fulfill({
          json: {
            items: [
              {
                id: engineSponsorId,
                version: 'record-v1',
                payment_status: 'paid',
                sponsor_feed_channels: [],
                sponsor_feed_status: 'hidden'
              }
            ]
          }
        })
      );
      await panel
        .locator('[data-og7="sandbox-publication-open"]')
        .press('Enter');
      await page.locator('[data-og7="workshop-website"]').click();
      const hold = page.locator('[data-og7="sandbox-website-hold"]');
      if (role === 'reader') await expect(hold).toBeDisabled();
      else await expect(hold).toBeEnabled();
      await page.keyboard.press('Escape');
      await expect(
        page.locator('[data-og7="workshop-controls"]')
      ).toBeVisible();
      await expect(page).toHaveURL(url);
      expect(writes).toEqual([]);
    });
  }

  test('Engine workspace protects later passages and opens only the exact available occurrence', async ({
    page
  }) => {
    const { state, writes } = await missingDraft(page, 'fr-CA', 1440, {
      laterPassage: true
    });
    const url = page.url();
    const footer = page.locator('[data-og7="simulation-publication-footer"]');
    await expect(
      page.locator('[data-og7="examination-workshop-status"]')
    ).toContainText('passage');
    await footer.locator('[data-og7="examination-open-workshop"]').click();
    const previous = page.locator('[data-og7="workshop-current-passage"]');
    await expect(previous).toContainText('LinkedIn');
    await expect(footer.locator('[data-og7="workshop-adopt"]')).toHaveCount(0);
    await expect(
      page.locator('[data-og7="workshop-prepare"]:visible')
    ).toHaveCount(0);
    await previous.click();
    await expect(
      page.locator('[data-og7="examination-draft-steps"] li')
    ).toHaveCount(3);
    expect(state.examined).toBe(ids[2]);
    await expect(page).toHaveURL(url);
    expect(writes).toEqual([]);
  });

  test('Engine workspace blocks mock proposals when Cohere is selected, including from the conveyor', async ({
    page
  }) => {
    const { writes } = await missingDraft(page, 'en', 390, {
      wrongProvider: true
    });
    const url = page.url();
    const footer = page.locator('[data-og7="simulation-publication-footer"]');
    await expect(
      page.locator('[data-og7="examination-workshop-status"]')
    ).toContainText('provider');
    await footer.locator('[data-og7="examination-open-workshop"]').click();
    const warning = page.locator(
      '[data-og7="workshop-provider-mismatch"]:visible'
    );
    await expect(warning).toContainText('Cohere');
    await expect(footer.locator('[data-og7="workshop-adopt"]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(
      footer.locator('[data-og7="examination-open-workshop"]')
    ).toBeVisible();
    await footer.locator('[data-og7="publication-simulation-return"]').click();
    await page.locator('[data-og7="sandbox-publication-open"]').press('Enter');
    await expect(warning).toBeVisible();
    await expect(footer.locator('[data-og7="workshop-adopt"]')).toHaveCount(0);
    await expect(page).toHaveURL(url);
    expect(writes).toEqual([]);
  });

  test('Engine workspace resolves review and private Web prerequisites without leaving the workshop', async ({
    page
  }) => {
    const { state, writes } = await missingDraft(page, 'fr-CA', 390, {
      controls: true
    });
    const url = page.url();
    await page.route('**/api/admin/engine-room/sandbox-flow*', (route) =>
      route.fulfill({
        json: { enabled: true, canRun: true, reviewCurrent: false }
      })
    );
    await page.route(/\/api\/admin\/sponsorships\?/, (route) =>
      route.fulfill({
        json: {
          items: [
            {
              id: engineSponsorId,
              version: 'record-v1',
              payment_status: 'paid',
              sponsor_review_status: 'pending_review',
              sponsor_public_summary: state.summary,
              sponsor_public_slug: 'synthetic',
              sponsor_feed_channels: ['linkedin'],
              sponsor_feed_status: 'planned',
              sponsor_feed_target: 'openg7'
            }
          ]
        }
      })
    );
    await page.route(
      '**/api/admin/sponsorships/website-visibility',
      (route) => {
        expect(route.request().postDataJSON()).toMatchObject({
          contributionId: engineSponsorId,
          visible: false,
          confirmed: true,
          expectedVersion: 'v1'
        });
        state.held = true;
        return route.fulfill({ json: {} });
      }
    );
    await page.route('**/api/admin/sponsorships/publication', (route) => {
      const payload = route.request().postDataJSON();
      expect(payload).toMatchObject({
        contributionId: engineSponsorId,
        expectedVersion: 'record-v1',
        publicSummary: 'Synthetic updated summary',
        feedChannels: ['linkedin'],
        feedTarget: 'openg7',
        feedStatus: 'planned'
      });
      state.summary = payload.publicSummary;
      return route.fulfill({ json: { updated: true } });
    });
    const footer = page.locator('[data-og7="simulation-publication-footer"]');
    await expect(
      page.locator('[data-og7="examination-workshop-status"]')
    ).toContainText('bloqué');
    await footer.locator('[data-og7="examination-open-workshop"]').click();
    await expect(page.locator('[data-og7="workshop-controls"]')).toContainText(
      'privé'
    );
    await expect(footer.locator('[data-og7="workshop-adopt"]')).toHaveCount(0);
    await page.locator('[data-og7="workshop-review"]').click();
    await expect(
      page.locator('[data-og7="sandbox-inline-review-confirm"]:visible')
    ).toBeEnabled();
    await footer.locator('[data-og7="publication-simulation-return"]').click();
    await page.locator('[data-og7="workshop-website"]').click();
    const hold = page.locator('[data-og7="sandbox-website-hold"]');
    await expect(hold).toBeEnabled();
    await hold.click();
    const confirm = page.locator('[data-og7="confirm-action"]');
    await expect(confirm).toBeVisible();
    expect(state.held).toBe(false);
    await confirm.click();
    const summary = page.locator('[data-og7="sandbox-website-summary"]');
    await summary.fill('Synthetic updated summary');
    await footer.locator('[data-og7="publication-simulation-return"]').click();
    await expect(confirm).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(summary).toHaveValue('Synthetic updated summary');
    await page.locator('[data-og7="sandbox-website-save"]').click();
    await expect.poll(() => state.summary).toBe('Synthetic updated summary');
    await footer.locator('[data-og7="publication-simulation-return"]').click();
    await expect(page.locator('[data-og7="workshop-controls"]')).toBeVisible();
    await page.locator('[data-og7="workshop-consent"]').click();
    const consent = page.locator(
      '[data-og7="examination-guided-check"][data-og7-id="public_consent"]'
    );
    await expect(consent).toBeFocused();
    await expect(
      consent.locator('[data-og7="examination-consent-open"]')
    ).toBeVisible();
    await expect(
      footer.locator('[data-og7="examination-approve"]')
    ).toBeDisabled();
    await expect(page).toHaveURL(url);
    expect(state.adoptions).toBe(0);
    expect(writes.map((request) => request.split('/sponsorships/')[1])).toEqual(
      ['media/approve-all/plan', 'website-visibility', 'publication']
    );
  });

  test('Engine workspace keeps the proposal open on adoption conflict and returns to the blocked service', async ({
    page
  }) => {
    const { writes, state } = await missingDraft(page, 'fr-CA', 390);
    const url = page.url();
    const footer = page.locator('[data-og7="simulation-publication-footer"]');
    await page.route(
      '**/api/admin/sponsorships/publication-workshop/adopt',
      (route) => route.fulfill({ status: 409, json: { error: 'conflict' } })
    );
    await footer.locator('[data-og7="examination-open-workshop"]').click();
    await footer.locator('[data-og7="workshop-adopt"]').click();
    await page.locator('[data-og7="confirm-action"]').click();
    await expect(
      page.locator('[data-og7="workshop-error"]:visible')
    ).toBeVisible();
    await expect(page).toHaveURL(url);
    await footer.locator('[data-og7="publication-simulation-return"]').click();
    await expect(
      page.locator('[data-og7="examination-draft-steps"]')
    ).toContainText('LinkedIn');
    await expect(
      footer.locator('[data-og7="examination-approve"]')
    ).toBeDisabled();
    await expect(page).toHaveURL(url);
    expect(state.adoptions).toBe(0);
    expect(writes).toHaveLength(1);
  });

  for (const [locale, width] of [
    ['fr-CA', 1440],
    ['fr-CA', 390],
    ['en', 390]
  ] as const) {
    test(`Engine workspace guides approval of a missing social draft in ${locale} at ${width}`, async ({
      page
    }, info) => {
      const { writes, state } = await missingDraft(page, locale, width);
      const url = page.url();
      await page.setViewportSize({ width, height: 844 });
      const footer = page.locator('[data-og7="simulation-publication-footer"]');
      const steps = page.locator('[data-og7="examination-draft-steps"]');
      await expect(steps.locator('li')).toHaveCount(3);
      await expect(steps).toContainText(
        locale === 'en'
          ? 'Use in Funding drafts'
          : 'Utiliser dans les brouillons Funding'
      );
      await expect(steps).toContainText('LinkedIn');
      await expect(
        footer.locator('[data-og7="examination-approve"]')
      ).toBeDisabled();
      const open = footer.locator('[data-og7="examination-open-workshop"]');
      await expect(open).toBeInViewport();
      expect(
        await footer.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
      ).toBe(true);
      await page.screenshot({ path: info.outputPath('approval.png') });
      await page.locator('[data-og7="examination-guided-open"]').click();
      const textReview = page.locator(
        '[data-og7="examination-guided-check"][data-og7-id="draft_moderation_review"]'
      );
      await expect(
        textReview.locator('[data-og7="examination-open-workshop"]')
      ).toBeVisible();
      await expect(textReview.getByRole('link')).toHaveCount(0);
      await open.press('Enter');
      const workshop = page.locator(
        'dialog[open] [data-og7="publication-workshop"]:visible'
      );
      const adopt = footer.locator('[data-og7="workshop-adopt"]');
      await expect(adopt).toBeInViewport();
      await expect(workshop).toBeVisible();
      await expect(workshop.locator('a[href]')).toHaveCount(0);
      await expect(page).toHaveURL(url);
      await page.screenshot({ path: info.outputPath('inline-workshop.png') });
      await page.keyboard.press('Escape');
      await expect(steps).toBeVisible();
      await open.click();
      await adopt.click();
      const confirm = page.locator('[data-og7="confirm-action"]');
      await expect(confirm).toBeVisible();
      await page.keyboard.press('Escape');
      expect(state.adoptions).toBe(0);
      await adopt.click();
      await confirm.click();
      await expect(steps).toHaveCount(0);
      await expect(
        page.locator('[data-og7="examination-preview"]')
      ).toContainText('Synthetic adopted LinkedIn text');
      await expect(
        footer.locator('[data-og7="examination-approve"]')
      ).toBeEnabled();
      await footer
        .locator('[data-og7="publication-simulation-return"]')
        .click();
      await page
        .locator('[data-og7="sandbox-publication-open"]')
        .press('Enter');
      await expect(
        workshop.locator('[data-og7="workshop-notice"]')
      ).toBeVisible();
      await workshop
        .locator(`[data-og7="workshop-examine"][data-og7-id="${ids[2]}"]`)
        .click();
      await expect(
        page.locator('[data-og7="examination-preview"]')
      ).toContainText('Synthetic adopted LinkedIn text');
      await expect(page).toHaveURL(url);
      expect(state.adoptions).toBe(1);
      expect(writes).toEqual([
        'POST ' +
          new URL('/api/admin/sponsorships/publication-workshop/adopt', url)
            .href
      ]);
    });

    test(`Engine workspace reviews siblings and protects edits in ${locale} at ${width}`, async ({
      page
    }, info) => {
      const { panel, writes } = await fixture(page, locale, width, {
        calendar: calendarSlots()
      });
      const url = page.url();
      if (width === 390) await page.setViewportSize({ width, height: 844 });
      const siblings = [ids[4], ids[0]];
      await page.route('**/api/admin/preflight/work-sessions*', (route) => {
        expect(route.request().method()).toBe('GET');
        return route.fulfill({
          json: { current: null, recent: [], command: null }
        });
      });
      await page.route(
        '**/api/admin/sponsorships/preparation/service?*',
        (route) => {
          const params = new URL(route.request().url()).searchParams;
          expect(params.get('sponsorshipId')).toBe(engineSponsorId);
          const index = siblings.indexOf(params.get('obligationId')!);
          const receipt = serviceReceipt(index, engineSponsorId, siblings);
          return route.fulfill({
            json: { ...receipt, draft: { ...receipt.draft, status: 'draft' } }
          });
        }
      );
      const opener = panel
        .locator('[data-og7="sandbox-publication-shortcut"]')
        .last();
      if (width === 1440) await opener.click();
      else await opener.press('Enter');
      const simulation = page.getByRole('dialog', {
        name: 'Turbine / Simulation',
        exact: true
      });
      await expect(
        simulation.getByText(
          locale === 'en'
            ? 'Intelligent engine room'
            : 'Salle des moteurs intelligents',
          { exact: true }
        )
      ).toBeInViewport();
      const workspace = simulation.locator(
        '[data-og7="simulation-publication-workspace"]'
      );
      const footer = page.locator('[data-og7="simulation-publication-footer"]');
      await expect(
        workspace.locator('[data-og7="examination-preview"]')
      ).toContainText(webBody);
      await expect(
        footer.locator('[data-og7="examination-approve"]')
      ).toBeEnabled();
      await expect(
        footer.locator('[data-og7="examination-reject"]')
      ).toBeEnabled();
      await expect(page.locator('dialog[open]')).toHaveCount(1);
      await expect(page).toHaveURL(url);
      await footer.locator('[data-og7="examination-approve"]').click();
      await expect(page.locator('[data-og7="confirm-action"]')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('dialog[open]')).toHaveCount(1);
      await workspace.locator('[data-og7="examination-next"]').click();
      await expect(
        workspace.locator('[data-og7="examination-preview"]')
      ).toContainText('Facebook');
      await expect(
        workspace.locator('[data-og7="simulation-service-time"]')
      ).toHaveAttribute('data-og7-id', ids[0]);
      await expect(
        footer.locator('[data-og7="examination-correction"]')
      ).toBeInViewport();
      const body = page.locator('[data-og7="admin-drawer-content"]:visible');
      expect(
        await body.evaluate(
          (element) => element.scrollWidth - element.clientWidth
        )
      ).toBeLessThanOrEqual(1);
      await page.screenshot({ path: info.outputPath('service.png') });
      await footer.locator('[data-og7="examination-correction"]').click();
      await expect(
        workspace.locator('[data-og7="examination-reason"]')
      ).toBeFocused();
      await workspace.locator('[data-og7="examination-previous"]').click();
      await workspace
        .locator('[data-og7="examination-unsaved-discard"]')
        .click();
      await expect(
        workspace.locator('[data-og7="examination-preview"]')
      ).toContainText(webBody);
      await workspace.locator('[data-og7="examination-next"]').click();
      await workspace
        .locator('[data-og7="examination-section"][data-og7-id="text"]')
        .click();
      const editor = workspace.locator('[data-og7="examination-draft-body"]');
      await editor.fill('Texte synthétique modifié');
      await expect(
        footer.locator('[data-og7="examination-approve"]')
      ).toBeDisabled();
      await footer.locator('[data-og7="examination-approval-help"]').click();
      await expect(
        workspace.locator('[data-og7="examination-decision-guidance"]')
      ).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(
        workspace.locator('[data-og7="examination-unsaved-dialog"]')
      ).toBeVisible();
      await workspace
        .locator('[data-og7="examination-unsaved-cancel"]')
        .click();
      await expect(editor).toHaveValue('Texte synthétique modifié');
      await footer
        .locator('[data-og7="publication-simulation-return"]')
        .click();
      await workspace
        .locator('[data-og7="examination-unsaved-discard"]')
        .click();
      await expect(opener).toBeFocused();
      await expect(opener).toBeInViewport();
      await expect(page).toHaveURL(url);
      expect(writes).toEqual([]);
    });
  }

  test('Engine workspace opens the exact slot and only a matching simulated delivery', async ({
    page
  }, info) => {
    const { panel, writes, state } = await fixture(page, 'fr-CA', 1440, {
      calendar: calendarSlots()
    });
    const url = page.url();
    const first = panel
      .locator('[data-og7="sandbox-publication-shortcut"]')
      .first();
    const workspace = page.locator(
      '[data-og7="simulation-publication-workspace"]'
    );
    await first.click();
    await expect(
      workspace.locator('[data-og7="calendar-obligation"]')
    ).toHaveAttribute('data-og7-id', ids[0]);
    await page.keyboard.press('Escape');
    await expect(first).toBeFocused();
    const scheduledAt = '2030-03-11T16:00:00Z';
    state.publications = [
      {
        id: 'draft',
        deliveryId: engineDeliveryId,
        obligationId: ids[0],
        channel: 'facebook',
        target: 'openg7',
        status: 'draft',
        batchStatus: null,
        slotStatus: null,
        deliveryMode: 'mock',
        deliveryStatus: 'draft',
        scheduledAt,
        publishedAt: null
      }
    ];
    state.workflow.set(ids[0], {
      reason: 'publication_authorization_required',
      deliveryId: engineDeliveryId,
      scheduledAt
    });
    await page.locator('[data-og7="simulation-refresh"]').click();
    await expect(first).toHaveAccessibleName(/Ouvrir la livraison/);
    const publications = engineSnapshot().publications;
    let mode = 'live';
    const mediaReads: string[] = [];
    await page.route('**/api/admin/publication-automation/media?*', (route) => {
      mediaReads.push(
        new URL(route.request().url()).searchParams.get('deliveryId')!
      );
      return route.fulfill({ json: [] });
    });
    await page.route('**/api/admin/publication-automation?*', (route) => {
      expect(route.request().method()).toBe('GET');
      expect(
        new URL(route.request().url()).searchParams.get('sponsorshipId')
      ).toBe(engineSponsorId);
      return route.fulfill({
        json: {
          ...publications,
          deliveries: publications.deliveries.map((job) => ({ ...job, mode }))
        }
      });
    });
    await first.click();
    await expect(workspace.getByRole('alert')).toContainText(
      'Aucun envoi simulé'
    );
    await expect(
      workspace.locator('[data-og7="publication-review-layout"]')
    ).toHaveCount(0);
    expect(mediaReads).toEqual([]);
    mode = 'mock';
    await workspace.getByRole('button', { name: 'Relire l’envoi' }).click();
    await expect(
      workspace.locator('[data-og7="publication-review-layout"]')
    ).toBeVisible();
    await expect(page.locator('dialog[open]')).toHaveCount(1);
    await expect.poll(() => mediaReads).toEqual([engineDeliveryId]);
    await expect(workspace.getByRole('alert')).toHaveCount(0);
    await page.screenshot({ path: info.outputPath('delivery.png') });
    await page.keyboard.press('Escape');
    await expect(first).toBeFocused();
    await expect(page).toHaveURL(url);
    expect(writes).toEqual([]);
  });

  test('Sandbox publication shortcuts distinguish the proposed and reserved times from authorization and delivery', async ({
    page
  }, info) => {
    const machine = { calendar: calendarSlots() };
    const { panel, state, writes } = await fixture(
      page,
      'fr-CA',
      1440,
      machine
    );
    const refresh = page.locator('[data-og7="simulation-refresh"]');
    const cards = panel.locator('[data-og7="sandbox-publication-shortcut"]');
    const first = cards.first();
    const timing = first.locator('[data-og7="sandbox-publication-time"]');
    const status = first.locator('[data-og7="sandbox-publication-status"]');
    await expect(timing).toContainText('Créneau proposé');
    await expect(timing.locator('time')).toHaveAttribute(
      'datetime',
      '2030-03-10T22:00:00Z'
    );
    await expect(timing).toContainText(/18\s*h\s*00/);
    await expect(first).toHaveAccessibleName(/Voir le calendrier/);
    await expect(cards.nth(1).locator('time')).toHaveCount(0);
    await expect(cards.last().locator('time')).toHaveCount(0);
    const job = machine.calendar.jobs[0];
    const reserved = '2030-03-11T14:00:00Z';
    machine.calendar = {
      ...machine.calendar,
      jobs: [
        {
          ...job,
          slots: [
            {
              ...job.slots[0],
              reservation: {
                slotId: 'slot-reserved',
                batchId: 'batch-synthetic',
                confirmedAt: '2030-03-09T15:00:00Z',
                startsAt: reserved
              }
            }
          ]
        }
      ]
    };
    state.workflow.set(ids[0], {
      state: 'waiting',
      responsibility: 'platform',
      reason: 'publication_calendar_reserved'
    });
    await refresh.click();
    await expect(timing).toContainText('Créneau confirmé');
    await expect(timing.locator('time')).toHaveAttribute('datetime', reserved);
    await expect(first).toHaveAttribute('data-authorized', 'false');
    const draft: SponsorshipProgressPublication = {
      id: 'draft',
      deliveryId: 'delivery-synthetic',
      obligationId: ids[0],
      channel: 'facebook',
      target: 'openg7',
      status: 'draft',
      batchStatus: null,
      slotStatus: null,
      deliveryMode: 'live',
      deliveryStatus: 'draft',
      scheduledAt: '2030-03-11T16:00:00Z',
      publishedAt: null
    };
    state.publications = [draft];
    state.workflow.set(ids[0], {
      reason: 'publication_authorization_required',
      deliveryId: draft.deliveryId,
      scheduledAt: draft.scheduledAt
    });
    state.workflow.set(ids[4], { reason: 'website_publication_required' });
    await refresh.click();
    await expect(status).toHaveText('Autorisation en attente');
    await expect(first).toHaveAccessibleName(/Ouvrir la livraison/);
    await expect(timing.locator('time')).toHaveAttribute(
      'datetime',
      draft.scheduledAt!
    );
    await expect(first).toHaveAttribute('data-authorized', 'false');
    await expect(cards.last()).toContainText('Visibilité à autoriser');
    state.drafts = [
      'Merci aux entreprises qui soutiennent les projets ouverts dans nos régions.',
      'Découvrez comment Atelier Boréal accompagne les artisans de sa région.',
      'Nos partenaires partagent leurs outils pour faciliter la collaboration locale.',
      'La coopérative du Lac rejoint le réseau des partenaires OpenG7.',
      'Atelier Boréal aide les petites entreprises à développer leurs savoir-faire.'
    ];
    state.publications = [
      { ...draft, deliveryStatus: 'approved', status: 'approved' },
      {
        ...draft,
        id: 'second-draft',
        obligationId: ids[1],
        deliveryId: 'second-delivery',
        scheduledAt: '2030-03-12T14:30:00Z'
      }
    ];
    state.workflow.set(ids[1], {
      reason: 'publication_authorization_required',
      deliveryId: 'second-delivery'
    });
    machine.calendar = {
      ...machine.calendar,
      jobs: [
        {
          ...job,
          obligationIds: [ids[3]],
          slots: [
            {
              ...job.slots[0],
              obligationId: ids[3],
              feedId: 'openg7:linkedin',
              startsAt: '2030-03-14T19:00:00Z'
            }
          ]
        }
      ]
    };
    state.workflow.set(ids[0], {
      state: 'waiting',
      responsibility: 'platform',
      reason: 'publication_scheduled',
      deliveryId: draft.deliveryId
    });
    state.workflow.set(ids[2], {
      state: 'uncertain',
      reason: 'publication_uncertain'
    });
    await refresh.click();
    await expect(status).toHaveText('Programmée');
    await expect(first).toHaveAttribute('data-authorized', 'true');
    const excerpt = first.locator('[data-og7="sandbox-publication-preview"]');
    await expect(excerpt).toContainText('Aperçu du brouillon');
    await expect(excerpt).toContainText(state.drafts[0]);
    await expect(excerpt).not.toContainText('Synthetic saved content');
    await expect(cards.nth(1)).toContainText(state.drafts[1]);
    await expect(cards.nth(3)).toContainText('Créneau proposé');
    await expect(
      cards.nth(2).locator('[data-og7="sandbox-publication-warning"]')
    ).toContainText('Le résultat reste inconnu');
    await expect(panel.locator('progress')).toHaveAttribute('value', '0');
    await panel
      .locator('[data-og7="sandbox-publication-cards"]')
      .screenshot({ path: info.outputPath('tracking.png') });
    state.workflow.clear();
    state.drafts = [];
    state.publications = [
      {
        ...draft,
        status: 'published',
        deliveryStatus: 'published',
        publicUrl: 'https://example.org/unverified'
      }
    ];
    await refresh.click();
    await expect(first).toHaveAttribute('data-state', 'exception');
    const link = panel.locator('[data-og7="sandbox-publication-link"]');
    await expect(link).toHaveCount(0);
    state.complete = true;
    state.proofUrls.set(ids[0], 'https://example.org/verified');
    state.proofUrls.set(ids[1], 'javascript:void(0)');
    state.proofUrls.set(ids[2], 'https://user@example.org/invalid');
    await refresh.click();
    await expect(status).toHaveText('Livrée');
    await expect(timing.locator('time')).toHaveAttribute(
      'datetime',
      '2026-12-05T12:00:00Z'
    );
    await expect(link).toHaveCount(1);
    await expect(link).toHaveAttribute('href', 'https://example.org/verified');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    await first.focus();
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
    expect(writes).toEqual([]);
  });

  test('Sandbox publication shortcuts follow the reservation provider when another provider replans', async ({
    page
  }) => {
    const mock = { provider: 'mock', simulated: true };
    const cohere = { provider: 'cohere', simulated: false };
    const calendar = calendarSlots();
    const job = calendar.jobs[0];
    const slot = job.slots[0];
    const reserved = (
      provider: CalendarAiProvenance,
      provenance: CalendarAiProvenance
    ): CalendarAiObservation => ({
      ...calendar,
      jobs: [
        {
          ...job,
          ...provider,
          slots: [
            {
              ...slot,
              reservation: {
                provenance,
                slotId: 'reserved',
                batchId: 'synthetic-batch',
                confirmedAt: '2030-03-09T15:00:00Z',
                startsAt: slot.startsAt
              }
            }
          ]
        }
      ]
    });
    const machine = { calendar: reserved(cohere, mock), signalAge: 0 };
    const { panel, writes } = await fixture(page, 'en', 390, machine);
    const card = panel
      .locator('[data-og7="sandbox-publication-shortcut"]')
      .first();
    const motor = panel.locator('[data-og7="chain-calendar-motor"]');
    await expect(card).toContainText('Confirmed slot');
    await expect(card).toHaveAttribute('data-authorized', 'false');
    await expect(motor).toHaveAttribute('data-state', 'verified');

    machine.calendar = reserved(mock, cohere);
    await page.locator('[data-og7="simulation-refresh"]').click();
    await expect(card.locator('time')).toHaveCount(0);
    await expect(motor).toHaveAttribute('data-state', 'unknown');
    expect(writes).toEqual([]);
  });

  test('Sandbox publication shortcuts explain shared blockers alongside the correct time on mobile', async ({
    page
  }, info) => {
    const machine = { calendar: calendarSlots() };
    const { panel, state, writes } = await fixture(page, 'fr-CA', 390, machine);
    const refresh = page.locator('[data-og7="simulation-refresh"]');
    const cards = panel.locator('[data-og7="sandbox-publication-shortcut"]');
    state.blockers = ['publication_blocked', 'review_pending'];
    state.drafts = [
      'Merci aux entreprises qui soutiennent les projets ouverts dans nos régions.'
    ];
    await refresh.click();
    const warning = cards
      .first()
      .locator('[data-og7="sandbox-publication-warning"]');
    await expect(warning).toBeVisible();
    await expect(warning).toContainText(
      'La revue du commanditaire est attendue'
    );
    await expect(cards.first()).toContainText('Créneau proposé');
    await expect(
      cards.first().locator('[data-og7="sandbox-publication-preview"]')
    ).toBeVisible();
    await cards
      .first()
      .screenshot({ path: info.outputPath('mobile-blocker.png') });
    const job = machine.calendar.jobs[0];
    machine.calendar = {
      ...machine.calendar,
      jobs: [{ ...job, contributionId: 'unrelated' }]
    };
    await refresh.click();
    await expect(cards.first().locator('time')).toHaveCount(0);
    expect(writes).toEqual([]);
  });

  test('Sandbox production line distinguishes active jobs, handed-off slots and expired signals', async ({
    page
  }) => {
    await page.clock.install();
    const machine = { calendar: calendarSlots(), signalAge: 0 };
    const { panel, state, writes } = await fixture(
      page,
      'fr-CA',
      1440,
      machine
    );
    const calendar = panel.locator('[data-og7="chain-calendar-motor"]');
    const publications = panel.locator('[data-og7="chain-publications-motor"]');
    const blades = calendar.locator('[data-og7="motor-rotor"]');
    await expect(calendar).toHaveAttribute('data-state', 'verified');
    await expect(
      panel.getByText('Activité vérifiée', { exact: true })
    ).toHaveCount(2);
    await expect(blades).toHaveCSS('animation-name', 'none');
    await expect(publications).toHaveAttribute('data-state', 'unknown');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(blades).toHaveCSS('animation-duration', '8s');
    const refresh = page.locator('[data-og7="simulation-refresh"]');
    const job = machine.calendar.jobs[0];
    machine.calendar = {
      ...machine.calendar,
      jobs: [{ ...job, state: 'processing', slots: [] }]
    };
    state.publishing = true;
    await refresh.click();
    await expect(calendar).toHaveAttribute('data-state', 'running');
    await expect(blades).toHaveCSS('animation-duration', '2s');
    await expect(publications).toHaveAttribute('data-state', 'running');
    machine.calendar = calendarSlots();
    state.publishing = false;
    state.simulated = true;
    await refresh.click();
    await expect(calendar).toHaveAttribute('data-state', 'verified');
    await expect(publications).toHaveAttribute('data-state', 'verified');
    await page.clock.fastForward(61000);
    await expect(calendar).toHaveAttribute('data-state', 'unknown');
    await expect(publications).toHaveAttribute('data-state', 'unknown');
    await expect(blades).toHaveCSS('animation-name', 'none');
    expect(writes).toEqual([]);
  });

  test('Sandbox production line rejects unrelated or incomplete calendar results and shows explicit failures', async ({
    page
  }) => {
    const machine = { calendar: calendarSlots(), signalAge: 0 };
    const { panel, writes } = await fixture(page, 'en', 390, machine);
    const calendar = panel.locator('[data-og7="chain-calendar-motor"]');
    const job = machine.calendar.jobs[0];
    const refresh = page.locator('[data-og7="simulation-refresh"]');
    await expect(calendar).toHaveAttribute('data-state', 'verified');
    machine.calendar = {
      ...machine.calendar,
      jobs: [{ ...job, contributionId: 'another-dossier' }]
    };
    await refresh.click();
    await expect(calendar).toHaveAttribute('data-state', 'unknown');
    machine.calendar = {
      ...machine.calendar,
      jobs: [{ ...job, state: 'blocked', slots: [] }]
    };
    await refresh.click();
    await expect(calendar).toHaveAttribute('data-state', 'attention');
    await expect(
      panel.getByText('Action required', { exact: true })
    ).toBeVisible();
    machine.calendar = {
      ...machine.calendar,
      jobs: [
        {
          ...job,
          state: 'blocked',
          slots: [],
          errorCode: 'CALENDAR_PROVIDER_HTTP_503'
        }
      ]
    };
    await refresh.click();
    await expect(calendar).toHaveAttribute('data-state', 'error');
    await expect(
      panel.getByText('Technical error', { exact: true })
    ).toBeVisible();
    machine.calendar = { ...calendarSlots(), partial: true };
    await refresh.click();
    await expect(calendar).toHaveAttribute('data-state', 'unknown');
    expect(writes).toEqual([]);
  });

  for (const locale of ['fr-CA', 'en'])
    for (const width of [390, 1440]) {
      test(`Sandbox publication shortcuts open each service inside the engine room in ${locale} at ${width}`, async ({
        page
      }, info) => {
        const { state, panel, writes } = await fixture(page, locale, width);
        const motors = panel.locator(
          '[data-og7="publication-chain"] openg7-engine-motor svg'
        );
        await expect(motors).toHaveCount(3);
        for (const motor of await motors.all()) {
          const box = (await motor.boundingBox())!;
          expect(box.width).toBeGreaterThan(width === 1440 ? 200 : 56);
          expect(box.height / box.width).toBeCloseTo(224 / 320, 2);
        }
        const cards = panel.locator(
          '[data-og7="sandbox-publication-shortcut"]'
        );
        const workshop = panel.locator('[data-og7="sandbox-publication-open"]');
        await expect(workshop).toBeVisible();
        await expect(workshop).toContainText('Preflight');
        await expect(workshop).toHaveRole('button');
        await expect(
          panel.locator('a[href*="/admin/fundraiser/preflight"]')
        ).toHaveCount(0);
        const roomUrl = page.url();
        if (width === 1440) await workshop.click();
        else await workshop.press('Enter');
        await expect(
          page.locator('[data-og7="workshop-adopt"]:visible')
        ).toBeVisible();
        await expect(page).toHaveURL(roomUrl);
        await page
          .locator('[data-og7="publication-simulation-return"]')
          .click();
        await expect(workshop).toBeFocused();
        await expect(
          panel.locator('[data-og7="sandbox-publication-diagnostics"]')
        ).toHaveCount(0);
        const summary = panel.locator(
          '[data-og7="sandbox-publications-summary"]'
        );
        await expect(summary).toContainText(
          locale === 'en' ? '5 actions needed' : '5 interventions nécessaires'
        );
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
        const preview = cards
          .first()
          .locator('[data-og7="sandbox-publication-preview"]');
        await expect(preview).toBeVisible();
        await expect(preview).toContainText('Synthetic saved content');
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
        const url = page.url();
        const simulation = page.getByRole('dialog', {
          name: 'Turbine / Simulation',
          exact: true
        });
        const back = simulation.locator(
          '[data-og7="publication-simulation-return"]'
        );
        for (const [index, id] of ids.entries()) {
          const card = cards.nth(index);
          await expect(card).toHaveRole('button');
          if (index === 1) await card.press('Space');
          else await card.click();
          await expect.poll(() => state.examined).toBe(id);
          await expect(back).toBeVisible();
          await expect(page).toHaveURL(url);
          if (index === ids.length - 1) state.version = 2;
          await back.click();
          await expect(card).toBeFocused();
        }
        await expect(cards.nth(0)).toContainText('v2');
        state.simulated = true;
        await page.locator('[data-og7="simulation-refresh"]').click();
        await expect(cards.nth(1)).toHaveAttribute('data-state', 'simulated');
        await expect(cards.nth(1)).toContainText(
          locale === 'en' ? 'Simulation complete' : 'Simulation terminée'
        );
        await expect(
          panel.locator('[data-og7="sandbox-publication-link"]')
        ).toHaveCount(0);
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
        await expect(workshop).toBeVisible();
        await expect(summary).toHaveText(
          locale === 'en' ? '5 / 5 completed' : '5 / 5 terminées'
        );
        await expect(
          panel.locator('[data-og7="sandbox-publication-diagnostic-open"]')
        ).toHaveCount(0);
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
      expected: 'off',
      error: true,
      moving: false
    },
    {
      name: 'disabled integration exposes a mechanical diagnostic',
      machine: { enabled: false },
      expected: 'off',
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
      expected: 'unknown',
      error: false,
      moving: false
    },
    {
      name: 'missing source information is an operational intervention',
      machine: { processing: true, missionStatus: 'waiting_input' },
      expected: 'attention',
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
      expected: 'error',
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
      await expect(
        panel.locator('[data-og7="chain-preflight-motor"]')
      ).toHaveAttribute('data-state', scenario.expected);
      const diagnostics = panel.locator(
        '[data-og7="sandbox-publication-diagnostics"]'
      );
      const open = diagnostics.locator(
        '[data-og7="sandbox-publication-diagnostic-open"]'
      );
      if (scenario.error) {
        await expect(diagnostics.getByRole('status')).toBeVisible();
        await expect(open).toBeVisible();
      } else {
        await expect(diagnostics).toHaveCount(0);
      }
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
      if (scenario.machine.runtime === 'stopped') {
        await expect(diagnostics).toContainText('Services Preflight arrêtés');
        await expect(
          diagnostics.locator('[data-og7="sandbox-preflight-connector"]')
        ).toBeVisible();
        await open.focus();
        await page.keyboard.press('Enter');
        await expect(panel).toHaveCount(0);
        await expect(page).toHaveURL(/engine=preflight/);
      }
      expect(writes).toEqual([]);
    });
  test('Sandbox publication shortcuts follow changed membership and clear unavailable or forbidden data', async ({
    page
  }) => {
    const { state, panel, writes } = await fixture(page, 'fr-CA', 390);
    const cards = panel.locator('[data-og7="sandbox-publication-shortcut"]');
    state.workflow.set(ids[0], { responsibility: 'platform' });
    state.count = 2;
    await page.locator('[data-og7="simulation-refresh"]').click();
    await expect(cards).toHaveCount(2);
    await expect(
      panel.locator('[data-og7="sandbox-publications-summary"]')
    ).toContainText('1 intervention nécessaire');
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
