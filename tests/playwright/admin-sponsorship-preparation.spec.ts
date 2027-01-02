import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import type {
  AdminDossierPreparationReceipt,
  AdminPreparationApproval,
  AdminSponsorshipProgress,
  AdminSponsorshipRecord,
  SponsorshipCommitmentRecord
} from '@openg7/funding-core';

import {
  openDossierActions,
  openPublicationSection
} from './support/sponsorship-dossier.js';
import { expect, sampledFrames, test } from './support/test.js';
import {
  engineRoomFixture,
  openPreflightFromRoom
} from './support/engine-room.js';
import { restoreLegacyGuideMode } from './support/admin-guidance-bookmarks.js';
import {
  adminController,
  installAdminController
} from './support/admin-controller.js';
import { moderationFixture } from './support/moderation.js';
import {
  actor,
  approvedAt,
  contributionId,
  observedAt,
  receipt,
  runId
} from './support/preparation-receipts-fixtures.js';

const firstId = contributionId(1);
const secondId = contributionId(3);
const receiptPath = '/api/admin/sponsorships/preparation';
const path = (tab = 'publication', id = firstId) =>
  `/admin/fundraiser/sponsors?sponsorshipId=${id}&tab=${tab}`;
const wrapper = (page: Page) =>
  page.locator('[data-og7="dossier-preparation"]');
const card = (page: Page) =>
  wrapper(page).locator('[data-og7="preparation-receipt"]');
const hook = (page: Page, name: string) =>
  wrapper(page).locator(`[data-og7="preparation-receipt-${name}"]`);

async function approveReceipt(
  page: Page,
  activation: 'click' | 'Enter' = 'click'
) {
  const button = hook(page, 'approve');
  if (activation === 'click') await button.click();
  else {
    await button.focus();
    await page.keyboard.press(activation);
  }
  const confirmation = page.locator('[data-og7="confirm-action"]');
  await expect(confirmation).toBeVisible();
  await confirmation.click();
}

function dossierReceipt(position: number): AdminDossierPreparationReceipt {
  const source = receipt(position);
  return {
    context: 'dossier',
    contributionId: source.contributionId,
    reference: source.reference,
    version: source.version,
    status: source.status,
    payment: source.payment,
    acceptedOffer: source.acceptedOffer,
    balance: source.balance,
    checks: source.checks.filter((check) => check.code !== 'dossier_examined'),
    authorizations: source.authorizations,
    drafts: source.drafts,
    blockers: source.blockers,
    canApprove: source.canApprove,
    approval: null,
    approvalHistory: []
  };
}

function commitment(
  current: AdminDossierPreparationReceipt
): SponsorshipCommitmentRecord {
  const id = `synthetic-commitment-${current.contributionId}`;
  return {
    id,
    contributionId: current.contributionId,
    offerId: `synthetic-offer-${current.contributionId}`,
    provenance: 'accepted_offer',
    state: 'active',
    qualificationReason: null,
    version: 1,
    offer: current.acceptedOffer,
    obligations: (current.balance?.obligations ?? []).map((obligation) => ({
      ...obligation,
      commitmentId: id,
      contributionId: current.contributionId,
      blockedReason: null,
      fulfilmentEvidenceId: null
    }))
  };
}

function record(
  current: AdminDossierPreparationReceipt
): AdminSponsorshipRecord {
  return {
    id: current.contributionId,
    version: 'synthetic-dossier-v1',
    public_reference: current.reference,
    contribution_type: 'sponsorship_interest',
    amount: current.payment.amountMinor / 100,
    currency: current.payment.currency,
    payment_status: current.payment.status,
    paid_at: observedAt,
    public_name: null,
    public_display_consent: true,
    display_amount_consent: false,
    sponsor_company_name: `Atelier synthétique ${current.reference}`,
    sponsor_contact_name: 'Contact synthétique',
    sponsor_contact_email: 'preparation@example.invalid',
    sponsor_website_url: null,
    sponsor_logo_url: null,
    sponsor_message: null,
    sponsor_details_submitted_at: observedAt,
    sponsor_review_status: 'approved',
    sponsor_review_note: null,
    sponsor_reviewed_at: observedAt,
    sponsor_public_slug: null,
    sponsor_public_summary: 'Présentation synthétique privée.',
    sponsor_feed_target: 'openg7',
    sponsor_feed_channels: [],
    sponsor_feed_status: 'drafted',
    sponsor_feed_public_url: null,
    sponsor_feed_notes: null,
    sponsor_visibility_updated_at: null,
    sponsorship_refund_status: 'not_requested',
    sponsorship_refund_requested_at: null,
    sponsorship_refund_processed_at: null,
    sponsorship_refund_completed_at: null,
    sponsorship_refund_id: null,
    sponsorship_refund_amount: null,
    sponsorship_refund_reason: null,
    sponsorship_refund_note: null,
    sponsorship_refund_error: null,
    admin_audit_entries: [],
    created_at: observedAt,
    updated_at: observedAt
  };
}

function progress(
  current: AdminDossierPreparationReceipt
): AdminSponsorshipProgress {
  const source = record(current);
  return {
    contributionId: current.contributionId,
    reference: current.reference,
    companyName: source.sponsor_company_name,
    version: source.version,
    amountMinor: current.payment.amountMinor,
    currency: current.payment.currency,
    paymentStatus: current.payment.status,
    reviewStatus: source.sponsor_review_status,
    publicConsent: true,
    publicEligible: true,
    feedStatus: source.sponsor_feed_status,
    milestones: [
      {
        id: 'payment',
        state: 'complete',
        reason: 'payment_recorded',
        tab: 'overview'
      },
      {
        id: 'identity',
        state: 'complete',
        reason: 'identity_complete',
        tab: 'identity'
      },
      {
        id: 'media',
        state: 'complete',
        reason: 'media_approved',
        tab: 'media'
      },
      {
        id: 'review',
        state: 'complete',
        reason: 'review_approved',
        tab: 'overview'
      },
      {
        id: 'billing',
        state: 'complete',
        reason: 'invoice_issued',
        tab: 'billing'
      },
      {
        id: 'publication',
        state: 'pending',
        reason: 'publication_pending',
        tab: 'publication'
      }
    ],
    next: {
      reason: 'publication_pending',
      tab: 'publication',
      adminUrl: path('publication', current.contributionId)
    },
    documents: [],
    publications: [],
    refund: {
      workflow: 'not_requested',
      state: 'not_required',
      confirmedAmountMinor: 0,
      creditMissing: false,
      hasError: false
    },
    failedEmails: [],
    failedStripeEvents: [],
    commitment: commitment(current),
    website: {
      visible: false,
      held: true,
      canPublish: true,
      version: 'synthetic-private-website-v1',
      blockers: []
    },
    publicationCompletion: { done: 0, total: current.balance?.expected ?? 0 },
    publicationBlockers: []
  };
}

