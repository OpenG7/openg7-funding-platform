import { createHash, randomUUID } from 'node:crypto';

import { publicationFeedSettingsSnapshot } from '@openg7/funding-core';
import sharp from 'sharp';
import type {
  AdminAuditLogResponse,
  AdminSponsorshipsResponse,
  AdminSponsorshipInvoicesResponse,
  FundTransparencyPublicResponse,
  PublicationAutomationCommand,
  PublicationAutomationState,
  PublicationDelivery,
  PublicationFeedId,
  SponsorshipMediaResponse,
  ModerationContent,
  ModerationDecisionRecord
} from '@openg7/funding-core';

import {
  openFollowupPanel,
  openFollowupPresentation
} from './support/acceptance-followup-presentation.js';
import { completePublicationModeration } from './support/acceptance-moderation.js';
import { completeModeration } from './support/moderation.js';
import {
  openPublicationReview,
  openSponsorshipWebsiteSettings,
  openDeclaredSponsorshipTracking,
  openSponsorshipModeration
} from './support/sponsorship-dossier.js';
import { signInAsAdmin, adminSessionHeaders } from './support/admin-auth.js';
import { runAcceptancePublicationWorker } from './support/acceptance-publication-worker.js';
import { test, expect } from './support/test.js';
import { acceptDisplayedSponsorshipOffer } from './support/acceptance-offer.js';
import { setAcceptanceSponsorshipAmount } from './support/acceptance-sponsorship-amount.js';
import {
  confirmAcceptanceMediaUsage,
  setupAcceptanceMediaUsageViaApi
} from './support/acceptance-media-usage.js';
import {
  approveAcceptanceMedia,
  selectAcceptanceWebsiteMedia,
  prepareAcceptanceMediaPlan,
  executeAcceptanceMediaPlan
} from './support/acceptance-media-review.js';

const automation = '/api/admin/publication-automation';
const cockpit = '/admin/fundraiser/publications/automation';
const feeds: PublicationFeedId[] = ['openg7:facebook', 'openg7:linkedin'];
interface Receipt {
  requests: { deliveryId: string; accepted: boolean }[];
  posts: {
    deliveryId: string;
    message: string;
    feedId: string;
    mediaId: string | null;
    mediaSha256: string | null;
  }[];
}

