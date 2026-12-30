import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import type {
  PublicationAutomationCommand,
  PublicationAutomationState,
  PublicationFeedId
} from '@openg7/funding-core';
import { samePublicationFeedSettings } from '@openg7/funding-core';

import { expect, test } from './support/test.js';
import { proposal as workshopProposal } from './publication-workshop.ui.js';
import { reliabilityFixture } from './publication-reliability.ui.js';
import { moderationFixture, completeModeration } from './support/moderation.js';
import { sandboxPaymentFixtures } from './support/sandbox-payment.fixtures.js';
import { registerSandboxPublicationShortcutsTests } from './sandbox-publication-shortcuts.ui.js';
import { registerPublicationChainTests } from './publication-chain.ui.js';
import {
  engineRoomFixture,
  engineSponsorId,
  engineDeliveryId,
  goldenPathObservation,
  operationalQueueFixture
} from './support/engine-room.js';

async function observeOrder(page: Page, amountMinor: number, mixed: boolean) {
  const progress = {
    contributionId: engineSponsorId,
    amountMinor,
    currency: 'CAD',
    publicConsent: true,
    paymentStatus: 'paid',
    publications: [],
    reference: 'SYNTHETIC-FULL',
    commitment: {
      id: 'agreement',
      contributionId: engineSponsorId,
      state: 'active',
      offer: { benefits: [] },
      version: 1,
      obligations: (mixed
        ? ['facebook', 'linkedin', 'facebook', 'website']
        : ['facebook', 'linkedin']
      ).map((channel, index) => ({
        id: [engineSponsorId, engineDeliveryId, 'facebook-group', 'website'][
          index
        ],
        channel,
        target: 'openg7',
        format:
          channel === 'website'
            ? null
            : mixed && index > 0
              ? 'collective_text'
              : 'individual_text',
        minimumParticipants: mixed && index > 0 && index < 3 ? 2 : 1,
        ordinal: 1,
        state: 'pending',
        benefitId:
          channel === 'website'
            ? 'website_mention'
            : channel + (mixed && index > 0 ? '_batch' : '_individual'),
        contributionId: engineSponsorId,
        commitmentId: 'agreement'
      }))
    }
  };
  await page.route('**/api/admin/sponsorships/progress?*', (route) =>
    route.fulfill({ json: { status: 'ok', dossier: progress } })
  );
  await page.route(
    '**/api/admin/sponsorships/publication-workshop?*',
    (route) =>
      route.fulfill({
        json: {
          contributionId: engineSponsorId,
          enabled: true,
          sourceVersion: 1,
          history: [],
          proposal: null,
          mission: null,
          canPrepare: false,
          canAdopt: false
        }
      })
  );
  await page.route('**/api/admin/preflight/desk?*', (route) =>
    route.fulfill({ json: { orders: [] } })
  );
  return progress;
}
const path = '/admin/fundraiser/engine-room';
registerSandboxPublicationShortcutsTests();
registerPublicationChainTests();