/** The browser uses synthetic intercepted APIs only; all unhandled writes fail. */
async function fixture(page: Page, language = 'fr-CA') {
  const f = {
    receipts: new Map([
      [firstId, dossierReceipt(1)],
      [secondId, dossierReceipt(3)]
    ]),
    receiptReads: [] as string[],
    receiptGates: new Map<string, Promise<void>>(),
    receiptStatus: 200,
    receiptCode: 'UNAUTHORIZED',
    approvalGate: null as Promise<void> | null,
    approvalFailure: null as { status: number; code: string } | null,
    approvalResponseGate: null as Promise<void> | null,
    progressVersions: new Map<string, string>(),
    role: 'owner' as 'owner' | 'reader',
    calls: [] as {
      pathname: string;
      method: string;
      body?: Record<string, unknown>;
    }[],
    writes: [] as { pathname: string; body: Record<string, unknown> }[]
  };
  await page.addInitScript(
    (locale) => localStorage.setItem('openg7.language', locale),
    language
  );
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const pathname = url.pathname;
    const method = request.method();
    f.calls.push({ pathname, method });
    if (method !== 'GET') {
      const body = request.postDataJSON() as Record<string, unknown>;
      f.writes.push({ pathname, body });
      if (pathname !== `${receiptPath}/approve`)
        return route.fulfill({
          status: 405,
          json: { code: 'SYNTHETIC_EXTERNAL_WRITE_FORBIDDEN' }
        });
      if (f.approvalGate) await f.approvalGate;
      if (f.approvalFailure)
        return route.fulfill({
          status: f.approvalFailure.status,
          json: {
            code: f.approvalFailure.code,
            message: 'Synthetic private database detail'
          }
        });
      const current = f.receipts.get(String(body['contributionId']));
      if (!current) return route.fulfill({ status: 404, json: {} });
      if (current.version !== body['expectedVersion'])
        return route.fulfill({
          status: 409,
          json: { code: 'PREPARATION_VERSION_CONFLICT' }
        });
      if (!current.canApprove)
        return route.fulfill({
          status: 409,
          json: { code: 'PREPARATION_INCOMPLETE' }
        });
      const approval: AdminPreparationApproval = {
        id: String(body['requestId']),
        runId: null,
        contributionId: current.contributionId,
        version: current.version,
        actor,
        approvedAt,
        requestId: String(body['requestId']),
        auditReference: 'synthetic-dossier-preparation-audit'
      };
      const approved: AdminDossierPreparationReceipt = {
        ...current,
        status: 'approved',
        canApprove: false,
        approval,
        approvalHistory: [...current.approvalHistory, approval]
      };
      f.receipts.set(current.contributionId, approved);
      if (f.approvalResponseGate) await f.approvalResponseGate;
      return route.fulfill({ json: approved });
    }
    if (pathname === '/api/admin/auth/config')
      return route.fulfill({ json: { mode: 'oidc' } });
    if (pathname === '/api/admin/auth/current')
      return route.fulfill({
        json: {
          id: actor,
          sessionId: 'synthetic-dossier-preparation-session',
          displayName: 'Préparation synthétique',
          role: f.role,
          expiresAt: '2099-01-01T00:00:00Z'
        }
      });
    if (pathname === receiptPath) {
      const id = url.searchParams.get('sponsorshipId') ?? '';
      f.receiptReads.push(id);
      const snapshot = f.receipts.get(id);
      const gate = f.receiptGates.get(id);
      if (gate) await gate;
      return route.fulfill({
        status: f.receiptStatus,
        json:
          f.receiptStatus === 200
            ? snapshot
            : {
                code: f.receiptCode,
                message: 'Synthetic private database detail'
              }
      });
    }
    if (
      await moderationFixture(route, [
        { type: 'sponsorship', id: firstId },
        { type: 'sponsorship', id: secondId }
      ])
    )
      return;
    if (pathname === '/api/admin/sponsorships') {
      const records = [...f.receipts.values()].map((current) => ({
        ...record(current),
        version:
          f.progressVersions.get(current.contributionId) ??
          record(current).version
      }));
      return route.fulfill({
        json: {
          data_source: 'database',
          items: records,
          sponsorships: records,
          pagination: {
            page: 1,
            pageSize: 6,
            totalItems: records.length,
            totalPages: 1,
            hasPreviousPage: false,
            hasNextPage: false
          },
          last_updated_at: observedAt
        }
      });
    }
    if (pathname === '/api/admin/sponsorships/progress') {
      const current = f.receipts.get(
        url.searchParams.get('sponsorshipId') ?? firstId
      )!;
      return route.fulfill({
        json: {
          status: 'ok',
          generatedAt: observedAt,
          dossier: {
            ...progress(current),
            version:
              f.progressVersions.get(current.contributionId) ??
              progress(current).version
          }
        }
      });
    }
    if (pathname === '/api/admin/sponsorships/media')
      return route.fulfill({ json: { assets: [] } });
    if (pathname === '/api/admin/sponsorship-commitments') {
      const current = f.receipts.get(
        url.searchParams.get('contributionId') ?? firstId
      )!;
      return route.fulfill({ json: { commitment: commitment(current) } });
    }
    if (pathname === '/api/admin/attention')
      return route.fulfill({
        json: {
          available: true,
          coverage: 'complete',
          missingSources: [],
          generatedAt: observedAt,
          timezone: 'America/Toronto',
          total: 0,
          filteredTotal: 0,
          todayTotal: 0,
          counts: { urgent: 0, today: 0, this_week: 0, informational: 0 },
          typeCounts: {},
          actionCounts: {},
          pendingDossierCount: 0,
          page: 1,
          pageSize: 25,
          items: []
        }
      });
    if (pathname === '/api/admin/assistant/context')
      return route.fulfill({
        json: {
          status: 'empty',
          generatedAt: observedAt,
          conversationMode: 'disabled',
          context: null
        }
      });
    return route.fulfill({
      status: 503,
      json: { code: 'SYNTHETIC_UI_FIXTURE_UNAVAILABLE' }
    });
  });
  return f;
}

