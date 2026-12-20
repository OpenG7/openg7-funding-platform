import { AxeBuilder } from '@axe-core/playwright';
import type { Page, Route } from '@playwright/test';
import type {
  AdminPreflightWorkSession,
  AdminPreflightWorkSessionCheckpoint,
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
    reviewNeeded?: boolean;
    wrongProvider?: boolean;
    controls?: boolean;
    consent?: boolean;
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
    publicConsent: machine.consent ?? !machine.controls,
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

function workSession(
  obligationId: string,
  observedVersion: string,
  status: 'active' | 'paused',
  revision: number,
  checkpoint?: AdminPreflightWorkSessionCheckpoint
): AdminPreflightWorkSession {
  const at = '2026-11-05T15:00:00Z';
  return {
    id: '40000000-0000-4000-8000-000000000001',
    startedAt: at,
    updatedAt: at,
    finishedAt: null,
    revision,
    status,
    lastPosition: 1,
    filters: {},
    itemCount: 1,
    items: [
      {
        position: 1,
        contributionId: engineSponsorId,
        obligationId,
        observedVersion,
        visitedAt: at,
        savedAt: null,
        reference: 'SYNTHETIC-EXAM-001',
        companyName: 'Atelier synthétique',
        channel: obligationId === ids[0] ? 'facebook' : 'linkedin',
        currentStatus: 'to_review',
        obsolete: false,
        state: 'pending',
        checkpoint: checkpoint ?? {
          pendingDecision: null,
          reason: ''
        }
      }
    ],
    report: {
      total: 1,
      visited: 1,
      saved: 0,
      remaining: 1,
      deferred: 0,
      toResume: 0,
      attention: [],
      readyForDelivery: 0,
      delivered: 0,
      unavailable: 0,
      decisions: {
        total: 0,
        approved: 0,
        rejected: 0,
        correctionRequested: 0
      }
    }
  };
}

async function missingDraft(
  page: Page,
  locale: string,
  width: number,
  machine: Parameters<typeof fixture>[3] & {
    facebook?: boolean;
    approvalShortcut?: boolean;
    profileIssues?: boolean;
    session?: 'paused' | 'unavailable';
  } = {}
) {
  const { panel, writes, state } = await fixture(page, locale, width, machine);
  const selected = machine.facebook
    ? ids[0]
    : machine.laterPassage
      ? ids[3]
      : ids[2];
  const channel = machine.facebook ? 'facebook' : 'linkedin';
  const current =
    machine.session === 'paused'
      ? workSession(selected, 'd'.repeat(64), 'paused', 1)
      : null;
  await page.route('**/api/admin/preflight/work-sessions*', (route) =>
    machine.session === 'unavailable'
      ? route.fulfill({ status: 503, json: {} })
      : route.fulfill({ json: { current, recent: [], command: null } })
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
        channel,
        workflow: { ...receipt.service.workflow, channel },
        content: null
      };
      return route.fulfill({
        json: state.adoptions
          ? {
              ...receipt,
              ...(machine.reviewNeeded && {
                canApprove: false,
                blockers: ['moderation_review_required'],
                checks: [{ code: 'draft_moderation_review', state: 'missing' }]
              }),
              service,
              siblings: [receipt.siblings[0], service],
              draft: {
                ...receipt.draft,
                channel,
                status: 'draft',
                body: machine.facebook
                  ? 'Synthetic adopted Facebook text'
                  : 'Synthetic adopted LinkedIn text'
              }
            }
          : {
              ...receipt,
              service,
              siblings: [receipt.siblings[0], service],
              dossier: { ...receipt.dossier, drafts: [] },
              version: 'd'.repeat(64),
              draft: null,
              status: 'not_ready',
              canDecide: false,
              canApprove: false,
              blockers: machine.controls
                ? [
                    'service_draft_missing',
                    'sponsor_review_required',
                    ...(machine.profileIssues
                      ? [
                          'moderation_review_required',
                          'company_missing',
                          'presentation_missing',
                          'obligation_blocked'
                        ]
                      : ['public_consent_missing'])
                  ]
                : ['service_draft_missing'],
              checks: [
                {
                  code: 'public_consent',
                  state:
                    machine.controls && !machine.profileIssues
                      ? 'missing'
                      : 'complete'
                },
                ...(machine.profileIssues
                  ? [
                      { code: 'moderation_review', state: 'missing' },
                      { code: 'accepted_offer', state: 'complete' }
                    ]
                  : []),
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
  const action = machine.approvalShortcut
    ? 'sandbox-publication-approve'
    : 'sandbox-publication-shortcut';
  await panel
    .locator(`[data-og7="${action}"][data-og7-id="${selected}"]`)
    .click();
  return { writes, state };
}

export function registerSandboxPublicationShortcutsTests() {
  test('Engine workspace keeps approval unavailable for missing drafts and opens the exact service', async ({
    page
  }) => {
    const { panel, writes } = await fixture(page, 'fr-CA', 390);
    const url = page.url();
    await page.route('**/api/admin/preflight/work-sessions*', (route) =>
      route.fulfill({ json: { current: null, recent: [], command: null } })
    );
    await page.route(
      '**/api/admin/sponsorships/preparation/service?*',
      (route) => {
        const id = new URL(route.request().url()).searchParams.get(
          'obligationId'
        )!;
        const index = ids.indexOf(id);
        const receipt = serviceReceipt(index === 4 ? 0 : 1, engineSponsorId, [
          ids[4],
          index === 4 ? ids[0] : id
        ]);
        const service = {
          ...receipt.service,
          channel: channels[index],
          format: formats[index],
          content: null
        };
        return route.fulfill({
          json: {
            ...receipt,
            service,
            siblings: [service],
            draft: null,
            status: 'not_ready',
            canDecide: false,
            canApprove: false,
            blockers: ['service_draft_missing']
          }
        });
      }
    );
    await panel.locator('[data-og7="sandbox-publication-approve-all"]').click();
    await expect(
      page.locator(
        '[data-og7="sandbox-approval-service"][data-state="missing"]'
      )
    ).toHaveCount(5);
    await expect(
      page.locator('[data-og7="sandbox-approvals-confirm"]')
    ).toHaveCount(0);
    await page
      .locator(
        `[data-og7="sandbox-approval-service"][data-og7-id="${ids[2]}"] [data-og7="sandbox-approval-examine"]`
      )
      .click();
    await expect(
      page.locator('[data-og7="inline-proposal"] details').first()
    ).toHaveAttribute('data-og7-id', ids[2]);
    await expect(page.locator('[data-og7="examination-adopt"]')).toBeEnabled();
    await expect(page).toHaveURL(url);
    expect(writes).toEqual([]);
  });

  async function readyApprovals(page: Page, conflict = false) {
    const { panel, writes } = await fixture(
      page,
      conflict ? 'en' : 'fr-CA',
      conflict ? 390 : 1440
    );
    const url = page.url();
    const decisions: string[] = [];
    const requestIds = new Set<string>();
    const approved = new Map<
      string,
      { obligationId: string; requestId: string }
    >();
    const attempts: string[][] = [];
    const state: {
      session: AdminPreflightWorkSession | null;
      allReady?: boolean;
      partial?: boolean;
      dropped?: boolean;
      revised?: boolean;
      deny?: boolean;
    } = { session: null };
    await page.route('**/api/admin/preflight/work-sessions*', (route) =>
      route.fulfill({
        json: { current: state.session, recent: [], command: null }
      })
    );
    const receiptFor = (id: string) => {
      const index = ids.indexOf(id);
      const receipt = serviceReceipt(index === 4 ? 0 : 1, engineSponsorId, [
        ids[4],
        index === 4 ? ids[0] : id
      ]);
      const service = {
        ...receipt.service,
        channel: channels[index],
        format: formats[index],
        workflow: { ...receipt.service.workflow, channel: channels[index] }
      };
      const missing = index === 1 && !state.allReady;
      const ready = !missing && !approved.has(id);
      return {
        ...receipt,
        service,
        siblings: [service],
        version: (state.revised && index === 0
          ? 'e'
          : approved.has(id)
            ? 'f'
            : String(index + 1)
        ).repeat(64),
        draft: missing
          ? null
          : {
              ...receipt.draft!,
              channel: channels[index],
              title: 'Updated private title ' + index,
              body:
                'Synthetic review ' +
                index +
                '\n' +
                'Full draft '.repeat(25) +
                'end of draft'
            },
        decision: approved.get(id) ?? null,
        history: approved.has(id) ? [approved.get(id)] : [],
        canApprove: ready,
        canDecide: ready,
        blockers: missing ? ['service_draft_missing'] : []
      };
    };
    await page.route(
      '**/api/admin/sponsorships/preparation/service?*',
      (route) => {
        const params = new URL(route.request().url()).searchParams;
        expect(params.get('sponsorshipId')).toBe(engineSponsorId);
        return route.fulfill({
          json: receiptFor(params.get('obligationId')!)
        });
      }
    );
    await page.route(
      '**/api/admin/sponsorships/preparation/service/approve-all',
      (route) => {
        expect(route.request().method()).toBe('POST');
        const body = route.request().postDataJSON();
        expect(body).toMatchObject({
          contributionId: engineSponsorId,
          confirmed: true,
          workSession: state.session
            ? { id: state.session.id, revision: state.session.revision }
            : null
        });
        const result = body.services.map(
          (item: {
            obligationId: string;
            requestId: string;
            expectedVersion: string;
          }) => {
            const receipt = receiptFor(item.obligationId);
            expect(item.expectedVersion).toBe(receipt.version);
            expect(receipt.canApprove).toBe(true);
            decisions.push(item.obligationId);
            requestIds.add(item.requestId);
            return {
              ...item,
              contributionId: body.contributionId,
              decision: 'approved',
              contentVersion: receipt.contentVersion,
              draftId: receipt.draft!.id,
              draftVersion: receipt.draft!.version
            };
          }
        );
        attempts.push(
          result.map((item: { requestId: string }) => item.requestId)
        );
        if (state.dropped) return route.abort('failed');
        if (state.deny)
          return route.fulfill({ status: 403, json: { code: 'FORBIDDEN' } });
        if (conflict)
          return route.fulfill({
            status: 409,
            json: { code: 'PREPARATION_VERSION_CONFLICT' }
          });
        for (const item of result) approved.set(item.obligationId, item);
        return route.fulfill({
          json: {
            contributionId: engineSponsorId,
            decisions: state.partial ? result.slice(1) : result
          }
        });
      }
    );
    return {
      panel,
      writes,
      url,
      decisions,
      requestIds,
      state,
      attempts,
      approved
    };
  }

  for (const revised of [false, true]) {
    test(`Engine workspace reconciles a dropped group request with ${revised ? 'revised' : 'unchanged'} drafts before manual confirmation`, async ({
      page
    }) => {
      const { panel, attempts, state, writes } = await readyApprovals(page);
      state.dropped = true;
      await panel
        .locator('[data-og7="sandbox-publication-approve-all"]')
        .click();
      const confirm = page.locator('[data-og7="sandbox-approvals-confirm"]');
      await confirm.click();
      await expect(
        page.locator('[data-og7="sandbox-approvals-error"]')
      ).toContainText('incertain');
      state.dropped = false;
      state.revised = revised;
      await page.locator('[data-og7="sandbox-approvals-refresh"]').click();
      await expect(confirm).toContainText('4');
      expect(writes).toHaveLength(1);
      await confirm.click();
      await expect(
        page.locator('[data-og7="sandbox-approvals-result"]')
      ).toContainText('4');
      expect(writes).toHaveLength(2);
      if (revised) expect(new Set(attempts.flat()).size).toBe(8);
      else expect(attempts[1]).toEqual(attempts[0]);
    });
  }

  for (const interruption of [
    'denied',
    'partial',
    'paused',
    'correction',
    'revision'
  ] as const) {
    test(`Engine workspace stops group approval on ${interruption}`, async ({
      page
    }) => {
      const { panel, state, decisions, writes, approved } =
        await readyApprovals(page);
      state.session = workSession(ids[2], '3'.repeat(64), 'active', 1);
      const confirm = page.locator('[data-og7="sandbox-approvals-confirm"]');
      const rows = page.locator('[data-og7="sandbox-approval-service"]');
      const error = page.locator('[data-og7="sandbox-approvals-error"]');
      await panel
        .locator('[data-og7="sandbox-publication-approve-all"]')
        .click();
      await expect(confirm).toContainText('4');
      if (interruption === 'correction') {
        state.session = workSession(ids[0], '1'.repeat(64), 'active', 2, {
          pendingDecision: 'correction_requested',
          reason: 'Synthetic correction'
        });
      } else if (interruption === 'denied') state.deny = true;
      else if (interruption === 'partial') state.partial = true;
      else
        state.session = workSession(
          ids[2],
          '3'.repeat(64),
          interruption === 'paused' ? 'paused' : 'active',
          2
        );
      await confirm.click();
      await expect(error).toBeVisible();
      await expect(confirm).toHaveCount(0);
      await expect(
        page.locator('[data-og7="sandbox-approvals-result"]')
      ).toHaveCount(0);
      expect(writes).toHaveLength(
        interruption === 'denied' || interruption === 'partial' ? 1 : 0
      );
      if (interruption === 'partial') {
        await expect(error).toContainText('incertain');
        await expect(
          page.locator(
            '[data-og7="sandbox-approval-service"][data-state="unverified"]'
          )
        ).toHaveCount(4);
        const refresh = page.locator('[data-og7="sandbox-approvals-refresh"]');
        const first = approved.get(ids[0])!;
        approved.delete(ids[0]);
        await refresh.click();
        await expect(error).toContainText('incertain');
        await expect(confirm).toHaveCount(0);
        await expect(
          page.locator('[data-og7="sandbox-approvals-result"]')
        ).toHaveCount(0);
        approved.set(ids[0], first);
        await refresh.click();
        await expect(
          page.locator('[data-og7="sandbox-approvals-result"]')
        ).toContainText('4');
        await expect(confirm).toHaveCount(0);
        expect(writes).toHaveLength(1);
      } else if (interruption === 'denied') {
        expect(decisions).toHaveLength(4);
        await expect(error).toContainText('Accès refusé');
        await expect(rows).toHaveCount(0);
        await expect(
          page.locator('[data-og7="sandbox-approvals"]')
        ).not.toContainText('Synthetic review');
        await expect(
          page.locator('[data-og7="sandbox-approvals-refresh"]')
        ).toHaveCount(0);
      } else {
        expect(decisions).toHaveLength(0);
        await expect(error).toContainText(
          interruption === 'paused'
            ? 'Reprenez votre session'
            : 'La session de travail a changé'
        );
        await expect(
          page.locator(
            '[data-og7="sandbox-approval-service"][data-state="unverified"]'
          )
        ).toHaveCount(0);
        if (interruption === 'correction') {
          await page.locator('[data-og7="sandbox-approvals-refresh"]').click();
          await expect(confirm).toContainText('3');
          await expect(
            page.locator(
              `[data-og7="sandbox-approval-service"][data-og7-id="${ids[0]}"]`
            )
          ).toHaveAttribute('data-state', 'blocked');
          expect(decisions).toHaveLength(0);
        }
      }
    });
  }

  for (const conflict of [false, true]) {
    test(`Engine workspace confirms only displayed draft versions in one order ${conflict ? 'and stops at a conflict' : 'without publishing'}`, async ({
      page
    }, info) => {
      const { panel, writes, url, decisions, requestIds, state } =
        await readyApprovals(page, conflict);
      state.allReady = !conflict;
      const total = conflict ? 4 : 5;
      const first = panel
        .locator('[data-og7="sandbox-publication-approve"]')
        .first();
      await first.scrollIntoViewIfNeeded();
      await expect(
        panel.locator('[data-og7="sandbox-publication-preview"]').first()
      ).toContainText('Synthetic saved content');
      await page.screenshot({ path: info.outputPath('cards.png') });
      await first.press('Enter');
      await expect(page.locator('[data-og7="confirm-action"]')).toBeVisible();
      const confirmation = page.locator('openg7-admin-confirmation');
      await expect(confirmation).toContainText('Updated private title 0');
      await expect(confirmation).toContainText('Synthetic review 0');
      await expect(confirmation).toContainText('end of draft');
      await expect(confirmation).toContainText('Commandite synthétique.');
      await expect(confirmation).not.toContainText('Synthetic saved content');
      await page.keyboard.press('Escape');
      await page.locator('[data-og7="publication-simulation-return"]').click();
      await expect(first).toBeFocused();
      const all = panel.locator('[data-og7="sandbox-publication-approve-all"]');
      await expect(all).toHaveCount(1);
      await expect(all).toHaveAttribute('data-og7-id', engineSponsorId);
      await expect(
        panel.locator(
          '[data-og7="sandbox-publication-cards"] [data-og7="sandbox-publication-approve-all"]'
        )
      ).toHaveCount(0);
      await expect(
        panel.locator('[data-og7="sandbox-publication-approve"]')
      ).toHaveCount(5);
      await all.scrollIntoViewIfNeeded();
      await page.screenshot({ path: info.outputPath('order-approval.png') });
      await all.click();
      const rows = page.locator('[data-og7="sandbox-approval-service"]');
      await expect(rows).toHaveCount(5);
      await expect(
        rows.locator('p').filter({ hasText: 'Synthetic review' })
      ).toHaveCount(total);
      const confirm = page.locator('[data-og7="sandbox-approvals-confirm"]');
      await expect(confirm).toContainText(String(total));
      await expect(confirm).toBeInViewport();
      await page.screenshot({ path: info.outputPath('approve-all.png') });
      expect(writes).toEqual([]);
      await confirm.click();
      const result = page.locator('[data-og7="sandbox-approvals-result"]');
      if (conflict) {
        await expect(
          page.locator('[data-og7="sandbox-approvals-error"]')
        ).toBeVisible();
        await expect(confirm).toHaveCount(0);
        await page.locator('[data-og7="sandbox-approvals-refresh"]').click();
        await expect(confirm).toContainText('4');
        await expect(result).toHaveCount(0);
        expect(decisions.sort()).toEqual(
          [ids[0], ids[2], ids[3], ids[4]].sort()
        );
      } else {
        await expect(result).toContainText('5');
        await expect(confirm).toHaveCount(0);
        expect(decisions.sort()).toEqual([...ids].sort());
      }
      expect(requestIds.size).toBe(decisions.length);
      expect(writes).toHaveLength(1);
      await expect(page).toHaveURL(url);
    });
  }

  for (const role of ['operator', 'reader'] as const) {
    test(`Engine workspace keeps website settings scoped to the ${role} role`, async ({
      page
    }) => {
      const { writes, panel } = await fixture(page, 'en', 1440, {
        controls: true,
        role
      });
      if (role === 'reader') {
        await expect(
          panel.locator(
            '[data-og7="sandbox-publication-approve"],[data-og7="sandbox-publication-approve-all"]'
          )
        ).toHaveCount(0);
      }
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
      page.locator('[data-og7="inline-proposal"] details').first()
    ).toHaveAttribute('data-og7-id', ids[2]);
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

  for (const [locale, width] of [
    ['fr-CA', 1440],
    ['en', 390]
  ] as const) {
    test(`Engine workspace groups blocking checks and opens the next action in ${locale} at ${width}`, async ({
      page
    }, info) => {
      const { writes, state } = await missingDraft(page, locale, width, {
        controls: true,
        profileIssues: true
      });
      const url = page.url();
      const footer = page.locator('[data-og7="simulation-publication-footer"]');
      const groups = page.locator('[data-og7="examination-interventions"]');
      const review = groups.locator(
        '[data-og7="examination-intervention"][data-og7-id="review"]'
      );
      const next = footer.locator('[data-og7="examination-next-intervention"]');
      const summary = footer.locator('[data-og7="examination-approval-help"]');
      await expect(summary).toContainText(
        locale === 'en' ? '4 issues to resolve' : '4 points à régler'
      );
      await expect(
        page.locator('[data-og7="examination-intervention-count"]')
      ).toContainText('4');
      await expect(next).toHaveAttribute('data-og7-id', 'identity');
      await expect(next).toBeInViewport();
      await expect(
        page.locator('[data-og7="examination-blockers"]')
      ).toHaveCount(0);
      await expect(
        groups.locator('[data-og7="examination-control"]')
      ).toHaveCount(4);
      await expect(
        review.locator('[data-og7="examination-control"]')
      ).toHaveCount(1);
      await expect(groups.getByRole('link')).toHaveCount(0);
      await expect(
        page.locator(
          '[data-og7="examination-check"][data-og7-id="accepted_offer"]'
        )
      ).toHaveAttribute('data-state', 'complete');
      await expect(
        page.locator(
          '[data-og7="examination-check"][data-og7-id="sponsor_review"]'
        )
      ).toHaveCount(0);
      if (width === 390) await page.setViewportSize({ width, height: 844 });
      await summary.press('Enter');
      await expect(groups).toBeFocused();
      await expect(
        groups.locator('[data-og7="examination-control"]').first()
      ).toBeInViewport();
      for (const element of [footer, groups]) {
        expect(
          await element.evaluate((el) => el.scrollWidth - el.clientWidth)
        ).toBeLessThanOrEqual(1);
      }
      await page.screenshot({ path: info.outputPath('interventions.png') });
      const reference = review.getByText('sponsor_review_required', {
        exact: true
      });
      await expect(reference).toBeHidden();
      await review.locator('summary').press('Enter');
      await expect(
        review.getByText('sponsor_review_required', { exact: true })
      ).toBeVisible();
      await expect(
        review.getByText('moderation_review_required', { exact: true })
      ).toBeVisible();
      await next.click();
      await expect(
        page.locator('[data-og7="sandbox-control"][data-og7-id="identity"]')
      ).toBeVisible();
      await footer
        .locator('[data-og7="publication-simulation-return"]')
        .click();
      await expect(next).toBeVisible();
      await groups
        .locator('[data-og7="examination-control"][data-og7-id="agreement"]')
        .click();
      await expect(
        page.locator('[data-og7="sandbox-control"][data-og7-id="agreement"]')
      ).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(groups).toBeVisible();
      expect(state.examined).toBe(ids[2]);
      expect(writes).toEqual([]);
      await expect(page).toHaveURL(url);
    });
  }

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
    await expect(
      footer.locator('[data-og7="examination-next-intervention"]')
    ).toHaveAttribute('data-og7-id', 'consent');
    await page.locator('[data-og7="examination-full-workshop"]').click();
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
    ).toHaveCount(0);
    await expect(
      footer.locator('[data-og7="examination-next-intervention"]')
    ).toHaveAttribute('data-og7-id', 'consent');
    await expect(page).toHaveURL(url);
    expect(state.adoptions).toBe(0);
    expect(writes.map((request) => request.split('/sponsorships/')[1])).toEqual(
      ['media/approve-all/plan', 'website-visibility', 'publication']
    );
  });

  test('Engine workspace exposes a failed session read until a successful refresh', async ({
    page
  }) => {
    const { writes } = await missingDraft(page, 'en', 390, {
      session: 'unavailable'
    });
    const panel = page.locator('[data-og7="work-session-state"]');
    await expect(panel.getByRole('alert')).toBeVisible();
    await page.route('**/api/admin/preflight/work-sessions*', (route) =>
      route.fulfill({ json: { current: null, recent: [], command: null } })
    );
    await panel.locator('[data-og7="work-session-reconcile"]').click();
    await expect(panel).toHaveCount(0);
    await expect(page.locator('[data-og7="examination-adopt"]')).toBeEnabled();
    expect(writes).toEqual([]);
  });

  test('Engine workspace offers session recovery without starting or transferring anything automatically', async ({
    page
  }) => {
    const { writes } = await missingDraft(page, 'fr-CA', 390, {
      session: 'paused'
    });
    const url = page.url();
    const panel = page.locator('[data-og7="work-session-state"]');
    await expect(panel).toHaveAttribute('data-state', 'paused');
    await expect(
      page.locator('[data-og7="examination-decision-guidance"]')
    ).toHaveCount(0);
    expect(writes).toEqual([]);
    await page.route(
      '**/api/admin/preflight/work-sessions/*/commands',
      (route) => {
        expect(route.request().postDataJSON().action).toBe('resume');
        return route.fulfill({
          json: workSession(ids[2], 'd'.repeat(64), 'active', 2)
        });
      }
    );
    await panel.locator('[data-og7="work-session-resume"]').click();
    await expect(page.locator('[data-og7="examination-adopt"]')).toBeEnabled();
    await expect(panel).toHaveCount(0);
    expect(writes).toHaveLength(1);
    await expect(page).toHaveURL(url);
  });

  test('Engine workspace approves only the fresh Facebook draft after a separate confirmation', async ({
    page
  }) => {
    const { writes } = await missingDraft(page, 'fr-CA', 1440, {
      facebook: true,
      approvalShortcut: true
    });
    const url = page.url();
    const footer = page.locator('[data-og7="simulation-publication-footer"]');
    const confirm = page.locator('[data-og7="confirm-action"]');
    const receipt = serviceReceipt(1, engineSponsorId, [ids[4], ids[0]]);
    let revision = 0;
    await page.route(
      /\/api\/admin\/preflight\/work-sessions(?:\/[^/]+\/commands)?$/,
      (route) => {
        if (route.request().method() === 'GET') return route.fallback();
        const body = route.request().postDataJSON();
        return route.fulfill({
          json: workSession(
            ids[0],
            receipt.version,
            'active',
            ++revision,
            body.checkpoint
          )
        });
      }
    );
    await page.route(
      '**/api/admin/sponsorships/preparation/service/decision',
      (route) => {
        const body = route.request().postDataJSON();
        expect(body).toMatchObject({
          contributionId: engineSponsorId,
          obligationId: ids[0],
          expectedVersion: receipt.version,
          decision: 'approved',
          confirmed: true
        });
        const decision = {
          ...body,
          contentVersion: receipt.contentVersion,
          draftId: receipt.draft!.id,
          draftVersion: receipt.draft!.version,
          reason: null,
          actor: 'Synthetic reviewer',
          createdAt: receipt.generatedAt
        };
        return route.fulfill({
          json: {
            ...receipt,
            version: 'b'.repeat(64),
            draft: {
              ...receipt.draft,
              body: 'Synthetic adopted Facebook text'
            },
            status: 'approved',
            decision,
            history: [decision],
            canApprove: false,
            canDecide: false
          }
        });
      }
    );
    await footer.locator('[data-og7="examination-adopt"]').click();
    await confirm.click();
    await expect(
      page.locator('[data-og7="examination-preview"]')
    ).toContainText('Synthetic adopted Facebook text');
    await expect(confirm).toBeHidden();
    await footer.locator('[data-og7="examination-approve"]').click();
    await expect(confirm).toBeVisible();
    expect(writes).toHaveLength(1);
    await confirm.click();
    await expect(
      page.locator('[data-og7="examination-status"]')
    ).toHaveAttribute('data-status', 'approved');
    await expect(page.locator('[data-og7="work-session-state"]')).toHaveCount(
      0
    );
    await expect(
      page.locator('[data-og7="examination-decision-guidance"]')
    ).toHaveCount(0);
    await expect(page).toHaveURL(url);
    expect(
      writes
        .filter((write) => write.includes('/sponsorships/'))
        .map((write) => write.split('/sponsorships/')[1])
    ).toEqual(['publication-workshop/adopt', 'preparation/service/decision']);
  });

  test('Engine workspace opens the remaining text review directly after transfer', async ({
    page
  }) => {
    const { writes } = await missingDraft(page, 'fr-CA', 390, {
      reviewNeeded: true
    });
    const url = page.url();
    const footer = page.locator('[data-og7="simulation-publication-footer"]');
    await footer.locator('[data-og7="examination-adopt"]').click();
    await page.locator('[data-og7="confirm-action"]').click();
    await expect(
      footer.locator('[data-og7="examination-approval-help"]')
    ).toContainText('1 point à régler');
    await page.locator('[data-og7="examination-more"]').click();
    await expect(
      page.locator('[data-og7="examination-correction"]')
    ).toBeEnabled();
    await expect(page.locator('[data-og7="examination-reject"]')).toBeEnabled();
    await page.keyboard.press('Escape');
    await footer.locator('[data-og7="examination-review-text"]').click();
    await expect(
      page.locator('[data-og7="examination-text-review"]')
    ).toBeVisible();
    await expect(
      footer.locator('[data-og7="examination-approve"]')
    ).toHaveCount(0);
    await expect(page).toHaveURL(url);
    expect(writes).toHaveLength(1);
  });

  test('Engine workspace keeps the proposal open on inline adoption conflict', async ({
    page
  }) => {
    const { writes, state } = await missingDraft(page, 'fr-CA', 390);
    const url = page.url();
    const footer = page.locator('[data-og7="simulation-publication-footer"]');
    await page.route(
      '**/api/admin/sponsorships/publication-workshop/adopt',
      (route) => route.fulfill({ status: 409, json: { error: 'conflict' } })
    );
    await footer.locator('[data-og7="examination-adopt"]').click();
    await page.locator('[data-og7="confirm-action"]').click();
    await expect(
      page.locator('[data-og7="workshop-error"]:visible')
    ).toBeVisible();
    await expect(page).toHaveURL(url);
    await expect(
      page.locator('[data-og7="examination-draft-steps"]')
    ).toContainText('LinkedIn');
    await expect(
      footer.locator('[data-og7="examination-approve"]')
    ).toHaveCount(0);
    await page.locator('[data-og7="examination-full-workshop"]').click();
    await expect(footer.locator('[data-og7="workshop-adopt"]')).toBeVisible();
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
      const variants = steps.locator('details');
      await expect(variants).toHaveCount(3);
      await expect(variants.first()).toHaveAttribute('data-og7-id', ids[2]);
      await expect(variants.first()).toContainText('Synthetic saved content');
      await expect(variants.nth(1)).toContainText(
        'Synthetic existing proposal for facebook'
      );
      await expect(variants.last()).toContainText(
        'Synthetic existing proposal for website'
      );
      const adopt = footer.locator('[data-og7="examination-adopt"]');
      await expect(adopt).toContainText(
        locale === 'en'
          ? 'Use in Funding drafts'
          : 'Utiliser dans les brouillons Funding'
      );
      await expect(steps).toContainText('LinkedIn');
      await expect(
        page.locator('[data-og7="examination-decision-guidance"]')
      ).toHaveCount(0);
      await expect(
        page.locator('[data-og7="examination-blockers"]')
      ).toHaveCount(0);
      await expect(page.locator('#examination-decision-title')).toHaveCount(0);
      await expect(page.locator('[data-og7="work-session-state"]')).toHaveCount(
        0
      );
      await expect(
        footer.locator('[data-og7="examination-approve"]')
      ).toHaveCount(0);
      const open = footer.locator('[data-og7="examination-open-workshop"]');
      await expect(adopt).toBeInViewport();
      await expect(adopt).toBeEnabled();
      expect(
        await footer.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
      ).toBe(true);
      await page.screenshot({ path: info.outputPath('approval.png') });
      const more = page.locator('[data-og7="examination-more"]');
      const session = page.locator('[data-og7="work-session-state"]');
      await more.press('Enter');
      const history = page.locator('[data-og7="examination-more-history"]');
      await expect(history).toBeInViewport();
      await history.press('Escape');
      await expect(more).toBeFocused();
      await expect(history).toBeHidden();
      await more.click();
      await page.locator('[data-og7="examination-session-toggle"]').click();
      await expect(session).toBeFocused();
      await expect(
        session.locator('[data-og7="work-session-start"]')
      ).toBeVisible();
      await session.locator('[data-og7="examination-session-close"]').click();
      await expect(more).toBeFocused();
      await expect(session).toHaveCount(0);
      await more.click();
      await history.click();
      await expect(
        page.locator('[data-og7="examination-section"][data-og7-id="history"]')
      ).toHaveAttribute('aria-current', 'page');
      await expect(page.locator('#examination-content-title')).toBeFocused();
      expect(writes).toEqual([]);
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
      await expect(
        footer.locator('[data-og7="workshop-adopt"]')
      ).toBeInViewport();
      await expect(workshop).toBeVisible();
      await expect(workshop.locator('a[href]')).toHaveCount(0);
      await expect(page).toHaveURL(url);
      await page.screenshot({ path: info.outputPath('inline-workshop.png') });
      await page.keyboard.press('Escape');
      await expect(steps).toBeVisible();
      await page
        .locator('[data-og7="examination-section"][data-og7-id="text"]')
        .click();
      await expect(variants.first()).toContainText('Synthetic saved content');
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
      expect(state.examined).toBe(ids[2]);
      await expect(page.locator('#examination-content-title')).toBeFocused();
      const approve = footer.locator('[data-og7="examination-approve"]');
      await expect(approve).toBeInViewport();
      await approve.click();
      await expect(confirm).toBeVisible();
      await page.keyboard.press('Escape');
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
      const journey = '**/api/admin/payment-journey*';
      const outage = (route: Route) => route.fulfill({ status: 503 });
      const retry = footer.locator('[data-og7="simulation-workspace-refresh"]');
      if (width === 1440) {
        await page.route(journey, outage);
        await page.evaluate(() =>
          document.dispatchEvent(new Event('visibilitychange'))
        );
        await expect(retry).toBeVisible();
        await page.locator('[data-og7="confirm-action"]').click();
        await expect(page.locator('[data-og7="confirm-action"]')).toBeHidden();
        await page.unroute(journey, outage);
        await retry.click();
        await expect(retry).toBeHidden();
        expect(writes).toEqual([]);
      } else await page.keyboard.press('Escape');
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
      if (width === 390) {
        await page.route(journey, outage);
        await page.evaluate(() =>
          document.dispatchEvent(new Event('visibilitychange'))
        );
        await expect(retry).toBeVisible();
        await expect(editor).toHaveValue('Texte synthétique modifié');
        await expect(
          footer.locator('[data-og7="examination-approve"]')
        ).toHaveCount(0);
        await page.unroute(journey, outage);
        await retry.click();
        await expect(retry).toBeHidden();
        await expect(editor).toHaveValue('Texte synthétique modifié');
      }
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

  for (const mode of ['token', 'owner', 'reader'] as const) {
    test(`Calendar actions respect ${mode} access and show expired proposals in the engine room`, async ({
      page
    }) => {
      const observation = calendarSlots();
      const job = observation.jobs[0]!;
      const expired = mode !== 'owner';
      const { panel, writes } = await fixture(page, 'fr-CA', 1440, {
        controls: mode !== 'token',
        role: mode === 'token' ? undefined : mode,
        consent: true,
        calendar: {
          ...observation,
          jobs: [
            {
              ...job,
              planDigest: 'a'.repeat(64),
              slots: [{ ...job.slots[0]!, canReplan: true, expired }]
            }
          ]
        }
      });
      const card = panel
        .locator('[data-og7="sandbox-publication-shortcut"]')
        .first();
      if (expired) {
        await expect(card).toContainText('Créneau expiré');
        await expect(card).not.toContainText('Créneau proposé');
        if (mode === 'token')
          await expect(card).toHaveAccessibleName(/Choisir un autre créneau/);
      }
      await card.click();
      const workspace = page.locator(
        '[data-og7="simulation-publication-workspace"]'
      );
      const confirm = workspace.locator('[data-og7="calendar-confirm"]');
      const replan = workspace.locator('[data-og7="calendar-replan"]');
      if (mode === 'reader') {
        await expect(workspace).toContainText('Créneau expiré');
        await expect(confirm).toHaveCount(0);
        await expect(replan).toHaveCount(0);
      } else {
        await expect(replan).toBeEnabled();
        if (expired) await expect(confirm).toBeDisabled();
        else await expect(confirm).toBeEnabled();
      }
      expect(writes).toHaveLength(0);
    });
  }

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
        const inspector = page.locator('[data-og7="engine-detail"]');
        await expect(inspector).toBeVisible();
        await expect(inspector.locator('header h2').first()).toBeFocused();
        await expect(inspector.locator('select').first()).toHaveValue(
          'preflight'
        );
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
