import type { Page } from '@playwright/test';
import type {
  EngineRoomSnapshot,
  PublicationDelivery,
  PublicationFeed
} from '@openg7/funding-core';

export const engineDeliveryId = '11111111-1111-4111-8111-111111111111';
export const engineSponsorId = '22222222-2222-4222-8222-222222222222';

export function operationalQueueFixture(): import('@openg7/funding-core').AdminWorkQueueResponse {
  const manual: import('@openg7/funding-core').AdminAttentionItem = {
    id: 'synthetic-human-exception',
    type: 'sponsorship_needs_fulfilment',
    severity: 'urgent',
    title: 'Synthetic private title',
    explanation: 'Synthetic private explanation',
    contributionId: engineSponsorId,
    detectedAt: new Date().toISOString(),
    facts: { reason: 'publication_uncertain' },
    suggestedActions: [],
    intervention: {
      state: 'uncertain',
      responsibility: 'admin',
      reason: 'publication_uncertain'
    },
    adminUrl: `/admin/fundraiser/publications/automation?deliveryId=${engineDeliveryId}`
  };
  const platform = {
    ...manual,
    id: 'synthetic-platform-work',
    severity: 'informational' as const,
    intervention: {
      state: 'waiting' as const,
      responsibility: 'platform' as const,
      reason: 'publication_scheduled'
    }
  };
  return {
    available: true,
    coverage: 'complete',
    missingSources: [],
    generatedAt: new Date().toISOString(),
    timezone: 'America/Toronto',
    total: 2,
    filteredTotal: 2,
    todayTotal: 1,
    humanTotal: 1,
    platformTotal: 1,
    counts: { urgent: 1, today: 0, this_week: 0, informational: 1 },
    typeCounts: {
      sponsorship_needs_fulfilment: 2
    } as import('@openg7/funding-core').AdminWorkQueueResponse['typeCounts'],
    page: 1,
    pageSize: 10,
    items: [manual, platform],
    overview: { recommendations: [manual], emailGroups: [] }
  };
}

export function goldenPathObservation(): NonNullable<
  EngineRoomSnapshot['goldenPath']
> {
  return {
    status: 'available',
    path: {
      contributionId: engineSponsorId,
      reference: 'SYNTHETIC-GP1',
      observedAt: new Date().toISOString(),
      version: 'synthetic-balance-v1',
      paymentStatus: 'paid',
      amountMinor: 1500,
      currency: 'CAD',
      state: 'waiting',
      reasons: ['publication_scheduled'],
      counts: {
        expected: 2,
        fulfilled: 1,
        waived: 0,
        outstanding: 1,
        unknown: 0
      },
      commitment: {
        id: engineDeliveryId,
        offerId: engineDeliveryId,
        state: 'active',
        version: 1
      },
      steps: [
        {
          id: 'review',
          state: 'complete',
          reason: 'review_approved',
          adminUrl: `/admin/fundraiser/sponsors?sponsorshipId=${engineSponsorId}&tab=overview`
        }
      ],
      next: {
        reason: 'publication_scheduled',
        responsibility: 'platform',
        adminUrl: `/admin/fundraiser/publications/automation?deliveryId=${engineDeliveryId}`
      },
      services: [
        {
          obligation: {
            id: engineSponsorId,
            benefitId: 'facebook_batch',
            channel: 'facebook',
            target: 'openg7',
            ordinal: 1,
            format: 'collective_text',
            state: 'fulfilled',
            version: 2,
            evidence: {
              id: 'qualified-synthetic-proof',
              obligationId: engineSponsorId,
              contributionId: engineSponsorId,
              obligationVersion: 1,
              channel: 'facebook',
              target: 'openg7',
              provenance: 'provider_verified',
              deliveredAt: '2026-11-25T14:00:00Z',
              externalPostUrl: null
            }
          },
          preparation: {
            status: 'approved',
            version: 'prep-v1',
            approvedAt: '2026-11-25T13:00:00Z',
            blockers: []
          },
          workflow: {
            obligationId: engineSponsorId,
            channel: 'facebook',
            target: 'openg7',
            ordinal: 1,
            state: 'complete',
            responsibility: 'none',
            reason: 'publication_done',
            deliveryId: engineDeliveryId,
            scheduledAt: null
          },
          executions: [
            {
              id: 'synthetic-draft-one',
              obligationId: engineSponsorId,
              deliveryId: engineDeliveryId,
              deliveryStatus: 'published',
              deliveryMode: 'live',
              scheduledAt: null,
              publishedAt: '2026-11-25T14:00:00Z'
            }
          ],
          adminUrl: `/admin/fundraiser/campaigns?sponsorshipId=${engineSponsorId}&obligationId=${engineSponsorId}`
        },
        {
          obligation: {
            id: engineDeliveryId,
            benefitId: 'facebook_batch',
            channel: 'facebook',
            target: 'openg7',
            ordinal: 2,
            format: 'collective_text',
            state: 'pending',
            version: 1
          },
          preparation: {
            status: 'approved',
            version: 'prep-v2',
            approvedAt: '2026-11-25T14:00:00Z',
            blockers: []
          },
          workflow: {
            obligationId: engineDeliveryId,
            channel: 'facebook',
            target: 'openg7',
            ordinal: 2,
            state: 'waiting',
            responsibility: 'platform',
            reason: 'publication_scheduled',
            deliveryId: engineDeliveryId,
            scheduledAt: '2099-01-01T12:00:00Z'
          },
          executions: [
            {
              id: 'synthetic-draft-two',
              obligationId: engineDeliveryId,
              deliveryId: engineDeliveryId,
              deliveryStatus: 'published',
              deliveryMode: 'mock',
              scheduledAt: '2099-01-01T12:00:00Z',
              publishedAt: null
            }
          ],
          adminUrl: `/admin/fundraiser/campaigns?sponsorshipId=${engineSponsorId}&obligationId=${engineDeliveryId}`
        }
      ],
      partial: false,
      sources: [
        { owner: 'responsibilities', observedAt: new Date().toISOString() }
      ]
    }
  };
}