async function expectDossier(page: Page, id = firstId) {
  await openPublicationSection(page, 'controls');
  await expect(wrapper(page)).toBeVisible();
  await expect(card(page)).toHaveCount(1);
  await expect(card(page)).toHaveAttribute('data-og7-id', id);
  await expect(
    page.locator('[data-og7="preparation-receipts-carousel"]')
  ).toHaveCount(0);
  await expect(hook(page, 'position')).toHaveCount(0);
  await expect(hook(page, 'progress')).toHaveCount(0);
}

for (const language of ['fr-CA', 'en']) {
  const failures = [
    {
      code: 'PREPARATION_SCHEMA_INCOMPATIBLE',
      message:
        language === 'en'
          ? 'a database update is required'
          : 'une mise à jour de la base de données est nécessaire'
    },
    {
      code: 'PREPARATION_DATABASE_ACCESS_DENIED',
      message:
        language === 'en'
          ? 'the technical team corrects the permissions'
          : 'la correction des droits par l’équipe technique'
    },
    {
      code: 'PREPARATION_UNAVAILABLE',
      message:
        language === 'en'
          ? 'The preparation record is unavailable. Refresh to read current facts.'
          : 'La fiche est indisponible. Actualise pour relire les faits actuels.'
    }
  ];

  for (const failure of failures) {
    test(`dossier receipt read explains ${failure.code} and recovers without a write in ${language}`, async ({
      page
    }) => {
      const f = await fixture(page, language);
      f.receiptStatus = 503;
      f.receiptCode = failure.code;
      await page.goto(path());
      await openPublicationSection(page, 'controls');
      await expect(hook(page, 'error')).toContainText(failure.message);
      await expect(card(page)).toHaveCount(0);
      await expect(wrapper(page)).not.toContainText(
        'Synthetic private database detail'
      );
      await expect(wrapper(page)).not.toContainText(failure.code);
      expect(f.writes).toEqual([]);

      f.receiptStatus = 200;
      await hook(page, 'refresh').click();
      await expectDossier(page);
      await expect(hook(page, 'error')).toHaveCount(0);
      await expect(hook(page, 'approve')).toBeEnabled();
      expect(
        f.receiptReads.filter((id) => id === firstId).length
      ).toBeGreaterThan(1);
      expect(f.writes).toEqual([]);
    });
  }

  for (const failure of failures.slice(0, 2)) {
    test(`dossier approval explains ${failure.code} and keeps approval blocked until explicit refetch in ${language}`, async ({
      page
    }) => {
      const f = await fixture(page, language);
      f.approvalFailure = { status: 503, code: failure.code };
      await page.goto(path());
      await openPublicationSection(page, 'controls');
      await expectDossier(page);
      await approveReceipt(page);
      await expect(hook(page, 'error')).toContainText(failure.message);
      await expectDossier(page);
      await expect(hook(page, 'refresh')).toBeEnabled();
      await expect(hook(page, 'approve')).toBeDisabled();
      await expect(hook(page, 'stamp')).toHaveCount(0);
      expect(f.receipts.get(firstId)?.canApprove).toBe(true);
      expect(f.receipts.get(firstId)?.status).toBe('ready');
      expect(
        f.receiptReads.filter((id) => id === firstId).length
      ).toBeGreaterThan(1);
      expect(f.writes).toHaveLength(1);

      f.approvalFailure = null;
      await hook(page, 'refresh').click();
      await expect(hook(page, 'error')).toHaveCount(0);
      await expect(hook(page, 'approve')).toBeEnabled();
      await expect(hook(page, 'stamp')).toHaveCount(0);
      expect(f.writes).toHaveLength(1);
    });
  }
}

for (const language of ['fr-CA', 'en']) {
  test(`a missing agreement is not presented as preparation being unnecessary in ${language}`, async ({
    page
  }) => {
    const f = await fixture(page, language);
    const current = f.receipts.get(firstId)!;
    f.receipts.set(firstId, {
      ...current,
      acceptedOffer: null,
      drafts: [],
      canApprove: false,
      status: 'incomplete',
      checks: current.checks.map((check) =>
        check.code === 'accepted_offer' || check.code === 'content_prepared'
          ? { ...check, state: 'missing' }
          : check
      ),
      blockers: [{ code: 'commitment_needs_confirmation', adminUrl: path() }]
    });
    await page.goto(path());
    await openPublicationSection(page, 'controls');
    const summary = card(page).locator(
      '[data-og7="preparation-receipt-no-destination"]'
    );
    await expect(summary).toContainText(
      language === 'en'
        ? 'Services to be determined'
        : 'Prestations à déterminer'
    );
    await expect(summary).not.toContainText(
      language === 'en' ? 'Not required' : 'Non requis'
    );

    const updated = f.receipts.get(firstId)!;
    f.receipts.set(firstId, {
      ...updated,
      version: 'synthetic-explicitly-not-required',
      checks: updated.checks.map((check) =>
        check.code === 'content_prepared'
          ? { ...check, state: 'not_required' }
          : check
      )
    });
    await hook(page, 'refresh').click();
    await expect(summary).toContainText(
      language === 'en' ? 'Not required' : 'Non requis'
    );
    await expect(summary).not.toContainText(
      language === 'en'
        ? 'Services to be determined'
        : 'Prestations à déterminer'
    );
    expect(f.writes).toEqual([]);
  });
}

for (const language of ['fr-CA', 'en']) {
  test(`Preflight dossier and inbox keep distinct translated states in ${language}`, async ({
    page
  }) => {
    const f = await fixture(page, language);
    f.role = 'reader';
    await page.setViewportSize({ width: 1536, height: 1000 });
    let enabled = false;
    await page.route('**/api/admin/preflight/preparations?**', (route) => {
      expect(route.request().method()).toBe('GET');
      return route.fulfill({
        json: {
          enabled,
          connectionState: enabled ? 'not_verified' : 'disabled',
          items: []
        }
      });
    });
    await page.route('**/api/admin/preflight/inbox?**', (route) => {
      expect(route.request().method()).toBe('GET');
      return route.fulfill({
        json: {
          state: 'disabled',
          consoleUrl: null,
          items: [],
          total: 0,
          page: 1,
          pageSize: 20,
          authority: 'source_application',
          businessDecisionExecuted: false
        }
      });
    });

    await page.goto(path());
    await openPublicationSection(page, 'controls');
    const preparations = page.locator('[data-og7="preflight-preparations"]');
    await expect(preparations.getByRole('heading', { level: 3 })).toHaveText(
      language === 'en'
        ? 'OpenG7 Preflight preparations'
        : 'Préparations OpenG7 Preflight'
    );
    await expect(
      preparations.locator('[data-og7="preflight-disabled"]')
    ).toHaveText(
      language === 'en'
        ? 'The Preflight connector is disabled. This Funding instance does not send work to Preflight.'
        : 'Le connecteur Preflight est désactivé. Aucun travail n’est transmis depuis cette instance Funding.'
    );
    enabled = true;
    await preparations
      .getByRole('button', {
        name:
          language === 'en'
            ? 'Refresh preparations'
            : 'Actualiser les préparations',
        exact: true
      })
      .click();
    await expect(
      preparations.locator('[data-og7="preflight-empty"]')
    ).toHaveText(
      language === 'en'
        ? 'No Preflight preparation is stored for this dossier. Results will appear after worker processing.'
        : 'Aucune préparation Preflight conservée pour ce dossier. Les résultats apparaîtront après traitement par le worker.'
    );

    await openPreflightFromRoom(page, 'proposals');
    await expect(
      page
        .locator('[data-og7="admin-preflight"]')
        .getByRole('heading', { level: 1 })
    ).toHaveText('Preflight');
    const inbox = page.locator('[data-og7="preflight-inbox"]');
    await expect(inbox).toHaveAttribute('data-state', 'disabled');
    await expect(inbox).toContainText(
      language === 'en'
        ? 'Preflight reception is not configured for this environment yet.'
        : 'La réception Preflight n’est pas encore configurée pour cet environnement.'
    );
    expect(f.writes).toEqual([]);
  });
}