for (const locale of ['fr-CA', 'en'])
  for (const { width, scenario } of [390, 1440].flatMap((width) =>
    (locale === 'fr-CA' && width === 390
      ? [
          'observe',
          'mixed',
          'delivery-review',
          'cohere',
          'adoption',
          'approve',
          'lost',
          'blocked',
          'media',
          'media-empty',
          'media-approved',
          'media-carousel',
          'media-rights-blocked',
          'media-runtime-down',
          'inline-review',
          'publication-link',
          'inline-lost',
          'inline-failed',
          'inline-blocked',
          'inline-reader',
          'inline-active'
        ]
      : [
          'observe',
          ...(locale === 'fr-CA'
            ? ['mixed']
            : width === 1440
              ? ['delivery-review']
              : []),
          'cohere',
          'adoption',
          'media',
          'media-empty',
          'media-approved',
          'media-carousel',
          'media-rights-blocked',
          'media-runtime-down',
          'inline-review',
          'publication-link'
        ]
    ).map((scenario) => ({ width, scenario }))
  )) {
    test(`Full sandbox flow waits for human review and remains keyboard accessible in ${locale} at ${width} (${scenario})`, async ({
      page
    }, info) => {
      const { writes, options } = await engineRoomFixture(page, 'cookie');
      const cohere = scenario === 'cohere' || scenario === 'adoption';
      const reviewDelivery = scenario === 'delivery-review';
      const mixed = scenario === 'mixed' || reviewDelivery;
      const amountMinor = mixed ? 1000 : 1500;
      const inlineReview = scenario.startsWith('inline-');
      let reviewApproved = false;
      await page.addInitScript(
        ({ language, amountMinor }) => {
          localStorage.setItem('openg7.language', language);
          sessionStorage.setItem(
            'og7-admin-sandbox-checkout:v1',
            JSON.stringify({
              checkoutId: 'cs_test_full_flow',
              kind: 'sponsorship_interest',
              amountMinor,
              publicConsent: true
            })
          );
        },
        { language: locale, amountMinor }
      );
      await page.route('**/api/admin/auth/current', (route) =>
        route.fulfill({
          json: {
            id: 'synthetic-owner',
            sessionId: 'synthetic-session',
            displayName: 'Synthetic owner',
            role: scenario === 'inline-reader' ? 'reader' : 'owner',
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
            ...(cohere ? { preflightProvider: 'cohere' } : {})
          }
        })
      );
      await page.route('**/api/admin/contributions*', (route) =>
        route.fulfill({
          json: {
            contributions: [
              {
                id: engineSponsorId,
                stripe_session_id: 'cs_test_full_flow',
                currency: 'CAD',
                payment_status: 'paid'
              }
            ]
          }
        })
      );
      let failJourney = false;
      await page.route('**/api/admin/payment-journey*', (route) =>
        route.fulfill({
          status: failJourney ? 503 : 200,
          json: {
            status: 'ok',
            generatedAt: new Date().toISOString(),
            journey: {
              contributionId: engineSponsorId,
              reference: 'SYNTHETIC-FULL',
              contributionType: 'sponsorship_interest',
              amountMinor,
              currency: 'CAD',
              paymentStatus: 'paid',
              state: 'action_required',
              completed: 2,
              total: 7,
              steps: [
                ...(!scenario.startsWith('media') &&
                (!inlineReview || scenario === 'inline-active')
                  ? [
                      {
                        id: 'publication',
                        state: 'pending',
                        reason: 'publication_preparation_required',
                        responsibility: 'admin',
                        adminUrl:
                          '/admin/fundraiser/sponsors?sponsorshipId=' +
                          engineSponsorId +
                          '&tab=publication'
                      }
                    ]
                  : []),
                ...(inlineReview
                  ? [
                      {
                        id: 'review',
                        state: reviewApproved ? 'complete' : 'pending',
                        reason: 'review_required',
                        responsibility: 'admin'
                      }
                    ]
                  : []),
                {
                  id: 'media',
                  state: mediaEmpty
                    ? 'not_required'
                    : approved
                      ? 'complete'
                      : 'pending',
                  reason: approved ? 'media_approved' : 'media_review',
                  responsibility: 'admin'
                }
              ],
              next: null
            }
          }
        })
      );
      let mediaEmpty = scenario === 'media-empty';
      let approved =
        mixed ||
        scenario === 'media-approved' ||
        (inlineReview && scenario !== 'inline-blocked');
      let commands = 0;
      let allowReceipt = false;
      let approvalRequest: {
        requestId: string;
        targetId: string;
        action: string;
      } | null = null;
      let holdCapability = false;
      let capabilityHeld = false;
      let releaseCapability: (() => void) | undefined;
      const heldCapability = new Promise<void>((resolve) => {
        releaseCapability = resolve;
      });
      let capabilityReads = 0;
      const progress = await observeOrder(page, amountMinor, mixed);
      await page.route(
        '**/api/admin/engine-room/sandbox-flow*',
        async (route) => {
          capabilityReads++;
          if (holdCapability) {
            capabilityHeld = true;
            await heldCapability;
          }
          await route.fulfill({
            json: {
              enabled: true,
              canRun: true,
              scenario: 'sponsorship_text_v1',
              amountMinor,
              currency: 'CAD',
              feeds: ['openg7:facebook', 'openg7:linkedin'],
              reviewCurrent: inlineReview ? reviewApproved : approved
            }
          });
        }
      );
      await page.route(/\/api\/admin\/sponsorships(?:\?|$)/, (route) =>
        route.fulfill({
          json: {
            items: [
              {
                id: engineSponsorId,
                payment_status: 'paid',
                amount: amountMinor / 100,
                currency: 'CAD',
                public_display_consent: true,
                sponsor_details_admin_completed_at: 'synthetic-confirmation',
                sponsor_public_summary: 'Synthetic presentation',
                sponsor_public_slug: 'synthetic',
                sponsor_review_status: (
                  inlineReview ? reviewApproved : approved
                )
                  ? 'approved'
                  : 'pending_review',
                version: 'synthetic-version'
              }
            ]
          }
        })
      );
      let mediaPlans = 0;
      const rightsBlocked = scenario === 'media-rights-blocked';
      let runtimeReads = 0;
      if (rightsBlocked || scenario === 'media-runtime-down') {
        await page.route(
          '**/api/admin/engine-room/preflight-runtime*',
          (route) => {
            runtimeReads++;
            return route.fulfill({
              status: 503,
              json: { code: 'PREFLIGHT_RUNTIME_NOT_CONFIGURED' }
            });
          }
        );
      }
      let mediaRevision = 'media-revision';
      const planId = '00000000-0000-4000-8000-000000000088';
      const candidates = Array.from(
        { length: scenario === 'media-carousel' ? 12 : 3 },
        (_, index) => (index === 0 ? 'logo.png' : 'photo-' + index + '.png')
      ).map((name, index) => ({
        asset: {
          id: 'synthetic-media-' + index,
          contributionId: engineSponsorId,
          version: 'media-v1',
          originalFilename: name,
          kind: index === 0 ? 'logo' : 'supporting_image',
          reviewStatus: approved ? 'approved' : 'pending_review',
          altText: rightsBlocked ? '' : 'Synthetic image',
          websiteSelected: false,
          readiness: {
            state: rightsBlocked ? 'blocked' : 'needs_review',
            reasons: rightsBlocked
              ? ['MEDIA_USAGE_CONFIRMATION_REQUIRED', 'MEDIA_ALT_TEXT_REQUIRED']
              : ['MEDIA_HUMAN_REVIEW_REQUIRED']
          },
          usage: {
            state: rightsBlocked ? 'needs_confirmation' : 'confirmed',
            channels: ['website'],
            targets: ['openg7'],
            transformations: ['technical']
          }
        },
        classification:
          rightsBlocked || (scenario === 'blocked' && index === 0)
            ? 'blocked'
            : 'eligible',
        reasons: rightsBlocked
          ? ['MEDIA_USAGE_CONFIRMATION_REQUIRED', 'MEDIA_ALT_TEXT_REQUIRED']
          : []
      }));
      await page.route('**/api/admin/sponsorships/media/workspace?*', (route) =>
        route.fulfill({
          json: {
            contributionId: engineSponsorId,
            revision: mediaRevision,
            writable: true,
            assets: mediaEmpty
              ? []
              : candidates.map(({ asset }) => ({
                  ...asset,
                  reviewStatus: approved ? 'approved' : 'pending_review'
                })),
            rules: [],
            batches: []
          }
        })
      );
      await page.route(
        '**/api/admin/sponsorships/media/approve-all/plan',
        (route) => {
          mediaPlans++;
          expect(route.request().postDataJSON().expectedRevision).toBe(
            mediaRevision
          );
          return route.fulfill({
            json: {
              kind: 'approve_all',
              id: planId,
              contributionId: engineSponsorId,
              revision: mediaRevision,
              expiresAt: '2099-01-01T00:00:00Z',
              candidates: inlineReview
                ? candidates.map((item) => ({
                    ...item,
                    asset: {
                      ...item.asset,
                      reviewStatus: approved ? 'approved' : 'pending_review'
                    }
                  }))
                : candidates,
              summary: {
                total: 3,
                eligible: rightsBlocked ? 0 : scenario === 'blocked' ? 2 : 3,
                blocked: rightsBlocked ? 3 : scenario === 'blocked' ? 1 : 0,
                alreadyApproved: 0,
                notProcessable: 0
              }
            }
          });
        }
      );
      await page.route(
        '**/api/admin/sponsorships/media/content/*?*',
        (route) =>
          scenario === 'media-carousel' &&
          route.request().url().includes('/synthetic-media-0?')
            ? route.fulfill({ status: 503, body: 'Unavailable' })
            : route.fulfill({
                contentType: 'image/png',
                headers: { 'X-OpenG7-Media-Version': 'media-v1' },
                body: Buffer.from(
                  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
                  'base64'
                )
              })
      );
      await page.route('**/api/admin/moderation/**', (route) =>
        moderationFixture(route, [
          { type: 'sponsorship', id: engineSponsorId }
        ]).then(() => {})
      );
      let releaseReview: (() => void) | undefined;
      const reviewResponse = new Promise<void>((resolve) => {
        releaseReview = resolve;
      });
      await page.route('**/api/admin/pilotage/command', async (route) => {
        commands++;
        if (scenario === 'inline-review' || scenario === 'inline-active')
          await reviewResponse;
        const command = route.request().postDataJSON();
        if (inlineReview)
          expect(command.payload.moderationDecision).toMatchObject({
            contentVersion: 3,
            contentFingerprint: 'a'.repeat(64),
            expectedDecisionId: null,
            confirmation: engineSponsorId,
            policyVersion: '1.0',
            level: 'N0'
          });
        expect(command).toMatchObject({
          action: 'sponsor.approve',
          targetId: engineSponsorId,
          confirmation: engineSponsorId,
          version: 'synthetic-version',
          payload: {
            approveMediaPlanId: planId,
            moderationDecision: { level: 'N0' }
          }
        });
        approvalRequest = command;
        if (inlineReview)
          reviewApproved = !['inline-lost', 'inline-failed'].includes(scenario);
        else approved = scenario !== 'lost';
        if (scenario === 'lost' || scenario === 'inline-lost')
          await route.abort();
        else
          await route.fulfill({
            json: {
              requestId: command.requestId,
              targetId: engineSponsorId,
              action: 'sponsor.approve',
              status: scenario === 'inline-failed' ? 'failed' : 'completed',
              code:
                scenario === 'inline-failed' ? 'VERSION_CONFLICT' : 'APPROVED'
            }
          });
      });
      await page.route('**/api/admin/pilotage/receipt?*', (route) => {
        if (!allowReceipt)
          return route.fulfill({
            status: 503,
            json: { code: 'UNAVAILABLE' }
          });
        approved = true;
        return route.fulfill({
          json: { ...approvalRequest, status: 'completed', code: 'APPROVED' }
        });
      });
      if (reviewDelivery) {
        await page.route(
          '**/api/admin/publication-automation/media*',
          (route) => route.fulfill({ json: [] })
        );
        if (locale === 'en')
          await page.route(
            '**/api/admin/publication-automation/media*',
            (route) => route.fulfill({ status: 503, json: {} }),
            { times: 1 }
          );
        await page.route('**/api/admin/moderation/content?*', (route) =>
          route.fulfill({
            json: {
              subject: { type: 'publication_delivery', id: 'simulation' },
              snapshot: {
                mode: 'mock',
                feedId: 'openg7:facebook',
                accountId: 'mock',
                message: 'Final preview'
              },
              contributionIds: [engineSponsorId]
            }
          })
        );
      }
      let individualPublished = false;
      let awaitingSlot = scenario === 'mixed';
      if (mixed) {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        const slots = progress.commitment.obligations
          .filter((o) => o.channel !== 'website')
          .map((o, index) => {
            const startsAt = '2030-06-04T1' + index + ':00:00Z';
            return {
              id: 'slot-' + index,
              obligationId: o.id,
              feedId: 'openg7:' + o.channel,
              publicationFormat: o.format,
              startsAt,
              timezone: 'America/Toronto',
              reservation: {
                provenance: { simulated: true, provider: 'mock' },
                ...(o.format === 'collective_text'
                  ? {}
                  : { sandboxDispatchRecorded: true }),
                startsAt,
                batchId: 'batch-' + index,
                slotId: 'reserved-' + index,
                confirmedAt: '2026-01-01T00:00:00Z'
              }
            };
          });
        await page.route(
          '**/api/admin/sponsorships/publication-workshop?*',
          (route) =>
            route.fulfill({
              json: {
                enabled: true,
                contributionId: engineSponsorId,
                canPrepare: false,
                canAdopt: false,
                // The original reservation survives a later dossier review.
                sourceVersion: 5,
                history: [],
                proposal: {
                  ...workshopProposal(true),
                  adoptedAt: '2026-01-01T00:00:00Z',
                  provenance: { simulated: true }
                },
                calendarAi: {
                  available: true,
                  partial: false,
                  jobs: [
                    {
                      id: 'calendar',
                      state: 'review_ready',
                      contributionId: engineSponsorId,
                      sourceVersion: 4,
                      simulated: true,
                      obligationIds: slots.map((slot) => slot.obligationId),
                      slots
                    }
                  ]
                }
              }
            })
        );
        await page.route('**/api/admin/publication-automation?*', (route) =>
          route.fulfill({
            json: {
              workerEnabled: true,
              feeds: ['openg7:facebook', 'openg7:linkedin'].map((id) => ({
                id,
                mode: 'mock',
                configured: true,
                autoPrepare: true,
                connection: 'ready'
              })),
              deliveries: awaitingSlot
                ? []
                : [
                    {
                      id: 'simulation',
                      mode: 'mock',
                      kind: 'sponsorship',
                      feedId: slots[0].feedId,
                      batchId: slots[0].reservation.batchId,
                      scheduledAt: slots[0].startsAt,
                      publicationFormat: 'individual_text',
                      ...(reviewDelivery
                        ? {
                            accountId: 'mock',
                            message: 'Final preview',
                            version: 1
                          }
                        : {}),
                      status: reviewDelivery
                        ? 'draft'
                        : individualPublished
                          ? 'published'
                          : 'approved',
                      externalPostId: individualPublished
                        ? 'mock-individual'
                        : null,
                      sponsors: [{ id: engineSponsorId }]
                    }
                  ]
            }
          })
        );
      }
      if (scenario === 'inline-review' && locale === 'fr-CA' && width === 390)
        await page.clock.install();
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(path);
      await page.locator('[data-og7="engine-simulation"]').click();
      const lab = page.locator('[data-og7="simulation-lab"]');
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
      if (scenario === 'publication-link') {
        const open = lab.locator('[data-og7="sandbox-publication-open"]');
        await expect(open).toBeVisible();
        await expect(open).toHaveRole('button');
        await expect(open).not.toHaveAttribute('href');
        await expect(open).toBeEnabled();
        await open.focus();
        await expect(open).toBeFocused();
        expect(commands).toBe(0);
        expect(
          writes.filter(
            (url) => url.includes('/publication') || url.includes('/automation')
          )
        ).toEqual([]);
        return;
      }
      if (inlineReview) {
        if (scenario === 'inline-active') {
          const full = lab.locator('[data-og7="sandbox-full-flow"]');
          await full.locator('[data-og7="sandbox-flow-accept"]').check();
          await full.locator('[data-og7="sandbox-flow-start"]').click();
          await expect(
            lab.locator('[data-og7="sandbox-decision"]')
          ).toHaveAttribute('data-stage', 'review');
        }
        const review = lab.locator('[data-og7="sandbox-inline-review"]');
        const button = review.locator(
          '[data-og7="sandbox-inline-review-confirm"]'
        );
        await expect(button).toBeVisible();
        expect(commands).toBe(0);
        if (
          scenario === 'inline-review' &&
          locale === 'fr-CA' &&
          width === 390
        ) {
          await expect(
            lab.locator('[data-og7="simulation-media-status"]')
          ).toHaveText('OK');
          const beforeReads = capabilityReads;
          const reviewStatus = lab.locator(
            '[data-og7="simulation-review-status"]'
          );
          await expect(reviewStatus).toHaveText('À vous de jouer');
          await page.clock.fastForward(5000);
          await expect.poll(() => capabilityReads).toBe(beforeReads);
          await expect(reviewStatus).toHaveText('À vous de jouer');
          await expect(
            review.locator('[data-og7="sandbox-review-processing"]')
          ).toHaveCount(0);
        }
        if (scenario === 'inline-blocked') {
          await expect(button).toBeDisabled();
          const shortcut = lab.locator(
            '[data-og7="sandbox-media-approve-all"]'
          );
          const hint = review.getByRole('status');
          await expect(hint).toBeVisible();
          await expect(shortcut).toBeEnabled();
          const plansBefore = mediaPlans;
          const workspaceUrl = '**/api/admin/sponsorships/media/workspace?*';
          let release!: () => void;
          const hold = new Promise<void>((resolve) => {
            release = resolve;
          });
          await page.route(
            workspaceUrl,
            async (route) => {
              await hold;
              await route.fallback();
            },
            { times: 1 }
          );
          await shortcut.focus();
          const originalHint = await hint.elementHandle();
          const requestStarted = page.waitForRequest(workspaceUrl);
          const read = page.waitForResponse(workspaceUrl);
          try {
            await page
              .locator('[data-og7="simulation-refresh"]')
              .evaluate((el: HTMLButtonElement) => el.click());
            await requestStarted;
            await page.evaluate(
              () =>
                new Promise<void>((resolve) =>
                  requestAnimationFrame(() =>
                    requestAnimationFrame(() => resolve())
                  )
                )
            );
            await expect(shortcut).toBeEnabled();
            await expect(shortcut).toBeFocused();
            expect(await originalHint?.isVisible()).toBe(true);
          } finally {
            release();
          }
          await read;
          expect(mediaPlans).toBe(plansBefore);
          approved = true;
          await page.locator('[data-og7="simulation-refresh"]').click();
          await expect(button).toBeEnabled();
          expect(commands).toBe(0);
          return;
        }
        if (scenario === 'inline-reader') {
          await expect(button).toBeDisabled();
          expect(commands).toBe(0);
          return;
        }
        await expect(button).toBeEnabled();
        await button.focus();
        await page.keyboard.press('Enter');
        if (scenario === 'inline-review' || scenario === 'inline-active') {
          const processing = lab.locator(
            '[data-og7="simulation-review-status"]'
          );
          await expect(processing).toBeVisible();
          await expect(processing).toHaveText(
            locale === 'en' ? 'Processing…' : 'En traitement…'
          );
          await expect(button).toBeDisabled();
          await expect(review).toHaveAttribute('aria-busy', 'true');
          releaseReview?.();
          await expect(processing).toHaveText(
            locale === 'en' ? 'Complete' : 'Terminée'
          );
        }
        if (scenario === 'inline-failed') {
          await expect(review.getByRole('alert')).toContainText(
            'le dossier a changé'
          );
          await expect(button).toBeDisabled();
          expect(commands).toBe(1);
          expect(reviewApproved).toBe(false);
          return;
        }
        if (scenario === 'inline-lost') {
          await expect(review.getByRole('alert')).toBeVisible();
          await expect(button).toBeDisabled();
          await review
            .locator('[data-og7="sandbox-inline-review-refresh"]')
            .click();
          await expect(review.getByRole('alert')).toBeVisible();
        } else await expect(review).toHaveCount(0);
        expect(commands).toBe(1);
        expect(approvalRequest).toMatchObject({
          action: 'sponsor.approve',
          targetId: engineSponsorId
        });
        await expect(
          page.locator('[data-og7="moderation-decision"]')
        ).toHaveCount(0);
        expect(
          writes.filter(
            (url) => url.includes('/publication') || url.includes('/automation')
          )
        ).toEqual([]);
        return;
      }
      if (scenario === 'media-carousel') {
        const carousel = lab.locator('[data-og7="sandbox-media-carousel"]');
        const track = carousel.locator('[data-og7="media-carousel-track"]');
        await expect(track.locator('li')).toHaveCount(12);
        await track.scrollIntoViewIfNeeded();
        await expect(
          carousel.locator('[data-og7="media-carousel-previous"]')
        ).toBeDisabled();
        await expect(
          carousel.getByRole('img', {
            name:
              locale === 'en'
                ? 'The private preview is unavailable.'
                : 'L’aperçu privé est indisponible.'
          })
        ).toBeVisible();
        await carousel.locator('[data-og7="media-carousel-next"]').click();
        await expect
          .poll(() => track.evaluate((el) => el.scrollLeft))
          .toBeGreaterThan(0);
        await expect
          .poll(() =>
            track
              .locator('img')
              .evaluateAll((images) =>
                images.some(
                  (image) =>
                    image instanceof HTMLImageElement && image.naturalWidth > 0
                )
              )
          )
          .toBe(true);
        await track.focus();
        await page.keyboard.press('ArrowRight');
        await expect
          .poll(() => track.evaluate((el) => el.scrollLeft))
          .toBeGreaterThan(8);
        await expect(track).toBeFocused();
        expect(
          await lab.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
        ).toBe(true);
        expect(
          (
            await new AxeBuilder({ page })
              .include('[data-og7="simulation-media-step"]')
              .analyze()
          ).violations
        ).toEqual([]);
        expect(commands).toBe(0);
        await page.screenshot({
          path: info.outputPath(
            'media-carousel-' + locale + '-' + width + '.png'
          ),
          fullPage: true
        });
        return;
      }
      if (scenario === 'media-empty' || scenario === 'media-approved') {
        const mediaStep = lab.locator('[data-og7="simulation-media-step"]');
        await expect(
          mediaStep.locator('[data-og7="simulation-media-status"]')
        ).toHaveText('OK');
        await expect(
          mediaStep.locator('[data-og7="sandbox-media-approve-all"]')
        ).toHaveCount(0);
        await expect(
          mediaStep.locator('[data-og7="sandbox-media-carousel"]')
        ).toHaveCount(scenario === 'media-empty' ? 0 : 1);
        if (scenario === 'media-empty') {
          mediaEmpty = false;
          await page.locator('[data-og7="simulation-refresh"]').click();
          await expect(
            mediaStep.locator('[data-og7="sandbox-media-approve-all"]')
          ).toBeVisible();
          await expect(
            mediaStep.locator('[data-og7="simulation-media-status"]')
          ).not.toHaveText('OK');
        }
        return;
      }
      if (rightsBlocked || scenario === 'media-runtime-down')
        await expect.poll(() => runtimeReads).toBeGreaterThan(0);
      if (rightsBlocked) {
        await lab.locator('[data-og7="sandbox-media-approve-all"]').click();
        const blocked = page.locator('[data-og7="media-approve-all-blocked"]');
        await expect(blocked).toBeVisible();
        await expect(blocked.locator('li')).toHaveCount(3);
        await expect(blocked).toContainText('logo.png');
        await expect(
          page.locator('[data-og7="media-approve-all-question"]')
        ).toHaveCount(0);
        await expect(
          page.locator('[data-og7="media-approve-all-confirm"]')
        ).toHaveCount(0);
        await expect(
          blocked.locator('[data-og7="media-approve-all-open-library"]')
        ).toHaveAttribute(
          'href',
          '/admin/fundraiser/sponsors?sponsorshipId=' +
            engineSponsorId +
            '&tab=media'
        );
        expect(mediaPlans).toBe(1);
        expect(commands).toBe(0);
        expect(
          writes.filter((url) => url.endsWith('/approve-all/execute'))
        ).toEqual([]);
        return;
      }
      if (scenario === 'media' || scenario === 'media-runtime-down') {
        let executions = 0;
        await page.route(
          '**/api/admin/sponsorships/media/approve-all/execute',
          async (route) => {
            executions++;
            await expect(
              page.locator('[data-og7="media-approve-all-panel"]')
            ).not.toBeVisible();
            const input = route.request().postDataJSON();
            expect(input.planId).toBe(planId);
            expect(input.confirmation).toBe(planId);
            expect(input.humanReviewed).toBe(true);
            approved = true;
            await route.fulfill({
              json: {
                kind: 'approve_all',
                requestId: input.requestId,
                planId,
                contributionId: engineSponsorId,
                status: 'completed',
                items: candidates.map(({ asset }) => ({
                  id: asset.id,
                  originalFilename: asset.originalFilename,
                  version: 'media-v2',
                  result: 'approved',
                  reasons: []
                })),
                summary: {
                  total: 3,
                  approved: 3,
                  alreadyApproved: 0,
                  blocked: 0,
                  notProcessable: 0,
                  failed: 0,
                  pending: 0
                }
              }
            });
          }
        );
        const shortcut = lab.locator('[data-og7="sandbox-media-approve-all"]');
        await expect(shortcut).toBeEnabled();
        mediaRevision = 'media-after-fixture';
        await shortcut.focus();
        await page.keyboard.press('Enter');
        await expect(
          page.locator('[data-og7="media-approve-all-confirm"]')
        ).toHaveCount(0);
        await expect(
          page.locator('[data-og7="media-approve-all-receipt"]:visible')
        ).toBeVisible();
        await expect(
          page.locator('[data-og7="media-approve-all-panel"]')
        ).not.toBeVisible();
        expect(executions).toBe(1);
        await expect(shortcut).toHaveCount(0);
        await expect(
          lab.locator('[data-og7="simulation-media-status"]')
        ).toContainText('OK');
        return;
      }
      const full = lab.locator('[data-og7="sandbox-full-flow"]');
      const scenarios = full.locator('[data-og7="sandbox-scenarios-toggle"]');
      await expect(scenarios).toHaveText(
        locale === 'en' ? 'Test scenarios' : 'Scénarios de test'
      );
      await expect(
        lab.locator('[data-og7="simulation-scenario-evidence"]')
      ).toHaveCount(0);
      const brief = full.locator('[data-og7="sandbox-scenario"]');
      const consent = brief.locator('[data-og7="sandbox-flow-accept"]');
      const start = brief.locator('[data-og7="sandbox-flow-start"]');
      await expect(consent).toBeVisible();
      await expect(consent).not.toBeChecked();
      await expect(start).toBeDisabled();
      await expect(brief).toContainText(amountMinor / 100 + ' CAD');
      await expect(brief).toContainText('Facebook');
      await expect(brief).toContainText('LinkedIn');
      await expect(consent).toHaveAccessibleDescription(
        locale === 'en'
          ? /Approve and schedule.*authorizes simulated deliveries/
          : /Approuver et programmer.*autorise les diffusions simulées/
      );
      expect(
        await brief.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
      ).toBe(true);
      expect(commands).toBe(0);
      if (cohere) {
        await expect(consent).toHaveAccessibleName(/Cohere/);
        await expect(consent).toHaveAccessibleDescription(
          locale === 'en' ? /may incur charges/ : /peuvent être facturés/
        );
        await expect(
          brief.locator('[data-og7="sandbox-flow-notice"]')
        ).toBeVisible();
        await brief.screenshot({
          path: info.outputPath('scenario-cohere.png')
        });
        await consent.check();
        await expect(start).toBeEnabled();
        approved = true;
        const provenance = {
          provider: 'cohere',
          model: 'synthetic',
          simulated: false
        };
        await page.route(
          '**/api/admin/sponsorships/publication-workshop?*',
          (route) =>
            route.fulfill({
              json: {
                contributionId: engineSponsorId,
                enabled: true,
                canPrepare: false,
                canAdopt: scenario === 'adoption',
                sourceVersion: 1,
                history: [],
                proposal: {
                  ...workshopProposal(true),
                  adoptedAt:
                    scenario === 'adoption' ? null : '2026-01-01T00:00:00Z',
                  provenance
                },
                calendarAi: {
                  available: true,
                  partial: false,
                  jobs: [
                    {
                      ...provenance,
                      id: engineDeliveryId,
                      contributionId: engineSponsorId,
                      state: 'review_ready',
                      requiresConfirmation: true,
                      planDigest: 'c'.repeat(64),
                      slots: ['facebook', 'linkedin'].map((channel, index) => ({
                        id: 'option-' + channel,
                        obligationId: [engineSponsorId, engineDeliveryId][
                          index
                        ],
                        feedId: 'openg7:' + channel,
                        publicationFormat: 'individual_text',
                        startsAt: '2030-06-04T14:00:00.000Z',
                        timezone: 'America/Toronto',
                        reason: 'Synthetic Cohere response',
                        canReplan: true
                      }))
                    }
                  ]
                }
              }
            })
        );
        await page.locator('[data-og7="simulation-refresh"]').click();
        await expect(brief).toContainText(
          locale === 'en'
            ? 'Time slots already proposed'
            : 'Créneaux déjà proposés'
        );
        await expect(brief).toContainText(
          locale === 'en'
            ? 'without calling Cohere again'
            : 'sans relancer Cohere'
        );
        await expect(consent).not.toBeChecked();
        await expect(start).toBeDisabled();
        await expect(consent).not.toHaveAccessibleName(/Cohere/);
        await expect(start).toHaveAccessibleName(
          locale === 'en' ? 'Continue simulation' : 'Continuer la simulation'
        );
      } else {
        await expect(brief).not.toContainText('Cohere');
        await expect(consent).toHaveAccessibleDescription(
          locale === 'en' ? /are simulated/ : /sont simulés/
        );
      }
      await consent.press('Space');
      await expect(start).toBeEnabled();
      if (cohere || scenario === 'observe') {
        await brief.screenshot({ path: info.outputPath('scenario-ready.png') });
        expect(
          (
            await new AxeBuilder({ page })
              .include('[data-og7="sandbox-scenario"]')
              .analyze()
          ).violations
        ).toEqual([]);
      }
      await start.focus();
      await page.keyboard.press('Enter');
      const status = full.locator('[data-og7="sandbox-flow-state"]');
      const guide = full.locator('[data-og7="sandbox-guide"]');
      const openDecision = guide.locator('[data-og7="sandbox-guide-open"]');
      if (reviewDelivery) {
        await expect(status).toHaveAttribute('data-state', 'authorization');
        await expect(
          guide.locator('[data-og7="sandbox-flow-steps"] li').nth(5)
        ).toContainText(
          locale === 'en' ? 'Delivery authorization' : 'Autorisation des envois'
        );
        const button = page.locator('[data-og7="sandbox-delivery-review"]');
        const preview = page.locator('[data-og7="sandbox-delivery-preview"]');
        await expect(button).toBeVisible();
        await expect(preview).toBeHidden();
        const action = page.locator(
          '[data-og7="simulation-footer"] [data-og7="sandbox-footer-authorization"]'
        );
        await expect(action).toBeInViewport();
        const top = (await action.boundingBox())!.y;
        await expect(action).toHaveAccessibleName(
          locale === 'en' ? 'Delivery authorization' : 'Autorisation des envois'
        );
        await action.press('Enter');
        await expect(preview).toBeVisible();
        await expect(action).toBeInViewport();
        expect((await action.boundingBox())!.y).toBeCloseTo(top, 0);
        await expect(preview).toContainText('Final preview');
        const retry = preview.locator('[data-og7="sandbox-decision-refresh"]');
        if (locale === 'en') {
          await expect(retry).toBeVisible();
          await retry.press('Enter');
        }
        await expect(retry).toBeHidden();
        await expect(
          page.locator('[data-og7="sandbox-delivery-approve"]')
        ).toBeVisible();
        await button.press('Enter');
        await expect(preview).toBeHidden();
        await expect(status).toHaveAttribute('data-state', 'authorization');
        return;
      }
      if (mixed) {
        const scheduling = guide
          .locator('[data-og7="sandbox-flow-steps"] li')
          .nth(5);
        await expect(scheduling).toContainText(
          'En attente de l’heure de publication'
        );
        await expect(scheduling).toHaveAttribute('aria-current', 'step');
        awaitingSlot = false;
        await page.evaluate(() =>
          document.dispatchEvent(new Event('visibilitychange'))
        );
        await expect(status).toHaveAttribute('data-state', 'sending');
        const steps = guide.locator('[data-og7="sandbox-flow-steps"] li');
        const timers = guide.locator('[data-og7="sandbox-delivery-time"]');
        const running = () =>
          timers.evaluateAll((elements) =>
            elements.map((el) =>
              el
                .getAnimations({ subtree: true })
                .some((animation) => animation.playState === 'running')
            )
          );
        await expect(steps.nth(6)).toHaveAttribute('aria-current', 'step');
        await expect(steps).toHaveCount(8);
        await expect(steps.nth(7)).toContainText(
          'Preuve de la présentation Web'
        );
        await expect(timers).toHaveCount(1);
        await expect(timers.first()).toHaveAttribute('aria-hidden', 'true');
        await expect.poll(running).toEqual([true]);
        expect(
          await guide.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
        ).toBe(true);
        await guide.locator('[data-og7="sandbox-flow-steps"]').screenshot({
          path: info.outputPath('delivery-time.png')
        });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await expect.poll(running).toEqual([false]);
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        if (width === 1440) {
          const publications = options.snapshot.publications;
          const now = new Date().toISOString();
          const draft = publications.deliveries[0];
          const job = {
            ...draft,
            id: 'simulation',
            publicationFormat: 'individual_text' as const,
            status: 'approved' as const
          };
          const observe = (
            status: 'approved' | 'publishing',
            enabled = true
          ) => {
            options.snapshot = {
              ...options.snapshot,
              observedAt: now,
              publications: {
                ...publications,
                workerEnabled: enabled,
                workerActivity: {
                  available: true,
                  lastSeenAt: now,
                  lastCycleStartedAt: now,
                  lastCycleCompletedAt: now,
                  lastPausedAt: null,
                  lastErrorAt: null,
                  lastErrorCode: null
                },
                feeds: publications.feeds.map((feed) => ({
                  ...feed,
                  paused: false,
                  connection: 'ready' as const
                })),
                preparation: {
                  individual: 0,
                  collective: 2,
                  waitingForGroup: 2
                },
                deliveries: [
                  { ...job, id: 'other', status: 'draft' },
                  { ...job, status }
                ]
              }
            };
          };
          observe('approved');
          const before = writes.length;
          await page.locator('[data-og7="sandbox-follow-dispatch"]').click();
          await expect(lab).toBeHidden();
          const individual = page.locator('[data-og7="engine-publications"]');
          const motor = individual.locator('openg7-engine-motor');
          await expect(individual).toBeFocused();
          await expect(individual).toContainText('Envoi programmé');
          await expect(motor).toHaveAttribute('data-state', 'verified');
          await expect(
            page.locator('[data-og7="engine-groups"] openg7-engine-motor')
          ).toHaveAttribute('data-state', 'attention');
          observe('publishing');
          // No click or visibility event should be needed for a new worker cycle.
          await expect(motor).toHaveAttribute('data-state', 'running', {
            timeout: 15000
          });
          observe('approved', false);
          await page.evaluate(() =>
            document.dispatchEvent(new Event('visibilitychange'))
          );
          await expect(motor).toHaveAttribute('data-state', 'off');
          expect(writes).toHaveLength(before);
          expect(commands).toBe(0);
          return;
        }
        individualPublished = true;
        await page.evaluate(() =>
          document.dispatchEvent(new Event('visibilitychange'))
        );
        await expect(status).toHaveAttribute('data-state', 'grouping');
        await expect(steps.nth(7)).toHaveAttribute('aria-current', 'step');
        await expect(timers).toHaveCount(0);
        await expect(steps.nth(4)).toHaveAttribute('data-state', 'complete');
        await expect(steps.nth(5)).toHaveAttribute('data-state', 'complete');
        await expect(steps.nth(6)).toHaveAttribute('data-state', 'complete');
        await expect(steps.nth(7)).toHaveAttribute('data-state', 'pending');
        await expect(
          lab.locator('[data-og7="simulation-receipts-individual"]')
        ).toContainText('1 / 1');
        await expect(
          lab.locator('[data-og7="simulation-receipts-collective"]')
        ).toContainText('0 / 2');
        await expect(
          lab.locator('[data-og7="chain-individual-count"]')
        ).toContainText('1 / 1');
        await expect(
          lab.locator('[data-og7="chain-collective-count"]')
        ).toContainText('0 / 2');
        await expect(
          lab.locator('[data-og7="simulation-scenario-evidence"]')
        ).toContainText('1 / 3');
        const report = lab.locator('[data-og7="sandbox-order-report"]');
        await expect(report).toContainText('0 % de prestations livrées');
        await report.locator('summary').click();
        await expect(report.locator('li')).toHaveCount(4);
        await expect(report.locator('li').first()).toContainText(
          'mock-individual'
        );
        await expect(
          report.locator('li').filter({ hasText: 'En attente de regroupement' })
        ).toHaveCount(2);
        expect(
          await report.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
        ).toBe(true);
        await report.screenshot({ path: info.outputPath('mixed-report.png') });
        await lab.locator('[data-og7="chain-filter-individual"]').click();
        await expect(
          lab.locator('[data-og7="sandbox-publication-shortcut"]')
        ).toHaveCount(1);
        await guide.locator('[data-og7="sandbox-guide-service"]').click();
        await expect(
          lab.locator('[data-og7="sandbox-publication-shortcut"]').nth(1)
        ).toBeFocused();
        await guide.locator('[data-og7="sandbox-flow-pause"]').click();
        await expect(status).toHaveAttribute('data-state', 'paused');
        await expect(timers).toHaveCount(0);
        expect(commands).toBe(0);
        return;
      }
      if (scenario === 'adoption') {
        await expect(status).toHaveAttribute('data-state', 'adoption');
        await expect(status.getByRole('heading')).toHaveText(
          locale === 'en' ? 'Texts ready for review' : 'Textes à valider'
        );
        const summary = guide.locator('[data-og7="sandbox-flow-summary"]');
        const toggle = summary.locator('summary');
        await expect(summary).not.toHaveAttribute('open');
        await expect(toggle).toContainText('3 / 7');
        await expect(guide.getByRole('progressbar')).toHaveAttribute(
          'aria-valuenow',
          '42'
        );
        await expect(
          guide.locator('[data-og7="sandbox-flow-pause"]')
        ).toHaveAccessibleDescription(
          locale === 'en' ? /remain scheduled/ : /restent programmés/
        );
        expect(
          await guide.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
        ).toBe(true);
        await guide.screenshot({ path: info.outputPath('guide-adoption.png') });
        await toggle.press('Enter');
        await expect(summary.locator('li[aria-current="step"]')).toHaveCount(1);
        await expect(summary.locator('li[data-state="complete"]')).toHaveCount(
          3
        );
        await expect(summary.locator('li').nth(3)).toHaveAttribute(
          'aria-current',
          'step'
        );
        await summary.screenshot({ path: info.outputPath('guide-steps.png') });
        expect(
          (
            await new AxeBuilder({ page })
              .include('[data-og7="sandbox-guide"]')
              .analyze()
          ).violations
        ).toEqual([]);
        await toggle.press('Space');
        await expect(summary).not.toHaveAttribute('open');
        const help = lab.locator('[data-og7="simulation-help"]');
        await help.locator('summary').press('Enter');
        await expect(help.locator('p').first()).toBeVisible();
        await help.locator('summary').press('Space');
        await expect(help).not.toHaveAttribute('open');
        const before = page.url();
        await openDecision.press('Enter');
        await expect(
          lab.locator('[data-og7="sandbox-decision"]')
        ).toBeFocused();
        await expect(page).toHaveURL(before);
        expect(commands).toBe(0);
        expect(
          writes.filter(
            (url) =>
              url.includes('publication-workshop') || url.includes('calendar')
          )
        ).toEqual([]);
        return;
      }
      if (cohere) {
        await expect(status).toHaveAttribute('data-state', 'calendar');
        const panel = lab.locator('[data-og7="sandbox-decision"]');
        await expect(
          panel.locator('[data-og7="calendar-confirm"]')
        ).toHaveCount(2);
        const replan = panel.locator('[data-og7="calendar-replan"]');
        await expect(replan).toHaveCount(2);
        await replan.first().press('Enter');
        await expect(page.locator('[data-og7="confirm-action"]')).toBeVisible();
        await expect(page.locator('openg7-admin-confirmation')).toContainText(
          locale === 'en'
            ? 'new call to Cohere may incur charges'
            : 'nouvel appel à Cohere peut être facturé'
        );
        expect(
          writes.filter(
            (url) =>
              url.includes('publication-workshop') || url.includes('calendar')
          )
        ).toEqual([]);
        expect(commands).toBe(0);
        await page.keyboard.press('Escape');
        const all = panel.locator('[data-og7="calendar-confirm-all"]');
        await all.click();
        const accept = page.locator('[data-og7="confirm-action"]');
        await expect(accept).toHaveText(
          locale === 'en' ? 'Approve and schedule' : 'Approuver et programmer'
        );
        await page.keyboard.press('Escape');
        await expect(all).toBeFocused();
        const submissions: unknown[] = [];
        await page.route(
          '**/publication-workshop/calendar/confirm',
          (route) => {
            submissions.push(route.request().postDataJSON());
            return route.fulfill({
              status: 409,
              json: { code: 'CALENDAR_PLAN_CHANGED' }
            });
          }
        );
        await all.press('Enter');
        await accept.click();
        await expect.poll(() => submissions.length).toBe(1);
        expect(submissions[0]).toMatchObject({
          contributionId: engineSponsorId,
          jobId: engineDeliveryId,
          confirmed: true,
          authorizeSandboxDispatch: true
        });
        return;
      }
      await expect(status).toHaveAttribute('data-state', 'review');
      await expect(status).toBeFocused();
      await expect(
        lab.locator('[data-og7="simulation-scenario-evidence"]')
      ).toContainText('0 / 2');
      await expect(brief).toBeHidden();
      await expect(status).toBeVisible();
      await expect(
        full.locator('[data-og7="sandbox-flow-pause"]')
      ).toBeVisible();
      await expect(
        full.locator('[data-og7="sandbox-flow-steps"] li')
      ).toHaveCount(7);
      await expect(
        page.locator(
          '[data-og7="simulation-footer"] [data-og7="sandbox-flow-human-action"]'
        )
      ).toHaveAttribute('type', 'button');
      await expect(
        page.locator(
          '[data-og7="simulation-footer"] [data-og7="sandbox-flow-human-action"]'
        )
      ).not.toHaveAttribute('href');
      const decision = lab.locator('[data-og7="sandbox-decision"]');
      await expect(decision).toHaveAttribute('data-stage', 'review');
      await expect(
        decision.locator('[data-og7="sandbox-review-media"] img')
      ).toHaveCount(3);
      if (scenario === 'blocked') {
        await expect(
          decision.locator('[data-og7="sandbox-source-review"]')
        ).toBeDisabled();
        expect(commands).toBe(0);
        expect(
          writes.filter(
            (write) =>
              !write.endsWith('/api/admin/sponsorships/media/approve-all/plan')
          )
        ).toEqual([]);
        return;
      }
      await expect(
        decision.locator('[data-og7="sandbox-source-review"]')
      ).toBeEnabled();
      await decision.locator('[data-og7="sandbox-decision-refresh"]').click();
      await expect(
        decision.locator('[data-og7="sandbox-source-review"]')
      ).toBeEnabled();
      if (scenario === 'approve' || scenario === 'lost') {
        await decision.locator('[data-og7="sandbox-source-review"]').click();
        await completeModeration(page);
        await expect.poll(() => commands).toBe(1);
        if (scenario === 'lost') {
          await expect(decision.locator('[role="alert"]')).toBeVisible();
          await expect(
            decision.locator('[data-og7="sandbox-source-review"]')
          ).toHaveCount(0);
          allowReceipt = true;
          await decision
            .locator('[data-og7="sandbox-decision-refresh"]')
            .click();
        }
        await expect.poll(() => approved).toBe(true);
        await expect(status).not.toHaveAttribute('data-state', 'review');
        expect(commands).toBe(1);
        await expect(
          lab.locator('[data-og7="simulation-media-step"]')
        ).toHaveAttribute('data-state', 'complete');
        expect(
          await page.evaluate(
            (id) =>
              sessionStorage.getItem(
                'og7-sandbox-review:synthetic-owner:' + id
              ),
            engineSponsorId
          )
        ).toBeNull();
        return;
      }
      const simulationUrl = page.url();
      await page.locator('[data-og7="sandbox-flow-human-action"]').click();
      await expect(decision).toBeFocused();
      await expect(page).toHaveURL(simulationUrl);
      await expect(
        full.locator('[data-og7="sandbox-flow-summary"]')
      ).not.toHaveAttribute('open');
      await expect(lab.locator('[data-og7="sandbox-fixture"]')).toHaveCount(0);
      await decision.screenshot({
        path: info.outputPath(`inline-decision-${locale}-${width}.png`)
      });
      expect(
        writes.filter(
          (write) =>
            !write.endsWith('/api/admin/sponsorships/media/approve-all/plan')
        )
      ).toEqual([]);
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-og7="sandbox-full-flow"]')
            .include('[data-og7="sandbox-decision"]')
            .analyze()
        ).violations
      ).toEqual([]);
      await full.screenshot({
        path: info.outputPath(`guided-flow-${locale}-${width}.png`)
      });
      // Hold a background read to prove the user can stop an in-flight guide
      // even when the independent payment-journey read has failed.
      holdCapability = true;
      try {
        await expect.poll(() => capabilityHeld, { timeout: 10000 }).toBe(true);
        failJourney = true;
        await page.locator('[data-og7="simulation-refresh"]').click();
        await expect(
          lab.locator('[data-og7="simulation-tracking-error"]')
        ).toBeVisible();
        await expect(status).toHaveAttribute('data-state', 'unavailable');
        await expect(openDecision).toHaveCount(0);
        await expect(guide.getByRole('progressbar')).toHaveCount(0);
        await expect(
          full.locator('[data-og7="sandbox-flow-steps"]')
        ).toHaveCount(0);
        await expect(lab.locator('progress')).toHaveCount(0);
        await expect(
          lab.locator('[data-og7="simulation-scenario-evidence"]')
        ).toHaveCount(0);
        await expect(
          page.locator('[data-og7="sandbox-flow-human-action"]')
        ).toHaveCount(0);
        const pause = full.locator('[data-og7="sandbox-flow-pause"]');
        await expect(pause).toBeVisible();
        await pause.focus();
        await page.keyboard.press('Enter');
        await expect(status).toHaveAttribute('data-state', 'paused');
        await expect(status).toBeFocused();
        await expect(
          full.locator('[data-og7="sandbox-flow-start"]')
        ).toBeVisible();
        await expect(
          full.locator('[data-og7="sandbox-flow-start"]')
        ).toBeDisabled();
        await expect(
          full.locator('[data-og7="sandbox-flow-accept"]')
        ).toBeDisabled();
      } finally {
        releaseCapability?.();
      }
      failJourney = false;
      await page.locator('[data-og7="simulation-refresh"]').click();
      await expect(
        lab.locator('[data-og7="simulation-tracking-error"]')
      ).toHaveCount(0);
      await expect(status).toHaveAttribute('data-state', 'paused');
      expect(
        writes.filter(
          (write) =>
            !write.endsWith('/api/admin/sponsorships/media/approve-all/plan')
        )
      ).toEqual([]);
      const retained = await page.evaluate(() =>
        sessionStorage.getItem('og7-sandbox-full-flow:v1')
      );
      expect(retained).toContain(engineSponsorId);
      expect(retained).not.toMatch(/sessionToken|contactEmail|publicSummary/);
    });
  }