export function engineSnapshot(): EngineRoomSnapshot {
  const feed: PublicationFeed = {
    id: 'openg7:facebook',
    paused: true,
    autoPrepare: false,
    mode: 'mock',
    accountId: 'sandbox-page',
    configured: true,
    connection: 'unchecked',
    checkedAt: null,
    expiresAt: null,
    timezone: 'America/Toronto',
    weekdays: [1],
    localTime: '09:00',
    capacity: 3,
    horizonDays: 7
  };
  const delivery: PublicationDelivery = {
    id: engineDeliveryId,
    feedId: feed.id,
    kind: 'sponsorship',
    batchId: null,
    message: 'Publication synthétique',
    scheduledAt: '2099-01-01T12:00:00Z',
    mediaId: null,
    mediaUrl: null,
    mediaAlt: null,
    accountId: feed.accountId!,
    mode: 'mock',
    autoManaged: true,
    sponsors: [
      {
        id: engineSponsorId,
        name: 'Entreprise synthétique',
        version: '1',
        reviewStatus: 'approved',
        presentationApproved: true
      }
    ],
    version: 1,
    status: 'draft',
    attempts: 0,
    errorCode: null,
    nextAttemptAt: null,
    externalPostId: null,
    externalPostUrl: null,
    approvedAt: null,
    publishedAt: null
  };
  return {
    observedAt: new Date().toISOString(),
    scope: {},
    publications: {
      available: true,
      workerEnabled: true,
      feeds: [
        feed,
        {
          ...feed,
          id: 'openg7:linkedin',
          accountId: 'synthetic-org',
          connection: 'ready',
          paused: false,
          mode: 'live'
        }
      ],
      deliveries: [delivery],
      partial: false
    },
    preflight: {
      connectorEnabled: true,
      localPreparationEnabled: false,
      available: true,
      connection: 'not_verified',
      lastWorkerSeenAt: null,
      pending: 2,
      quarantined: 1
    }
  };
}

/** Exercise the real menu, turbine and workspace links in isolated Preflight fixtures. */
export async function openPreflightFromRoom(
  page: Page,
  view: 'rehearsal' | 'proposals'
) {
  await page.route('**/api/admin/engine-room', (route) =>
    route.fulfill({ json: engineSnapshot() })
  );
  await page
    .locator('openg7-admin-nav a[href="/admin/fundraiser/engine-room"]')
    .press('Enter');
  await page.locator('[data-og7="engine-preflight"]').press('Enter');
  await page
    .locator(`[data-og7="engine-preflight-workspace"][data-og7-id="${view}"]`)
    .press('Enter');
}

export async function engineRoomFixture(
  page: Page,
  session: 'token' | 'cookie' = 'token'
) {
  await page.addInitScript((mode) => {
    sessionStorage.setItem(
      'openg7-admin-session-token',
      mode === 'cookie'
        ? 'openg7-admin-session.cookie'
        : 'openg7-admin-session.ui-fixture'
    );
    sessionStorage.setItem(
      'openg7-admin-session-expires-at',
      '2099-01-01T00:00:00Z'
    );
  }, session);
  const options = { fail: false, snapshot: engineSnapshot() };
  const reads: string[] = [];
  const writes: string[] = [];
  await page.route('**/api/admin/engine-room/sandbox-fixture?*', (route) =>
    route.fulfill({
      status: 404,
      json: { code: 'NOT_AVAILABLE_IN_THIS_FIXTURE' }
    })
  );
  page.on('request', (request) => {
    if (request.url().includes('/api/') && request.method() !== 'GET')
      writes.push(request.method() + ' ' + request.url());
  });
  await page.route(/\/api\/admin\/engine-room(?:\?|$)/, async (route) => {
    const url = new URL(route.request().url());
    reads.push(url.search);
    const scope = {
      ...(url.searchParams.has('sponsorshipId')
        ? { sponsorshipId: url.searchParams.get('sponsorshipId')! }
        : {}),
      ...(url.searchParams.has('deliveryId')
        ? { deliveryId: url.searchParams.get('deliveryId')! }
        : {})
    };
    const snapshot = options.snapshot;
    return route.fulfill(
      options.fail
        ? { status: 503, json: {} }
        : {
            json: {
              ...snapshot,
              scope,
              publications: {
                ...snapshot.publications,
                feeds: Object.keys(scope).length
                  ? snapshot.publications.feeds.slice(0, 1)
                  : snapshot.publications.feeds
              }
            }
          }
    );
  });
  return { options, reads, writes };
}