for (const [language, width, role] of [
  ['fr-CA', 1536, 'owner'],
  ['en', 390, 'reader']
] as const) {
  test(`dossier preparation trace is on demand and read-only for ${role} in ${language} at ${width}px`, async ({
    page
  }, testInfo) => {
    const f = await fixture(page, language);
    f.role = role;
    await page.setViewportSize({ width, height: 920 });
    await page.goto(path());
    const terms = page.locator('[data-og7="publication-terms-toggle"]');
    await terms.press('Enter');
    const panel = page.locator('[data-og7="dossier-preparation-trace"]');
    const summary = panel.locator('summary');
    await expect(summary).toBeVisible();
    await expect(summary).toHaveText(
      language === 'en'
        ? 'Preparation details'
        : 'Traçabilité de la préparation'
    );
    expect(f.receiptReads).toEqual([]);
    await summary.press('Enter');
    const version = panel.locator('[data-og7="preparation-trace-version"]');
    await expect(version).toHaveText(f.receipts.get(firstId)!.version);
    const paid = panel.locator('[data-og7="preparation-trace-paid"]');
    await expect(paid).toContainText(
      language === 'en' ? 'Payment confirmed' : 'Paiement confirmé'
    );
    await expect(paid).toContainText(
      new Intl.DateTimeFormat(language, {
        dateStyle: 'short',
        timeStyle: 'short',
        timeZone: 'America/Toronto'
      }).format(new Date(observedAt))
    );
    await expect(
      panel.locator('[data-og7="preparation-receipt-drafts"]')
    ).toContainText('OpenG7');
    const counts = panel.locator('[data-og7="preparation-trace-balance"]');
    await expect(counts).toContainText(
      language === 'en' ? 'Waived' : 'Dispensés'
    );
    await expect(counts.locator('[data-og7="benefit-count"]')).toHaveText([
      '1',
      '0',
      '0',
      '1',
      '0'
    ]);
    await expect(panel.getByRole('button')).toHaveCount(1);
    expect(
      (
        await new AxeBuilder({ page })
          .include('[data-og7="dossier-preparation-trace"]')
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze()
      ).violations
    ).toEqual([]);
    await expect(wrapper(page)).toHaveCount(0);
    await expect(panel).not.toContainText('admin.automatic.');
    expect(f.receiptReads).toEqual([firstId]);
    expect(
      await panel.evaluate((el) => el.scrollWidth - el.clientWidth)
    ).toBeLessThanOrEqual(1);
    await panel.screenshot({ path: testInfo.outputPath('trace.png') });
    await summary.press('Enter');
    await expect(version).toHaveCount(0);
    await summary.press('Enter');
    await expect(version).toBeVisible();
    expect(f.receiptReads).toEqual([firstId, firstId]);
    await terms.press('Enter');
    await expect(panel).toHaveCount(0);
    expect(
      f.calls.filter(({ pathname }) => pathname === '/api/admin/campaigns')
    ).toEqual([]);
    expect(f.writes).toEqual([]);
  });
}

test('dossier preparation trace ignores a late reply after closing and reopening the agreement', async ({
  page
}) => {
  const f = await fixture(page);
  let release!: () => void;
  f.receiptGates.set(
    firstId,
    new Promise<void>((resolve) => (release = resolve))
  );
  const terms = page.locator('[data-og7="publication-terms-toggle"]');
  const panel = page.locator('[data-og7="dossier-preparation-trace"]');
  const summary = panel.locator('summary');
  const version = panel.locator('[data-og7="preparation-trace-version"]');
  await page.goto(path());
  await terms.click();
  await summary.click();
  await expect(panel.getByRole('status')).toBeVisible();
  await expect.poll(() => f.receiptReads.length).toBe(1);
  try {
    await terms.click();
    await expect(panel).toHaveCount(0);
    f.receiptGates.delete(firstId);
    f.receipts.set(firstId, {
      ...f.receipts.get(firstId)!,
      version: 'updated-version'
    });
    await terms.click();
    await summary.click();
    await expect(version).toHaveText('updated-version');
    const late = page.waitForResponse(
      (response) => new URL(response.url()).pathname === receiptPath
    );
    release();
    await (await late).finished();
    await sampledFrames(page);
    await expect(version).toHaveText('updated-version');
    expect(f.writes).toEqual([]);
  } finally {
    release();
  }
});

test('dossier preparation trace drops stale and mismatched receipts and recovers without saving', async ({
  page
}) => {
  const f = await fixture(page);
  await page.goto(path());
  await page.locator('[data-og7="publication-terms-toggle"]').click();
  const panel = page.locator('[data-og7="dossier-preparation-trace"]');
  await panel.locator('summary').click();
  const version = panel.locator('[data-og7="preparation-trace-version"]');
  const refresh = panel.locator('[data-og7="dossier-trace-refresh"]');
  const current = f.receipts.get(firstId)!;
  await expect(version).toHaveText(current.version);
  for (const status of [403, 503, 200]) {
    f.receiptStatus = status;
    f.receipts.set(firstId, f.receipts.get(secondId)!);
    const response = page.waitForResponse(
      (res) => new URL(res.url()).pathname === receiptPath
    );
    await refresh.click();
    await response;
    await expect(panel.getByRole('alert')).toBeVisible();
    await expect(version).toHaveCount(0);
    await expect(panel).not.toContainText('Synthetic private database detail');
    await expect(panel).not.toContainText(f.receipts.get(secondId)!.version);
  }
  f.receipts.set(firstId, current);
  await refresh.click();
  await expect(version).toHaveText(current.version);
  expect(f.writes).toEqual([]);
});