for (const change of ['replace-logo', 'delete-photo'] as const) {
  test(`approved media ${change}: revoke old deliveries and explicitly authorize the revised publication`, async ({
    page: admin,
    context,
    request
  }, info) => {
    test.skip(
      process.env.OPENG7_E2E_ISOLATED !== '1',
      'Disposable simulation only.'
    );
    test.setTimeout(300000);
    context.setDefaultTimeout(15000);
    const stub = process.env.STRIPE_STUB_BASE_URL!;
    const name = 'Atelier initial ' + randomUUID().slice(0, 8);
    let selectedMediaId: string | null = null;
    let deletionRequestId: string | null = null;
    const email = `media-${randomUUID()}@simulation.example.test`;
    const errors: string[] = [];
    admin.on('pageerror', (error) => errors.push(error.message));
    const get = async <T>(url: string, authenticated = true): Promise<T> => {
      const response = await request.get(
        url,
        authenticated ? { headers: await adminSessionHeaders(request) } : {}
      );
      expect(response.ok(), url).toBe(true);
      return response.json() as Promise<T>;
    };
    const command = async (data: PublicationAutomationCommand) => {
      const response = await request.post(automation, {
        headers: await adminSessionHeaders(request),
        data
      });
      expect(response.ok(), await response.text()).toBe(true);
      return response.json();
    };
    const state = () => get<PublicationAutomationState>(automation);
    const delivery = async (id: string) => {
      const found = (await state()).deliveries.find((job) => job.id === id);
      expect(found).toBeTruthy();
      return found!;
    };
    const receipt = (id: string) =>
      get<Receipt>(stub + '/__test__/social/receipts?deliveryId=' + id, false);
    const totals = async () => {
      const value = await get<FundTransparencyPublicResponse>(
        '/api/public/fund-transparency',
        false
      );
      return {
        received: Math.round(value.total_received * 100),
        count: value.contributions_count
      };
    };
    const setWorker = async (enabled: boolean) => {
      const current = await state();
      if (current.workerEnabled === enabled) return;
      await command({
        action: 'worker',
        enabled,
        version: current.workerVersion,
        confirmation: enabled ? 'enable-worker' : 'disable-worker'
      });
    };
    const tick = (now: Date) =>
      expect
        .poll(() => runAcceptancePublicationWorker(now), {
          timeout: 15000,
          intervals: [100, 500, 1000]
        })
        .toBe(true);
    const openDelivery = async (id: string) => {
      await admin.goto(cockpit + '?deliveryId=' + id);
      const dialog = admin.getByRole('dialog', { name: 'Publication finale' });
      await expect(dialog).toBeVisible();
      return dialog;
    };
    const editDelivery = async (
      job: PublicationDelivery,
      message: string,
      due: Date
    ) => {
      const dialog = await openDelivery(job.id);
      await dialog
        .getByRole('button', { name: 'Modifier', exact: true })
        .click();
      await dialog.getByLabel('Texte exact à publier').fill(message);
      await dialog
        .locator('select[name="media"]')
        .selectOption(selectedMediaId ?? '');
      const local = await admin.evaluate((iso) => {
        const date = new Date(iso);
        return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 16);
      }, due.toISOString());
      await dialog.locator('input[name="date"]').fill(local);
      const saved = admin.waitForResponse(
        (r) => r.url().endsWith(automation) && r.request().method() === 'POST'
      );
      await dialog
        .getByRole('button', { name: 'Enregistrer le brouillon' })
        .click();
      expect((await saved).ok()).toBe(true);
      expect((await delivery(job.id)).status).toBe('draft');
      return dialog;
    };
    const authorize = async (
      job: PublicationDelivery,
      message: string,
      due: Date
    ) => {
      const dialog = await editDelivery(job, message, due);
      await dialog.getByRole('checkbox', { name: /J’approuve/ }).check();
      const approved = admin.waitForResponse(
        (response) =>
          response.url().endsWith(automation) &&
          response.request().method() === 'POST'
      );
      await dialog
        .getByRole('button', { name: 'Accepter et programmer' })
        .click();
      await completePublicationModeration(admin);
      const response = await approved;
      expect(response.ok(), await response.text()).toBe(true);
      expect(response.request().postDataJSON()).toMatchObject({
        action: 'approve',
        id: job.id,
        confirmation: job.id,
        moderationDecision: { level: 'N0' }
      });
      await expect(dialog).toContainText('Autorisée');
      return delivery(job.id);
    };
    const initial = await state();
    expect(initial.feeds.every((f) => f.mode === 'mock')).toBe(true);
    const before = await totals();
    const company = await context.newPage();
    company.on('pageerror', (error) => errors.push(error.message));
    await company.setViewportSize({ width: 390, height: 844 });
    let jobs: PublicationDelivery[] = [];
    try {
      await setWorker(false);
      for (const feed of initial.feeds.filter((f) => !feeds.includes(f.id))) {
        await command({
          action: 'settings',
          expectedSettings: publicationFeedSettingsSnapshot(feed),
          settings: { ...feed, autoPrepare: false }
        });
      }
      for (const id of feeds) {
        await command({
          action: 'settings',
          expectedSettings: publicationFeedSettingsSnapshot(
            (await state()).feeds.find((f) => f.id === id)!
          ),
          settings: {
            id,
            paused: true,
            autoPrepare: false,
            timezone: 'UTC',
            weekdays: [0, 1, 2, 3, 4, 5, 6],
            localTime: change === 'replace-logo' ? '08:21' : '08:22',
            capacity: 1,
            horizonDays: 28
          }
        });
        await command({ action: 'check', feedId: id });
      }
      await company.goto('/fonds-des-batisseurs?intent=sponsorship#support');
      const form = company.locator('[data-og7="contribution-form"]');
      await expect(
        form.getByRole('button', { name: /Commandite d'entreprise/ })
      ).toHaveAttribute('aria-pressed', 'true');
      await setAcceptanceSponsorshipAmount(form, 500);
      await form.getByRole('checkbox').nth(0).check();
      await form.locator('#public-display-name').fill(name);
      await form.getByRole('checkbox').nth(1).uncheck();
      await form.getByRole('checkbox').nth(2).check();
      await acceptDisplayedSponsorshipOffer(form);
      await form.locator('button[type="submit"]').click();
      await expect(company).toHaveURL(/\/checkout\/cs_test_/);
      const sessionId = new URL(company.url()).pathname.split('/').at(-1)!;
      const session = await get<{ client_reference_id: string }>(
        stub + '/v1/checkout/sessions/' + sessionId,
        false
      );
      await company.getByLabel('Courriel simulé').fill(email);
      await company
        .getByRole('button', { name: 'Confirmer le paiement simulé' })
        .click();
      await openFollowupPanel(company, 'organization');
      await expect(company.locator('#followup-companyName')).toBeVisible();
      const sponsor = async () => {
        const result = await get<AdminSponsorshipsResponse>(
          '/api/admin/sponsorships?search=' + session.client_reference_id
        );
        expect(result.items).toHaveLength(1);
        return result.items[0]!;
      };
      const id = (await sponsor()).id;
      const invoices = () =>
        get<AdminSponsorshipInvoicesResponse>(
          '/api/admin/sponsorship-invoices?contributionId=' + id
        );
      await expect
        .poll(async () => (await invoices()).invoices[0]?.last_email_status)
        .toBe('sent');
      const originalInvoices = (await invoices()).invoices;
      expect(originalInvoices).toHaveLength(1);
      await company.locator('#followup-companyName').fill(name);
      await company
        .locator('#followup-contactName')
        .fill('Contact synthétique');
      await company.locator('#followup-contactEmail').fill(email);
      await openFollowupPresentation(company);
      await openFollowupPanel(company, 'media-section');
      await company
        .locator('#followup-websiteUrl')
        .fill('https://simulation.example.test');
      const buffer = await sharp({
        create: { width: 800, height: 600, channels: 3, background: '#28556e' }
      })
        .png()
        .toBuffer();
      for (const [kind, filename] of [
        ['logo', 'logo.png'],
        ['photo', 'photo.png'],
        ['photo', 'backup.png']
      ]) {
        const uploaded = company.waitForResponse(
          (r) =>
            r.url().includes('/sponsorship-followup/media') &&
            r.request().method() === 'POST'
        );
        await company
          .locator('[data-og7="followup-upload-images"]')
          .setInputFiles({ name: filename!, mimeType: 'image/png', buffer });
        await confirmAcceptanceMediaUsage(company, {
          description: 'Présentation synthétique',
          filename: filename!,
          logo: kind === 'logo'
        });
        expect((await uploaded).ok()).toBe(true);
        await expect(
          company.locator('[data-og7="media-upload-attempt"]')
        ).toHaveCount(0);
        await setupAcceptanceMediaUsageViaApi(company, filename!, {
          channels: ['website', 'facebook', 'linkedin']
        });
      }
      const submission = company.waitForResponse(
        (r) =>
          r.url().endsWith('/sponsorship-followup/details') &&
          r.request().method() === 'POST'
      );
      await company
        .getByRole('button', { name: 'Soumettre mes informations à l’équipe' })
        .click();
      const token = (await submission).request().postDataJSON().token as string;
      await expect(
        company
          .getByRole('status')
          .filter({ hasText: /Informations enregistrées/ })
      ).toBeVisible();
      await signInAsAdmin(admin);
      await admin.goto(
        '/admin/fundraiser/sponsors?sponsorshipId=' + id + '&tab=media'
      );
      const pendingMedia = (
        await get<SponsorshipMediaResponse>(
          '/api/admin/sponsorships/media?contributionId=' + id
        )
      ).assets.filter((asset) => asset.reviewStatus !== 'approved');
      expect(pendingMedia).toHaveLength(3);
      // Fixture preparation uses the real versioned API; the dossier gallery is intentionally empty.
      await approveAcceptanceMedia(
        admin,
        request,
        id,
        pendingMedia.map((asset) => asset.id)
      );
      for (const asset of pendingMedia) {
        const query = new URLSearchParams({
          subjectType: 'media',
          subjectId: asset.id
        });
        const content = await get<ModerationContent>(
          '/api/admin/moderation/content?' + query
        );
        const decisions = await get<{ items: ModerationDecisionRecord[] }>(
          '/api/admin/moderation/decisions?' + query
        );
        expect(decisions.items).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              id: content.currentDecisionId,
              level: 'N0',
              contentVersion: content.contentVersion,
              contentFingerprint: content.fingerprint
            })
          ])
        );
      }
      await expect
        .poll(async () =>
          (
            await get<SponsorshipMediaResponse>(
              '/api/admin/sponsorships/media?contributionId=' + id
            )
          ).assets.every((a) => a.reviewStatus === 'approved')
        )
        .toBe(true);
      const assets = async () =>
        (
          await get<SponsorshipMediaResponse>(
            '/api/admin/sponsorships/media?contributionId=' + id
          )
        ).assets;
      let originalAsset = (await assets()).find(
        (a) =>
          a.kind === (change === 'replace-logo' ? 'logo' : 'supporting_image')
      )!;
      selectedMediaId = originalAsset.id;
      // Media selection requires an approved dossier; website visibility remains separate.
      await admin.goto(
        '/admin/fundraiser/sponsors?sponsorshipId=' + id + '&tab=publication'
      );
      const review = await openPublicationReview(admin);
      await review.locator('[data-og7="sponsorship-approve"]').click();
      await completeModeration(admin);
      await expect
        .poll(async () => (await sponsor()).sponsor_review_status)
        .toBe('approved');
      const selectWebsiteMedia = async (assetId: string) => {
        await selectAcceptanceWebsiteMedia(admin, request, id, [assetId]);
      };
      const initialAssets = await assets();
      for (const kind of ['logo', 'supporting_image'] as const) {
        const selected =
          kind === originalAsset.kind
            ? originalAsset
            : initialAssets.find((asset) => asset.kind === kind)!;
        await selectWebsiteMedia(selected.id);
      }
      originalAsset = (await assets()).find(
        (asset) => asset.id === originalAsset.id
      )!;
      for (const feedId of feeds) await command({ action: 'prepare', feedId });
      jobs = (await state()).deliveries.filter((j) =>
        j.sponsors.some((s) => s.id === id)
      );
      expect(jobs.map((j) => j.feedId).sort()).toEqual(feeds);
      expect(jobs.every((j) => j.sponsors.length === 1)).toBe(true);
      const originalDue = new Date(
        Math.ceil((Date.now() + 180000) / 60000) * 60000
      );
      for (let index = 0; index < jobs.length; index++) {
        jobs[index] = await authorize(
          jobs[index]!,
          `${jobs[index]!.message}\n\nMerci à ${name}. Commandite rémunérée, recette simulée.`,
          originalDue
        );
      }
      await test.step('Release website visibility separately and verify the current public media', async () => {
        await admin.goto(
          '/admin/fundraiser/sponsors?sponsorshipId=' + id + '&tab=publication'
        );
        await openSponsorshipWebsiteSettings(admin);
        await admin.getByLabel(/Slug public/i).fill('media-' + id);
        await openDeclaredSponsorshipTracking(admin);
        await admin.getByLabel(/Destination feed/i).selectOption('openg7');
        await admin
          .getByRole('combobox', {
            name: 'Statut de suivi déclaré',
            exact: true
          })
          .selectOption('planned');
        await admin
          .getByLabel(/Resume public/i)
          .fill('Présentation publique synthétique.');
        await admin.locator('[data-og7="publication-tracking-save"]').click();
        await expect(
          admin.getByText('Paramètres de suivi enregistrés', { exact: true })
        ).toBeVisible();
        expect(
          (
            await request.get('/api/public/sponsor-media/' + originalAsset.id)
          ).status()
        ).toBe(404);
        // Saving the public summary changes the dossier's editorial revision.
        const moderation = await openSponsorshipModeration(admin);
        await moderation.getByRole('combobox').first().selectOption('N0');
        const moderated = admin.waitForResponse(
          (response) =>
            response.url().endsWith('/api/admin/moderation/decisions') &&
            response.request().method() === 'POST'
        );
        await moderation.locator('[data-og7="moderation-open"]').click();
        await completeModeration(admin);
        const moderationResponse = await moderated;
        expect(moderationResponse.ok(), await moderationResponse.text()).toBe(
          true
        );
        expect(await moderationResponse.json()).toMatchObject({
          decision: {
            subject: { type: 'sponsorship', id },
            level: 'N0',
            state: 'active'
          }
        });
        await admin.locator('[data-og7="website-visibility"]').click();
        await admin.locator('[data-og7="confirm-action"]').click();
        await expect(
          admin.locator('[data-og7="publication-website"]')
        ).toContainText('Fiche visible');
      });
      const publicPath = '/api/public/sponsor-media/' + originalAsset.id;
      const originalPublic = await request.get(publicPath);
      expect(originalPublic.status()).toBe(200);
      expect(originalPublic.headers()['cache-control']).toBe('no-store');
      const oldHash = createHash('sha256')
        .update(
          await sharp(await originalPublic.body())
            .rotate()
            .jpeg({ quality: 90 })
            .toBuffer()
        )
        .digest('hex');
      // Use the browser cache as well as a fresh HTTP request when testing revocation.
      expect(
        await company.evaluate(
          async (url) => (await fetch(url)).status,
          publicPath
        )
      ).toBe(200);
      const removeData = {
        assetId: originalAsset.id,
        expectedVersion: originalAsset.version
      };
      await test.step('An approved asset cannot be deleted by its sponsor or without administrator confirmation', async () => {
        const sponsorDelete = await request.post(
          '/api/sponsorship-followup/media/delete',
          { data: { ...removeData, token, confirmed: true } }
        );
        expect(sponsorDelete.status()).toBe(409);
        const noAuth = await request.post(
          '/api/admin/sponsorships/media/delete',
          { data: { ...removeData, confirmation: originalAsset.id } }
        );
        expect([401, 403]).toContain(noAuth.status());
        const noConfirmation = await request.post(
          '/api/admin/sponsorships/media/delete',
          { headers: await adminSessionHeaders(request), data: removeData }
        );
        expect(noConfirmation.status()).toBe(400);
        expect(await noConfirmation.json()).toMatchObject({
          code: 'CONFIRMATION_REQUIRED'
        });
        const stale = await request.post(
          '/api/admin/sponsorships/media/delete',
          {
            headers: await adminSessionHeaders(request),
            data: {
              ...removeData,
              expectedVersion: '2000-01-01 00:00:00+00',
              confirmation: originalAsset.id
            }
          }
        );
        expect(stale.status()).toBe(409);
        expect((await request.get(publicPath)).status()).toBe(200);
        const plan = await prepareAcceptanceMediaPlan(request, id, 'delete', [
          originalAsset.id
        ]);
        const unreviewed = await request.post(
          '/api/admin/sponsorships/media/batch/execute',
          {
            headers: await adminSessionHeaders(request),
            data: {
              requestId: randomUUID(),
              planId: plan.id,
              confirmation: plan.id,
              humanReviewed: false
            }
          }
        );
        expect(unreviewed.status()).toBe(400);
        expect(await unreviewed.json()).toMatchObject({
          code: 'CONFIRMATION_REQUIRED'
        });
        // Planning alone and an unconfirmed execution must preserve the asset.
        expect((await assets()).some((a) => a.id === originalAsset.id)).toBe(
          true
        );
        deletionRequestId = (await executeAcceptanceMediaPlan(request, plan))
          .requestId;
        expect(
          (await assets()).some((asset) => asset.id === originalAsset.id)
        ).toBe(false);
      });
      expect((await request.get(publicPath)).status()).toBe(404);
      expect(
        (
          await request.get(
            '/api/admin/sponsorships/media/content/' + originalAsset.id,
            { headers: await adminSessionHeaders(request) }
          )
        ).status()
      ).toBe(404);
      expect(
        (
          await request.get(
            '/api/sponsorship-followup/media/content/' + originalAsset.id,
            { headers: { 'x-sponsorship-followup-token': token } }
          )
        ).status()
      ).toBe(404);
      expect(
        await company.evaluate(
          async (url) => (await fetch(url)).status,
          publicPath
        )
      ).toBe(404);
      expect(
        JSON.stringify(await get('/api/public/sponsorships', false))
      ).not.toContain(originalAsset.id);
      selectedMediaId = null;
      let expectedHash: string | null = null;
      if (change === 'replace-logo') {
        await company.reload();
        await openFollowupPanel(company, 'organization');
        await openFollowupPanel(company, 'media-section');
        await company
          .getByRole('button', { name: 'Modifier mes informations' })
          .click();
        const uploaded = company.waitForResponse(
          (r) =>
            r.url().includes('/sponsorship-followup/media') &&
            r.request().method() === 'POST'
        );
        const replacement = await sharp({
          create: {
            width: 800,
            height: 600,
            channels: 3,
            background: '#bd5728'
          }
        })
          .png()
          .toBuffer();
        await company
          .locator('[data-og7="followup-upload-images"]')
          .setInputFiles({
            name: 'replacement.png',
            mimeType: 'image/png',
            buffer: replacement
          });
        await confirmAcceptanceMediaUsage(company, {
          description: 'Nouveau logo synthétique',
          filename: 'replacement.png',
          logo: true
        });
        expect((await uploaded).ok()).toBe(true);
        await setupAcceptanceMediaUsageViaApi(company, 'replacement.png', {
          channels: ['website', 'facebook', 'linkedin']
        });
        const pending = (await assets()).find((a) => a.kind === 'logo')!;
        selectedMediaId = pending.id;
        expect(pending.reviewStatus).toBe('pending_review');
        expect(
          (
            await request.get('/api/public/sponsor-media/' + pending.id)
          ).status()
        ).toBe(404);
        expect(
          JSON.stringify(await get('/api/public/sponsorships', false))
        ).not.toContain(pending.id);
        // Reviewing and selecting a replacement before the worker runs must
        // not revive an old delivery or its retired image.
        await approveAcceptanceMedia(admin, request, id, [pending.id]);
        // Approval alone keeps the newly uploaded asset private. The website
        // selection below is an explicit decision for this exact reviewed asset.
        expect(
          (
            await request.get('/api/public/sponsor-media/' + pending.id)
          ).status()
        ).toBe(404);
        await selectWebsiteMedia(pending.id);
        await expect
          .poll(
            async () =>
              (await assets()).find((a) => a.id === pending.id)?.reviewStatus
          )
          .toBe('approved');
        expect(
          (
            await request.get('/api/public/sponsor-media/' + pending.id)
          ).status()
        ).toBe(200);
        // The already authorized text remains visible while the optional media
        // is reviewed separately. Retired media must never become reachable.
        expect((await sponsor()).sponsor_review_status).toBe('approved');
        expect((await request.get(publicPath)).status()).toBe(404);
        expect(
          JSON.stringify(await get('/api/public/sponsorships', false))
        ).not.toContain(originalAsset.id);
        const preview = await request.get(
          '/api/admin/sponsorships/media/content/' + pending.id,
          { headers: await adminSessionHeaders(request) }
        );
        expect(preview.ok()).toBe(true);
        expectedHash = createHash('sha256')
          .update(
            await sharp(await preview.body())
              .rotate()
              .jpeg({ quality: 90 })
              .toBuffer()
          )
          .digest('hex');
        expect(expectedHash).not.toBe(oldHash);
      }
      for (const job of jobs)
        expect(await delivery(job.id)).toMatchObject({
          status: 'blocked',
          version: job.version + 1,
          approvedAt: null,
          errorCode: 'MEDIA_CHANGED',
          mediaId: originalAsset.id
        });
      await setWorker(true);
      await expect
        .poll(
          async () => {
            await runAcceptancePublicationWorker(new Date());
            return (await state()).deliveries
              .filter((j) => jobs.some((old) => old.id === j.id))
              .map((j) => j.status);
          },
          { timeout: 15000, intervals: [100, 500, 1000] }
        )
        .toEqual(['blocked', 'blocked']);
      expect(Date.now()).toBeLessThan(originalDue.getTime());
      for (const job of jobs) {
        expect(await delivery(job.id)).toMatchObject({
          errorCode: 'MEDIA_CHANGED',
          approvedAt: null,
          attempts: 0,
          publishedAt: null,
          version: job.version + 1
        });
        const captured = await receipt(job.id);
        expect(captured.requests).toHaveLength(0);
        expect(captured.posts).toHaveLength(0);
        const stale = await request.post(automation, {
          headers: await adminSessionHeaders(request),
          data: {
            action: 'approve',
            id: job.id,
            version: job.version,
            confirmation: job.id
          }
        });
        expect(stale.status()).toBe(409);
        expect(await stale.json()).toMatchObject({ code: 'VERSION_CONFLICT' });
        const blocked = await delivery(job.id);
        const direct = await request.post(automation, {
          headers: await adminSessionHeaders(request),
          data: {
            action: 'approve',
            id: job.id,
            version: blocked.version,
            confirmation: job.id
          }
        });
        expect(direct.status()).toBe(409);
        expect(await direct.json()).toMatchObject({
          code: 'APPROVAL_UNAVAILABLE'
        });
      }
      const dialog = await openDelivery(jobs[0]!.id);
      const explanation = dialog.locator(
        '[data-og7="publication-media-blocker"]'
      );
      await expect(dialog.getByRole('alert')).toHaveCount(0);
      await expect(explanation).toContainText(
        'Une nouvelle autorisation est nécessaire pour chaque destination.'
      );
      await dialog.screenshot({
        path: info.outputPath('media-blocked.png')
      });
      await explanation.getByRole('link', { name }).click();
      await expect(admin).toHaveURL(new RegExp('sponsorshipId=' + id));

      await test.step('Select the revised media or text-only content and explicitly authorize each destination', async () => {
        await setWorker(false);
        const due = new Date(Math.ceil((Date.now() + 60000) / 60000) * 60000);
        for (let index = 0; index < jobs.length; index++) {
          jobs[index] = await authorize(
            jobs[index]!,
            `${jobs[index]!.message}\n\nMerci à ${name}. Visuel révisé et approuvé. Commandite rémunérée, recette simulée.`,
            due
          );
        }
        expect(jobs.map((job) => job.scheduledAt)).toEqual([
          due.toISOString(),
          due.toISOString()
        ]);
        const authorizedDue = new Date(jobs[0]!.scheduledAt);
        expect((await sponsor()).sponsor_review_status).toBe('approved');
        for (const feedId of feeds) {
          const feed = (await state()).feeds.find((f) => f.id === feedId)!;
          await command({
            action: 'settings',
            expectedSettings: publicationFeedSettingsSnapshot(feed),
            settings: { ...feed, paused: false }
          });
        }
        await setWorker(true);
        await company.close();
        await admin.close();
        await tick(new Date(authorizedDue.getTime() - 1));
        for (const job of jobs) {
          expect(await delivery(job.id)).toMatchObject({
            status: 'approved',
            scheduledAt: job.scheduledAt,
            approvedAt: job.approvedAt,
            version: job.version,
            attempts: 0,
            publishedAt: null
          });
          const captured = await receipt(job.id);
          expect(captured.requests).toHaveLength(0);
          expect(captured.posts).toHaveLength(0);
        }
        await expect
          .poll(
            async () => {
              await runAcceptancePublicationWorker(authorizedDue);
              return (await state()).deliveries
                .filter((j) => jobs.some((old) => old.id === j.id))
                .map((j) => j.status);
            },
            { timeout: 15000, intervals: [100, 500, 1000] }
          )
          .toEqual(['published', 'published']);
        const published = await Promise.all(
          jobs.map((job) => delivery(job.id))
        );
        await tick(authorizedDue);
        expect(await Promise.all(jobs.map((job) => delivery(job.id)))).toEqual(
          published
        );
      });
      for (const job of jobs) {
        expect(await delivery(job.id)).toMatchObject({
          attempts: 1,
          mode: 'mock',
          errorCode: null
        });
        const captured = await receipt(job.id);
        expect(captured.requests).toHaveLength(1);
        expect(captured.posts).toHaveLength(1);
        expect(captured.posts[0]).toMatchObject({
          deliveryId: job.id,
          message: job.message,
          feedId: job.feedId,
          mediaId: selectedMediaId,
          mediaSha256: expectedHash
        });
        expect(captured.posts[0]!.mediaId).not.toBe(originalAsset.id);
      }
      expect((await invoices()).invoices).toEqual(originalInvoices);
      expect(await totals()).toEqual({
        received: before.received + 50000,
        count: before.count + 1
      });
      expect(await sponsor()).toMatchObject({
        payment_status: 'paid',
        sponsor_review_status: 'approved',
        sponsor_company_name: name
      });
      const publicData = JSON.stringify(
        await get('/api/public/sponsorships', false)
      );
      expect(publicData).toContain(name);
      expect(publicData).not.toContain(originalAsset.id);
      const audit = (await get<AdminAuditLogResponse>('/api/admin/audit-log'))
        .entries;
      const deletionAudit = audit.filter(
        (e) =>
          e.entity_id === id &&
          e.action === 'sponsorship.media.workspace.delete' &&
          e.metadata.requestId === deletionRequestId
      );
      expect(deletionAudit).toHaveLength(1);
      for (const job of jobs) {
        const entries = audit.filter((e) => e.entity_id === job.id);
        const invalidations = entries.filter(
          (e) => e.action === 'publication_automation.media_invalidated'
        );
        expect(invalidations).toHaveLength(1);
        expect(invalidations[0]).toMatchObject({
          actor: deletionAudit[0]!.actor,
          metadata: {
            code: 'MEDIA_CHANGED',
            mediaId: originalAsset.id,
            assetIds: [originalAsset.id],
            previousStatus: 'approved',
            requestId: deletionRequestId
          }
        });
        expect(
          entries.filter((e) => e.action === 'publication_automation.approve')
        ).toHaveLength(2);
        expect(
          entries.filter((e) => e.action === 'publication_automation.published')
        ).toHaveLength(1);
        expect(
          entries.filter((e) => e.action === 'publication_automation.claim')
        ).toHaveLength(1);
      }
      await info.attach('sponsorship-media-evidence', {
        contentType: 'application/json',
        body: JSON.stringify(
          {
            providers: 'simulated',
            publicationWorkerClock: 'controlled',
            mediaChange: change,
            removedMediaId: originalAsset.id,
            expectedMediaId: selectedMediaId,
            expectedJpegHash: expectedHash,
            contributionId: id,
            invoiceId: originalInvoices[0]!.id,
            after: await totals(),
            deliveries: await Promise.all(jobs.map((j) => delivery(j.id))),
            receipts: await Promise.all(jobs.map((j) => receipt(j.id)))
          },
          null,
          2
        )
      });
      expect(errors).toEqual([]);
    } finally {
      await setWorker(false);
      for (const feed of initial.feeds) {
        await command({
          action: 'settings',
          expectedSettings: publicationFeedSettingsSnapshot(
            (await state()).feeds.find((f) => f.id === feed.id)!
          ),
          settings: { ...feed }
        });
      }
      if (!company.isClosed()) await company.close();
    }
  });
}
