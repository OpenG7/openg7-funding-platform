import { AxeBuilder } from '@axe-core/playwright';
import type { Page, Route } from '@playwright/test';
import type {
  AdminPreflightWorkSession,
  AdminPreflightWorkSessionCheckpoint,
  AdminSponsorshipProgress,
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
    missionDelivery?: 'uncertain' | 'failed';
    missionError?: string;
    calendar?: CalendarAiObservation;
    signalAge?: number;
    laterPassage?: boolean;
    gallery?: () => object;
    reviewNeeded?: boolean;
    skipSponsorReview?: boolean;
    wrongProvider?: boolean;
    proposalReview?: {
      dualFacebook?: boolean;
      web?: 'worker_stopped' | 'waiting_consent' | 'prepared';
      changed?: boolean;
      edited?: string;
      lost?: boolean;
      requests: Map<string, string>;
    };
    controls?: boolean;
    consent?: boolean;
    website?: AdminSponsorshipProgress['website'];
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
      json: machine.gallery?.() ?? {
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
    webDelivered: false,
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
    approvedServices: new Set<string>(),
    blockers: [] as string[],
    reads: 0,
    examined: '',
    adoptions: 0,
    held: !machine.controls,
    summary: 'Synthetic initial summary'
  };
  const fulfilled = (id: string) =>
    state.complete || (state.webDelivered && id === ids[4]);
  const obligations = () =>
    ids.slice(0, state.count).map((id, index) => ({
      id,
      contributionId: engineSponsorId,
      commitmentId: 'synthetic-agreement',
      benefitId: benefits[index],
      channel: channels[index],
      target: 'openg7',
      ordinal: machine.laterPassage && index === 3 ? 2 : 1,
      state: fulfilled(id) ? 'fulfilled' : 'pending',
      version: 1,
      blockedReason: null,
      minimumParticipants: formats[index] === 'collective_text' ? 2 : 1,
      format:
        machine.gallery && index === 2 ? 'image_collection' : formats[index],
      fulfilmentEvidenceId: fulfilled(id) ? 'proof-' + id : null
    }));
  const progress = () => ({
    contributionId: engineSponsorId,
    reference: 'SYNTHETIC-PUBLICATIONS',
    companyName: 'Synthetic publisher',
    version: 'dossier-v1',
    amountMinor: 1500,
    currency: 'CAD',
    paymentStatus: 'paid',
    reviewStatus:
      machine.controls || machine.skipSponsorReview
        ? 'pending_review'
        : 'approved',
    website: machine.website ?? {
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
        reason:
          o.channel === 'website' && machine.website
            ? 'website_publication_required'
            : 'publication_preparation_required',
        deliveryId: null,
        scheduledAt: null,
        ...state.workflow.get(o.id)
      }))
    },
    qualifiedFulfilmentEvidenceIds: obligations()
      .filter((o) => fulfilled(o.id))
      .map((o) => 'proof-' + o.id),
    fulfilmentEvidence: obligations()
      .filter((o) => fulfilled(o.id))
      .map((o) => ({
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
      })),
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
                  preparation: state.approvedServices.has(ids[index])
                    ? { serviceDecision: { decision: 'approved' } }
                    : {},
                  content: { title: 'Updated private title ' + index, body }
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
    /\/api\/admin\/sponsorships\/publication-workshop(?:\?.*|\/adopt(?:\?context=sandbox)?)$/,
    (route) => {
      const sandbox =
        new URL(route.request().url()).searchParams.get('context') ===
        'sandbox';
      if (route.request().method() === 'POST') {
        expect(sandbox).toBe(!!machine.skipSponsorReview);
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
                delivery: machine.missionDelivery ?? 'acknowledged',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                errorCode: machine.missionError ?? null
              }
            : null,
          history: [],
          canPrepare: true,
          canSaveSandboxSocialDraft: !!machine.proposalReview && sandbox,
          canAdopt:
            !machine.proposalReview &&
            state.adoptions === 0 &&
            !machine.controls &&
            (!machine.skipSponsorReview || sandbox),
          sandboxSponsorReviewSkipped: machine.skipSponsorReview && sandbox,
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
                    .filter(
                      (_, index) =>
                        index % 2 === 0 ||
                        (machine.proposalReview?.dualFacebook && index === 1)
                    )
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
                      body:
                        machine.proposalReview?.dualFacebook &&
                        o.channel === 'facebook'
                          ? 'Facebook ' + o.format
                          : 'Synthetic saved content'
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
  const review = machine.proposalReview;
  if (review) {
    const proposalVersion = (index: number) =>
      (review.changed ? 'f' : String(index + 1)).repeat(64);
    const current = () =>
      workSession(
        ids[0],
        (review.edited ? 'b' : 'a').repeat(64),
        'active',
        review.edited ? 2 : 1
      );
    const receiptFor = (id: string) => {
      const index = ids.indexOf(id);
      const source = serviceReceipt(index === 4 ? 0 : 1, engineSponsorId, [
        ids[4],
        index === 4 ? ids[0] : id
      ]);
      const service = {
        ...source.service,
        channel: channels[index],
        format: formats[index],
        content: null
      };
      const requestId = review.requests.get(id);
      if (index === 4 && review.web) {
        const prepared = review.web === 'prepared';
        const decision = requestId
          ? {
              requestId,
              obligationId: id,
              contributionId: engineSponsorId,
              decision: 'approved',
              draftId: source.draft!.id,
              draftVersion: source.draft!.version,
              contentVersion: source.contentVersion
            }
          : null;
        return {
          ...source,
          dossier: { ...source.dossier, websitePreparationState: review.web },
          service: prepared ? source.service : service,
          draft: prepared ? source.draft : null,
          decision,
          history: decision ? [decision] : [],
          canApprove: prepared && !decision,
          canDecide: prepared && !decision,
          version: prepared ? source.version : 'd'.repeat(64),
          blockers: prepared
            ? []
            : review.web === 'waiting_consent'
              ? ['public_consent_missing', 'service_draft_missing']
              : ['service_draft_missing']
        };
      }
      const saved = !!requestId || (index === 0 && !!review.edited);
      const copy = {
        title: 'Synthetic title',
        body:
          review.dualFacebook && service.channel === 'facebook'
            ? 'Facebook ' + service.format
            : (index === 0 && review.edited) || 'Synthetic saved content',
        disclosureText: 'Sponsored by a synthetic partner'
      };
      const draft = saved
        ? {
            ...source.draft!,
            ...copy,
            channel: service.channel,
            status: 'draft'
          }
        : null;
      const decision = requestId
        ? {
            requestId,
            obligationId: id,
            contributionId: engineSponsorId,
            decision: 'approved',
            draftId: draft!.id,
            draftVersion: draft!.version,
            contentVersion: source.contentVersion
          }
        : null;
      return {
        ...source,
        service,
        siblings: [service],
        draft,
        decision,
        history: decision ? [decision] : [],
        canApprove: saved && !decision,
        canDecide: saved && !decision,
        version: saved ? 'b'.repeat(64) : source.version,
        blockers: saved ? [] : ['service_draft_missing'],
        sandboxSponsorReviewSkipped: machine.skipSponsorReview,
        sandboxProposal:
          !saved &&
          ([0, 2].includes(index) || (review.dualFacebook && index === 1))
            ? {
                ...copy,
                proposalId: 'synthetic-proposal',
                missionId: 'synthetic-mission',
                canApprove: true,
                version: proposalVersion(index)
              }
            : undefined
      };
    };
    await page.route('**/api/admin/preflight/work-sessions*', (route) =>
      route.fulfill({ json: { current: current(), recent: [], command: null } })
    );
    await page.route(
      '**/api/admin/sponsorships/preparation/service?*',
      (route) =>
        route.fulfill({
          json: receiptFor(
            new URL(route.request().url()).searchParams.get('obligationId')!
          )
        })
    );
    await page.route(
      /\/api\/admin\/sponsorships\/preparation\/service\/approve-all(?:\?context=sandbox)?$/,
      (route) => {
        const body = route.request().postDataJSON();
        const social = body.services.some(
          (item: { obligationId: string }) => item.obligationId !== ids[4]
        );
        expect(new URL(route.request().url()).searchParams.get('context')).toBe(
          social ? 'sandbox' : null
        );
        expect(body).toMatchObject({
          contributionId: engineSponsorId,
          confirmed: true,
          workSession: { id: current().id, revision: 1 }
        });
        const decisions = body.services.map(
          (item: {
            obligationId: string;
            requestId: string;
            proposalVersion: string;
          }) => {
            const index = ids.indexOf(item.obligationId);
            if (index === 4) {
              expect(review.web).toBe('prepared');
              expect(item).toEqual({
                expectedVersion: 'a'.repeat(64),
                obligationId: ids[4],
                requestId: expect.any(String)
              });
            } else {
              expect(review.dualFacebook ? [0, 1, 2] : [0, 2]).toContain(index);
              expect(item).toMatchObject({
                expectedVersion: 'a'.repeat(64),
                proposalVersion: proposalVersion(index)
              });
              expect(Object.keys(item).sort()).toEqual([
                'expectedVersion',
                'obligationId',
                'proposalVersion',
                'requestId'
              ]);
            }
            review.requests.set(item.obligationId, item.requestId);
            state.approvedServices.add(item.obligationId);
            return receiptFor(item.obligationId).decision;
          }
        );
        if (review.lost) return route.abort('failed');
        return route.fulfill({
          json: { contributionId: engineSponsorId, decisions }
        });
      }
    );
    await page.route(
      '**/api/admin/sponsorships/preparation/service/save-draft',
      (route) => {
        const input = route.request().postDataJSON();
        expect(input).toMatchObject({
          contributionId: engineSponsorId,
          obligationId: ids[0],
          expectedVersion: 'a'.repeat(64),
          proposalVersion: proposalVersion(0),
          title: 'Synthetic title',
          disclosureText: 'Sponsored by a synthetic partner'
        });
        review.edited = input.body;
        return route.fulfill({
          json: { session: current(), receipt: receiptFor(ids[0]) }
        });
      }
    );
  }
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
      if (![selected, ids[2]].includes(id))
        return route.fulfill({ status: 404, json: { code: 'NOT_FOUND' } });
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
              sandboxSponsorReviewSkipped:
                machine.skipSponsorReview &&
                params.get('context') === 'sandbox',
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
  await panel
    .locator(
      `[data-og7="sandbox-publication-shortcut"][data-og7-id="${selected}"]`
    )
    .click();
  await panel.locator('[data-og7="sandbox-service-details"]').click();
  return { writes, state };
}