test('Preflight turbine opens the selected dossier workshop without reading the global inbox or saving', async ({
  page
}) => {
  const f = await fixture(page);
  await engineRoomFixture(page, 'cookie');
  const room =
    '/admin/fundraiser/engine-room?engine=preflight&sponsorshipId=' + firstId;
  await page.goto(room);
  await page
    .locator(
      '[data-og7="engine-preflight-workspace"][data-og7-id="publication"]'
    )
    .press('Enter');
  await expect(page.locator('[data-og7="publication-owner"]')).toHaveAttribute(
    'data-state',
    'ready'
  );
  await expect(page.locator('[data-og7="publication-return"]')).toHaveAttribute(
    'href',
    path('publication') + '#dossier-publication'
  );
  await page.locator('[data-og7="preflight-turbine"]').click();
  await expect(page).toHaveURL(room);
  expect(
    f.calls.some(({ pathname }) => pathname === '/api/admin/preflight/inbox')
  ).toBe(false);
  expect(f.writes).toEqual([]);
});

test('the current sponsorship preparation stays in its existing owner while Publication only monitors it', async ({
  page
}) => {
  const f = await fixture(page);
  await page.goto(path('overview'));
  const tabs = page.locator('[data-og7="dossier-tabs"]');
  await expect(tabs).toBeVisible();
  await expect(wrapper(page)).toHaveCount(0);
  expect(f.receiptReads).toEqual([]);
  await tabs.getByRole('button', { name: 'Publication', exact: true }).click();
  await expect(wrapper(page)).toHaveCount(0);
  await expectDossier(page);
  await expect(
    hook(page, 'offer').getByText(/1\s*×\s*Présentation sur le site Web/i)
  ).toBeVisible();
  await hook(page, 'content').locator('summary').click();
  await expect(hook(page, 'content')).toContainText(
    'Présentation privée du dossier synthétique 1.'
  );
  await expect(hook(page, 'details')).toHaveCount(0);
  const pilot = wrapper(page).locator('[data-og7="preparation-pilot"]');
  await pilot.locator('[data-og7="preparation-pilot-actions"]').click();
  await expect(
    pilot.locator(
      '[data-og7="preparation-pilot-action"][data-og7-id="preparation-details"]'
    )
  ).toHaveCount(0);
  await expect(
    pilot.locator(
      '[data-og7="preparation-pilot-action"][data-og7-id="preparation-campaigns"]'
    )
  ).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.locator('[data-og7="publication-return"]').first().click();
  await tabs.getByRole('button', { name: 'Aperçu', exact: true }).click();
  await expect(wrapper(page)).toHaveCount(0);
  expect(f.writes).toEqual([]);
  expect(
    f.calls.some((call) =>
      call.pathname.startsWith('/api/admin/automatic-runs')
    )
  ).toBe(false);
});

test('changing the current dossier only reads data and discards the previous dossier receipt when it arrives late', async ({
  page
}) => {
  const f = await fixture(page);
  let release!: () => void;
  f.receiptGates.set(
    firstId,
    new Promise<void>((resolve) => {
      release = resolve;
    })
  );
  await page.goto(path());
  await openPublicationSection(page, 'controls');
  await expect.poll(() => f.receiptReads).toContain(firstId);
  await page.locator('[data-og7="publication-return"]').first().click();
  await openDossierActions(page);
  await page
    .getByRole('button', { name: 'Dossier suivant', exact: true })
    .click();
  await expect
    .poll(() => new URL(page.url()).searchParams.get('sponsorshipId'))
    .toBe(secondId);
  await expectDossier(page, secondId);
  release();
  // The old owner is destroyed on navigation; a cancelled HTTP read need not emit a response event.
  await sampledFrames(page);
  await expectDossier(page, secondId);
  await expect(card(page)).toContainText('DEMO-PREP-003');
  await expect(card(page)).not.toContainText('DEMO-PREP-001');
  expect(f.writes).toEqual([]);
  expect(f.calls.every((call) => call.method === 'GET')).toBe(true);
});

test('the dossier and guide receipts for the same payment keep distinct accessible descriptions across their owning workspaces', async ({
  page
}) => {
  const f = await fixture(page);
  await page.route('**/api/admin/automatic-runs**', async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/preparation'))
      return route.fulfill({
        json: receipt(Number(url.searchParams.get('position')))
      });
    if (url.pathname.endsWith('/report'))
      return route.fulfill({ json: { entries: [], nextCursor: null } });
    const manifest = Array.from({ length: 6 }, (_, index) =>
      receipt(index + 1)
    );
    return route.fulfill({
      json: {
        run: {
          id: runId,
          version: 2,
          status: 'paused',
          startedAt: observedAt,
          updatedAt: observedAt,
          observedAt,
          pass: 1,
          cursor: 1,
          dossierCount: manifest.length,
          processedCount: 1,
          balancedCount: 0,
          outstandingCount: 1,
          unknownCount: 0,
          uncoveredCount: manifest.length - 1,
          newPaymentCount: 0,
          currencyTotals: [
            {
              currency: 'CAD',
              amountMinor: manifest.reduce(
                (total, item) => total + item.payment.amountMinor,
                0
              )
            }
          ],
          latestEntry: null,
          nextContributionId: contributionId(2),
          globalBalanced: false
        },
        balance: null
      }
    });
  });
  await page.goto(path());
  await openPublicationSection(page, 'controls');
  await expectDossier(page);
  const descriptionsFor = async (receipts: ReturnType<typeof card>) =>
    receipts.evaluateAll((elements) =>
      elements.map((element) => {
        const button = element.querySelector(
          '[data-og7="preparation-receipt-approve"]'
        )!;
        const ids = button.getAttribute('aria-describedby')!.split(/\s+/);
        return {
          ids,
          references: ids.length,
          unique: ids.every(
            (id) =>
              element.ownerDocument.querySelectorAll(`[id="${CSS.escape(id)}"]`)
                .length === 1
          ),
          local: ids.every((id) =>
            element.contains(element.ownerDocument.getElementById(id))
          )
        };
      })
    );
  const dossierDescriptions = await descriptionsFor(card(page));
  await page.locator('[data-og7="publication-return"]').first().click();
  await expect(page).toHaveURL(path() + '#dossier-publication');
  await expect(page.locator('[data-og7="publication-monitor"]')).toBeVisible();
  await restoreLegacyGuideMode(page, 'automatic');
  const receipts = page.locator('[data-og7="preparation-receipt"]');
  await expect(receipts).toHaveCount(1);
  const guideDescriptions = await descriptionsFor(receipts);
  const descriptions = [...dossierDescriptions, ...guideDescriptions];
  expect(
    descriptions.map(({ references, unique, local }) => ({
      references,
      unique,
      local
    }))
  ).toEqual([
    { references: 2, unique: true, local: true },
    { references: 2, unique: true, local: true }
  ]);
  expect(
    guideDescriptions[0]!.ids.some((id) =>
      dossierDescriptions[0]!.ids.includes(id)
    )
  ).toBe(false);
  expect(f.writes).toEqual([]);
});