for (const locale of ['fr-CA', 'en']) {
  for (const width of [390, 1440]) {
    test(`Simulation turbine explains isolation and restores focus in ${locale} at ${width}`, async ({
      page
    }, info) => {
      const { writes } = await engineRoomFixture(page);
      await page.addInitScript(
        (language) => localStorage.setItem('openg7.language', language),
        locale
      );
      await page.route('**/openg7-sandbox.json', (route) =>
        route.fulfill({ status: 404, json: {} })
      );
      await page.setViewportSize({ width, height: 1000 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(
        path + '?engine=preflight&sponsorshipId=' + engineSponsorId
      );
      const opener = page.locator('[data-og7="engine-simulation"]');
      await opener.focus();
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog', {
        name: 'Turbine / Simulation',
        exact: true
      });
      await expect(dialog).toBeVisible();
      await expect(
        dialog.locator('[data-og7="simulation-unavailable"]')
      ).toBeVisible();
      await expect(dialog.locator('code').first()).toHaveText(
        'yarn sandbox:admin'
      );
      await expect(
        dialog.locator('[data-og7="sandbox-payment-create"]')
      ).toHaveCount(0);
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-og7="simulation-lab"]')
            .analyze()
        ).violations
      ).toEqual([]);
      expect(
        await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
      ).toBe(true);
      await page.screenshot({
        path: info.outputPath(`simulation-${locale}-${width}.png`)
      });
      await page.keyboard.press('Escape');
      await expect(dialog).not.toBeVisible();
      await expect(opener).toBeFocused();
      const bounds = await opener.boundingBox();
      const motor = await opener
        .locator('openg7-engine-motor svg')
        .boundingBox();
      expect(bounds).not.toBeNull();
      expect(motor).not.toBeNull();
      expect(motor!.y + motor!.height).toBeLessThanOrEqual(
        bounds!.y + bounds!.height + 1
      );
      await page.locator('[data-og7="engine-scene"]').screenshot({
        path: info.outputPath(`simulation-room-${locale}-${width}.png`)
      });
      expect(new URL(page.url()).searchParams.get('engine')).toBe('preflight');
      expect(writes).toEqual([]);
    });

    test(`Simulation opens the selected contribution dossier and returns without the Guide in ${locale} at ${width}`, async ({
      page
    }, info) => {
      const { writes } = await engineRoomFixture(page);
      const payment = await sandboxPaymentFixtures(page);
      await page.addInitScript((language) => {
        localStorage.setItem('openg7.language', language);
      }, locale);
      await page.route('**/openg7-sandbox.json', (route) =>
        route.fulfill({
          json: {
            version: 1,
            enabled: true,
            stripeBasePath: '/__sandbox/stripe'
          }
        })
      );
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(path);
      await page.locator('[data-og7="engine-simulation"]').click();
      const lab = page.locator('[data-og7="simulation-lab"]');
      const launch = page.locator('[data-og7="simulation-launch-panel"]');
      await launch.locator('[data-og7="sandbox-payment-accept"]').check();
      await launch.locator('[data-og7="sandbox-payment-create"]').click();
      await expect(
        lab.locator('[data-og7="sandbox-payment-state"]')
      ).toHaveAttribute('data-state', 'confirmed');
      const id = payment.attempts[0]!.contributionId;
      const writesBeforeNavigation = [...writes];
      await page.locator('[data-og7="simulation-open-dossier"]').click();
      await expect(page).toHaveURL(
        new RegExp(`/contributions\\?contributionId=${id}#contribution-detail$`)
      );
      const detail = page.locator('[data-og7="contribution-detail"]');
      await expect(detail).toBeVisible();
      await expect(detail).toBeFocused();
      await expect(detail).toBeInViewport();
      await expect(detail).toContainText('SIM-VIRTUAL-1');
      await expect(detail).toContainText('25');
      await expect(detail).toContainText('paid');
      await expect(
        detail.locator('[data-og7="simulation-dossier-banner"]')
      ).toContainText(locale === 'en' ? 'Synthetic data' : 'Données fictives');
      await expect(
        page.locator('[data-og7="admin-guidance-panel"]')
      ).not.toBeVisible();
      await expect(
        page.getByRole('dialog', { name: 'Turbine / Simulation', exact: true })
      ).not.toBeVisible();
      await page.screenshot({
        path: info.outputPath('simulation-selected-dossier.png')
      });
      await detail.locator('[data-og7="simulation-return"]').click();
      await expect(page).toHaveURL(/\/engine-room\?simulation=1$/);
      await expect(lab).toBeVisible();
      await expect(
        lab.locator('[data-og7="sandbox-payment-state"]')
      ).toHaveAttribute('data-contribution-id', id);
      await expect(lab).toContainText('SIM-VIRTUAL-1');
      expect(payment.attempts).toHaveLength(1);
      expect(payment.providerCalls).toHaveLength(1);
      expect(writes).toEqual(writesBeforeNavigation);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth
        )
      ).toBe(true);
    });

    test(`Simulation turbine reconciles a retained order without recreating or replaying it in ${locale} at ${width}`, async ({
      page
    }, info) => {
      const { writes } = await engineRoomFixture(page);
      await page.route('**/api/admin/sandbox-events', (route) =>
        route.fulfill({ status: 503 })
      );
      await page.addInitScript(() => {
        const original = window.fetch;
        // Session changes can replace the stream before the retained order is opened.
        let disconnected = false;
        window.fetch = async (input, options) => {
          if (
            !disconnected &&
            String(input).endsWith('/admin/sandbox-events')
          ) {
            const stream = new ReadableStream({
              start(controller) {
                const emit = (value: string) =>
                  controller.enqueue(
                    new TextEncoder().encode('data: ' + value + '\n\n')
                  );
                const change = () => emit('changed');
                const disconnect = () => {
                  disconnected = true;
                  closeStream();
                };
                const closeStream = () => {
                  window.removeEventListener('fixture-change', change);
                  window.removeEventListener('fixture-disconnect', disconnect);
                  options?.signal?.removeEventListener('abort', closeStream);
                  controller.close();
                };
                window.addEventListener('fixture-change', change);
                window.addEventListener('fixture-disconnect', disconnect);
                options?.signal?.addEventListener('abort', closeStream, {
                  once: true
                });
                emit('ready');
              }
            });
            return new Response(stream, {
              headers: { 'Content-Type': 'text/event-stream' }
            });
          }
          return original(input, options);
        };
      });
      const checkoutId = 'cs_test_simulation_retained';
      await page.addInitScript(
        ({ language, checkoutId }) => {
          localStorage.setItem('openg7.language', language);
          sessionStorage.setItem(
            'og7-admin-sandbox-checkout:v1',
            JSON.stringify({
              checkoutId,
              kind: 'sponsorship_interest',
              amountMinor: 1500,
              publicConsent: true
            })
          );
        },
        { language: locale, checkoutId }
      );
      await page.route('**/openg7-sandbox.json', (route) =>
        route.fulfill({
          json: {
            version: 1,
            enabled: true,
            stripeBasePath: '/__sandbox/stripe',
            preflight: width === 1440
          }
        })
      );
      await page.route('**/api/admin/contributions*', (route) =>
        route.fulfill({
          json: {
            contributions: [
              {
                id: engineSponsorId,
                stripe_session_id: checkoutId,
                currency: 'CAD',
                payment_status: 'paid'
              }
            ]
          }
        })
      );
      let completed = 1;
      let failJourney = false;
      let publicationReason = 'publication_scheduled';
      let publicationState = 'pending';
      let responsibility = 'platform';
      let humanNext = true;
      await page.route('**/api/admin/payment-journey*', (route) =>
        route.fulfill({
          status: failJourney ? 503 : 200,
          json: {
            status: 'ok',
            generatedAt: new Date().toISOString(),
            journey: {
              contributionId: engineSponsorId,
              reference: 'SYNTHETIC-SIM1',
              contributionType: 'sponsorship_interest',
              amountMinor: 1500,
              currency: 'CAD',
              paymentStatus: 'paid',
              state: humanNext ? 'action_required' : 'waiting',
              completed,
              total: 3,
              steps: [
                {
                  id: 'payment',
                  state: 'complete',
                  reason: 'payment_confirmed',
                  adminUrl: '/admin/fundraiser/contributions'
                },
                {
                  id: 'identity',
                  state: completed === 2 ? 'complete' : 'pending',
                  reason:
                    completed === 2 ? 'identity_complete' : 'identity_missing',
                  adminUrl: '/admin/fundraiser/sponsors'
                },
                {
                  id: 'publication',
                  state: publicationState,
                  reason: publicationReason,
                  responsibility,
                  adminUrl: '/admin/fundraiser/publications/automation'
                }
              ],
              next: humanNext
                ? {
                    reason: 'identity_missing',
                    adminUrl: '/admin/fundraiser/sponsors'
                  }
                : null
            }
          }
        })
      );
      const providerCalls: string[] = [];
      page.on('request', (request) => {
        if (
          request.url().includes('/__sandbox/stripe/') &&
          request.method() === 'POST'
        )
          providerCalls.push(request.url());
      });
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(path);
      await page.locator('[data-og7="engine-simulation"]').click();
      const lab = page.locator('[data-og7="simulation-lab"]');
      await expect(
        lab.locator('[data-og7="simulation-resource-option"]').first()
      ).toBeDisabled();
      await expect(
        lab.locator('[data-og7="simulation-random"]')
      ).toBeDisabled();
      const create = page.locator(
        '[data-og7="simulation-launch-panel"] [data-og7="sandbox-payment-create"]'
      );
      await expect(create).toBeDisabled();
      await page
        .locator(
          '[data-og7="simulation-launch-panel"] [data-og7="sandbox-payment-accept"]'
        )
        .check();
      await create.click();
      await expect(
        lab.locator('[data-og7="sandbox-payment-state"]')
      ).toHaveAttribute('data-state', 'confirmed');
      await expect(lab).toContainText('SYNTHETIC-SIM1');
      await expect(
        page.locator(
          '[data-og7="simulation-footer"] [data-og7="simulation-open-dossier"]'
        )
      ).toBeVisible();
      await expect(
        page.locator(
          '[data-og7="simulation-footer"] [data-og7="sandbox-payment-open-supplier"]'
        )
      ).toHaveCount(1);
      expect(writes).toEqual([]);
      expect(providerCalls).toEqual([]);
      const timeline = lab.locator('[data-og7="simulation-timeline"]');
      await expect(timeline.locator(':scope > li')).toHaveCount(3);
      const paymentStep = timeline.locator(':scope > li').first();
      await expect(
        paymentStep.locator('[data-og7="status-light"]')
      ).toHaveAttribute('data-tone', 'ready');
      await expect(
        paymentStep.locator('[data-og7="simulation-step-beacon"]')
      ).toContainText('✓');
      await expect(
        lab.locator('[data-og7="simulation-result-title"]')
      ).toHaveCount(0);
      await expect(
        lab.locator('[data-og7="simulation-scenario-evidence"]')
      ).toHaveCount(0);
      const scenarios = lab.locator('[data-og7="sandbox-scenarios-toggle"]');
      const brief = lab.locator('[data-og7="sandbox-scenario"]');
      await expect(brief).toBeVisible();
      await scenarios.press('Enter');
      await expect(brief).toBeHidden();
      await expect(
        lab.getByRole('heading', {
          name: /Aperçu du processus|Process overview/
        })
      ).toHaveCount(0);
      await expect(lab.locator('progress')).toHaveAttribute('value', '1');
      await expect(
        lab.locator('[data-og7="simulation-tracker"]')
      ).toContainText('33 %');
      const identity = timeline.locator(':scope > li').nth(1);
      // The shared fixture deliberately returns 404 for demo profiles.
      await lab.locator('[data-og7="profile-method-manual"]').check();
      await expect(identity).toHaveAttribute('data-activity', 'attention');
      await expect(
        identity.locator('[data-og7="status-light"]')
      ).toHaveAttribute('data-tone', 'attention');
      await expect(identity).toContainText(
        locale === 'en' ? 'Waiting' : 'En attente'
      );
      await expect(timeline.locator('[aria-current]')).toHaveCount(0);
      // A pending step alone provides no proof of human work or active processing.
      await expect(page.locator('[data-og7="simulation-sync"]')).toHaveText(
        locale === 'en' ? 'Live' : 'En direct'
      );
      const footer = page.locator('[data-og7="simulation-footer"]');
      const refresh = footer.locator('[data-og7="simulation-refresh"]');
      const newSimulation = footer.locator('[data-og7="sandbox-payment-new"]');
      await expect(refresh).toBeEnabled();
      await expect(newSimulation).toBeEnabled();
      // Catch even a one-frame disabled state during SSE and fallback reads.
      const changes = await footer.evaluateHandle((root) => {
        const changes: string[] = [];
        const observer = new MutationObserver((records) => {
          for (const record of records)
            changes.push((record.target as HTMLElement).dataset.og7 ?? '');
        });
        for (const button of root.querySelectorAll(
          '[data-og7="simulation-refresh"], [data-og7="sandbox-payment-new"]'
        ))
          observer.observe(button, { attributeFilter: ['disabled'] });
        return { observer, changes };
      });
      await refresh.focus();
      humanNext = false;
      await page.evaluate(() =>
        window.dispatchEvent(new Event('fixture-change'))
      );
      await expect(identity).toHaveAttribute('data-activity', 'unknown');
      await expect(refresh).toBeFocused();
      await newSimulation.focus();
      await page.evaluate(() =>
        window.dispatchEvent(new Event('fixture-disconnect'))
      );
      await expect(page.locator('[data-og7="simulation-sync"]')).toContainText(
        locale === 'en' ? 'Periodic updates' : 'Actualisation'
      );
      completed = 2;
      // The automatic read updates the panel without any simulated provider call.
      await expect(lab.locator('progress')).toHaveAttribute('value', '2', {
        timeout: 10000
      });
      await expect(newSimulation).toBeFocused();
      expect(
        await changes.evaluate(({ observer, changes }) => {
          observer.disconnect();
          return changes;
        })
      ).toEqual([]);
      await changes.dispose();
      await expect(brief).toBeHidden();
      await scenarios.press('Space');
      await expect(brief).toBeVisible();
      await expect(
        lab.locator('[data-og7="simulation-tracker"]')
      ).toContainText('66 %');
      const publication = timeline.locator(':scope > li').last();
      await expect(timeline.locator('[aria-current]')).toHaveCount(0);
      await expect(publication).toHaveAttribute('data-activity', 'unknown');
      publicationReason = 'publication_publishing';
      await page.locator('[data-og7="simulation-refresh"]').click();
      await expect(publication).toHaveAttribute('aria-current', 'step');
      await expect(publication).toHaveAttribute('data-activity', 'running');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      expect(
        await publication
          .locator('[data-og7="simulation-step-beacon"]')
          .evaluate((el) => getComputedStyle(el).animationName)
      ).toBe('none');
      publicationReason = 'publication_authorization_required';
      responsibility = 'admin';
      await page.locator('[data-og7="simulation-refresh"]').click();
      await expect(publication).toHaveAttribute('data-activity', 'attention');
      await expect(
        publication.locator('[data-og7="simulation-publication-action"]')
      ).toContainText(
        locale === 'en' ? 'review the content' : 'vérifier le contenu'
      );
      await expect(timeline.locator('[aria-current]')).toHaveCount(0);
      publicationState = 'error';
      publicationReason = 'publication_failed';
      await page.locator('[data-og7="simulation-refresh"]').click();
      await expect(publication).toHaveAttribute('data-activity', 'error');
      await expect(
        lab.locator('[data-og7="simulation-result-title"]')
      ).toHaveText(locale === 'en' ? 'Result needs checking' : /v.rifier/);
      failJourney = true;
      await page
        .locator(
          '[data-og7="simulation-footer"] [data-og7="simulation-refresh"]'
        )
        .click();
      await expect(
        lab.locator('[data-og7="simulation-tracking-error"]')
      ).toBeVisible();
      await expect(timeline).toHaveCount(0);
      await expect(lab.locator('progress')).toHaveCount(0);
      failJourney = false;
      await page
        .locator(
          '[data-og7="simulation-footer"] [data-og7="simulation-refresh"]'
        )
        .click();
      await expect(timeline.locator(':scope > li')).toHaveCount(3);
      expect(writes).toEqual([]);
      expect(providerCalls).toEqual([]);
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-og7="simulation-lab"]')
            .analyze()
        ).violations
      ).toEqual([]);
      await page.getByRole('dialog').screenshot({
        path: info.outputPath(`simulation-tracking-${locale}-${width}.png`)
      });
      await page
        .locator(
          '[data-og7="simulation-footer"] [data-og7="sandbox-payment-new"]'
        )
        .click();
      await expect(
        lab.locator('[data-og7="simulation-resource-option"]').first()
      ).toBeEnabled();
      await expect(create).toBeDisabled();
      expect(
        await page.evaluate(() =>
          sessionStorage.getItem('og7-admin-sandbox-checkout:v1')
        )
      ).toBeNull();
    });
  }
}