export function registerSandboxPublicationShortcutsTests() {
  const privateSite = () => ({
    visible: false,
    held: true,
    version: 'site-v2',
    canPublish: true,
    blockers: [] as string[]
  });
  for (const [locale, width] of [
    ['fr-CA', 1440],
    ['en', 390]
  ] as const) {
    test(`Turbine website publishes only the confirmed profile from the selected card · ${locale}`, async ({
      page
    }, info) => {
      const website = privateSite();
      const { panel, writes } = await fixture(page, locale, width, {
        website,
        proposalReview: { web: 'prepared', requests: new Map() }
      });
      const url = page.url();
      const cards = panel.locator('[data-og7="sandbox-publication-shortcut"]');
      const bar = panel.locator('[data-og7="sandbox-website-visibility"]');
      const publish = bar.locator('[data-og7="sandbox-website-publish"]');
      const confirm = page.locator('[data-og7="confirm-action"]');
      await expect(bar).toHaveCount(0);
      await cards.last().click();
      await expect(publish).toHaveAccessibleName(
        locale === 'en'
          ? 'Publish profile on the website'
          : 'Publier la fiche sur le site'
      );
      await expect(publish).toBeEnabled();
      await expect(
        panel.locator('[data-og7="sandbox-service-content"]')
      ).toContainText(webBody);
      await bar.scrollIntoViewIfNeeded();
      await page.screenshot({ path: info.outputPath('website-action.png') });
      await publish.press('Enter');
      const english = locale === 'en';
      const dialog = page.getByRole('dialog', {
        name: english ? 'Publish this profile?' : 'Publier la fiche ?'
      });
      await expect(
        dialog.locator('[data-og7="confirmation-subject"]')
      ).toContainText('Synthetic publisher');
      await expect(dialog).toHaveAccessibleDescription(
        english
          ? /Synthetic publisher.*public sponsor directory.*does not schedule any social media posts/
          : /Synthetic publisher.*annuaire public des commanditaires.*ne programme aucune publication sur les réseaux sociaux/
      );
      await expect(confirm).toHaveAccessibleName(
        english ? 'Publish profile' : 'Publier la fiche'
      );
      await expect(confirm).toBeInViewport({ ratio: 1 });
      await dialog.screenshot({
        path: info.outputPath('website-confirmation.png')
      });
      await page.keyboard.press('Shift+Tab');
      await expect(confirm).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(publish).toBeFocused();
      expect(writes).toEqual([]);
      let release!: () => void;
      const pending = new Promise<void>((resolve) => (release = resolve));
      await page.route(
        '**/api/admin/sponsorships/website-visibility',
        async (route) => {
          expect(route.request().postDataJSON()).toEqual({
            contributionId: engineSponsorId,
            expectedVersion: 'site-v2',
            visible: true,
            confirmed: true
          });
          await pending;
          Object.assign(website, {
            visible: true,
            held: false,
            version: 'site-v3'
          });
          await route.fulfill({ json: { updated: true } });
        }
      );
      await publish.click();
      expect(writes).toEqual([]);
      await confirm.click();
      await expect.poll(() => writes.length).toBe(1);
      await expect(publish).toBeDisabled();
      await expect(cards.first()).toBeDisabled();
      await expect(
        panel.locator('[data-og7="sandbox-publication-approve-all"]')
      ).toBeDisabled();
      release();
      const visible = locale === 'en' ? 'Profile visible' : 'Fiche visible';
      await expect(bar).toContainText(visible);
      await expect(cards.last()).toContainText(visible);
      await expect(publish).toHaveCount(0);
      await expect(bar.getByRole('link')).toHaveAttribute(
        'href',
        '/commanditaires'
      );
      expect(page.url()).toBe(url);
      expect(writes).toHaveLength(1);
    });
  }

  for (const changed of [false, true]) {
    test(`Turbine website confirmation during a background read · ${changed ? 'changed version' : 'same version'}`, async ({
      page
    }) => {
      const website = privateSite();
      const { panel, writes, state } = await fixture(page, 'fr-CA', 1440, {
        website,
        controls: true,
        consent: true
      });
      const card = panel
        .locator('[data-og7="sandbox-publication-shortcut"]')
        .last();
      await card.click();
      const bar = panel.locator('[data-og7="sandbox-website-visibility"]');
      const publish = bar.locator('[data-og7="sandbox-website-publish"]');
      await publish.click();
      const confirm = page.locator('[data-og7="confirm-action"]');
      await expect(confirm).toBeVisible();
      let release!: () => void;
      const gate = new Promise<void>((resolve) => (release = resolve));
      await page.route(
        '**/api/admin/sponsorships/progress?*',
        async (route) => {
          await gate;
          if (changed) website.version = 'site-v3';
          await route.fallback();
        },
        { times: 1 }
      );
      await page.route(
        '**/api/admin/sponsorships/website-visibility',
        async (route) => {
          expect(route.request().postDataJSON().expectedVersion).toBe(
            'site-v2'
          );
          Object.assign(website, {
            visible: true,
            held: false,
            version: 'site-v4'
          });
          state.webDelivered = true;
          state.workflow.set(ids[4], {
            state: 'complete',
            responsibility: 'none',
            reason: 'publication_done'
          });
          await route.fulfill({
            json: { outcome: 'updated', code: 'WEBSITE_VISIBILITY_UPDATED' }
          });
        }
      );
      try {
        await expect(panel).toHaveAttribute('aria-busy', 'true', {
          timeout: 10000
        });
        await confirm.click();
        await expect(confirm).toHaveCount(0);
        await expect(bar).toContainText('Vérification de la fiche');
        expect(writes).toHaveLength(0);
      } finally {
        release();
      }
      if (changed) {
        await expect(bar).toContainText('Le dossier a changé');
        await expect(
          bar.locator('[data-og7="sandbox-website-reload"]')
        ).toBeVisible();
        expect(writes).toHaveLength(0);
      } else {
        await expect(card).toContainText('Livrée');
        await expect(panel.locator('footer progress')).toHaveAttribute(
          'value',
          '1'
        );
        await expect(bar).toContainText(
          'Fiche visible dans l’annuaire du bac à sable'
        );
        await expect(bar.getByRole('link')).toHaveAttribute(
          'href',
          '/commanditaires'
        );
        await expect(publish).toHaveCount(0);
        expect(writes).toHaveLength(1);
      }
    });
  }
  test('Turbine website explains unmet consent and sponsor review without bypassing either', async ({
    page
  }) => {
    const { panel, writes } = await fixture(page, 'fr-CA', 390, {
      website: {
        ...privateSite(),
        canPublish: false,
        blockers: ['consent', 'review']
      },
      consent: false,
      skipSponsorReview: true
    });
    await panel
      .locator('[data-og7="sandbox-publication-shortcut"]')
      .last()
      .click();
    const bar = panel.locator('[data-og7="sandbox-website-visibility"]');
    await expect(bar).toContainText('Le consentement public est manquant.');
    await expect(bar).toContainText('La revue du commanditaire est attendue.');
    await expect(bar.getByRole('button')).toBeDisabled();
    expect(writes).toEqual([]);
  });

  test('Turbine website keeps readers in consultation mode', async ({
    page
  }) => {
    const { panel, writes } = await fixture(page, 'en', 1440, {
      controls: true,
      role: 'reader',
      website: privateSite(),
      consent: true
    });
    await panel
      .locator('[data-og7="sandbox-publication-shortcut"]')
      .last()
      .click();
    await expect(
      panel.locator('[data-og7="sandbox-website-visibility"]')
    ).toContainText('Your role only allows viewing this profile.');
    await expect(
      panel.locator('[data-og7="sandbox-website-publish"]')
    ).toHaveCount(0);
    expect(writes).toEqual([]);
  });

  test('Turbine website keeps private approval separate and waits for confirmed visibility', async ({
    page
  }) => {
    const website = privateSite();
    const { panel, state, writes } = await fixture(page, 'fr-CA', 1440, {
      website
    });
    state.drafts = ids.map(() => webBody);
    state.approvedServices.add(ids[4]);
    await page.locator('[data-og7="simulation-refresh"]').click();
    const card = panel
      .locator('[data-og7="sandbox-publication-shortcut"]')
      .last();
    await card.click();
    const review = panel.locator('[data-og7="sandbox-service-review"]');
    await expect(review).toContainText('Prestation approuvée');
    await expect(
      review.locator('[data-og7="sandbox-publication-approve"]')
    ).toHaveCount(0);
    await expect(card).toContainText('Visibilité à autoriser');
    await page.route('**/api/admin/sponsorships/website-visibility', (route) =>
      route.fulfill({ json: { updated: true } })
    );
    await review.locator('[data-og7="sandbox-website-publish"]').click();
    await page.locator('[data-og7="confirm-action"]').click();
    await expect(
      review.locator('[data-og7="sandbox-website-reload"]')
    ).toBeVisible();
    await expect(review).not.toContainText('Fiche visible');
    expect(writes).toHaveLength(1);
  });

  test('Turbine website stops after a server permission denial', async ({
    page
  }) => {
    const { panel, writes } = await fixture(page, 'en', 1440, {
      website: privateSite()
    });
    await page.route('**/api/admin/sponsorships/website-visibility', (route) =>
      route.fulfill({ status: 403, json: { code: 'FORBIDDEN' } })
    );
    await panel
      .locator('[data-og7="sandbox-publication-shortcut"]')
      .last()
      .click();
    await panel.locator('[data-og7="sandbox-website-publish"]').click();
    await page.locator('[data-og7="confirm-action"]').click();
    await expect(
      panel.locator('[data-og7="sandbox-approvals-error"]')
    ).toBeVisible();
    await expect(
      panel.locator('[data-og7="sandbox-publication-shortcut"]')
    ).toHaveCount(0);
    expect(writes).toHaveLength(1);
  });

  test('Turbine website reconciles a conflict before allowing another confirmation', async ({
    page
  }) => {
    const website = privateSite();
    const { panel, writes } = await fixture(page, 'fr-CA', 1440, { website });
    await page.route('**/api/admin/sponsorships/website-visibility', (route) =>
      route.fulfill({
        status: 409,
        json: { code: 'WEBSITE_VISIBILITY_CONFLICT' }
      })
    );
    await panel
      .locator('[data-og7="sandbox-publication-shortcut"]')
      .last()
      .click();
    const bar = panel.locator('[data-og7="sandbox-website-visibility"]');
    await bar.getByRole('button').click();
    await page.locator('[data-og7="confirm-action"]').click();
    await expect(bar).toContainText('Le dossier a changé');
    await expect(
      bar.locator('[data-og7="sandbox-website-publish"]')
    ).toHaveCount(0);
    Object.assign(website, { visible: true, held: false, version: 'site-v3' });
    await bar.locator('[data-og7="sandbox-website-reload"]').click();
    await expect(bar).toContainText('Fiche visible');
    expect(writes).toHaveLength(1);
  });

  for (const batch of [false, true]) {
    test(`Turbine carousel keeps collective and individual Facebook text independent · ${batch ? 'batch' : 'single'}`, async ({
      page
    }) => {
      const review = {
        dualFacebook: true,
        requests: new Map<string, string>()
      };
      const { panel, state, writes } = await fixture(
        page,
        'fr-CA',
        batch ? 1440 : 390,
        { proposalReview: review, skipSponsorReview: true }
      );
      const get = (key: string) => panel.locator(`[data-og7="sandbox-${key}"]`);
      const byLane = (lane: string) =>
        panel.locator('[data-og7="chain-filter-' + lane + '"]');
      await byLane('individual').click();
      await expect(get('publication-shortcut')).toHaveCount(2);
      await expect(get('service-content')).toContainText(
        'Facebook individual_text'
      );
      await byLane('collective').click();
      await expect(get('publication-shortcut')).toHaveCount(2);
      await expect(get('service-content')).toContainText(
        'Facebook collective_text'
      );
      await byLane('collective').click();
      await expect(get('publication-shortcut')).toHaveCount(5);
      const collective = get('publication-shortcut').nth(0);
      const individual = get('publication-shortcut').nth(1);
      await individual.click();
      await expect(get('service-content')).toContainText(
        'Facebook individual_text'
      );
      await collective.click();
      await expect(get('service-content')).toContainText(
        'Facebook collective_text'
      );
      await expect(get('service-content')).not.toContainText(
        'Facebook individual_text'
      );
      await expect(get('service-review')).toContainText(
        'Simulation uniquement'
      );
      await expect(get('publication-approve')).toBeEnabled();
      expect(writes).toEqual([]);
      if (batch) await get('publication-approve-all').click();
      else {
        await get('publication-approve').click();
        await get('publication-approve').click();
      }
      await expect(get('approvals-result')).toBeVisible();
      expect([...review.requests.keys()].sort()).toEqual(
        batch ? [ids[0], ids[1], ids[2]] : [ids[0]]
      );
      expect(state.adoptions).toBe(0);
      expect(writes).toHaveLength(1);
    });
  }
  for (const mode of [
    'worker_stopped',
    'waiting_consent',
    'prepared'
  ] as const) {
    test(`Turbine carousel verifies the private website profile without desk content · ${mode}`, async ({
      page
    }) => {
      const review: { web: typeof mode; requests: Map<string, string> } = {
        web: mode,
        requests: new Map()
      };
      const { panel, writes, state } = await fixture(
        page,
        mode === 'waiting_consent' ? 'en' : 'fr-CA',
        mode === 'worker_stopped' ? 390 : 1440,
        { proposalReview: review }
      );
      const get = (key: string) => panel.locator(`[data-og7="sandbox-${key}"]`);
      const web = get('publication-shortcut').last();
      await web.click();
      const selected = get('service-review');
      const button = get('publication-approve');
      if (mode !== 'prepared') {
        const message =
          mode === 'worker_stopped'
            ? 'La préparation de la fiche Web est arrêtée'
            : 'public consent';
        await expect(selected).toContainText(message);
        await expect(web).toContainText(message);
        await expect(button).toBeDisabled();
        expect(writes).toEqual([]);
        if (mode === 'waiting_consent') return;
        review.web = 'prepared';
        await get('service-retry').click();
      }
      await expect(get('service-content')).toContainText(webBody);
      await expect(get('service-content')).not.toContainText(
        'Synthetic saved content'
      );
      await expect(web).toContainText(webBody);
      await expect(get('service-edit')).toHaveCount(0);
      await expect(button).toBeEnabled();
      expect(writes).toEqual([]);
      if (mode === 'prepared') {
        await get('publication-approve-all').click();
        await expect
          .poll(() => [...review.requests.keys()].sort())
          .toEqual([ids[0], ids[2], ids[4]]);
      } else {
        await button.click();
        expect(writes).toEqual([]);
        await button.click();
        await expect.poll(() => [...review.requests.keys()]).toEqual([ids[4]]);
      }
      await expect(get('approvals-result')).toBeVisible();
      expect(state.adoptions).toBe(0);
      expect(writes).toHaveLength(1);
    });
  }
  for (const mode of ['single', 'batch', 'stale', 'edit', 'lost'] as const) {
    test(`Turbine carousel handles Preflight proposals directly · ${mode}`, async ({
      page
    }) => {
      const review = {
        requests: new Map<string, string>(),
        changed: false,
        lost: mode === 'lost'
      };
      const { panel, writes, state } = await fixture(
        page,
        mode === 'batch' ? 'en' : 'fr-CA',
        mode === 'single' ? 390 : 1440,
        { proposalReview: review }
      );
      const get = (key: string) => panel.locator(`[data-og7="sandbox-${key}"]`);
      const button = get('publication-approve');
      await expect(button).toBeEnabled();
      await expect(get('service-content')).toContainText(
        'Sponsored by a synthetic partner'
      );
      expect(writes).toEqual([]);
      if (mode === 'edit') {
        await get('service-edit').click();
        const editor = get('service-editor');
        await expect(editor.locator('[name=body]')).toHaveValue(
          'Synthetic saved content'
        );
        await editor.locator('[name=body]').fill('My revised text');
        await editor.locator('[type=submit]').click();
        await expect(editor).toHaveCount(0);
        await expect(get('service-content')).toContainText('My revised text');
        expect(review.requests.size).toBe(0);
      } else {
        if (mode === 'batch') await get('publication-approve-all').click();
        else {
          await button.press('Enter');
          expect(writes).toEqual([]);
          review.changed = mode === 'stale';
          await button.press('Enter');
        }
        if (mode === 'stale') {
          await expect(get('approvals-error')).toContainText(
            'Une prestation a changé'
          );
          expect(writes).toEqual([]);
          return;
        }
        if (mode === 'lost') {
          await expect(get('approvals-error')).toContainText('incertain');
          await get('approvals-refresh').click();
        }
        await expect(get('approvals-result')).toContainText(
          mode === 'batch' ? '2 of 5' : 'Contenus approuvés · 1'
        );
        expect([...review.requests.keys()].sort()).toEqual(
          mode === 'batch' ? [ids[0], ids[2]] : [ids[0]]
        );
      }
      expect(state.adoptions).toBe(0);
      expect(writes).toHaveLength(1);
    });
  }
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
      panel.locator('[data-og7="sandbox-approvals-summary"]')
    ).toContainText('Aucune version prête');
    await expect(panel).toBeVisible();
    await expect(
      page.locator('[data-og7="sandbox-approvals-confirm"]')
    ).toHaveCount(0);
    await page
      .locator(
        `[data-og7="sandbox-publication-shortcut"][data-og7-id="${ids[2]}"]`
      )
      .click();
    await panel.locator('[data-og7="sandbox-service-details"]').click();
    await expect(
      page.locator('[data-og7="inline-proposal"] details').first()
    ).toHaveAttribute('data-og7-id', ids[2]);
    await expect(page.locator('[data-og7="examination-adopt"]')).toBeEnabled();
    await expect(page).toHaveURL(url);
    expect(writes).toEqual([]);
  });

  async function readyApprovals(
    page: Page,
    conflict = false,
    {
      cohere = false,
      gallery,
      width,
      website
    }: {
      cohere?: boolean;
      gallery?: () => object;
      width?: number;
      website?: AdminSponsorshipProgress['website'];
    } = {}
  ) {
    const {
      panel,
      writes,
      state: monitor
    } = await fixture(
      page,
      conflict ? 'en' : 'fr-CA',
      width ?? (conflict ? 390 : 1440),
      { gallery, website, wrongProvider: cohere }
    );
    // Finish the initial unavailable preview before installing the responses
    // for the explicit retry. Otherwise an in-flight read can consume them.
    await expect(
      panel.locator('[data-og7="sandbox-service-retry"]')
    ).toBeVisible();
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
      holdBatch?: Promise<void>;
      nextSession?: AdminPreflightWorkSession;
      sponsorReview?: boolean;
      skipSponsorReview?: boolean;
      websiteOnly?: boolean;
      allReady?: boolean;
      partial?: boolean;
      dropped?: boolean;
      revised?: boolean;
      editedBody?: string;
      deny?: boolean;
    } = { session: null };
    await page.route('**/api/admin/preflight/work-sessions*', (route) => {
      const current = state.session;
      if (state.nextSession) state.session = state.nextSession;
      return route.fulfill({ json: { current, recent: [], command: null } });
    });
    const receiptFor = (id: string) => {
      const index = ids.indexOf(id);
      const receipt = serviceReceipt(index === 4 ? 0 : 1, engineSponsorId, [
        ids[4],
        index === 4 ? ids[0] : id
      ]);
      const service = {
        ...receipt.service,
        channel: channels[index],
        format: gallery && index === 2 ? 'image_collection' : formats[index],
        obligationState: state.skipSponsorReview ? 'blocked' : 'pending',
        workflow: { ...receipt.service.workflow, channel: channels[index] }
      };
      const missing =
        (state.websiteOnly ? index < 4 : index === 1) && !state.allReady;
      const ready = !state.sponsorReview && !missing && !approved.has(id);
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
              status: 'draft',
              channel: channels[index],
              title: 'Updated private title ' + index,
              body:
                index === 0 && state.editedBody
                  ? state.editedBody
                  : 'Synthetic review ' +
                    index +
                    '\n' +
                    'Full draft '.repeat(25) +
                    'end of draft'
            },
        decision: approved.get(id) ?? null,
        history: approved.has(id) ? [approved.get(id)] : [],
        canApprove: ready,
        canDecide: ready,
        sandboxSponsorReviewSkipped: state.skipSponsorReview,
        blockers: state.sponsorReview
          ? ['sponsor_review_required']
          : missing
            ? ['service_draft_missing']
            : []
      };
    };
    await page.route(
      '**/api/admin/sponsorships/preparation/service?*',
      (route) => {
        const params = new URL(route.request().url()).searchParams;
        expect(params.get('sponsorshipId')).toBe(engineSponsorId);
        expect(params.get('context')).toBe('sandbox');
        return route.fulfill({
          json: receiptFor(params.get('obligationId')!)
        });
      }
    );
    await page.route(
      /\/api\/admin\/sponsorships\/preparation\/service\/approve-all(?:\?context=sandbox)?$/,
      async (route) => {
        expect(new URL(route.request().url()).searchParams.get('context')).toBe(
          state.skipSponsorReview || cohere ? 'sandbox' : null
        );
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
        await state.holdBatch;
        if (state.dropped) return route.abort('failed');
        if (state.deny)
          return route.fulfill({ status: 403, json: { code: 'FORBIDDEN' } });
        if (conflict)
          return route.fulfill({
            status: 409,
            json: { code: 'PREPARATION_VERSION_CONFLICT' }
          });
        for (const item of result) {
          approved.set(item.obligationId, item);
          monitor.approvedServices.add(item.obligationId);
        }
        monitor.drafts = ids.map((id) => receiptFor(id).draft?.body ?? '');
        if (state.skipSponsorReview)
          monitor.blockers = ['review_pending_review'];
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
      showSavedDraft: async (body = receiptFor(ids[0]).draft!.body) => {
        monitor.drafts = [body];
        await page.evaluate(() =>
          document.dispatchEvent(new Event('visibilitychange'))
        );
        await expect(
          panel.locator('[data-og7="sandbox-publication-preview"]').first()
        ).toContainText(body.slice(0, 15));
      },
      requestIds,
      receiptFor,
      monitor,
      state,
      attempts,
      approved
    };
  }

  test('Social cards keep moving after the first review while only the website is ready', async ({
    page
  }) => {
    const { panel, state, showSavedDraft } = await readyApprovals(page, false, {
      cohere: true
    });
    state.websiteOnly = true;
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await panel.locator('[data-og7="sandbox-service-retry"]').click();
    const all = panel.locator('[data-og7="sandbox-publication-approve-all"]');
    const waiting = panel
      .locator('[data-og7="sandbox-publication-status"]')
      .filter({ hasText: 'En attente du texte' });
    await expect(all).toContainText('(1)');
    await expect(waiting).toHaveCount(4);
    await expect(
      panel.getByText('En attente des textes…', { exact: true })
    ).toBeVisible();
    await expect(waiting.first()).toHaveCSS('animation-name', /text-wait/);
    await expect(waiting.first()).toHaveCSS(
      'animation-iteration-count',
      'infinite'
    );
    await expect(
      panel.getByRole('progressbar', { name: 'Prestations prêtes' })
    ).toHaveJSProperty('value', 1);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(waiting.first()).toHaveCSS('animation-name', 'none');
    state.allReady = true;
    await showSavedDraft();
    await expect(all).toContainText('(5)');
    await expect(waiting).toHaveCount(0);
  });

  test('Review progress follows pending service reads on mobile', async ({
    page
  }) => {
    const { panel, state } = await readyApprovals(page, false, {
      width: 390,
      cohere: true
    });
    state.allReady = true;
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    let reads = 0;
    await page.route(
      '**/api/admin/sponsorships/preparation/service?*',
      async (route) => {
        if (++reads > 1) await pending;
        await route.fallback();
      }
    );
    const progress = panel.getByRole('progressbar', {
      name: 'Prestations prêtes'
    });
    const all = panel.locator('[data-og7="sandbox-publication-approve-all"]');
    try {
      await panel.locator('[data-og7="sandbox-service-retry"]').click();
      await expect(progress).toHaveJSProperty('max', 5);
      await expect(progress).toHaveJSProperty('value', 1);
      await expect(
        panel
          .locator('[data-og7="sandbox-publication-status"]')
          .filter({ hasText: 'Vérification en cours' })
      ).toHaveCount(4);
      expect(
        await all.evaluate(
          (button) => button.getBoundingClientRect().right <= window.innerWidth
        )
      ).toBe(true);
    } finally {
      release();
    }
    await expect(all).toContainText('(5)');
    await expect(progress).toHaveCount(0);
    await expect(
      panel
        .locator('[data-og7="sandbox-publication-status"]')
        .filter({ hasText: 'Prête à approuver' })
    ).toHaveCount(5);
  });

  test('Cohere slot transmission uses the sandbox approval endpoint for existing drafts', async ({
    page
  }) => {
    const { panel, state, decisions } = await readyApprovals(page, false, {
      cohere: true
    });
    state.allReady = true;
    await panel.locator('[data-og7="sandbox-service-retry"]').click();
    const all = panel.locator('[data-og7="sandbox-publication-approve-all"]');
    await expect(all).toContainText('(5)');
    await all.click();
    await expect(
      panel.locator('[data-og7="sandbox-approvals-result"]')
    ).toBeVisible();
    expect(decisions).toHaveLength(5);
  });

  for (const action of ['publish', 'cancel', 'filtered', 'partial'] as const) {
    test(`Turbine website after Approve all · ${action}`, async ({ page }) => {
      const website = privateSite();
      const { panel, state, decisions, writes } = await readyApprovals(
        page,
        false,
        {
          website,
          width: action === 'cancel' ? 390 : 1440
        }
      );
      state.allReady = true;
      state.partial = action === 'partial';
      const all = panel.locator('[data-og7="sandbox-publication-approve-all"]');
      const cards = panel.locator('[data-og7="sandbox-publication-shortcut"]');
      const confirm = page.locator('[data-og7="confirm-action"]');
      const result = panel.locator('[data-og7="sandbox-approvals-result"]');
      const bar = panel.locator('[data-og7="sandbox-website-visibility"]');
      await page.route(
        '**/api/admin/sponsorships/website-visibility',
        (route) => {
          expect(action).toBe('publish');
          expect(route.request().postDataJSON()).toEqual({
            contributionId: engineSponsorId,
            expectedVersion: 'site-v2',
            visible: true,
            confirmed: true
          });
          Object.assign(website, {
            visible: true,
            held: false,
            version: 'site-v3'
          });
          return route.fulfill({ json: { updated: true } });
        }
      );
      await panel.locator('[data-og7="sandbox-service-retry"]').click();
      await expect(all).toContainText('(5)');
      await expect(cards.first()).toHaveAttribute('aria-pressed', 'true');
      if (action === 'filtered') {
        await panel.locator('[data-og7="chain-filter-individual"]').click();
        await expect(all).toContainText('(2)');
      }
      await all.press('Enter');
      if (action === 'partial') {
        await expect(
          panel.locator('[data-og7="sandbox-approvals-error"]')
        ).toBeVisible();
        await panel.locator('[data-og7="sandbox-approvals-refresh"]').click();
      }
      await expect(result).toContainText(action === 'filtered' ? '2' : '5');
      expect(decisions.sort()).toEqual(
        action === 'filtered' ? [ids[1], ids[3]] : [...ids]
      );
      expect(writes).toHaveLength(1);
      if (action === 'partial' || action === 'filtered') {
        await expect(confirm).toHaveCount(0);
        await expect(bar).toHaveCount(0);
        return;
      }
      await expect(confirm).toBeVisible();
      await expect(cards.last()).toHaveAttribute('aria-pressed', 'true');
      await expect(
        page.getByText('Synthetic publisher', { exact: true }).last()
      ).toBeVisible();
      if (action === 'cancel') {
        const dialog = page.getByRole('dialog', { name: 'Publier la fiche ?' });
        await page.setViewportSize({ width: 320, height: 568 });
        await expect(confirm).toBeInViewport({ ratio: 1 });
        await expect(dialog).toContainText('annuaire public');
        await dialog.getByText('Annuler', { exact: true }).click();
        await expect(confirm).toHaveCount(0);
        await expect(
          bar.locator('[data-og7="sandbox-website-publish"]')
        ).toBeEnabled();
        await expect(result).toContainText('5');
        expect(writes).toHaveLength(1);
        return;
      }
      await confirm.click();
      await expect(bar).toContainText('Fiche visible');
      await expect(bar.getByRole('link')).toHaveAttribute(
        'href',
        '/commanditaires'
      );
      expect(writes).toHaveLength(2);
    });
  }

  async function galleryReview(page: Page, width: number, initialRevision = 1) {
    const target = {
      id: ids[2],
      version: 2,
      channel: 'linkedin',
      target: 'openg7',
      format: 'image_collection',
      ordinal: 1,
      acceptsMedia: true,
      state: 'pending'
    };
    let revision = initialRevision;
    const workspace = () => {
      const assets = ['launch', 'orbit', 'sky', 'unassigned'].map((id, i) => ({
        id,
        contributionId: engineSponsorId,
        kind: 'supporting_image',
        sortOrder: i,
        version: i === 0 && revision > 1 ? 'v2' : 'v1',
        reviewStatus: i === 0 && revision === 1 ? 'pending_review' : 'approved',
        altText: 'Photo ' + id,
        originalFilename: id + '.webp',
        width: 640,
        height: 420,
        readiness: { state: 'ready', reasons: [] },
        usage: {
          state: 'confirmed',
          targets: ['openg7'],
          channels: ['linkedin'],
          transformations: ['technical']
        }
      }));
      return {
        contributionId: engineSponsorId,
        revision: 'r' + revision,
        writable: true,
        assets,
        rules: [],
        batches: [],
        preparationObligations: [target],
        preparationAssignments: assets.slice(0, 3).map((asset, i) => ({
          id: 'assignment-' + i,
          assetId: asset.id,
          assetVersion: i === 0 && revision === 2 ? 'v1' : asset.version,
          obligationId: target.id,
          obligationVersion: target.version,
          stale: i === 0 && revision === 2
        }))
      };
    };
    const { panel, state, decisions, url, monitor } = await readyApprovals(
      page,
      false,
      { gallery: workspace, width }
    );
    state.allReady = true;
    const seen: string[] = [];
    const preview = { outdated: false };
    await page.route('**/api/admin/sponsorships/media/content/**', (route) => {
      const uri = new URL(route.request().url());
      const id = uri.pathname.split('/').pop()!;
      seen.push(id);
      const version = workspace().assets.find(
        (item) => item.id === id
      )!.version;
      expect(uri.searchParams.get('expectedVersion')).toBe(version);
      return route.fulfill({
        contentType: 'image/png',
        headers: {
          'X-OpenG7-Media-Version':
            preview.outdated && !uri.searchParams.has('variant')
              ? 'wrong-version'
              : version
        },
        body: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
          'base64'
        )
      });
    });
    const writes: string[] = [];
    await page.route('**/api/admin/sponsorships/media/batch/plan', (route) => {
      const body = route.request().postDataJSON();
      const current = workspace();
      const action = revision === 1 ? 'approve' : 'preparation_assign';
      expect(body).toMatchObject({
        action,
        expectedRevision: current.revision,
        contributionId: engineSponsorId,
        assets: [{ id: 'launch', version: current.assets[0].version }]
      });
      if (revision === 2)
        expect(body).toMatchObject({
          targetObligationId: target.id,
          targetObligationVersion: target.version
        });
      return route.fulfill({
        json: {
          ...current,
          assets: current.assets.slice(0, 1),
          action,
          id: 'plan-' + action,
          expiresAt: '2099-06-01T00:00:00Z',
          blocked: [],
          effects: [],
          preparationTarget: target
        }
      });
    });
    await page.route(
      '**/api/admin/sponsorships/media/batch/execute',
      (route) => {
        const command = route.request().postDataJSON(),
          action = revision === 1 ? 'approve' : 'preparation_assign';
        expect(command).toMatchObject({
          confirmation: 'plan-' + action,
          planId: 'plan-' + action,
          humanReviewed: true
        });
        writes.push(action);
        revision++;
        return route.fulfill({
          json: {
            ...command,
            action,
            status: 'completed',
            items: [{ id: 'launch' }]
          }
        });
      }
    );
    const get = (id: string) => panel.locator('[data-og7="' + id + '"]');
    const cards = get('sandbox-publication-shortcut');
    const approval = get('sandbox-publication-approve');
    await get('sandbox-service-retry').click();

    return {
      panel,
      get,
      cards,
      approval,
      decisions,
      writes,
      url,
      target,
      preview,
      seen,
      monitor
    };
  }

  test('Turbine carousel cancels the batch if a private preview fails during verification', async ({
    page
  }) => {
    const { get, cards, decisions } = await galleryReview(page, 1440, 3);
    const all = get('sandbox-publication-approve-all');
    await expect(all).toContainText('(5)');
    let releasePhoto!: () => void, finishVerification!: () => void;
    const photo = new Promise<void>((resolve) => {
      releasePhoto = resolve;
    });
    const session = new Promise<void>((resolve) => {
      finishVerification = resolve;
    });
    let reads = 0,
      loading = false;
    await page.route('**/api/admin/preflight/work-sessions*', async (route) => {
      if (++reads === 2) await session;
      return route.fallback();
    });
    await page.route(
      '**/api/admin/sponsorships/media/content/**',
      async (route) => {
        if (new URL(route.request().url()).searchParams.has('variant'))
          return route.fallback();
        loading = true;
        await photo;
        return route.fulfill({
          status: 503,
          json: { code: 'MEDIA_UNAVAILABLE' }
        });
      }
    );
    await cards.nth(2).click();
    await expect.poll(() => loading).toBe(true);
    await all.click();
    await expect.poll(() => reads).toBe(2);
    releasePhoto();
    await expect(get('sandbox-service-review')).toContainText(
      'Impossible de vérifier ce média'
    );
    await expect(all).toContainText('(4)');
    finishVerification();
    await expect(get('sandbox-approvals-error')).toContainText(
      'Une prestation a changé'
    );
    expect(decisions).toEqual([]);
  });

  test('Turbine carousel discards an unsubmitted photo plan when the passage disappears', async ({
    page
  }) => {
    const { monitor, get, cards, writes } = await galleryReview(page, 390);
    await cards.nth(2).click();
    await get('sandbox-photo-review').click();
    await expect(get('sandbox-photo-confirm')).toBeVisible();
    monitor.count = 2;
    await page.locator('[data-og7="simulation-refresh"]').click();
    await expect(cards).toHaveCount(2);
    await expect(get('sandbox-photo-plan')).toHaveCount(0);
    await expect(get('sandbox-publication-approve-all')).toBeEnabled();
    await get('sandbox-service-next').click();
    await expect(cards.nth(1)).toHaveAttribute('aria-pressed', 'true');
    expect(writes).toEqual([]);
  });
  for (const width of [390, 1440]) {
    test(
      'Turbine carousel reviews only assigned versions, then approves the selected service at ' +
        width,
      async ({ page }, info) => {
        const {
          panel,
          get,
          cards,
          approval,
          decisions,
          writes,
          url,
          target,
          preview,
          seen
        } = await galleryReview(page, width);
        await expect(get('sandbox-service-content')).toContainText(
          'Synthetic review 0'
        );
        await cards.first().press('ArrowRight');
        await expect(cards.nth(1)).toBeFocused();
        await expect(get('sandbox-service-content')).toContainText(
          'Synthetic review 1'
        );
        await get('sandbox-service-next').click();
        await expect(cards.nth(2)).toHaveAttribute('aria-pressed', 'true');
        await expect(get('sandbox-service-content')).toContainText(
          'Synthetic review 2'
        );
        await expect(get('sandbox-photo-thumb')).toHaveCount(3);
        await expect(approval).toBeDisabled();
        await expect(get('sandbox-publication-approve-all')).toContainText(
          '(4)'
        );
        await get('sandbox-photo-next').click();
        await expect(get('sandbox-service-photo')).toHaveAttribute(
          'alt',
          'Photo orbit'
        );
        await expect(get('sandbox-service-photo')).toHaveCSS(
          'animation-name',
          'none'
        );
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await get('sandbox-photo-thumb').last().click();
        await expect(get('sandbox-service-photo')).toHaveAttribute(
          'alt',
          'Photo sky'
        );
        await expect(get('sandbox-service-photo')).toHaveCSS(
          'animation-name',
          /photo-appear/
        );
        await get('sandbox-photo-next').click();
        await expect(get('sandbox-photo-review')).toBeEnabled();
        expect(
          await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
        ).toBe(true);
        await get('sandbox-service-review').screenshot({
          path: info.outputPath('review.png')
        });
        if (width === 1440) {
          expect(
            (
              await new AxeBuilder({ page })
                .include('[data-og7="sandbox-service-review"]')
                .analyze()
            ).violations
          ).toEqual([]);
        }
        for (const operation of ['approve', 'preparation_assign']) {
          await get('sandbox-photo-review').click();
          await expect(get('sandbox-photo-plan')).toContainText('launch.webp');
          await expect(get('sandbox-service-next')).toBeDisabled();
          await expect(get('sandbox-publication-approve-all')).toBeDisabled();
          expect(writes).not.toContain(operation);
          await get('sandbox-photo-confirm').click();
          await expect.poll(() => writes.at(-1)).toBe(operation);
          await expect(get('sandbox-photo-plan')).toHaveCount(0);
        }
        await expect(approval).toBeEnabled();
        await get('sandbox-service-previous').click();
        await expect(get('sandbox-service-photo')).toHaveCount(0);
        preview.outdated = true;
        await cards.nth(2).click();
        await expect(get('sandbox-service-review')).toContainText(
          'Impossible de vérifier ce média'
        );
        await expect(get('sandbox-service-photo')).toHaveCount(0);
        await expect(approval).toBeDisabled();
        await expect(get('sandbox-publication-approve-all')).toContainText(
          '(4)'
        );
        preview.outdated = false;
        await get('sandbox-service-review')
          .getByRole('button', { name: 'Actualiser', exact: true })
          .click();
        await expect(get('sandbox-service-photo')).toBeVisible();
        await approval.click();
        expect(decisions).toEqual([]);
        await approval.click();
        await expect.poll(() => decisions).toEqual([target.id]);
        await expect(get('sandbox-approvals-result')).toContainText('1');
        expect(seen).not.toContain('unassigned');
        await expect(page).toHaveURL(url);
      }
    );
  }
  test('Turbine carousel removes private excerpts and accessible descriptions after access is denied', async ({
    page
  }) => {
    const { panel, showSavedDraft } = await readyApprovals(page);
    const text = 'Extrait synthétique réservé à la revue';
    let deny!: () => void;
    const waitForDenial = new Promise<void>((resolve) => {
      deny = resolve;
    });
    await page.route(
      '**/api/admin/sponsorships/preparation/service?*',
      async (route) => {
        await waitForDenial;
        return route.fulfill({ status: 403, json: { code: 'FORBIDDEN' } });
      }
    );
    await showSavedDraft(text);
    const cards = panel.locator('[data-og7="sandbox-publication-shortcut"]');
    await expect(cards.first()).toHaveAccessibleDescription(
      /Extrait synthétique/
    );
    deny();
    await expect(
      panel.locator('[data-og7="sandbox-approvals-error"]')
    ).toContainText('Accès refusé');
    await expect(cards).toHaveCount(0);
    await expect(
      panel.locator('[data-og7="sandbox-publication-preview"]')
    ).toHaveCount(0);
    await expect(panel).not.toContainText(text);
    await page.locator('[data-og7="simulation-refresh"]').click();
    await expect(
      panel.locator('[data-og7="sandbox-approvals-error"]')
    ).toBeVisible();
    await expect(panel).not.toContainText(text);
  });

  test('Turbine carousel keeps the individual request id after a lost response alongside other ready services', async ({
    page
  }) => {
    const { panel, state, attempts, decisions } = await readyApprovals(page);
    await panel.locator('[data-og7="sandbox-service-retry"]').click();
    const approve = panel.locator('[data-og7="sandbox-publication-approve"]');
    await expect(
      panel.locator('[data-og7="sandbox-publication-approve-all"]')
    ).toContainText('(4)');
    state.dropped = true;
    await approve.click();
    await approve.click();
    await expect(
      panel.locator('[data-og7="sandbox-approvals-error"]')
    ).toContainText('incertain');
    state.dropped = false;
    await panel.locator('[data-og7="sandbox-approvals-refresh"]').click();
    await expect(
      panel.locator('[data-og7="sandbox-approvals-summary"]')
    ).toContainText('1 sur 1');
    expect(attempts).toHaveLength(1);
    await approve.click();
    await approve.click();
    await expect(
      panel.locator('[data-og7="sandbox-approvals-result"]')
    ).toBeVisible();
    expect(decisions).toEqual([ids[0], ids[0]]);
    expect(attempts[1]).toEqual(attempts[0]);
  });

  test('Turbine carousel updates one obsolete session checkpoint only after explicit review', async ({
    page
  }) => {
    const { panel, state, receiptFor, decisions } = await readyApprovals(page);
    const old = workSession(ids[0], receiptFor(ids[0]).version, 'active', 1);
    state.session = {
      ...old,
      items: old.items.map((item) => ({ ...item, obsolete: true }))
    };
    state.revised = true;
    let visits = 0;
    await page.route(
      '**/api/admin/preflight/work-sessions/*/commands',
      (route) => {
        visits++;
        expect(route.request().postDataJSON()).toMatchObject({
          action: 'visit',
          expectedRevision: 1,
          contributionId: engineSponsorId,
          obligationId: ids[0],
          observedVersion: receiptFor(ids[0]).version
        });
        state.session = workSession(
          ids[0],
          receiptFor(ids[0]).version,
          'active',
          2
        );
        return route.fulfill({ json: state.session });
      }
    );
    await panel.locator('[data-og7="sandbox-service-retry"]').click();
    const all = panel.locator('[data-og7="sandbox-publication-approve-all"]');
    const approve = panel.locator('[data-og7="sandbox-publication-approve"]');
    await expect(all).toContainText('(3)');
    await expect(approve).toBeDisabled();
    await expect(
      panel.locator('[data-og7="sandbox-publication-status"]').first()
    ).not.toContainText('Prête à approuver');
    expect(visits).toBe(0);
    await panel.locator('[data-og7="sandbox-service-revisit"]').click();
    await expect(all).toContainText('(4)');
    await expect(approve).toBeEnabled();
    expect(visits).toBe(1);
    expect(decisions).toEqual([]);
    await approve.click();
    await approve.click();
    await expect(
      panel.locator('[data-og7="sandbox-approvals-result"]')
    ).toBeVisible();
    expect(decisions).toEqual([ids[0]]);
  });

  test('Turbine carousel preserves the draft for correction after a validation error', async ({
    page
  }) => {
    const { panel, state, receiptFor, monitor } = await readyApprovals(page);
    state.session = workSession(
      ids[0],
      receiptFor(ids[0]).version,
      'active',
      1
    );
    let submissions = 0;
    const corrected = 'Une publication révisée.';
    await page.route(
      '**/api/admin/sponsorships/preparation/service/save-draft',
      (route) => {
        submissions++;
        if (submissions === 1)
          return route.fulfill({
            status: 400,
            json: { code: 'WORK_SESSION_INVALID_REQUEST' }
          });
        const input = route.request().postDataJSON();
        expect(input.body).toBe(corrected);
        state.editedBody = corrected;
        monitor.drafts = [corrected];
        state.revised = true;
        state.session = workSession(
          ids[0],
          receiptFor(ids[0]).version,
          'active',
          2
        );
        return route.fulfill({
          json: { session: state.session, receipt: receiptFor(ids[0]) }
        });
      }
    );
    await panel.locator('[data-og7="sandbox-service-retry"]').click();
    await panel.locator('[data-og7="sandbox-service-edit"]').click();
    const form = panel.locator('[data-og7="sandbox-service-editor"]');
    const title = form.locator('[name=title]');
    const body = form.locator('[name=body]');
    const submit = form.locator('[type=submit]');
    await expect(title).toHaveAttribute('maxlength', '160');
    await expect(body).toHaveAttribute('maxlength', '2500');
    await expect(form.locator('[name=disclosure]')).toHaveAttribute(
      'maxlength',
      '300'
    );
    await title.fill('a'.repeat(161));
    await expect(title).toHaveValue('a'.repeat(160));
    await title.fill(receiptFor(ids[0]).draft!.title);
    await body.fill('Saisie à conserver');
    await submit.click();
    await expect(
      panel.locator('[data-og7="sandbox-service-review"]')
    ).toContainText('Vérifiez les champs');
    await expect(body).toHaveValue('Saisie à conserver');
    await body.fill(corrected);
    await expect(submit).toBeEnabled();
    await submit.click();
    await expect(form).toHaveCount(0);
    await expect(
      panel.locator('[data-og7="sandbox-service-content"]')
    ).toContainText(corrected);
    expect(submissions).toBe(2);
  });

  test('Turbine carousel saves the exact text in the active session and blocks navigation while editing', async ({
    page
  }) => {
    const { panel, receiptFor, state, monitor, decisions } =
      await readyApprovals(page);
    state.session = workSession(
      ids[0],
      receiptFor(ids[0]).version,
      'active',
      2
    );
    const updated = 'Une nouvelle version de la publication.';
    await page.route(
      '**/api/admin/sponsorships/preparation/service/save-draft',
      (route) => {
        const input = route.request().postDataJSON();
        expect(input).toMatchObject({
          contributionId: engineSponsorId,
          obligationId: ids[0],
          workSessionId: state.session!.id,
          expectedSessionRevision: 2,
          body: updated,
          expectedVersion: receiptFor(ids[0]).version
        });
        state.editedBody = updated;
        state.revised = true;
        monitor.drafts = [updated];
        state.session = workSession(
          ids[0],
          receiptFor(ids[0]).version,
          'active',
          3
        );
        return route.fulfill({
          json: { session: state.session, receipt: receiptFor(ids[0]) }
        });
      }
    );
    await panel.locator('[data-og7="sandbox-service-retry"]').click();
    await panel.locator('[data-og7="sandbox-service-edit"]').click();
    const form = panel.locator('[data-og7="sandbox-service-editor"]');
    await form.locator('textarea[name=body]').fill(updated);
    const refresh = page.locator('[data-og7="simulation-refresh"]');
    const unavailable = panel.locator(
      '[data-og7="sandbox-publications-unavailable"]'
    );
    monitor.unavailable = true;
    await refresh.click();
    await expect(unavailable).toBeVisible();
    await expect(form.locator('[type=submit]')).toBeDisabled();
    monitor.unavailable = false;
    await refresh.click();
    await expect(unavailable).toHaveCount(0);
    await expect(form.locator('textarea[name=body]')).toHaveValue(updated);
    await expect(
      panel.locator('[data-og7="sandbox-service-next"]')
    ).toBeDisabled();
    await expect(
      panel.locator('[data-og7="sandbox-publication-approve-all"]')
    ).toBeDisabled();
    await form.locator('[type=submit]').click();
    await expect(form).toHaveCount(0);
    await expect(
      panel.locator('[data-og7="sandbox-service-content"]')
    ).toContainText(updated);
    expect(decisions).toEqual([]);
  });
  test('Turbine carousel refuses a changed version after confirmation without sending a decision', async ({
    page
  }) => {
    const { panel, state, attempts } = await readyApprovals(page);
    await panel.locator('[data-og7="sandbox-service-retry"]').click();
    const approve = panel.locator('[data-og7="sandbox-publication-approve"]');
    await approve.click();
    state.revised = true;
    await approve.click();
    await expect(
      panel.locator('[data-og7="sandbox-approvals-error"]')
    ).toContainText('Une prestation a changé');
    expect(attempts).toEqual([]);
  });
  test('Engine workspace blocks a batch when a saved preview has changed', async ({
    page
  }) => {
    const { panel, writes, state, showSavedDraft } = await readyApprovals(page);
    state.editedBody = 'Earlier private text';
    await showSavedDraft();
    state.editedBody = 'Newer private text';
    await panel.locator('[data-og7="sandbox-publication-approve-all"]').click();
    await expect(
      panel.locator('[data-og7="sandbox-approvals-error"]')
    ).toContainText('Une prestation a changé');
    expect(writes).toEqual([]);
  });

  test('Engine workspace sends one batch on a double click and keeps the missing draft available', async ({
    page
  }) => {
    const { panel, writes, state, attempts, showSavedDraft } =
      await readyApprovals(page);
    await showSavedDraft();
    let release!: () => void;
    state.holdBatch = new Promise<void>((resolve) => {
      release = resolve;
    });
    const all = panel.locator('[data-og7="sandbox-publication-approve-all"]');
    const result = panel.locator('[data-og7="sandbox-approvals-result"]');
    try {
      await all.evaluate((element: HTMLButtonElement) => {
        element.click();
        element.click();
      });
      await expect.poll(() => attempts.length).toBe(1);
      await expect(all).toBeDisabled();
      await expect(
        panel.locator('[data-og7="sandbox-publication-approve"]').first()
      ).toBeDisabled();
      await expect(result).toHaveCount(0);
    } finally {
      release();
    }
    await expect(result).toContainText('4 sur 5');
    await panel
      .locator('[data-og7="sandbox-publication-shortcut"]')
      .nth(1)
      .click();
    const remaining = panel.locator('[data-og7="sandbox-publication-approve"]');
    await expect(remaining).toHaveCount(1);
    await expect(remaining).toHaveAttribute('data-og7-id', ids[1]);
    expect(writes).toHaveLength(1);
  });

  test('Engine workspace approves the ready services while the simulated sponsor remains pending', async ({
    page
  }) => {
    const { panel, state, writes } = await readyApprovals(page);
    state.skipSponsorReview = true;
    state.allReady = true;
    await panel.locator('[data-og7="sandbox-publication-approve-all"]').click();
    const result = panel.locator('[data-og7="sandbox-approvals-result"]');
    await expect(result).toContainText('5');
    await expect(result).toContainText(
      'La revue du commanditaire reste en attente'
    );
    await expect(
      panel
        .locator('[data-og7="sandbox-publication-status"]')
        .filter({ hasText: 'Revue approuvée' })
    ).toHaveCount(5);
    await expect(
      panel.locator('[data-og7="sandbox-publication-approve-all"]')
    ).toHaveCount(0);
    expect(writes).toHaveLength(1);
  });

  test('Engine workspace respects sponsor review when the API does not grant a sandbox exception', async ({
    page
  }) => {
    const { panel, state, writes } = await readyApprovals(page);
    state.sponsorReview = true;
    await panel.locator('[data-og7="sandbox-publication-approve-all"]').click();
    await expect(
      panel.locator('[data-og7="sandbox-approvals-summary"]')
    ).toContainText('revue du commanditaire');
    await expect(
      panel.locator('[data-og7="sandbox-publication-approve-all"]')
    ).toBeEnabled();
    await expect(
      page.locator('[data-og7="publication-simulation-return"]')
    ).toHaveCount(0);
    expect(writes).toEqual([]);
  });

  for (const revised of [false, true]) {
    test(`Engine workspace reconciles a dropped group request with ${revised ? 'revised' : 'unchanged'} drafts before manual retry`, async ({
      page
    }) => {
      const { panel, attempts, state, writes } = await readyApprovals(page);
      state.dropped = true;
      const all = panel.locator('[data-og7="sandbox-publication-approve-all"]');
      await all.click();
      await expect(
        page.locator('[data-og7="sandbox-approvals-error"]')
      ).toContainText('incertain');
      state.dropped = false;
      state.revised = revised;
      await expect(all).toBeDisabled();
      await page.locator('[data-og7="sandbox-approvals-refresh"]').click();
      await expect(
        panel.locator('[data-og7="sandbox-approvals-summary"]')
      ).toContainText('4');
      expect(writes).toHaveLength(1);
      await all.click();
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
      const all = panel.locator('[data-og7="sandbox-publication-approve-all"]');
      const error = page.locator('[data-og7="sandbox-approvals-error"]');
      if (interruption === 'correction') {
        state.nextSession = workSession(ids[0], '1'.repeat(64), 'active', 2, {
          pendingDecision: 'correction_requested',
          reason: 'Synthetic correction'
        });
      } else if (interruption === 'denied') state.deny = true;
      else if (interruption === 'partial') state.partial = true;
      else
        state.nextSession = workSession(
          ids[2],
          '3'.repeat(64),
          interruption === 'paused' ? 'paused' : 'active',
          2
        );
      await all.click();
      await expect(error).toBeVisible();
      if (interruption === 'denied') await expect(all).toHaveCount(0);
      else await expect(all).toBeDisabled();
      await expect(
        page.locator('[data-og7="sandbox-approvals-result"]')
      ).toHaveCount(0);
      expect(writes).toHaveLength(
        interruption === 'denied' || interruption === 'partial' ? 1 : 0
      );
      if (interruption === 'partial') {
        await expect(error).toContainText('incertain');
        const refresh = page.locator('[data-og7="sandbox-approvals-refresh"]');
        const first = approved.get(ids[0])!;
        approved.delete(ids[0]);
        await refresh.click();
        await expect(error).toContainText('incertain');
        await expect(all).toBeDisabled();
        await expect(
          page.locator('[data-og7="sandbox-approvals-result"]')
        ).toHaveCount(0);
        approved.set(ids[0], first);
        await refresh.click();
        await expect(
          page.locator('[data-og7="sandbox-approvals-result"]')
        ).toContainText('4');
        await expect(all).toBeEnabled();
        expect(writes).toHaveLength(1);
      } else if (interruption === 'denied') {
        expect(decisions).toHaveLength(4);
        await expect(error).toContainText('Accès refusé');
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
        if (interruption === 'correction') {
          await page.locator('[data-og7="sandbox-approvals-refresh"]').click();
          await expect(
            panel.locator('[data-og7="sandbox-approvals-summary"]')
          ).toContainText('3');
          expect(decisions).toHaveLength(0);
          await all.click();
          await expect(
            panel.locator('[data-og7="sandbox-approvals-result"]')
          ).toContainText('3');
          expect(decisions.sort()).toEqual([ids[2], ids[3], ids[4]].sort());
        }
      }
    });
  }

  for (const conflict of [false, true]) {
    test(`Engine workspace approves ready drafts in one click ${conflict ? 'and stops at a conflict' : 'without publishing'}`, async ({
      page
    }, info) => {
      const { panel, writes, url, decisions, requestIds, state } =
        await readyApprovals(page, conflict);
      state.allReady = !conflict;
      const first = panel
        .locator('[data-og7="sandbox-publication-approve"]')
        .first();
      await first.scrollIntoViewIfNeeded();
      await expect(
        panel.locator('[data-og7="sandbox-publication-preview"]').first()
      ).toContainText('Synthetic saved content');
      await page.screenshot({ path: info.outputPath('cards.png') });
      await panel.locator('[data-og7="sandbox-service-retry"]').click();
      await expect(first).toBeEnabled();
      await first.press('Enter');
      const confirmation = panel.locator('[data-og7="sandbox-service-review"]');
      await expect(confirmation).toContainText('Updated private title 0');
      await expect(confirmation).toContainText('Synthetic review 0');
      await expect(confirmation).toContainText('end of draft');
      await expect(confirmation).toContainText('Commandite synthétique.');
      await expect(confirmation).not.toContainText('Synthetic saved content');
      await expect(
        panel.locator('[data-og7="sandbox-publication-approve-all"]')
      ).toBeDisabled();
      await page.keyboard.press('Escape');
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
      ).toHaveCount(1);
      await all.scrollIntoViewIfNeeded();
      const editorialCheck = panel.locator(
        '[data-og7="sandbox-editorial-step"] [data-og7="sandbox-step-complete"]'
      );
      await expect(editorialCheck).toHaveCount(0);
      await page.screenshot({ path: info.outputPath('order-approval.png') });
      expect(writes).toEqual([]);
      await all.press('Enter');
      const result = panel.locator('[data-og7="sandbox-approvals-result"]');
      if (conflict) {
        await expect(
          page.locator('[data-og7="sandbox-approvals-error"]')
        ).toBeVisible();
        await expect(all).toBeDisabled();
        await page.locator('[data-og7="sandbox-approvals-refresh"]').click();
        await expect(
          panel.locator('[data-og7="sandbox-approvals-summary"]')
        ).toContainText('4');
        await expect(result).toHaveCount(0);
        expect(decisions.sort()).toEqual(
          [ids[0], ids[2], ids[3], ids[4]].sort()
        );
      } else {
        await expect(result).toContainText('5');
        await expect(all).toHaveCount(0);
        await expect(
          panel.locator('[data-og7="sandbox-publication-approve"]')
        ).toHaveCount(0);
        await expect(
          panel.locator(
            '[data-og7="sandbox-publication-shortcut"][data-state="approved"]'
          )
        ).toHaveCount(5);
        expect(decisions.sort()).toEqual([...ids].sort());
      }
      await expect(
        panel.locator('[data-og7="sandbox-approvals"]')
      ).toBeFocused();
      await expect(panel).toBeVisible();
      await expect(
        page.locator(
          '[data-og7="publication-simulation-return"],[data-og7="sandbox-approvals-confirm"],[data-og7="confirm-action"]'
        )
      ).toHaveCount(0);
      await expect(editorialCheck).toHaveCount(conflict ? 0 : 1);
      await page.screenshot({ path: info.outputPath('approve-all.png') });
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
      skipSponsorReview: true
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
      '**/api/admin/sponsorships/preparation/service/decision?context=sandbox',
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
        .map((write) => write.split('/sponsorships/')[1].split('?')[0])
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
          if (index < 0) return route.fallback();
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
      await panel.locator('[data-og7="sandbox-service-details"]').click();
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
    await panel.locator('[data-og7="sandbox-service-details"]').click();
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
    await panel.locator('[data-og7="sandbox-service-details"]').click();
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
      const inline = panel.locator('[data-og7="sandbox-slot-approve"]');
      if (expired) await expect(inline).toHaveCount(0);
      else await expect(inline).toBeEnabled();
      if (expired) {
        await expect(card).toContainText('Créneau expiré');
        await expect(card).not.toContainText('Créneau proposé');
        if (mode === 'token')
          await expect(card).toHaveAccessibleName(/Choisir un autre créneau/);
      }
      await card.click();
      await panel.locator('[data-og7="sandbox-service-details"]').click();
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

  for (const { width, controls } of [
    { width: 390, controls: true },
    { width: 1440, controls: true },
    { width: 1440, controls: false }
  ])
    test(
      'Sandbox slot approval on a service card at ' +
        width +
        (controls ? ' owner' : ' token'),
      async ({ page }) => {
        const base = calendarSlots().jobs[0];
        const job = {
          ...base,
          planDigest: 'a'.repeat(64),
          obligationIds: [ids[0], ids[2]],
          slots: [
            base.slots[0],
            {
              ...base.slots[0],
              obligationId: ids[2],
              id: 'linkedin-slot',
              feedId: 'openg7:linkedin' as const
            }
          ]
        };
        const machine: {
          calendar: CalendarAiObservation;
          controls: boolean;
          consent: boolean;
        } = {
          controls,
          consent: true,
          calendar: { available: true, partial: false, jobs: [job] }
        };
        const { panel } = await fixture(page, 'fr-CA', width, machine);
        const toggle = panel.locator('[data-og7="calendar-details-toggle"]');
        const summary = panel.getByRole('heading', {
          name: 'Créneaux proposés'
        });
        const cards = panel.locator(
          '[data-og7="sandbox-publication-shortcut"]'
        );
        const actions = panel.locator('[data-og7="sandbox-slot-approve"]');
        const linkedin = panel.locator(
          '[data-og7="sandbox-slot-approve"][data-og7-id="' + ids[2] + '"]'
        );
        const confirm = page.locator('[data-og7="confirm-action"]');
        const requests: string[] = [];
        await page.route(
          '**/publication-workshop/calendar/confirm',
          (route) => {
            const request = route.request().postDataJSON();
            expect(request).toMatchObject({
              contributionId: engineSponsorId,
              jobId: job.id,
              planDigest: job.planDigest,
              confirmed: true
            });
            if (controls) expect(request.authorizeSandboxDispatch).toBe(true);
            else expect(request).not.toHaveProperty('authorizeSandboxDispatch');
            const slot = job.slots.find(
              (s) => s.obligationId === request.obligationId
            )!;
            expect(request.optionId).toBe(slot.id);
            requests.push(request.obligationId);
            machine.calendar = {
              ...machine.calendar,
              jobs: [
                {
                  ...job,
                  slots: job.slots.map((s) =>
                    requests.includes(s.obligationId!)
                      ? {
                          ...s,
                          reservation: {
                            slotId: s.id,
                            batchId: 'batch-' + s.id,
                            startsAt: s.startsAt,
                            confirmedAt: '2030-03-09T15:00:00Z'
                          }
                        }
                      : s
                  )
                }
              ]
            };
            return route.fulfill({
              json: {
                contributionId: engineSponsorId,
                enabled: true,
                canAdopt: false,
                canPrepare: true,
                sourceVersion: 1,
                proposal: null,
                history: [],
                calendarAi: machine.calendar
              }
            });
          }
        );
        await expect(actions).toHaveCount(2);
        await expect(summary).toHaveCount(0);
        await toggle.click();
        await expect(summary).toBeVisible();
        await expect(
          panel.locator('[data-og7="calendar-confirm-all"]')
        ).toBeVisible();
        await toggle.click();
        await expect(linkedin).toHaveAccessibleName(
          /Approuver le créneau.*LinkedIn/
        );
        await linkedin.press('Enter');
        await expect(confirm).toHaveText(
          controls ? 'Approuver et programmer' : 'Réserver'
        );
        await expect(page.locator('openg7-admin-confirmation')).toContainText(
          'LinkedIn'
        );
        await page.keyboard.press('Escape');
        await expect(linkedin).toBeFocused();
        expect(requests).toEqual([]);
        await linkedin.click();
        await confirm.click();
        await expect(cards.nth(2)).toContainText('Créneau confirmé');
        await expect(cards.nth(2)).toBeFocused();
        await expect(cards.first()).toContainText('Créneau proposé');
        await expect(actions).toHaveCount(1);
        await toggle.click();
        await expect(
          panel.locator('[data-og7="calendar-obligation"]')
        ).toHaveCount(1);
        await actions.click();
        await confirm.click();
        await expect(cards.first()).toContainText('Créneau confirmé');
        await expect(actions).toHaveCount(0);
        await expect(toggle).toHaveCount(0);
        await expect(summary).toHaveCount(0);
        await expect(
          panel.locator('[data-og7="calendar-progress"]')
        ).toHaveCount(0);
        expect(requests).toEqual([ids[2], ids[0]]);
      }
    );

  for (const mode of ['all', 'filtered', 'uncertain'] as const) {
    test('Sandbox slot batch · ' + mode, async ({ page }, info) => {
      const base = calendarSlots().jobs[0];
      const job = {
        ...base,
        planDigest: 'a'.repeat(64),
        obligationIds: ids.slice(0, 4),
        slots: ids.slice(0, 4).map((obligationId, i) => ({
          ...base.slots[0],
          obligationId,
          id: 'option-' + i,
          publicationFormat:
            i % 2 ? ('individual_text' as const) : ('collective_text' as const),
          feedId:
            i < 2 ? ('openg7:facebook' as const) : ('openg7:linkedin' as const),
          startsAt: i % 2 ? '2030-03-10T22:06:00Z' : '2030-03-10T22:00:00Z'
        }))
      };
      const machine: {
        calendar: CalendarAiObservation;
        controls: boolean;
        consent: boolean;
      } = {
        controls: true,
        consent: true,
        calendar: { available: true, partial: false, jobs: [job] }
      };
      const { panel } = await fixture(
        page,
        'fr-CA',
        mode === 'filtered' ? 390 : 1440,
        machine
      );
      const editorial = panel.locator('[data-og7="sandbox-editorial-step"]');
      const schedule = panel.locator('[data-og7="sandbox-schedule-step"]');
      const scheduleCheck = schedule.locator(
        '[data-og7="sandbox-step-complete"]'
      );
      await expect(scheduleCheck).toHaveCount(0);
      await expect(editorial.getByRole('heading')).toContainText(
        'Approbation éditoriale'
      );
      await expect(schedule.getByRole('heading')).toContainText(
        'Approbation de la diffusion'
      );
      const group = schedule.locator('[data-og7="sandbox-slot-approve-all"]');
      const times = panel.locator('[data-og7="sandbox-publication-time"]');
      const confirm = page.locator('[data-og7="confirm-action"]');
      const expected = mode === 'filtered' ? [ids[1], ids[3]] : ids.slice(0, 4);
      const requests: string[] = [];
      let release!: () => void;
      const firstReply = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route(
        '**/publication-workshop/calendar/confirm',
        async (route) => {
          const request = route.request().postDataJSON();
          expect(request.authorizeSandboxDispatch).toBe(true);
          expect(request.optionId).toBe(
            'option-' + ids.indexOf(request.obligationId)
          );
          requests.push(request.obligationId);
          if (requests.length === 1) await firstReply;
          if (mode === 'uncertain') return route.abort('failed');
          machine.calendar = {
            ...machine.calendar,
            jobs: [
              {
                ...job,
                slots: job.slots.map((s) =>
                  requests.includes(s.obligationId)
                    ? {
                        ...s,
                        reservation: {
                          slotId: s.id,
                          batchId: 'batch-' + s.id,
                          startsAt: s.startsAt,
                          confirmedAt: '2030-03-09T15:00:00Z'
                        }
                      }
                    : s
                )
              }
            ]
          };
          return route.fulfill({
            json: {
              contributionId: engineSponsorId,
              enabled: true,
              canAdopt: false,
              canPrepare: true,
              sourceVersion: 1,
              proposal: null,
              history: [],
              calendarAi: machine.calendar
            }
          });
        }
      );
      await expect(group).toContainText('Approuver tous les créneaux (4)');
      if (mode === 'filtered') {
        await panel.locator('[data-og7="chain-filter-individual"]').click();
        await expect(group).toContainText(
          'Approuver les créneaux visibles (2)'
        );
      }
      await group.click();
      await expect(confirm).toHaveText('Approuver et programmer');
      const summaryList = page.locator('[data-og7="confirmation-schedule"]');
      await expect(
        summaryList.locator('[data-og7="confirmation-destination"]')
      ).toHaveText(
        expected.map((id) =>
          ids.indexOf(id) % 2
            ? 'Turbine · Individuelles'
            : 'Turbine · Regroupements'
        )
      );
      expect(
        await summaryList.evaluate(
          (list) => list.scrollWidth <= list.clientWidth + 1
        )
      ).toBe(true);
      await summaryList.screenshot({
        path: info.outputPath('destinations.png')
      });
      await page.keyboard.press('Escape');
      expect(requests).toEqual([]);
      await group.click();
      await confirm.click();
      try {
        await expect(group).toBeDisabled();
        await expect(times.first()).toHaveAttribute(
          'data-slot-state',
          'confirming'
        );
        await expect(times.nth(1)).toHaveAttribute('data-slot-state', 'queued');
        await expect(
          panel.locator('[data-og7="calendar-progress"]')
        ).toHaveCount(0);
        const rotor = times.first().locator('[aria-hidden="true"]').first();
        await expect(rotor).toHaveCSS('animation-name', 'none');
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await expect(rotor).toHaveCSS('animation-name', /(?:^|_)transmission$/);
      } finally {
        release();
      }
      if (mode === 'uncertain') {
        await expect(
          panel.locator('[data-og7="calendar-reconcile"]')
        ).toBeVisible();
        expect(requests).toEqual([ids[0]]);
        return;
      }
      await expect(group).toHaveCount(0);
      await expect(times.filter({ hasText: 'Créneau confirmé' })).toHaveCount(
        expected.length
      );
      await expect(times.first()).toHaveCSS(
        'animation-name',
        /(?:^|_)slot-confirmed$/
      );
      await expect(scheduleCheck).toBeVisible();
      expect(requests).toEqual(expected);
    });
  }

  test('Sandbox slot approval exposes recovery when the server does not confirm a reservation', async ({
    page
  }) => {
    const calendar = calendarSlots();
    const job = { ...calendar.jobs[0], planDigest: 'b'.repeat(64) };
    const { panel } = await fixture(page, 'en', 1440, {
      calendar: { ...calendar, jobs: [job] }
    });
    const requests: string[] = [];
    await page.route('**/publication-workshop/calendar/confirm', (route) => {
      requests.push(route.request().postDataJSON().requestId);
      return route.fulfill({
        json: {
          contributionId: engineSponsorId,
          enabled: true,
          canAdopt: false,
          canPrepare: true,
          sourceVersion: 1,
          proposal: null,
          history: [],
          calendarAi: { ...calendar, jobs: [job] }
        }
      });
    });
    const approve = panel.locator('[data-og7="sandbox-slot-approve"]');
    await approve.click();
    await page.locator('[data-og7="confirm-action"]').click();
    const verify = panel.locator('[data-og7="calendar-reconcile"]');
    await expect(verify).toBeVisible();
    await expect(approve).toBeDisabled();
    await expect(
      panel.locator('[data-og7="sandbox-publication-time"]')
    ).toContainText('Proposed slot');
    expect(requests).toHaveLength(1);
    await verify.click();
    await expect.poll(() => requests.length).toBe(2);
    expect(requests[1]).toBe(requests[0]);
  });

  for (const reduced of [false, true]) {
    test(
      'Collective handoff after both approvals · ' +
        (reduced ? 'reduced' : 'jump'),
      async ({ page }) => {
        const machine = { calendar: calendarSlots() };
        const { panel, state } = await fixture(
          page,
          'fr-CA',
          reduced ? 390 : 1440,
          machine
        );
        await page.emulateMedia({
          reducedMotion: reduced ? 'reduce' : 'no-preference'
        });
        const refresh = page.locator('[data-og7="simulation-refresh"]');
        const cards = panel.locator(
          '[data-og7="sandbox-publication-shortcut"]'
        );
        const collective = panel.locator(
          '[data-og7="chain-filter-collective"]'
        );
        const job = machine.calendar.jobs[0];
        const slot = job.slots[0];
        state.drafts = ['Approved group copy'];
        const approve = () => state.approvedServices.add(ids[0]);
        const reserve = () => {
          machine.calendar = {
            ...machine.calendar,
            jobs: [
              {
                ...job,
                slots: [
                  {
                    ...slot,
                    reservation: {
                      slotId: slot.id,
                      batchId: 'synthetic-batch',
                      startsAt: slot.startsAt,
                      confirmedAt: '2030-03-09T15:00:00Z'
                    }
                  }
                ]
              }
            ]
          };
        };
        if (reduced) reserve();
        else approve();
        await refresh.click();
        await expect(cards.first()).toContainText(
          reduced ? 'Créneau confirmé' : 'Créneau proposé'
        );
        await expect(cards).toHaveCount(5);
        await page.evaluate(() => {
          const animate = Element.prototype.animate;
          Element.prototype.animate = function (...args) {
            const animation = animate.apply(this, args);
            if (animation.id === 'collective-handoff')
              document.body.dataset['handoffs'] = String(
                Number(document.body.dataset['handoffs'] ?? 0) + 1
              );
            return animation;
          };
        });
        if (reduced) approve();
        else reserve();
        await refresh.click();
        await expect(cards).toHaveCount(4);
        await expect(cards.first()).toHaveAttribute('data-og7-id', ids[1]);
        await refresh.click();
        await collective.click();
        await expect(cards).toHaveCount(2);
        await expect(cards.first()).toHaveAttribute('data-og7-id', ids[0]);
        await collective.click();
        await expect(cards).toHaveCount(4);
        expect(
          await page.evaluate(() =>
            Number(document.body.dataset['handoffs'] ?? 0)
          )
        ).toBe(reduced ? 0 : 1);
        state.approvedServices.clear();
        await refresh.click();
        await expect(cards).toHaveCount(5);
      }
    );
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
    await expect(status).toHaveText('En attente de regroupement');
    const summary = panel.locator('[data-og7="sandbox-order-report"]');
    await expect(summary).toContainText('0 % de prestations livrées');
    await expect(summary.locator('li').first()).toContainText(
      'En attente de regroupement'
    );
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
    await expect(summary.locator('li').nth(2)).toContainText(
      'Incident de diffusion'
    );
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
    await expect(panel.locator('footer progress')).toHaveAttribute(
      'value',
      '0'
    );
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
    const deliveredAt = panel.locator(
      '[data-og7="sandbox-service-review"] header time'
    );
    await expect(deliveredAt).toBeVisible();
    await expect(deliveredAt).toHaveAttribute(
      'datetime',
      '2026-12-05T12:00:00Z'
    );
    await expect(link).toHaveCount(1);
    await expect(link).toHaveAttribute('href', 'https://example.org/verified');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    const report = panel.locator('[data-og7="sandbox-order-report"]');
    await expect(report).toHaveAttribute('open', '');
    await expect(report).toContainText('100 % de prestations livrées');
    await expect(report.locator('li')).toHaveCount(5);
    await expect(report.locator('code')).toHaveCount(5);
    await expect(report.locator('a')).toHaveCount(1);
    await expect(report.locator('a')).toHaveAttribute(
      'href',
      'https://example.org/verified'
    );
    await report.screenshot({ path: info.outputPath('order-report.png') });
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
    await expect(card).toContainText('At least 2 sponsors required');
    await expect(
      panel.locator('[data-og7="chain-groups-motor"]')
    ).toHaveAttribute('data-state', 'attention');
    await expect(
      panel.locator('[data-og7="chain-publications-motor"]')
    ).toHaveAttribute('data-state', 'unknown');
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

  for (const { width, locale, reducedMotion } of [
    { width: 1440, locale: 'fr-CA', reducedMotion: 'no-preference' },
    { width: 390, locale: 'fr-CA', reducedMotion: 'reduce' },
    { width: 1440, locale: 'en', reducedMotion: 'reduce' },
    { width: 390, locale: 'en', reducedMotion: 'no-preference' }
  ] as const) {
    test(`Sandbox keeps service cards in place when calendar slots arrive in ${locale} at ${width}px`, async ({
      page
    }) => {
      const machine: { processing: boolean; calendar: CalendarAiObservation } =
        {
          processing: true,
          calendar: { available: true, partial: false, jobs: [] }
        };
      const { panel, writes } = await fixture(page, locale, width, machine);
      await page.emulateMedia({ reducedMotion });
      const approveAll = panel.locator(
        '[data-og7="sandbox-publication-approve-all"]'
      );
      const card = panel
        .locator('[data-og7="sandbox-publication-shortcut"]')
        .first();
      const slot = panel.locator('[data-og7="calendar-obligation"]').first();
      await expect(slot).toHaveCount(0);
      // Preparation owns a separate progress row. Let it leave before
      // measuring the effect of the calendar on the cards.
      const progress = panel.getByRole('progressbar', {
        name: /Prestations prêtes|Services ready/
      });
      await expect(progress).toBeVisible();
      machine.processing = false;
      await page.evaluate(() =>
        document.dispatchEvent(new Event('visibilitychange'))
      );
      await expect(progress).toHaveCount(0);
      await expect(slot).toHaveCount(0);
      await card.focus();
      await card.evaluate((element) =>
        element.scrollIntoView({ block: 'center', behavior: 'instant' })
      );
      const position = async () => {
        const top = await card.evaluate((el) => el.getBoundingClientRect().top);
        const action = await approveAll.evaluate(
          (el) => el.getBoundingClientRect().top
        );
        const origin = await panel.evaluate(
          (el) => el.getBoundingClientRect().top
        );
        return { top, action, offset: top - origin };
      };
      const before = await position();
      machine.calendar = calendarSlots();
      await page.evaluate(() =>
        document.dispatchEvent(new Event('visibilitychange'))
      );
      const options = panel.locator('[data-og7="calendar-details-toggle"]');
      await expect(options).toBeVisible();
      await expect(slot).toHaveCount(0);
      await expect(card).toBeFocused();
      const after = await position();
      expect(Math.abs(after.offset - before.offset)).toBeLessThanOrEqual(1);
      expect(Math.abs(after.top - before.top)).toBeLessThanOrEqual(1);
      expect(Math.abs(after.action - before.action)).toBeLessThanOrEqual(1);
      await options.click();
      await expect(slot).toBeVisible();
      await expect(slot).toHaveCSS(
        'animation-name',
        reducedMotion === 'reduce' ? 'none' : /slot-arrival/
      );
      await expect(slot).toHaveCSS('opacity', '1');
      expect(writes).toEqual([]);
    });
  }

  for (const width of [390, 1440])
    test(
      'Cohere slot transmission follows only affected social cards at ' + width,
      async ({ page }) => {
        const machine = {
          wrongProvider: true,
          signalAge: 1000,
          calendar: {
            ...calendarSlots(),
            jobs: [] as CalendarAiObservation['jobs']
          }
        };
        const { panel, writes } = await fixture(page, 'fr-CA', width, machine);
        const progress = panel.locator(
          '[data-og7="sandbox-calendar-progress"]'
        );
        const rotor = panel.locator('[data-og7="sandbox-calendar-rotor"]');
        const refresh = page.locator('[data-og7="simulation-refresh"]');
        await expect(progress).toHaveCount(4);
        await expect(progress.first()).toHaveText('En attente d’approbation');
        const job = {
          ...calendarSlots().jobs[0],
          simulated: null,
          obligationIds: [ids[0], ids[2]],
          slots: []
        };
        for (const state of [
          'queued',
          'processing',
          'waiting',
          'blocked'
        ] as const) {
          machine.calendar.jobs = [{ ...job, state }];
          await refresh.click();
          if (state === 'processing' || state === 'waiting') {
            await expect(rotor).toHaveCount(2);
            await expect(
              progress.filter({ hasText: 'Transmission en cours' })
            ).toHaveCount(2);
            await page.emulateMedia({ reducedMotion: 'no-preference' });
            await expect(rotor.first()).toHaveCSS(
              'animation-name',
              /(?:^|_)transmission$/
            );
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await expect(rotor.first()).toHaveCSS('animation-name', 'none');
          } else {
            await expect(progress.first()).toContainText(
              state === 'queued' ? 'file d’attente' : 'bloquée'
            );
            await expect(rotor).toHaveCount(0);
          }
        }
        machine.calendar.jobs = [
          { ...calendarSlots().jobs[0], simulated: false, provider: 'cohere' }
        ];
        await refresh.click();
        await expect(
          panel.locator('[data-og7="sandbox-publication-time"]').first()
        ).toContainText('Créneau proposé');
        expect(writes).toEqual([]);
      }
    );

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
    const publicationRotor = publications.locator('[data-og7="motor-rotor"]');
    const delivery: SponsorshipProgressPublication = {
      id: 'draft-simulation',
      deliveryId: 'delivery-simulation',
      obligationId: ids[1],
      channel: 'facebook',
      target: 'openg7',
      status: 'draft',
      deliveryMode: 'mock',
      deliveryStatus: 'draft',
      batchStatus: null,
      slotStatus: null,
      scheduledAt: '2030-03-11T16:00:00Z',
      publishedAt: null
    };
    state.publications = [delivery];
    await refresh.click();
    await expect(publications).toHaveAttribute('data-state', 'attention');
    await expect(publicationRotor).toHaveCSS('animation-name', 'none');
    state.publications = [{ ...delivery, deliveryStatus: 'approved' }];
    await refresh.click();
    await expect(publications).toHaveAttribute('data-state', 'verified');
    await expect(publicationRotor).toHaveCSS('animation-duration', '8s');
    await expect(
      panel.getByText('Envoi programmé', { exact: true })
    ).toBeVisible();
    state.publications = [
      { ...delivery, deliveryStatus: 'approved', feedPaused: true }
    ];
    await refresh.click();
    await expect(publications).toHaveAttribute('data-state', 'attention');
    state.publications = [];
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
        await expect(motors).toHaveCount(4);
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
        await expect(panel.locator('footer progress')).toHaveAttribute(
          'value',
          '0'
        );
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
          await expect(card).toHaveAttribute('aria-pressed', 'true');
          await panel.locator('[data-og7="sandbox-service-details"]').click();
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
        await expect(panel.locator('footer progress')).toHaveAttribute(
          'value',
          '0'
        );
        const report = panel.locator('[data-og7="sandbox-order-report"]');
        await expect(report.locator('summary')).toContainText(
          locale === 'en' ? '0%' : '0 %'
        );
        await expect(report.locator('code,a')).toHaveCount(0);
        state.complete = true;
        await page.locator('[data-og7="simulation-refresh"]').click();
        await expect(panel.locator('footer progress')).toHaveAttribute(
          'value',
          '5'
        );
        await expect(cards).toHaveCount(5);
        await expect(cards.nth(0)).toHaveAttribute('data-state', 'delivered');
        await expect(report.locator('li')).toHaveCount(5);
        await expect(report.locator('code').first()).toHaveText(
          'proof-' + ids[0]
        );
        expect(
          await report.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
        ).toBe(true);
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
      name: 'uncertain delivery requires verification before retry',
      machine: {
        processing: true,
        missionStatus: 'failed',
        missionDelivery: 'uncertain' as const
      },
      expected: 'error',
      error: true,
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
        if (scenario.machine.missionDelivery === 'uncertain')
          await expect(diagnostics).toContainText('Résultat incertain');
        if (scenario.machine.missionError === 'PREFLIGHT_LEASE_EXPIRED') {
          await expect(diagnostics).toContainText(
            'Le délai de traitement Preflight a expiré'
          );
          await expect(
            diagnostics.locator('[data-og7="sandbox-preflight-connector"]')
          ).toHaveCount(0);
        }
      } else {
        await expect(diagnostics).toHaveCount(0);
      }
      await expect(
        panel.locator(
          '[data-og7="sandbox-publication-shortcut"][data-moving="true"]'
        )
      ).toHaveCount(scenario.moving ? 2 : 0);
      await expect(panel.locator('footer progress')).toHaveAttribute(
        'value',
        '0'
      );
      const generating = panel.getByText('Génération du texte en cours…', {
        exact: true
      });
      await expect(generating).toHaveCount(scenario.moving ? 1 : 0);
      if (scenario.moving) {
        await expect(
          panel.getByRole('button', {
            name: /Présentation Web.*En préparation…/
          })
        ).toBeVisible();
      }
      await expect(
        panel.getByText('Génération des textes en cours…', { exact: true })
      ).toHaveCount(scenario.moving ? 1 : 0);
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