test('a dossier agreement appears on returning to the guide and a previous pending read cannot restore unapproved facts', async ({
  page
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const f = await fixture(page);
  let releaseOldRead!: () => void;
  const oldReadGate = new Promise<void>((resolve) => {
    releaseOldRead = resolve;
  });
  let preparationReads = 0;
  await page.route('**/api/admin/automatic-runs**', async (route) => {
    expect(route.request().method()).toBe('GET');
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/preparation')) {
      const read = ++preparationReads;
      const current = f.receipts.get(firstId)!;
      const snapshot = {
        ...receipt(1),
        totalCount: 1,
        processedCount: 1,
        version: current.version,
        status: current.status,
        canApprove: current.canApprove,
        approval: current.approval,
        approvalHistory: current.approvalHistory
      };
      if (read === 1) await oldReadGate;
      return route.fulfill({ json: snapshot });
    }
    if (url.pathname.endsWith('/report'))
      return route.fulfill({ json: { entries: [], nextCursor: null } });
    return route.fulfill({
      json: {
        run: {
          id: runId,
          version: 2,
          status: 'paused',
          startedAt: observedAt,
          updatedAt: observedAt,
          observedAt,
          pass: 1,
          cursor: 1,
          dossierCount: 1,
          processedCount: 1,
          balancedCount: 0,
          outstandingCount: 1,
          unknownCount: 0,
          uncoveredCount: 0,
          newPaymentCount: 0,
          currencyTotals: [{ currency: 'CAD', amountMinor: 2500 }],
          latestEntry: null,
          nextContributionId: null,
          globalBalanced: false
        },
        balance: null
      }
    });
  });
  await page.goto(path());
  await restoreLegacyGuideMode(page, 'automatic');
  const batch = page.locator('[data-og7="preparation-receipts-carousel"]');
  const batchReceipt = batch.locator('[data-og7="preparation-receipt"]');
  const batchStamp = batch.locator('[data-og7="preparation-receipt-stamp"]');
  await expect(batch).toBeVisible();
  await expect.poll(() => preparationReads).toBe(1);
  await expect(batchReceipt).toHaveCount(0);
  expect(f.writes).toEqual([]);

  await openPublicationSection(page, 'controls');
  await expectDossier(page);
  await approveReceipt(page);
  await expect(hook(page, 'stamp')).toContainText(actor);
  // The guide is reopened through the visible owner return; no refresh control
  // or raw fetch supplies its updated approval facts.
  await page.locator('[data-og7="publication-return"]').first().click();
  await expect.poll(() => preparationReads).toBeGreaterThan(1);
  await expect(batchStamp).toContainText(actor);
  releaseOldRead();
  await sampledFrames(page);
  await expect(batchStamp).toContainText(actor);
  await expect(
    batch.locator('[data-og7="preparation-receipt-approve"]')
  ).toBeDisabled();
  expect(f.writes).toHaveLength(1);
  expect(f.writes[0]!.pathname).toBe(`${receiptPath}/approve`);
});

test('approving a dossier preparation records its version and actor without publishing or moving away', async ({
  page
}) => {
  const f = await fixture(page);
  let release!: () => void;
  f.approvalGate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.goto(path());
  await openPublicationSection(page, 'controls');
  await expectDossier(page);
  await approveReceipt(page);
  await expect(hook(page, 'approve')).toBeDisabled();
  await expect(hook(page, 'stamp')).toHaveCount(0);
  await expect.poll(() => f.writes.length).toBe(1);
  release();
  await expect(hook(page, 'stamp')).toContainText(actor);
  await expect(hook(page, 'stamp')).toContainText(
    receipt(1).version.slice(0, 12)
  );
  await expect(
    hook(page, 'stamp').locator(`time[datetime="${approvedAt}"]`)
  ).toBeVisible();
  await expectDossier(page);
  expect(f.writes[0]).toMatchObject({
    pathname: `${receiptPath}/approve`,
    body: {
      contributionId: firstId,
      expectedVersion: receipt(1).version,
      confirmed: true
    }
  });
  expect(f.writes[0]!.body).not.toHaveProperty('runId');
  expect(f.receipts.get(firstId)?.approval?.runId).toBeNull();
  await page.reload();
  await expectDossier(page);
  await expect(hook(page, 'stamp')).toContainText(actor);
  expect(f.writes).toHaveLength(1);
});

test('a delayed approval response cannot restore an approved stamp after the parent dossier changes version', async ({
  page
}) => {
  const f = await fixture(page);
  let release!: () => void;
  f.approvalResponseGate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.goto(path());
  await openPublicationSection(page, 'controls');
  await expectDossier(page);
  await approveReceipt(page);
  await expect.poll(() => f.receipts.get(firstId)?.status).toBe('approved');
  const committed = f.receipts.get(firstId)!;
  expect(committed.approval).toMatchObject({
    version: receipt(1).version,
    actor,
    approvedAt
  });
  f.receipts.set(firstId, {
    ...committed,
    version: 'b'.repeat(64),
    status: 'review_required',
    canApprove: true,
    approval: null,
    drafts: committed.drafts.map((draft) => ({
      ...draft,
      version: '2',
      body: 'Nouvelle préparation synthétique après l’accord enregistré.'
    }))
  });
  f.progressVersions.set(firstId, 'synthetic-dossier-v2');
  await page.locator('[data-og7="publication-owner-refresh"]').click();
  await expect(card(page)).toContainText('À revoir');
  const delayedResponse = page.waitForResponse(
    (response) => new URL(response.url()).pathname === `${receiptPath}/approve`
  );
  release();
  await (await delayedResponse).finished();
  await sampledFrames(page);
  await expect(card(page)).toContainText('À revoir');
  await expect(hook(page, 'stamp')).toHaveCount(0);
  await expect(
    card(page).getByTitle('b'.repeat(64), { exact: true })
  ).toBeVisible();
  await hook(page, 'history').locator('summary').click();
  await expect(hook(page, 'history')).toContainText(actor);
  await expect(
    hook(page, 'history').locator(`time[datetime="${approvedAt}"]`)
  ).toBeVisible();
  await hook(page, 'content').locator('summary').click();
  await expect(hook(page, 'content')).toContainText(
    'Nouvelle préparation synthétique après l’accord enregistré.'
  );
  expect(f.writes).toHaveLength(1);
});