for (const locale of ['fr-CA', 'en'])
  for (const width of [390, 1440]) {
    test(`Simulation console separates personal progress from scenario proof in ${locale} at ${width}`, async ({
      page
    }, info) => {
      const { writes } = await engineRoomFixture(page);
      await page.addInitScript((language) => {
        localStorage.setItem('openg7.language', language);
        sessionStorage.setItem(
          'og7-admin-sandbox-checkout:v1',
          JSON.stringify({
            checkoutId: 'cs_test_console_personal',
            kind: 'personal_support',
            amountMinor: 2500,
            publicConsent: false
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
                stripe_session_id: 'cs_test_console_personal',
                currency: 'CAD',
                payment_status: 'paid'
              }
            ]
          }
        })
      );
      let mismatch = true;
      await page.route('**/api/admin/payment-journey*', (route) =>
        route.fulfill({
          json: {
            status: 'ok',
            generatedAt: '2026-12-03T15:27:09Z',
            journey: {
              contributionId: engineSponsorId,
              reference: 'SYNTHETIC-PERSONAL',
              contributionType: mismatch
                ? 'sponsorship_interest'
                : 'personal_support',
              amountMinor: mismatch ? 1500 : 2500,
              currency: 'CAD',
              paymentStatus: 'paid',
              state: 'complete',
              completed: 2,
              total: 2,
              steps: [
                {
                  id: 'payment',
                  state: 'complete',
                  reason: 'personal_complete',
                  adminUrl: '/admin/fundraiser/contributions'
                },
                {
                  id: 'communications',
                  state: 'complete',
                  reason: 'email_complete',
                  adminUrl: '/admin/fundraiser/contributions'
                }
              ],
              next: null
            }
          }
        })
      );
      const providerCalls: string[] = [];
      page.on('request', (request) => {
        if (
          request.url().includes('/__sandbox/stripe/') &&
          request.method() === 'POST'
        )
          providerCalls.push(request.url());
      });
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      const opener = page.locator('[data-og7="engine-simulation"]');
      await opener.click();
      const dialog = page.getByRole('dialog', {
        name: 'Turbine / Simulation',
        exact: true
      });
      expect(
        (await dialog.locator(':scope > header').boundingBox())!.height
      ).toBeLessThan(110);
      const lab = dialog.locator('[data-og7="simulation-lab"]');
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
      await expect(
        lab.locator('[data-og7="simulation-unconfirmed"]')
      ).toBeVisible();
      await expect(
        lab.getByRole('heading', {
          name:
            locale === 'en' ? 'Result needs checking' : 'Résultat à vérifier'
        })
      ).toBeVisible();
      await expect(lab.locator('[data-og7="simulation-tracker"]')).toHaveCount(
        0
      );
      mismatch = false;
      // Reconcile the same retained request, with no new Checkout or provider retry.
      await page
        .locator(
          '[data-og7="simulation-launch-panel"] [data-og7="sandbox-payment-create"]'
        )
        .click();
      await expect(lab.locator('[data-og7="simulation-scenario"]')).toHaveText(
        locale === 'en' ? 'Personal support' : 'Soutien personnel'
      );
      await expect(lab.locator('progress')).toHaveAttribute('value', '2');
      await expect(lab.locator('progress')).toHaveAttribute('max', '2');
      await expect(
        lab.locator('[data-og7="simulation-tracker"]')
      ).toContainText('100 %');
      await expect(
        lab.locator('[data-og7="simulation-result-title"]')
      ).toHaveText(locale === 'en' ? 'Journey finished' : 'Parcours terminé');
      await expect(
        lab.locator('[data-og7="simulation-scenario-evidence"]')
      ).toHaveCount(0);
      await expect(
        lab.locator('[data-og7="simulation-timeline"] > li')
      ).toHaveCount(2);
      await expect(lab.locator('[data-og7="sandbox-full-flow"]')).toHaveCount(
        0
      );
      await expect(lab.locator('[aria-current]')).toHaveCount(0);
      const help = lab.locator('details').first();
      await expect(help).not.toHaveAttribute('open', '');
      await help.locator('summary').focus();
      await page.keyboard.press('Enter');
      await expect(help).toHaveAttribute('open', '');
      const content = dialog.locator('[data-og7="admin-drawer-content"]');
      const footer = dialog.locator('[data-og7="simulation-footer"]');
      const before = await footer.boundingBox();
      await content.evaluate((el) => {
        el.scrollTop = el.scrollHeight;
      });
      const after = await footer.boundingBox();
      expect(Math.abs(before!.y - after!.y)).toBeLessThan(2);
      expect(after!.y + after!.height).toBeLessThanOrEqual(901);
      expect(
        await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
      ).toBe(true);
      expect(
        (await new AxeBuilder({ page }).include('dialog[open]').analyze())
          .violations
      ).toEqual([]);
      await help.locator('summary').click();
      await content.evaluate((el) => {
        el.scrollTop = 0;
      });
      await dialog.screenshot({
        path: info.outputPath(`simulation-console-${locale}-${width}.png`)
      });
      expect(writes).toEqual([]);
      expect(providerCalls).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(opener).toBeFocused();
    });
  }

for (const locale of ['fr-CA', 'en'])
  for (const width of [390, 1440]) {
    test(`Restored sponsorship reloads its quote for a new scenario without toggling type in ${locale} at ${width}`, async ({
      page
    }) => {
      const { writes } = await engineRoomFixture(page);
      const payment = await sandboxPaymentFixtures(page);
      await page.addInitScript((language) => {
        localStorage.setItem('openg7.language', language);
        sessionStorage.setItem(
          'og7-admin-sandbox-checkout:v1',
          JSON.stringify({
            checkoutId: 'cs_test_retained_quote',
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
      let releaseQuote: (() => void) | undefined;
      const quoteGate = new Promise<void>((resolve) => {
        releaseQuote = resolve;
      });
      let quotes = 0;
      await page.route('**/api/sponsorship-offer?*', async (route) => {
        quotes++;
        expect(
          new URL(route.request().url()).searchParams.get('amountMinor')
        ).toBe('1500');
        await quoteGate;
        await route.fallback();
      });
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(path);
      await page.locator('[data-og7="engine-simulation"]').click();
      const launch = page.locator('[data-og7="simulation-launch-panel"]');
      await launch.locator('[data-og7="sandbox-payment-new"]').click();
      await expect.poll(() => quotes).toBe(1);
      const create = launch.locator('[data-og7="sandbox-payment-create"]');
      await expect(create).toBeDisabled();
      await expect(launch).not.toContainText(
        locale === 'en' ? 'Configuration confirmed' : 'Configuration confirmée'
      );
      releaseQuote?.();
      const accept = launch.locator('[data-og7="sandbox-payment-accept"]');
      await expect(accept).toBeEnabled();
      await expect(accept).not.toBeChecked();
      await accept.check();
      await expect(create).toBeEnabled();
      expect(quotes).toBe(1);
      expect(payment.attempts).toEqual([]);
      expect(writes).toEqual([]);
    });
    test(`Simulation configuration randomizes admissible presets without confirming or injecting in ${locale} at ${width}`, async ({
      page
    }, info) => {
      const { writes } = await engineRoomFixture(page);
      const payment = await sandboxPaymentFixtures(page);
      await page.addInitScript((language) => {
        localStorage.setItem('openg7.language', language);
        Math.random = () => 0.999999;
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
      await page.route('**/api/sponsorship-charter', (route) =>
        route.fulfill({
          json: {
            active: true,
            policyVersion: 'synthetic-configuration-policy',
            fingerprint: 'a'.repeat(64),
            text: {
              fr: 'Conditions fictives à examiner.',
              en: 'Synthetic terms to review.'
            }
          }
        })
      );
      let releaseOffer: (() => void) | undefined;
      const heldOffer = new Promise<void>((resolve) => {
        releaseOffer = resolve;
      });
      let holdOffer = true;
      let failOffer = false;
      await page.route('**/api/sponsorship-offer?*', async (route) => {
        if (holdOffer) await heldOffer;
        if (failOffer)
          await route.fulfill({
            status: 503,
            json: { error: 'synthetic_unavailable' }
          });
        else await route.fallback();
      });
      await page.setViewportSize({ width, height: 1000 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
      const opener = page.locator('[data-og7="engine-simulation"]');
      await opener.click();
      const dialog = page.getByRole('dialog', {
        name: 'Turbine / Simulation',
        exact: true
      });
      const configuration = dialog.locator(
        '[data-og7="simulation-configuration"]'
      );
      const launch = dialog.locator('[data-og7="simulation-launch-panel"]');
      const accept = launch.locator('[data-og7="sandbox-payment-accept"]');
      const create = launch.locator('[data-og7="sandbox-payment-create"]');
      const random = configuration.locator('[data-og7="simulation-random"]');
      const resource = (kind: string) =>
        configuration.locator(
          '[data-og7="simulation-resource-option"][data-og7-id="' + kind + '"]'
        );
      const amount = (value: number) =>
        configuration.locator(
          '[data-og7="simulation-amount-option"][data-og7-id="' + value + '"]'
        );
      const summary = configuration.locator(
        '[data-og7="simulation-resource-summary"]'
      );
      const circuit = configuration.locator(
        '[data-og7="simulation-projected-circuit"]'
      );
      await expect(resource('personal_support')).toBeChecked();
      await expect(amount(25)).toBeChecked();
      await expect(create).toBeDisabled();
      await expect(configuration.locator('select')).toHaveCount(0);
      await expect(configuration.locator('input[type="checkbox"]')).toHaveCount(
        0
      );
      await expect(launch.locator('input[type="checkbox"]')).toHaveCount(1);
      await expect(accept).not.toBeChecked();
      await expect(launch).toContainText(
        locale === 'en' ? 'grant public consent' : 'consentement public'
      );
      await expect(circuit.locator('li')).toHaveCount(3);
      await accept.check();
      await expect(create).toBeEnabled();
      await amount(25).focus();
      await page.keyboard.press('ArrowRight');
      await expect(amount(50)).toBeChecked();
      await expect(summary).toContainText('50');
      await expect(accept).not.toBeChecked();
      await accept.check();
      await random.click();
      try {
        await expect(resource('sponsorship_interest')).toBeChecked();
        await expect(amount(15)).toBeChecked();
        await expect(summary).toContainText('15');
        await expect(random).toBeDisabled();
        await expect(resource('personal_support')).toBeDisabled();
        await expect(accept).not.toBeChecked();
        await expect(accept).toBeDisabled();
        await expect(create).toBeDisabled();
        expect(payment.attempts).toEqual([]);
        expect(payment.providerCalls).toEqual([]);
      } finally {
        holdOffer = false;
        releaseOffer?.();
      }
      await expect(random).toBeEnabled();
      await expect(random).toBeFocused();
      await expect(
        configuration.locator('[data-og7="simulation-random-notice"]')
      ).toContainText(
        locale === 'en'
          ? 'New configuration generated'
          : 'Nouvelle configuration générée'
      );
      await expect(circuit.locator('li')).toHaveCount(5);
      await expect(
        configuration.locator('progress, [data-state="complete"]')
      ).toHaveCount(0);
      await expect(
        configuration.locator('[data-og7="simulation-charter"]')
      ).toContainText(
        locale === 'en' ? 'Synthetic terms' : 'Conditions fictives'
      );
      await expect(
        configuration.locator('[data-og7="simulation-projected-benefits"]')
      ).toBeVisible();
      await accept.check();
      await amount(10).check();
      await expect(accept).not.toBeChecked();
      await expect(random).toBeEnabled();
      failOffer = true;
      await amount(5).check();
      await expect(
        configuration.locator('[data-og7="simulation-conditions-refresh"]')
      ).toBeVisible();
      await accept.check();
      await expect(create).toBeDisabled();
      await expect(
        configuration.locator('[data-og7="simulation-projected-benefits"]')
      ).toHaveCount(0);
      failOffer = false;
      await configuration
        .locator('[data-og7="simulation-conditions-refresh"]')
        .click();
      await expect(random).toBeEnabled();
      await expect(accept).not.toBeChecked();
      await accept.check();
      await configuration
        .locator(
          '[data-og7="sandbox-payment-consent-option"][data-og7-id="private"]'
        )
        .check();
      await expect(accept).not.toBeChecked();
      await expect(launch).not.toContainText(
        locale === 'en'
          ? 'grant public consent'
          : 'accorde le consentement public'
      );
      await expect(create).toBeDisabled();
      await resource('personal_support').check();
      await expect(circuit.locator('li')).toHaveCount(3);
      await expect(
        configuration.locator('[data-og7="simulation-projected-benefits"]')
      ).toHaveCount(0);
      await expect(
        configuration.locator('[data-og7="simulation-charter"]')
      ).toHaveCount(0);
      await resource('sponsorship_interest').check();
      await expect(random).toBeEnabled();
      await amount(15).check();
      await expect(random).toBeEnabled();
      await configuration
        .locator(
          '[data-og7="sandbox-payment-consent-option"][data-og7-id="public"]'
        )
        .check();
      await accept.check();
      await expect(create).toBeEnabled();
      const content = dialog.locator('[data-og7="admin-drawer-content"]');
      await content.evaluate((el) => {
        el.scrollTop = 0;
      });
      expect(
        await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
      ).toBe(true);
      expect(
        (await new AxeBuilder({ page }).include('dialog[open]').analyze())
          .violations
      ).toEqual([]);
      await dialog.screenshot({
        path: info.outputPath(`simulation-configuration-${locale}-${width}.png`)
      });
      expect(payment.attempts).toEqual([]);
      expect(payment.providerCalls).toEqual([]);
      expect(writes).toEqual([]);
      let releaseProvider: (() => void) | undefined;
      payment.providerGate = new Promise<void>((resolve) => {
        releaseProvider = resolve;
      });
      await create.click();
      try {
        await expect(create).toBeDisabled();
        await expect(random).toBeDisabled();
        await expect(amount(10)).toBeDisabled();
        await create.evaluate((el) => (el as HTMLButtonElement).click());
        expect(payment.attempts).toHaveLength(1);
        expect(payment.attempts[0].input).toMatchObject({
          amount: 15,
          contributionType: 'sponsorship_interest',
          publicDisplayConsent: true,
          nonCharityAcknowledged: true,
          charterAcceptance: {
            accepted: true,
            policyVersion: 'synthetic-configuration-policy',
            fingerprint: 'a'.repeat(64)
          }
        });
      } finally {
        releaseProvider?.();
      }
      await expect(
        dialog.locator('[data-og7="simulation-tracker"]')
      ).toBeVisible();
      expect(payment.providerCalls).toHaveLength(1);
      await dialog.locator('[data-og7="sandbox-payment-new"]').click();
      await expect(random).toBeEnabled();
      await expect(accept).not.toBeChecked();
      expect(payment.attempts).toHaveLength(1);
      expect(writes).toEqual([
        'POST ' + new URL('/api/checkout-sessions', page.url()).href
      ]);
      await page.keyboard.press('Escape');
      await expect(opener).toBeFocused();
    });
  }

for (const locale of ['fr-CA', 'en'])
  for (const width of [390, 1440]) {
    test(`Sandbox fixture requires confirmation and reconciles a lost response without replay in ${locale} at ${width}`, async ({
      page
    }, info) => {
      const { writes } = await engineRoomFixture(page, 'cookie');
      await page.addInitScript((language) => {
        localStorage.setItem('openg7.language', language);
        sessionStorage.setItem(
          'og7-admin-sandbox-checkout:v1',
          JSON.stringify({
            checkoutId: 'cs_test_fixture_ui',
            kind: 'sponsorship_interest',
            amountMinor: 1500,
            publicConsent: true
          })
        );
      }, locale);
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
                stripe_session_id: 'cs_test_fixture_ui',
                currency: 'CAD',
                payment_status: 'paid'
              }
            ]
          }
        })
      );
      await observeOrder(page, 1500, false);
      let identityComplete = false;
      await page.route('**/api/admin/payment-journey*', (route) =>
        route.fulfill({
          json: {
            status: 'ok',
            generatedAt: new Date().toISOString(),
            journey: {
              contributionId: engineSponsorId,
              reference: 'SYNTHETIC-FIXTURE',
              contributionType: 'sponsorship_interest',
              amountMinor: 1500,
              currency: 'CAD',
              paymentStatus: 'paid',
              state: 'action_required',
              completed: 1,
              total: 2,
              steps: [
                {
                  id: 'identity',
                  state: identityComplete ? 'complete' : 'blocked',
                  reason: identityComplete
                    ? 'identity_complete'
                    : 'identity_missing',
                  responsibility: 'admin'
                },
                {
                  id: 'publication',
                  state: 'pending',
                  reason: 'publication_preparation_required',
                  responsibility: 'admin'
                }
              ],
              next: null
            }
          }
        })
      );
      let result: import('@openg7/funding-core').SandboxFixtureReceipt | null =
        null;
      let release: (() => void) | undefined;
      const pending = new Promise<void>((resolve) => {
        release = resolve;
      });
      let commands = 0;
      let conflict = true;
      let serverVersion = 'v1';
      const requestIds = new Set<string>();
      await page.route('**/api/admin/engine-room/sandbox-fixture?*', (route) =>
        route.fulfill({
          json: { canFill: true, version: serverVersion, receipt: result }
        })
      );
      await page.route(
        '**/api/admin/engine-room/sandbox-fixture',
        async (route) => {
          commands++;
          const input = route.request().postDataJSON();
          expect(input).toMatchObject({
            contributionId: engineSponsorId,
            confirmation: engineSponsorId,
            expectedVersion: serverVersion
          });
          expect(input.requestId).toMatch(/^[0-9a-f-]{36}$/);
          requestIds.add(input.requestId);
          if (conflict) {
            conflict = false;
            serverVersion = 'v2';
            await route.fulfill({
              status: 409,
              json: { code: 'SANDBOX_FIXTURE_VERSION_CONFLICT' }
            });
            return;
          }
          await pending;
          result = {
            contributionId: engineSponsorId,
            requestId: input.requestId,
            status: 'complete',
            fields: ['sponsor_company_name'],
            assets: [
              { kind: 'logo', assetId: 'synthetic-logo' },
              { kind: 'supporting_image', assetId: 'synthetic-photo1' },
              { kind: 'supporting_image', assetId: 'synthetic-photo2' }
            ],
            skipped: 0
          };
          await route.abort('failed');
        }
      );
      let releaseGuide: (() => void) | undefined;
      const guidePending = new Promise<void>((resolve) => {
        releaseGuide = resolve;
      });
      await page.route(
        '**/api/admin/engine-room/sandbox-flow*',
        async (route) => {
          await guidePending;
          await route.fulfill({
            json: {
              enabled: true,
              canRun: true,
              scenario: 'sponsorship_text_v1',
              amountMinor: 1500,
              currency: 'CAD',
              feeds: ['openg7:facebook', 'openg7:linkedin'],
              reviewCurrent: false
            }
          });
        }
      );
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(path);
      const opener = page.locator('[data-og7="engine-simulation"]');
      await opener.click();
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
      const fixture = page.locator('[data-og7="sandbox-fixture"]');
      const state = fixture.locator('[data-og7="sandbox-fixture-state"]');
      const fill = fixture.locator('[data-og7="sandbox-fixture-fill"]');
      const manual = page.locator('[data-og7="profile-method-manual"]');
      const demo = page.locator('[data-og7="profile-method-demo"]');
      const edit = page.locator('[data-og7="profile-edit-identity"]');
      await expect(demo).toBeChecked();
      await expect(fixture).toBeVisible();
      await demo.focus();
      await page.keyboard.press('ArrowLeft');
      await expect(manual).toBeChecked();
      await expect(fixture).toBeHidden();
      await expect(edit).toHaveAttribute(
        'href',
        '/admin/fundraiser/sponsors?sponsorshipId=' +
          engineSponsorId +
          '&tab=identity'
      );
      await manual.focus();
      await page.keyboard.press('ArrowRight');
      await expect(demo).toBeChecked();
      await expect(edit).toBeHidden();
      await expect(fixture).toBeVisible();
      await expect(
        fixture.locator('[data-og7="fixture-guide-warning"]')
      ).toHaveCount(0);
      await expect(
        fixture.locator('[data-og7="sandbox-fixture-accept"]')
      ).not.toBeChecked();
      await expect(state).toHaveAttribute('data-state', 'ready');
      await expect(fill).toBeDisabled();
      await fixture.locator('[data-og7="sandbox-fixture-accept"]').check();
      await manual.check();
      await expect(fixture).toBeHidden();
      await demo.check();
      await expect(
        fixture.locator('[data-og7="sandbox-fixture-accept"]')
      ).not.toBeChecked();
      await page.locator('[data-og7="profile-step"]').screenshot({
        path: info.outputPath(`profile-resolution-${locale}-${width}.png`)
      });
      expect(
        await page
          .locator('[data-og7="profile-step"]')
          .evaluate((element) => element.scrollWidth <= element.clientWidth + 1)
      ).toBe(true);
      expect(commands).toBe(0);
      await expect(state).toHaveAttribute('data-state', 'ready');
      await page.locator('[data-og7="sandbox-flow-accept"]').check();
      await expect(
        page.locator('[data-og7="sandbox-flow-start"]')
      ).toBeEnabled();
      await fixture.locator('[data-og7="sandbox-fixture-accept"]').check();
      await page.locator('[data-og7="sandbox-flow-start"]').click();
      try {
        await expect(
          fixture.locator('[data-og7="fixture-guide-warning"]')
        ).toBeVisible();
        await expect(fill).toBeDisabled();
        await expect(
          fixture.locator('[data-og7="sandbox-fixture-accept"]')
        ).not.toBeChecked();
        await fixture.locator('[data-og7="fixture-pause-guide"]').click();
        await expect(
          fixture.locator('[data-og7="fixture-guide-warning"]')
        ).toHaveCount(0);
      } finally {
        releaseGuide?.();
      }
      await expect(fill).toBeDisabled();
      await fixture.locator('[data-og7="sandbox-fixture-accept"]').check();
      await fill.click();
      await expect(state).toHaveAttribute('data-state', 'stale');
      await expect(fill).toHaveCount(0);
      await fixture.locator('[data-og7="sandbox-fixture-refresh"]').click();
      await expect(state).toHaveAttribute('data-state', 'ready');
      await expect(
        fixture.locator('[data-og7="sandbox-fixture-accept"]')
      ).not.toBeChecked();
      await fixture.locator('[data-og7="sandbox-fixture-accept"]').check();
      await fill.focus();
      await page.keyboard.press('Enter');
      try {
        await expect(state).toHaveAttribute('data-state', 'working');
        await expect(state).toBeFocused();
        await expect(fill).toBeDisabled();
        await expect(manual).toBeDisabled();
        await expect(demo).toBeDisabled();
        await expect(
          page.locator('[data-og7="sandbox-flow-start"]')
        ).toBeDisabled();
        await expect(
          page.locator(
            '[data-og7="simulation-footer"] [data-og7="sandbox-payment-new"]'
          )
        ).toBeDisabled();
      } finally {
        release?.();
      }
      await expect(state).toHaveAttribute('data-state', 'unknown');
      await expect(fill).toHaveCount(0);
      const read = fixture.locator('[data-og7="sandbox-fixture-refresh"]');
      await read.click();
      await expect(state).toHaveAttribute('data-state', 'complete');
      await expect(state).toBeFocused();
      await expect(
        fixture.locator('[data-og7="sandbox-fixture-result"]')
      ).toContainText('3');
      await expect(
        fixture.locator('[data-og7="sandbox-fixture-open-media"]')
      ).toHaveAttribute(
        'href',
        '/admin/fundraiser/sponsors?sponsorshipId=' +
          engineSponsorId +
          '&tab=media'
      );
      await read.click();
      await expect(state).toHaveAttribute('data-state', 'complete');
      expect(commands).toBe(2);
      expect(requestIds.size).toBe(2);
      expect(writes).toEqual([
        'POST ' +
          new URL('/api/admin/engine-room/sandbox-fixture', page.url()).href,
        'POST ' +
          new URL('/api/admin/engine-room/sandbox-fixture', page.url()).href
      ]);
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-og7="profile-step"]')
            .analyze()
        ).violations
      ).toEqual([]);
      await fixture.screenshot({
        path: info.outputPath(`sandbox-fixture-${locale}-${width}.png`)
      });
      await expect(
        page.locator('[data-og7="profile-resolution"]')
      ).toBeVisible();
      // A successful fixture receipt alone never completes the business step.
      await expect(page.locator('[data-og7="profile-step"]')).toHaveAttribute(
        'data-state',
        'blocked'
      );
      await read.focus();
      identityComplete = true;
      await expect(page.locator('[data-og7="profile-resolution"]')).toBeHidden({
        timeout: 10000
      });
      await expect(
        page.locator('[data-og7="profile-step-heading"]')
      ).toBeFocused();
      await expect(page.locator('[data-og7="profile-step"]')).toHaveAttribute(
        'data-state',
        'complete'
      );
      expect(commands).toBe(2);

      await page.keyboard.press('Escape');
      await expect(opener).toBeFocused();
      await opener.click();
      await expect(state).toHaveAttribute('data-state', 'complete');
      expect(commands).toBe(2);
    });
  }