test('a changed preparation reloads À revoir and keeps the previous version agreement in history', async ({
  page
}) => {
  const f = await fixture(page);
  await page.goto(path());
  await openPublicationSection(page, 'controls');
  await expectDossier(page);
  const original = f.receipts.get(firstId)!;
  const prior: AdminPreparationApproval = {
    id: '10000000-0000-4000-8000-000000001198',
    runId: null,
    contributionId: firstId,
    version: original.version,
    actor: 'synthetic-previous-reviewer',
    approvedAt: observedAt,
    requestId: '10000000-0000-4000-8000-000000001197',
    auditReference: 'synthetic-prior-dossier-agreement'
  };
  f.receipts.set(firstId, {
    ...original,
    version: 'a'.repeat(64),
    status: 'review_required',
    approvalHistory: [prior],
    drafts: original.drafts.map((draft) => ({
      ...draft,
      version: '2',
      body: 'Présentation privée synthétique révisée.'
    }))
  });
  await approveReceipt(page);
  await expect(hook(page, 'error')).toBeVisible();
  await expect(card(page)).toContainText('À revoir');
  await expectDossier(page);
  await expect(hook(page, 'stamp')).toHaveCount(0);
  await hook(page, 'history').locator('summary').click();
  await expect(hook(page, 'history')).toContainText(prior.actor);
  await hook(page, 'content').locator('summary').click();
  await expect(hook(page, 'content')).toContainText(
    'Présentation privée synthétique révisée.'
  );
  expect(f.writes).toHaveLength(1);
  expect(f.writes[0]!.body['expectedVersion']).toBe(original.version);
  expect(f.receiptReads.filter((id) => id === firstId).length).toBeGreaterThan(
    1
  );
});

test('a missing consent is explained in the dossier receipt and disables preparation approval', async ({
  page
}) => {
  const f = await fixture(page);
  const current = f.receipts.get(firstId)!;
  f.receipts.set(firstId, {
    ...current,
    status: 'incomplete',
    canApprove: false,
    authorizations: current.authorizations.map((check) =>
      check.code === 'public_consent' ? { ...check, state: 'missing' } : check
    ),
    blockers: [{ code: 'public_consent_missing', adminUrl: path('identity') }]
  });
  await page.goto(path());
  await openPublicationSection(page, 'controls');
  await expectDossier(page);
  await expect(hook(page, 'blockers')).toContainText(/consentement/i);
  await expect(
    hook(page, 'summary').getByText('À compléter', { exact: true })
  ).toBeVisible();
  await expect(hook(page, 'approve')).toBeDisabled();
  expect(f.writes).toEqual([]);
});

test('a reader can open exact dossier content while preparation approval stays disabled', async ({
  page
}) => {
  const f = await fixture(page);
  f.role = 'reader';
  await page.goto(path());
  await openPublicationSection(page, 'controls');
  await expectDossier(page);
  await hook(page, 'content').locator('summary').click();
  await expect(hook(page, 'content')).toContainText(
    'Présentation privée du dossier synthétique 1.'
  );
  await expect(hook(page, 'approve')).toBeDisabled();
  expect(f.writes).toEqual([]);
});

for (const status of [401, 403]) {
  test(`a ${status} dossier read removes private preparation content without repeating an agreement`, async ({
    page
  }) => {
    const f = await fixture(page);
    await page.goto(path());
    await openPublicationSection(page, 'controls');
    await expectDossier(page);
    f.receiptStatus = status;
    f.receiptCode = 'PREPARATION_SCHEMA_INCOMPATIBLE';
    await hook(page, 'refresh').click();
    await expect(card(page)).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText(
      'Présentation privée du dossier synthétique 1.'
    );
    if (status === 403)
      await expect(hook(page, 'error')).toContainText(
        'Tes droits ne permettent plus cette opération.'
      );
    expect(f.writes).toEqual([]);
  });
}

for (const [width, language] of [
  [1440, 'fr-CA'],
  [390, 'en']
] as const) {
  test(`the Publication owner receipt supports keyboard review and approval at 125% in ${language} on ${width}px`, async ({
    page
  }, testInfo) => {
    await page.setViewportSize({ width, height: 960 });
    const f = await fixture(page, language);
    await page.goto(path());
    await openPublicationSection(page, 'controls');
    await expectDossier(page);
    await page.evaluate(() => {
      document.documentElement.style.zoom = '1.25';
    });
    await card(page).focus();
    await expect(card(page)).toBeFocused();
    const bounds = await card(page).boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(-1);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width + 1);
    await card(page).screenshot({
      path: testInfo.outputPath(`dossier-preparation-${width}-125.png`),
      animations: 'disabled'
    });
    const contentToggle = hook(page, 'content').locator('summary');
    await expect(contentToggle).toHaveAccessibleName(
      language === 'en'
        ? 'Review prepared content'
        : 'Relire le contenu préparé'
    );
    await contentToggle.focus();
    await page.keyboard.press('Enter');
    await expect(hook(page, 'content')).toHaveJSProperty('open', true);
    expect(f.writes).toEqual([]);
    const audit = await new AxeBuilder({ page })
      .include('[data-og7="dossier-preparation"]')
      .analyze();
    expect(audit.violations).toEqual([]);
    await approveReceipt(page, 'Enter');
    await expect(hook(page, 'stamp')).toContainText(actor);
    await expect(card(page)).toBeFocused();
    await expectDossier(page);
    expect(f.writes).toHaveLength(1);
    await expect(wrapper(page)).not.toContainText('admin.automatic.');
  });
}

test('the dossier approval button requires its own explicit confirmation and cancellation preserves the current receipt', async ({
  page
}) => {
  const f = await fixture(page);
  await page.goto(path());
  await openPublicationSection(page, 'controls');
  await expectDossier(page);
  const approval = hook(page, 'approve');
  await approval.focus();
  await page.keyboard.press('Enter');
  const confirmation = page.locator('[data-og7="confirm-action"]');
  await expect(confirmation).toBeVisible();
  await expect(hook(page, 'stamp')).toHaveCount(0);
  expect(f.writes).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(confirmation).toHaveCount(0);
  await expect(approval).toBeFocused();
  await expectDossier(page);
  expect(f.receipts.get(firstId)?.status).toBe('ready');
  expect(f.writes).toEqual([]);
});