for (const input of ['pointer', 'keyboard'] as const) {
  test(`turbine and destination selection retains scroll and URL scope with ${input}`, async ({
    page
  }) => {
    const { writes } = await engineRoomFixture(page);
    await page.setViewportSize({ width: 1536, height: 700 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path + '?sponsorshipId=' + engineSponsorId);
    for (const selection of [
      {
        selector: '[data-og7="engine-preflight"]',
        key: 'engine',
        value: 'preflight'
      },
      {
        selector: '[data-og7="engine-publications"]',
        key: 'engine',
        value: 'publications'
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
      await expect(
        page.locator('[data-og7="engine-detail"] header h2')
      ).toBeFocused();
      await expect(target).toHaveAttribute('aria-pressed', 'true');
      expect(new URL(page.url()).searchParams.get('sponsorshipId')).toBe(
        engineSponsorId
      );
      await page.keyboard.press('Escape');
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
  await expect(page.locator('[data-og7="engine-detail"]')).toBeVisible();
  await expect(
    control.locator('[data-og7="preflight-runtime-confirm"]')
  ).toHaveCount(0);
  expect(commands).toHaveLength(0);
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

test('Preflight runtime explains missing configuration without automatic polling or commands', async ({
  page
}) => {
  const { writes } = await destinationFixture(page, true);
  await page.clock.install();
  let reads = 0;
  await page.route('**/api/admin/engine-room/preflight-runtime*', (route) => {
    reads++;
    return route.fulfill({
      status: 503,
      json: { code: 'PREFLIGHT_RUNTIME_NOT_CONFIGURED' }
    });
  });
  await page.goto(path + '?engine=preflight');
  const control = page.locator('[data-og7="preflight-runtime"]');
  await expect(control.getByRole('alert')).toContainText(
    'indépendant de l’approbation des médias'
  );
  const initialReads = reads;
  await page.clock.fastForward(31000);
  expect(reads).toBe(initialReads);
  await control.locator('[data-og7="preflight-runtime-refresh"]').click();
  await expect.poll(() => reads).toBe(initialReads + 1);
  expect(writes).toEqual([]);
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
  await expect(control.getByRole('alert')).toContainText(
    'indépendant de l’approbation des médias'
  );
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

test('Preflight permits a new manual start only after a confirmed refusal before dispatch', async ({
  page
}) => {
  await engineRoomFixture(page);
  const requests: string[] = [];
  await page.route('**/api/admin/engine-room/preflight-runtime*', (route) => {
    if (route.request().method() === 'POST') {
      requests.push(route.request().postDataJSON().requestId);
      return route.fulfill({
        status: 503,
        json: {
          code:
            requests.length === 1
              ? 'PREFLIGHT_RUNTIME_AUDIT_UNAVAILABLE'
              : 'PREFLIGHT_RUNTIME_UNAVAILABLE'
        }
      });
    }
    return route.fulfill({
      json: {
        environment: 'development',
        target: 'preflight',
        state: 'stopped',
        observedAt: new Date().toISOString(),
        operation: null
      }
    });
  });
  await page.goto(path + '?engine=preflight');
  const start = page.locator('[data-og7="preflight-runtime-start"]');
  const confirm = page.locator('[data-og7="preflight-runtime-confirm"]');
  await start.click();
  await confirm.click();
  await expect(
    page.locator('[data-og7="preflight-runtime-declined"]')
  ).toBeVisible();
  await expect(start).toBeEnabled();
  expect(requests).toHaveLength(1);
  await start.click();
  await confirm.click();
  await page.locator('[data-og7="preflight-runtime-refresh"]').click();
  await expect(start).toBeDisabled();
  expect(new Set(requests).size).toBe(2);
  expect(requests).toHaveLength(2);
});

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
  await page.locator('[data-og7="engine-inspector-close"]').click();
  await page.locator('[data-og7="engine-light-legend"] summary').click();
  const legend = page.locator('[data-og7="engine-light-legend"]');
  await expect(legend.locator('li')).toHaveCount(6);
  await expect(legend).toContainText('Bleu électrique');
  await expect(legend).toContainText('Cyan');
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
      const lamp = page.locator(
        '[data-og7="engine-feed"] [data-og7="status-light"]'
      );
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
      page.locator('[data-og7="engine-feed"] [data-og7="status-light"]')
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
    configurationNode(page, 'connector').locator('[data-og7="status-light"]')
  ).toHaveAttribute('data-tone', 'enabled');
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
    const dialog = page.getByRole('dialog');
    for (const section of ['connector', 'preparation', 'relay']) {
      await configurationNode(page, section).click();
      if (section === 'connector') {
        await expect(
          dialog.locator('[data-og7="preflight-connector-control"]')
        ).toBeVisible();
        await page.keyboard.press('Escape');
        continue;
      }
      const content = dialog.locator(
        '[data-og7="engine-preflight-diagnostics"]'
      );
      await expect(content).toHaveAttribute('data-og7-id', section);
      await expect(content.locator('input, select, textarea')).toHaveCount(0);
      await expect(content).toContainText(
        section === 'preparation'
          ? locale === 'en'
            ? 'review proposals'
            : 'examiner les propositions'
          : locale === 'en'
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
      .locator('[data-og7="engine-detail"]')
      .boundingBox())!;
    for (const node of await page
      .locator('[data-og7="engine-configuration-node"]')
      .all()) {
      const box = (await node.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(48);
      expect(box.x).toBeGreaterThanOrEqual(motor.x);
      expect(box.x + box.width).toBeLessThanOrEqual(motor.x + motor.width);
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
    ).toHaveCount(0);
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
    await dialog
      .locator('[data-og7="destination-connection-details"] summary')
      .click();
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
  await page.goto(path + '?engine=publications');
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
  await page.locator('[data-og7="engine-inspector-close"]').click();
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

async function openRadialConfiguration(
  page: Page,
  section = 'rules',
  feedId: PublicationFeedId = 'openg7:facebook'
) {
  await page.goto(path);
  await page
    .locator(`[data-og7="engine-feed"][data-og7-id="${feedId}"]`)
    .click();
  await configurationNode(page, section).click();
  return page
    .getByRole('dialog')
    .filter({ has: page.locator('[data-og7="destination-settings"]') });
}

for (const [locale, width] of [
  ['fr-CA', 1440],
  ['en', 390]
] as const) {
  test(`connection instruments share provider identity and safe commands in ${locale} at ${width}`, async ({
    page
  }) => {
    const { commands, state } = await destinationFixture(page);
    state.feeds.forEach((feed) =>
      Object.assign(feed, { mode: 'disabled', configured: false })
    );
    await page.addInitScript(
      (language) => localStorage.setItem('openg7.language', language),
      locale
    );
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(path + '?engine=publications');
    for (const feed of state.feeds) {
      await page
        .locator('[data-og7="engine-inspection-choice"]')
        .selectOption(feed.id);
      await configurationNode(page, 'access').click();
      const dialog = page
        .getByRole('dialog')
        .filter({ has: page.locator('[data-og7="destination-settings"]') });
      const platform = feed.id.endsWith('facebook') ? 'Facebook' : 'LinkedIn';
      await expect(dialog).toHaveAccessibleName(
        new RegExp(`${platform} · ${feed.id.split(':')[0].toUpperCase()}`)
      );
      await expect(
        dialog.locator('[data-og7="destination-provider-status"]')
      ).toHaveAttribute('data-og7-id', 'disabled');
      await expect(
        dialog.locator(
          '[data-og7="destination-connection-row"][data-og7-id="configuration"]'
        )
      ).toContainText(
        locale === 'en'
          ? 'Incomplete or unavailable'
          : 'Incomplète ou indisponible'
      );
      await expect(
        dialog.getByRole('heading', {
          name: locale === 'en' ? 'For the developer' : 'Pour le développeur'
        })
      ).toBeVisible();
      const developerGuidance = dialog.locator(
        '[data-og7="destination-developer-guidance"]'
      );
      const expectedPrefix = {
        'openg7:facebook': 'SOCIAL_PUBLICATION_OPENG7_FACEBOOK',
        'openg7:linkedin': 'SOCIAL_PUBLICATION_OPENG7_LINKEDIN',
        'openg20:facebook': 'SOCIAL_PUBLICATION_OPENG20_FACEBOOK',
        'openg20:linkedin': 'SOCIAL_PUBLICATION_OPENG20_LINKEDIN'
      }[feed.id];
      await expect(
        developerGuidance.locator(
          '[data-og7="destination-developer-variables"] code'
        )
      ).toHaveText([
        'SOCIAL_PUBLICATION_MODE',
        `${expectedPrefix}_ACCOUNT_ID`,
        `${expectedPrefix}_ACCESS_TOKEN`,
        `${expectedPrefix}_EXPIRES_AT`
      ]);
      await expect(developerGuidance).toContainText(
        locale === 'en'
          ? 'does not identify a missing variable'
          : 'ne précise pas quelle variable manque'
      );
      await expect(developerGuidance).toContainText(
        locale === 'en' ? 'shared by destinations' : 'commun aux destinations'
      );
      await expect(developerGuidance).toContainText(
        locale === 'en'
          ? 'No environment variable to fill in'
          : 'Aucune variable d’environnement à remplir'
      );
      await expect(
        developerGuidance.getByText('checkedAt', { exact: true })
      ).toBeVisible();
      await expect(
        dialog.locator('[data-og7="destination-developer-next"]')
      ).toContainText(
        locale === 'en' ? 'authorized corrections' : 'corrections autorisées'
      );
      const sources = developerGuidance.locator(
        '[data-og7="destination-developer-sources"]'
      );
      await sources.locator('summary').click();
      await expect(sources).toContainText(
        'apps/funding-api/src/publication-automation/policy.ts'
      );
      await expect(sources).toContainText(
        'apps/funding-api/src/publication-automation/provider.ts'
      );
      const legacyNames = sources.locator('li code');
      if (feed.id === 'openg7:facebook') {
        await expect(legacyNames).toHaveText([
          'SOCIAL_PUBLICATION_FACEBOOK_PAGE_ID',
          'SOCIAL_PUBLICATION_FACEBOOK_PAGE_ACCESS_TOKEN'
        ]);
      } else if (feed.id === 'openg7:linkedin') {
        await expect(legacyNames).toHaveText([
          'SOCIAL_PUBLICATION_LINKEDIN_ORGANIZATION_ID',
          'SOCIAL_PUBLICATION_LINKEDIN_ACCESS_TOKEN'
        ]);
      } else {
        await expect(legacyNames).toHaveCount(0);
      }
      await sources.locator('summary').click();
      await dialog
        .locator('[data-og7="admin-drawer-content"]')
        .evaluate((element) => (element.scrollTop = 0));
      await expect(
        dialog.locator('[data-og7="destination-check"]')
      ).toBeDisabled();
      await expect(
        dialog.locator('[data-og7="destination-check-unavailable"]')
      ).toContainText(locale === 'en' ? 'disabled' : 'désactivé');
      await expect(
        dialog.locator('[data-og7="destination-refresh"]')
      ).toBeEnabled();
      const checklist = await dialog
        .locator('[data-og7="destination-connection-checklist"]')
        .boundingBox();
      const developer = await dialog
        .getByRole('heading', {
          name: locale === 'en' ? 'For the developer' : 'Pour le développeur'
        })
        .boundingBox();
      expect(checklist).not.toBeNull();
      expect(developer).not.toBeNull();
      if (width > 760)
        expect(developer!.x).toBeGreaterThan(checklist!.x + checklist!.width);
      else
        expect(developer!.y).toBeGreaterThan(checklist!.y + checklist!.height);
      expect(
        await dialog.evaluate(
          (element) => element.scrollWidth <= element.clientWidth + 1
        )
      ).toBe(true);
      if (width > 760) {
        const actions = await dialog
          .locator('[data-og7="destination-actions"]')
          .boundingBox();
        const bounds = await dialog.boundingBox();
        expect(actions!.y + actions!.height).toBeLessThanOrEqual(
          bounds!.y + bounds!.height
        );
      }
      if (feed.id === 'openg20:facebook') {
        await dialog
          .locator('[data-og7="admin-drawer-content"]')
          .evaluate((element) => (element.scrollTop = 0));
        await dialog.screenshot({
          path: `test-results/connection-panel-${locale}.png`
        });
      }
      await dialog
        .locator('[data-og7="destination-refresh"]')
        .scrollIntoViewIfNeeded();
      await page.keyboard.press('Escape');
      await expect(configurationNode(page, 'access')).toBeFocused();
    }
    expect(commands).toEqual([]);
    await configurationNode(page, 'access').click();
    const dialog = page
      .getByRole('dialog')
      .filter({ has: page.locator('[data-og7="destination-settings"]') });
    await dialog
      .locator('[data-og7="admin-drawer-content"]')
      .evaluate((element) => (element.scrollTop = 0));
    const axe = await new AxeBuilder({ page })
      .include('[data-og7="admin-drawer"][open]')
      .analyze();
    expect(axe.violations).toEqual([]);
  });
}

for (const scenario of [
  'missing',
  'unchecked',
  'ready',
  'error',
  'expired',
  'undated'
] as const) {
  test(`connection instrument preserves the ${scenario} diagnosis without an implicit check`, async ({
    page
  }) => {
    const { state, commands } = await destinationFixture(page);
    Object.assign(state.feeds[0], {
      mode: 'live',
      configured: scenario !== 'missing',
      connection:
        scenario === 'missing'
          ? 'unchecked'
          : scenario === 'undated'
            ? 'ready'
            : scenario,
      checkedAt: scenario === 'ready' ? new Date().toISOString() : null
    });
    const dialog = await openRadialConfiguration(page, 'access');
    const instrument = dialog.locator(
      '[data-og7="destination-provider-status"]'
    );
    await expect(instrument).toHaveAttribute('data-og7-id', scenario);
    await expect(instrument).toHaveAttribute(
      'data-tone',
      scenario === 'ready'
        ? 'ready'
        : ['error', 'expired'].includes(scenario)
          ? 'error'
          : 'attention'
    );
    await expect(
      dialog.locator('[data-og7="destination-check"]')
    ).toBeEnabled();
    await dialog.locator('[data-og7="destination-refresh"]').click();
    await expect(instrument).toHaveAttribute('data-og7-id', scenario);
    expect(commands).toEqual([]);
  });
}

for (const [locale, width] of [
  ['fr-CA', 1440],
  ['en', 390]
] as const) {
  for (const scenario of [
    'present',
    'paused',
    'stale',
    'unavailable',
    'failed',
    'recovered'
  ] as const) {
    test(`Funding process activity ${scenario} is scoped and read-only in ${locale}`, async ({
      page
    }) => {
      const { options, writes } = await engineRoomFixture(page);
      const now = Date.now();
      const date = (offset: number) => new Date(now + offset).toISOString();
      options.snapshot = {
        ...options.snapshot,
        observedAt: date(0),
        publications: {
          ...options.snapshot.publications,
          workerEnabled: scenario !== 'paused',
          workerActivity: {
            available: scenario !== 'unavailable',
            lastSeenAt: date(scenario === 'stale' ? -60000 : -1000),
            lastCycleStartedAt: date(-15000),
            lastCycleCompletedAt:
              scenario === 'paused'
                ? null
                : date(scenario === 'recovered' ? -1000 : -10000),
            lastPausedAt: scenario === 'paused' ? date(-5000) : null,
            lastErrorAt:
              scenario === 'failed' || scenario === 'recovered'
                ? date(-5000)
                : null,
            lastErrorCode:
              scenario === 'failed' || scenario === 'recovered'
                ? 'WORKER_CYCLE_FAILED'
                : null
          }
        }
      };
      await page.addInitScript(
        (language) => localStorage.setItem('openg7.language', language),
        locale
      );
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(path + '?engine=publications');
      const panel = page.locator('[data-og7="engine-worker-activity"]');
      await expect(panel).toBeVisible();
      await expect(
        panel.locator('[data-og7="engine-worker-presence"]')
      ).toHaveAttribute(
        'data-og7-id',
        scenario === 'stale'
          ? 'stale'
          : scenario === 'unavailable'
            ? 'unavailable'
            : 'recent'
      );
      await expect(panel).toContainText(
        locale === 'en' ? 'across all destinations' : 'toutes les destinations'
      );
      if (scenario === 'paused' || scenario === 'unavailable')
        await expect(
          panel.locator('[data-og7="engine-worker-completed"] time')
        ).toHaveCount(0);
      else
        await expect(
          panel.locator('[data-og7="engine-worker-completed"] time')
        ).toHaveCount(1);
      const error = panel.locator('[data-og7="engine-worker-error"]');
      if (scenario === 'failed' || scenario === 'recovered')
        await expect(error).toContainText('WORKER_CYCLE_FAILED');
      else await expect(error.locator('code')).toHaveCount(0);
      if (scenario === 'recovered')
        await expect(error).toContainText(
          locale === 'en'
            ? 'completed after this error'
            : 'terminé depuis cette erreur'
        );
      if (scenario === 'present') {
        const issues = await new AxeBuilder({ page })
          .include('[data-og7="engine-worker-activity"]')
          .analyze();
        expect(issues.violations).toEqual([]);
        await panel.screenshot({
          path: `test-results/funding-worker-activity-${locale}.png`
        });
        await page
          .locator('[data-og7="engine-inspection-choice"]')
          .selectOption(options.snapshot.publications.feeds[0].id);
        await expect(panel).toContainText(
          locale === 'en'
            ? 'across all destinations'
            : 'toutes les destinations'
        );
      }
      expect(
        await panel.evaluate(
          (element) => element.scrollWidth <= element.clientWidth + 1
        )
      ).toBe(true);
      expect(writes).toEqual([]);
    });
  }
}

for (const [code, fragmentFr, fragmentEn] of [
  [
    'CONNECTION_REQUIRED',
    'incomplète ou indisponible',
    'incomplete or unavailable'
  ],
  ['ACCOUNT_MISMATCH', 'ne correspond pas', 'does not match'],
  ['ACCOUNT_PERMISSION', 'rôle attendu', 'expected role'],
  [
    'PROVIDER_HTTP_401',
    'ne suffit pas à confirmer une expiration',
    'does not confirm expiry'
  ],
  [
    'PROVIDER_HTTP_403',
    'refusé l’accès demandé',
    'denied the access requested'
  ],
  ['PROVIDER_HTTP_429', 'trop de demandes', 'too many requests'],
  [
    'PROVIDER_UNAVAILABLE',
    'pas répondu normalement',
    'did not respond normally'
  ],
  ['PROVIDER_UNREACHABLE', 'réseau ou du fournisseur', 'network or provider'],
  ['PROVIDER_INVALID_RESPONSE', 'données reçues', 'returned data'],
  [
    'PROVIDER_REJECTED',
    'cause exacte reste à vérifier',
    'exact cause still needs checking'
  ],
  ['TOKEN_EXPIRED', 'déclarée sur le serveur', 'declared on the server'],
  ['CHECK_FAILED', 'cause n’est pas identifiée', 'does not identify its cause'],
  [undefined, 'motif précis', 'precise reason'],
  ['synthetic-private-error-token', 'motif précis', 'precise reason']
] as const) {
  const locale =
    code === 'PROVIDER_HTTP_403' ||
    code === 'PROVIDER_UNREACHABLE' ||
    code === undefined
      ? 'en'
      : 'fr-CA';
  test(`connection failure ${code ?? 'older API'} gives safe guidance in ${locale}`, async ({
    page
  }) => {
    const { state, commands } = await destinationFixture(page);
    const feedId =
      code === 'ACCOUNT_PERMISSION' ? 'openg7:linkedin' : 'openg7:facebook';
    Object.assign(
      state.feeds.find((feed) => feed.id === feedId)!,
      {
        mode: 'live',
        configured: code !== 'CONNECTION_REQUIRED',
        connection: code === 'TOKEN_EXPIRED' ? 'expired' : 'error',
        checkedAt: new Date().toISOString(),
        connectionFailureCode: code
      }
    );
    await page.addInitScript(
      (language) => localStorage.setItem('openg7.language', language),
      locale
    );
    const dialog = await openRadialConfiguration(page, 'access', feedId);
    const failure = dialog.locator(
      '[data-og7="destination-connection-failure"]'
    );
    await expect(failure).toContainText(
      locale === 'en' ? fragmentEn : fragmentFr
    );
    if (code && code !== 'synthetic-private-error-token') {
      await expect(
        dialog.locator('[data-og7="destination-connection-failure-code"] code')
      ).toHaveText(code);
    } else {
      await expect(
        dialog.locator('[data-og7="destination-connection-failure-code"]')
      ).toHaveCount(0);
    }
    await expect(dialog).not.toContainText('synthetic-private-error-token');
    expect(commands).toEqual([]);
  });
}

test('a new confirmed check removes an old failure, while refreshing only rereads it', async ({
  page
}) => {
  const { state, commands } = await destinationFixture(page);
  Object.assign(state.feeds[0], {
    mode: 'live',
    configured: true,
    connection: 'error',
    checkedAt: new Date().toISOString(),
    connectionFailureCode: 'ACCOUNT_MISMATCH'
  });
  const dialog = await openRadialConfiguration(page, 'access');
  const failure = dialog.locator('[data-og7="destination-connection-failure"]');
  await expect(failure).toBeVisible();
  await dialog.locator('[data-og7="destination-refresh"]').click();
  await expect(failure).toBeVisible();
  expect(commands).toEqual([]);
  await page.route(
    /\/api\/admin\/publication-automation(?:\?|$)/,
    async (route) => {
      if (route.request().method() === 'POST')
        Object.assign(state.feeds[0], {
          connection: 'ready',
          checkedAt: new Date().toISOString(),
          connectionFailureCode: null
        });
      await route.fallback();
    }
  );
  await dialog.locator('[data-og7="destination-check"]').click();
  await expect(failure).toHaveCount(0);
  await expect(
    dialog.locator('[data-og7="destination-connection-failure-code"]')
  ).toHaveCount(0);
  await expect(
    dialog.locator('[data-og7="destination-provider-status"]')
  ).toHaveAttribute('data-og7-id', 'ready');
  expect(commands.map((entry) => entry.action)).toEqual(['check']);
});

test('undated failures never turn a code into an established cause', async ({
  page
}) => {
  const { state, commands } = await destinationFixture(page);
  Object.assign(state.feeds[0], {
    mode: 'live',
    connection: 'error',
    checkedAt: null,
    connectionFailureCode: 'ACCOUNT_MISMATCH'
  });
  const dialog = await openRadialConfiguration(page, 'access');
  await expect(
    dialog.locator('[data-og7="destination-connection-failure"]')
  ).toContainText('motif précis');
  await expect(
    dialog.locator('[data-og7="destination-connection-failure-code"]')
  ).toHaveCount(0);
  expect(commands).toEqual([]);
});

test('connection refresh keeps commands visible while reading and recovers after a failed read', async ({
  page
}) => {
  await page.clock.install();
  const { state, commands, failures } = await destinationFixture(page);
  state.feeds[0].mode = 'live';
  const dialog = await openRadialConfiguration(page, 'access');
  // Age a confirmed read, rather than advancing time while the first read is pending.
  await expect(
    dialog.locator('[data-og7="destination-provider-status"]')
  ).toHaveAttribute('data-og7-id', 'unchecked');
  await page.clock.fastForward(240000);
  await expect(
    dialog.locator('[data-og7="destination-provider-status"]')
  ).toHaveAttribute('data-og7-id', 'stale');
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    /\/api\/admin\/publication-automation(?:\?|$)/,
    async (route) => {
      if (route.request().method() === 'GET') await gate;
      await route.fallback();
    }
  );
  await dialog.locator('[data-og7="destination-refresh"]').click();
  await expect(
    dialog.locator('[data-og7="destination-refresh"]')
  ).toBeVisible();
  await expect(
    dialog.locator('[data-og7="destination-refresh"]')
  ).toBeDisabled();
  await expect(dialog.locator('[data-og7="destination-check"]')).toBeDisabled();
  await expect(
    dialog.locator('[data-og7="destination-provider-status"]')
  ).toHaveAttribute('data-og7-id', 'reading');
  release();
  await expect(
    dialog.locator('[data-og7="destination-refresh"]')
  ).toBeEnabled();
  await expect(
    dialog.locator('[data-og7="destination-provider-status"]')
  ).not.toHaveAttribute('data-og7-id', 'stale');
  expect(state.feeds[0].checkedAt).toBeNull();
  failures.read = true;
  await dialog.locator('[data-og7="destination-refresh"]').click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await expect(
    dialog.locator('[data-og7="destination-observation"]')
  ).toContainText('Aucune relecture confirmée');
  await expect(
    dialog.locator('[data-og7="destination-refresh"]')
  ).toBeEnabled();
  failures.read = false;
  await dialog.locator('[data-og7="destination-refresh"]').click();
  await expect(
    dialog.locator('[data-og7="destination-provider-status"]')
  ).toHaveAttribute('data-og7-id', 'unchecked');
  expect(commands).toEqual([]);
});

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
    await page
      .locator('[data-og7="engine-secondary-supervision"] > summary')
      .click();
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
      await page.locator('[data-og7="engine-publications"]').click();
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
      expect(inspectionBox!.width).toBeLessThanOrEqual(width);
      expect(inspectionBox!.x).toBeGreaterThanOrEqual(0);
      expect(scene!.width).toBeGreaterThan(0);
      await page.keyboard.press('Escape');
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
        .locator('[data-og7="engine-inspection-choice"]')
        .selectOption('preflight');
      if (width === 390) {
        await expect(
          page.locator('[data-og7="engine-publications"]')
        ).toBeVisible();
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
  await expect(page.locator('[data-og7="admin-shell-appearance"]')).toHaveCount(
    0
  );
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

for (const language of ['fr-CA', 'en'] as const) {
  for (const state of [
    'enabled',
    'disabled',
    'unavailable',
    'stale'
  ] as const) {
    test(`connector card shows ${state} separately from remote operation in ${language}`, async ({
      page
    }, info) => {
      const { options, writes } = await engineRoomFixture(page);
      await page.addInitScript(
        (language) => localStorage.setItem('openg7.language', language),
        language
      );
      options.snapshot = {
        ...options.snapshot,
        observedAt:
          state === 'stale'
            ? new Date(Date.now() - 240_000).toISOString()
            : options.snapshot.observedAt,
        preflight: {
          ...options.snapshot.preflight,
          connectorEnabled: state !== 'disabled',
          available: state !== 'unavailable'
        }
      };
      await page.goto(path + '?engine=preflight');
      const card = configurationNode(page, 'connector');
      const tone =
        state === 'enabled'
          ? 'enabled'
          : state === 'disabled'
            ? 'off'
            : 'unknown';
      await expect(card.locator('[data-og7="status-light"]')).toHaveAttribute(
        'data-tone',
        tone
      );
      if (state === 'enabled') {
        await expect(card).toContainText(
          language === 'fr-CA'
            ? 'Activé dans les réglages'
            : 'Enabled in settings'
        );
        await expect(
          page.locator(
            '[data-og7="engine-preflight"] [data-og7="status-light"][data-tone="unknown"]'
          )
        ).toHaveCount(2);
        await card.screenshot({
          path: info.outputPath('connector-enabled.png')
        });
        await page.locator('[data-og7="engine-inspector-close"]').click();
        const legend = page.locator('[data-og7="engine-light-legend"]');
        await expect(legend).toHaveCount(1);
        await legend.locator('summary').click();
        await expect(legend).toContainText(
          language === 'fr-CA'
            ? 'état inconnu ou fonctionnement non vérifié'
            : 'unknown or unverified operation'
        );
      }
      expect(writes).toEqual([]);
    });
  }
}

for (const language of ['fr-CA', 'en'] as const) {
  for (const active of [false, true]) {
    test(`workshop checkpoint explains connector transport ${active} in ${language} without commands`, async ({
      page
    }) => {
      const { options, writes } = await engineRoomFixture(page);
      await page.addInitScript(
        (language) => localStorage.setItem('openg7.language', language),
        language
      );
      options.snapshot = {
        ...options.snapshot,
        preflight: {
          ...options.snapshot.preflight,
          localPreparationEnabled: true,
          preparationTransport: 'connector',
          connectorEnabled: active
        }
      };
      await page.goto(path + '?engine=preflight');
      await configurationNode(page, 'preparation').click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toContainText(
        language === 'fr-CA'
          ? 'Le connecteur les transmet'
          : 'The connector sends them'
      );
      await expect(
        dialog.locator('[data-og7="workshop-connector-state"]')
      ).toHaveText(
        language === 'fr-CA'
          ? active
            ? 'Activé dans les réglages'
            : 'En pause'
          : active
            ? 'Enabled in settings'
            : 'Paused'
      );
      await expect(dialog).toContainText(
        language === 'fr-CA' ? 'examiner les propositions' : 'review proposals'
      );
      expect(writes).toEqual([]);
    });
  }
}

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

test('calendar inspection never widens a delivery filter or silently drops invalid filters', async ({
  page
}) => {
  const { reads, writes } = await engineRoomFixture(page);
  const workshopReads: string[] = [];
  await page.route(
    '**/api/admin/sponsorships/publication-workshop?*',
    (route) => {
      workshopReads.push(route.request().url());
      return route.fulfill({ status: 404, json: {} });
    }
  );
  await page.goto(
    path +
      '?engine=calendar&sponsorshipId=' +
      engineSponsorId +
      '&deliveryId=' +
      engineDeliveryId
  );
  const inspector = page.locator('[data-og7="engine-detail"]');
  await expect(inspector.locator('#calendar-ai-proposals')).toBeVisible();
  await expect(inspector.locator('openg7-admin-publication-chain')).toHaveCount(
    0
  );
  expect(workshopReads).toEqual([]);
  expect(reads).toEqual([
    '?sponsorshipId=' + engineSponsorId + '&deliveryId=' + engineDeliveryId
  ]);
  reads.length = 0;
  for (const filter of [
    'sponsorshipId=',
    'deliveryId=' + engineDeliveryId + '&deliveryId=' + engineDeliveryId
  ]) {
    await page.goto(path + '?engine=calendar&' + filter);
    await expect(
      page.locator('[data-og7="engine-room"] [role="alert"]').first()
    ).toBeVisible();
    await expect(inspector).toHaveCount(0);
  }
  expect(reads).toEqual([]);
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
  await page.goto(path + '?engine=publications');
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
    test(`inspection action console preserves context, keyboard and modal priority in ${language} at ${width}`, async ({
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
      await page.goto(path + '?engine=publications');
      const consolePanel = page.locator('[data-og7="engine-action-console"]');
      await expect(consolePanel).toBeVisible();
      await expect(page.locator('[data-og7="engine-guidance"]')).toHaveCount(1);
      await expect(
        page.locator('[data-og7="engine-detail"] [data-og7="engine-guidance"]')
      ).toHaveCount(1);
      await expect(
        page.locator('[data-og7="engine-detail"] [data-og7="engine-evidence"]')
      ).toBeVisible();
      expect(
        await consolePanel.evaluate((el) => getComputedStyle(el).position)
      ).toBe('static');
      await expect(
        page.locator('[data-og7="engine-console-identity"]')
      ).toHaveCount(1);
      await expect(
        page.locator(
          '[data-og7="engine-detail"] [data-og7="engine-overview-tab"]'
        )
      ).toHaveCount(1);
      await page.locator('[data-og7="engine-diagnostic-tab"]').click();
      await expect(
        page.locator('[data-og7="engine-diagnostics"]')
      ).toBeVisible();
      await page.locator('[data-og7="engine-overview-tab"]').click();
      await expect(
        page.locator('[data-og7="engine-diagnostics"]')
      ).not.toBeVisible();
      const first = (await consolePanel.boundingBox())!;
      const inspectorBox = (await page
        .locator('[data-og7="engine-detail"]')
        .boundingBox())!;
      expect(first.x).toBeGreaterThanOrEqual(inspectorBox.x);
      expect(first.width).toBeLessThanOrEqual(inspectorBox.width);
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
        .locator('[data-og7="engine-inspection-choice"]')
        .selectOption('preflight');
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
      expect(
        await page
          .locator('[data-og7="engine-detail"]')
          .evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
      ).toBe(true);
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
      .locator('[data-og7="engine-inspection-choice"]')
      .selectOption('openg7:linkedin');
    await expect(identity.locator('h2')).toContainText('LinkedIn');
    await expect(
      page.locator('[data-og7="engine-console-miniature"]')
    ).toHaveAttribute('data-symbol', 'in');
    await expect(
      page.locator('[data-og7="engine-overview-tab"]')
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(
      page.locator('[data-og7="engine-detail"] header h2')
    ).toContainText('LinkedIn');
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
    expect(
      await page
        .locator('[data-og7="engine-detail"]')
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
    ).toBe(true);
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
          ? '[data-og7="engine-preflight"]'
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
    await page.keyboard.press('Escape');
    await page
      .locator(
        width < 768
          ? '[data-og7="engine-preflight"]'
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
          ? '[data-og7="engine-preflight"]'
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

for (const width of [390, 1440]) {
  test(
    'compact connector console confirms, suspends and reconciles without duplicate commands at ' +
      width,
    async ({ page }, info) => {
      await engineRoomFixture(page);
      let enabled = false,
        version = 0,
        receipt: {
          requestId: string;
          enabled: boolean;
          version: number;
        } | null = null;
      const commands: Record<string, unknown>[] = [];
      let lose = false;
      await page.route(
        '**/api/admin/engine-room/preflight-connector*',
        (route) => {
          const r = route.request();
          if (r.method() === 'POST') {
            expect(r.headers()['content-type']).toBe('application/json');
            const input = r.postDataJSON();
            commands.push(input);
            enabled = input.enabled;
            version++;
            receipt = { requestId: input.requestId, enabled, version };
            if (lose) return route.abort('failed');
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
                new URL(r.url()).searchParams.get('requestId') ===
                receipt?.requestId
                  ? receipt
                  : null
            }
          });
        }
      );
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path + '?engine=preflight');
      await configurationNode(page, 'connector').click();
      const dialog = page.getByRole('dialog'),
        panel = dialog.locator('[data-og7="preflight-connector-control"]');
      await expect(panel).toHaveAttribute('data-mode', 'command');
      const toggle = panel.locator('[data-og7="connector-toggle"]');
      await expect(toggle).toBeInViewport();
      await expect(panel.locator('.command-deck')).toHaveCount(1);
      await expect(
        dialog.locator('[data-og7="engine-preflight-diagnostics"]')
      ).toHaveCount(0);
      await expect(
        dialog.locator('[data-og7="connector-sound-toggle"]')
      ).toHaveAttribute('aria-pressed', 'false');
      expect(commands).toHaveLength(0);
      await toggle.click();
      await expect(
        panel.locator('[data-og7="connector-confirm"]')
      ).toBeInViewport();
      expect(commands).toHaveLength(0);
      await panel.locator('[data-og7="connector-confirm"]').click();
      await expect(
        panel.locator('[data-og7="connector-control-status"]')
      ).toHaveAttribute('data-state', 'enabled');
      expect(commands).toHaveLength(1);
      await expect(
        panel.locator('[data-og7="connector-attempt-report"]')
      ).toHaveAttribute('data-outcome', 'confirmed');
      await dialog.screenshot({
        path: info.outputPath('connector-console.png')
      });
      lose = true;
      await toggle.click();
      await panel.locator('[data-og7="connector-confirm"]').click();
      await expect(
        panel.locator('[data-og7="connector-control-status"]')
      ).toHaveAttribute('data-state', 'disabled');
      expect(commands).toHaveLength(2);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1
        )
      ).toBe(true);
    }
  );
}
for (const scenario of [
  'denied',
  'blocked',
  'rejected',
  'uncertain'
] as const) {
  test(
    'compact console preserves safe action for ' + scenario,
    async ({ page }) => {
      await engineRoomFixture(page);
      let posts = 0;
      await page.route(
        '**/api/admin/engine-room/preflight-connector*',
        (route) => {
          if (route.request().method() === 'POST') {
            posts++;
            return scenario === 'uncertain'
              ? route.abort('failed')
              : route.fulfill({
                  status: 403,
                  json: { code: 'OWNER_REQUIRED' }
                });
          }
          return route.fulfill({
            json: {
              enabled: false,
              version: 0,
              target: 'synthetic-tenant',
              observedAt: new Date().toISOString(),
              canChange: scenario !== 'denied',
              blockers: scenario === 'blocked' ? ['relay_unavailable'] : [],
              receipt: null
            }
          });
        }
      );
      await page.goto(path + '?engine=preflight');
      await configurationNode(page, 'connector').click();
      const panel = page
        .getByRole('dialog')
        .locator('[data-og7="preflight-connector-control"]');
      if (scenario === 'denied' || scenario === 'blocked') {
        await expect(
          panel.locator('[data-og7="connector-toggle"]')
        ).toHaveCount(0);
        expect(posts).toBe(0);
        return;
      }
      await panel.locator('[data-og7="connector-toggle"]').click();
      await panel.locator('[data-og7="connector-confirm"]').click();
      await expect(panel).toHaveAttribute('data-mode', 'recovery');
      if (scenario === 'uncertain') {
        await expect(
          panel.locator('[data-og7="connector-refresh"]')
        ).toHaveCount(1);
        await expect(
          panel.locator('[data-og7="connector-toggle"]')
        ).toHaveCount(0);
        await panel.locator('[data-og7="connector-refresh"]').click();
        // The drawer intentionally refuses to close while the read is pending.
        await expect(panel).toHaveAttribute('aria-busy', 'false');
        expect(posts).toBe(1);
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).not.toBeVisible();
        await configurationNode(page, 'connector').click();
        await expect(
          panel.locator('[data-og7="connector-toggle"]')
        ).toHaveCount(0);
        expect(posts).toBe(1);
      } else {
        await expect(
          panel.locator('[data-og7="connector-attempt-report"]')
        ).toHaveAttribute('data-outcome', 'rejected');
        await expect(
          panel.locator('[data-og7="connector-control-error"]')
        ).not.toContainText('Impossible de confirmer');
      }
    }
  );
}
test('compact maintenance copies the existing prompt while its details stay collapsed', async ({
  page
}) => {
  await engineRoomFixture(page);
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text: string) => {
          document.documentElement.dataset.copiedPrompt = text;
        }
      }
    })
  );
  await page.route('**/api/admin/engine-room/preflight-connector*', (route) =>
    route.fulfill({
      json: {
        enabled: false,
        version: 0,
        target: 'synthetic-tenant',
        observedAt: new Date().toISOString(),
        canChange: true,
        blockers: ['relay_unavailable'],
        receipt: null
      }
    })
  );
  await page.goto(path + '?engine=preflight');
  await configurationNode(page, 'connector').click();
  const panel = page
    .getByRole('dialog')
    .locator('[data-og7="preflight-connector-control"]');
  await panel.locator('.primary-action button').click();
  await expect(panel).toHaveAttribute('data-mode', 'maintenance');
  const prompt = panel.locator('[data-og7="connector-developer-prompt-text"]');
  await expect(prompt).not.toBeVisible();
  await panel.locator('[data-og7="connector-developer-prompt-copy"]').click();
  await expect(page.locator('html')).toHaveAttribute(
    'data-copied-prompt',
    /PREFLIGHT_CONTROL_ENABLED/
  );
  await expect(prompt).not.toBeVisible();
});

for (const lostResponse of [false, true]) {
  test(`Preflight repair preparation requires confirmation and reconciles without replay, lost ${lostResponse}`, async ({
    page
  }) => {
    const { writes } = await engineRoomFixture(page);
    let posts = 0;
    let requestId = '';
    await page.route('**/api/admin/engine-room/preflight-connector*', (route) =>
      route.fulfill({
        json: {
          enabled: false,
          version: 0,
          target: 'synthetic-tenant',
          observedAt: new Date().toISOString(),
          canChange: false,
          blockers: ['not_configured'],
          receipt: null
        }
      })
    );
    await page.route('**/api/admin/engine-room/preflight-repair*', (route) => {
      const req = route.request(),
        url = new URL(req.url());
      const result = {
        schemaVersion: '1.0',
        caseId: '11111111-1111-4111-8111-111111111111',
        state: 'awaiting_authorization',
        consoleUrl: 'https://preflight.example/#repairs'
      };
      if (req.method() === 'POST') {
        posts++;
        const input = req.postDataJSON();
        expect(Object.keys(input).sort()).toEqual([
          'confirmation',
          'requestId'
        ]);
        expect(input.confirmation).toBe('PREPARE_REPAIR_DIAGNOSIS');
        requestId = input.requestId;
        return lostResponse
          ? route.abort('failed')
          : route.fulfill({ json: result });
      }
      if (url.searchParams.has('requestId')) {
        expect(url.searchParams.get('requestId')).toBe(requestId);
        return route.fulfill({ json: result });
      }
      return route.fulfill({
        json: {
          available: true,
          canPrepare: true,
          consoleUrl: result.consoleUrl
        }
      });
    });
    await page.goto(path + '?engine=preflight');
    await configurationNode(page, 'connector').click();
    await page.getByRole('dialog').locator('.primary-action button').click();
    const repair = page.locator('[data-og7="preflight-repair-preparation"]');
    await repair.locator('[data-og7="preflight-repair-prepare"]').click();
    expect(posts).toBe(0);
    await repair.locator('[data-og7="preflight-repair-confirm"]').click();
    if (lostResponse)
      await repair.locator('[data-og7="preflight-repair-reconcile"]').click();
    await expect(
      repair.locator('[data-og7="preflight-repair-result"]')
    ).toBeVisible();
    await expect(repair.getByRole('link')).toHaveAttribute(
      'href',
      'https://preflight.example/#repairs'
    );
    expect(posts).toBe(1);
    expect(writes).toHaveLength(1);
    expect(writes[0]).toContain('/api/admin/engine-room/preflight-repair');
  });
}

test('compact console stays accessible in English with unavailable audio', async ({
  page
}) => {
  await engineRoomFixture(page);
  await page.addInitScript(() => {
    localStorage.setItem('openg7.language', 'en');
    Object.defineProperty(window, 'AudioContext', {
      value: undefined,
      configurable: true
    });
  });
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
  await configurationNode(page, 'connector').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('[data-og7="connector-toggle"]')).toContainText(
    'Activate'
  );
  const sound = dialog.locator('[data-og7="connector-sound-toggle"]');
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-og7="admin-drawer"]')
        .analyze()
    ).violations
  ).toEqual([]);
});

for (const width of [390, 1440])
  test(`Calendrier AI displays private simulated slots and never starts work on open at ${width}`, async ({
    page
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    const fixture = await engineRoomFixture(page);
    fixture.options.snapshot = {
      ...fixture.options.snapshot,
      preflight: {
        ...fixture.options.snapshot.preflight,
        connectorEnabled: true,
        lastWorkerSeenAt: new Date().toISOString()
      },
      calendarAi: {
        available: true,
        partial: false,
        jobs: [
          {
            id: engineDeliveryId,
            contributionId: engineSponsorId,
            state: 'review_ready',
            errorCode: null,
            simulated: true,
            slots: [
              {
                id: 'fixed-option',
                startsAt: '2030-03-10T22:00:00Z',
                feedId: 'openg7:facebook',
                timezone: 'America/Toronto',
                reason: 'Synthetic fixed slot'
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
    await expect(turbine).toBeVisible();
    await expect(turbine.getByRole('button')).toContainText('Calendrier AI');
    await turbine.getByRole('button').click();
    await expect(page.locator('[data-og7="engine-detail"]')).toContainText(
      'IA simulée'
    );
    await expect(page.locator('[data-og7="engine-detail"]')).toContainText(
      'Synthetic fixed slot'
    );
    await expect(
      page.locator('[data-og7="engine-detail"] #calendar-ai-proposals > a')
    ).toHaveAttribute('href', '/admin/fundraiser/publications/calendar');
    expect(fixture.writes).toHaveLength(0);
    const fits = await turbine.evaluate(
      (el) =>
        el.getBoundingClientRect().width <= window.innerWidth &&
        el.scrollWidth <= el.clientWidth + 1
    );
    expect(fits).toBe(true);
    fixture.options.snapshot = {
      ...fixture.options.snapshot,
      preflight: {
        ...fixture.options.snapshot.preflight,
        lastWorkerSeenAt: '2000-01-01T00:00:00Z'
      }
    };
    await page.locator('[data-og7="engine-room-refresh"]').click();
    await expect(turbine.locator('openg7-engine-motor')).toHaveAttribute(
      'data-state',
      'unknown'
    );
  });