for (const restriction of ['reader', 'server-disallowed'] as const) {
  test(`the dossier preparation controller keeps final approval disabled for ${restriction} despite completed checks`, async ({
    page
  }) => {
    const f = await fixture(page);
    const current = f.receipts.get(firstId)!;
    f.receipts.set(firstId, {
      ...current,
      status: 'ready',
      canApprove: restriction === 'reader'
    });
    if (restriction === 'reader') f.role = 'reader';
    await page.goto(path());
    await openPublicationSection(page, 'controls');
    await expectDossier(page);
    const pilot = wrapper(page).locator('[data-og7="preparation-pilot"]');
    await pilot.locator('[data-og7="preparation-pilot-actions"]').click();
    await expect(pilot).toHaveAttribute('data-og7-mode', 'open');
    const approve = pilot.locator(
      '[data-og7="preparation-pilot-action"][data-og7-id="preparation-approve"]'
    );
    await expect(approve).toBeVisible();
    await expect(approve).toBeDisabled();
    await expect(hook(page, 'approve')).toBeDisabled();
    await expect(approve).toHaveAccessibleName(/\S/);
    await page.keyboard.press('Escape');
    await expect(pilot).toHaveAttribute('data-og7-mode', 'peek');
    await expect(
      pilot.locator('[data-og7="preparation-pilot-actions"]')
    ).toBeFocused();
    expect(f.writes).toEqual([]);
    expect(
      f.calls.filter((call) => call.pathname.includes('/automatic-runs'))
    ).toEqual([]);
  });
}

test('Gamepad preparation actions retain a keyboard return to the individual monitor without a write', async ({
  page
}) => {
  // The round trip uses sampled hardware input through the whole dossier.
  test.setTimeout(60000);
  await page.setViewportSize({ width: 1440, height: 960 });
  await installAdminController(page);
  const f = await fixture(page);
  const current = f.receipts.get(firstId)!;
  f.receipts.set(firstId, {
    ...current,
    status: 'incomplete',
    canApprove: false,
    authorizations: current.authorizations.map((check) =>
      check.code === 'moderation_review'
        ? { ...check, state: 'missing' }
        : check
    ),
    blockers: [
      { code: 'moderation_review_required', adminUrl: path('overview') }
    ]
  });
  await page.goto(path('overview'));
  const xbox = adminController(page);
  const tabs = page.locator('[data-og7="dossier-tabs"]');
  await xbox.activate(
    tabs.getByRole('button', { name: 'Publication', exact: true })
  );
  await expectDossier(page);
  const pilot = wrapper(page).locator('[data-og7="preparation-pilot"]');
  const issues = pilot.locator('[data-og7="preparation-issue"]');
  const actions = pilot.locator('[data-og7="preparation-pilot-actions"]');
  await expect(issues).toHaveCount(6);

  // reach uses real LB/RB samples. Neither entering nor leaving the issue list
  // sets focus directly or replaces the application's navigation decisions.
  await xbox.reach(issues.first());
  await expect(issues.first()).toBeFocused();
  await xbox.reach(actions);
  await expect(actions).toBeFocused();
  await expect(pilot).toHaveAttribute('data-og7-mode', 'peek');
  await xbox.reach(issues.first());
  await expect(issues.first()).toBeFocused();
  // reach also honours the visibility guard's separate reveal gesture.
  // Leaving backwards must reach the host instead of wrapping in the list.
  await xbox.reach(hook(page, 'refresh'));
  await expect(hook(page, 'refresh')).toBeFocused();
  await expect(pilot).toHaveAttribute('data-og7-mode', 'peek');
  const back = page.locator('[data-og7="publication-return"]').first();
  await back.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-og7="publication-monitor"]')).toBeVisible();
  await expect(wrapper(page)).toHaveCount(0);
  expect(f.writes).toEqual([]);
});

test('the dossier pilot supports any number of server checks and updates only after its receipt is refreshed', async ({
  page
}) => {
  const f = await fixture(page);
  const current = f.receipts.get(firstId)!;
  f.receipts.set(firstId, {
    ...current,
    status: 'incomplete',
    canApprove: false,
    checks: [
      { code: 'accepted_offer', state: 'missing' },
      { code: 'content_prepared', state: 'complete' },
      { code: 'payment_confirmed', state: 'complete' },
      { code: 'dossier_examined', state: 'not_required' }
    ],
    authorizations: [{ code: 'moderation_review', state: 'missing' }],
    blockers: [
      {
        code: 'commitment_needs_confirmation',
        adminUrl: path('publication')
      },
      { code: 'moderation_review_required', adminUrl: path('overview') }
    ]
  });
  await page.goto(path());
  await openPublicationSection(page, 'controls');
  await expectDossier(page);
  const pilot = wrapper(page).locator('[data-og7="preparation-pilot"]');
  const progress = pilot.locator('[data-og7="preparation-pilot-progress"]');
  await expect(progress).toHaveAttribute('data-og7-total', '4');
  await expect(progress).toHaveAttribute('data-og7-completed', '2');
  await expect(pilot.locator('[data-og7="preparation-issue"]')).toHaveCount(4);

  const previous = f.receipts.get(firstId)!;
  f.receipts.set(firstId, {
    ...previous,
    version: 'synthetic-dossier-pilot-refreshed',
    status: 'ready',
    canApprove: true,
    checks: previous.checks.map((check) =>
      check.code === 'accepted_offer' ? { ...check, state: 'complete' } : check
    ),
    authorizations: [{ code: 'moderation_review', state: 'complete' }],
    blockers: []
  });
  await expect(progress).toHaveAttribute('data-og7-completed', '2');
  await hook(page, 'refresh').click();
  await expect(progress).toHaveAttribute('data-og7-completed', '4');
  await expect(progress).toHaveAttribute('data-og7-total', '4');
  await pilot.locator('[data-og7="preparation-pilot-actions"]').click();
  await expect(
    pilot.locator(
      '[data-og7="preparation-pilot-action"][data-og7-id="preparation-approve"]'
    )
  ).toBeEnabled();
  expect(f.writes).toEqual([]);
  expect(f.receiptReads.filter((id) => id === firstId).length).toBeGreaterThan(
    1
  );
});
