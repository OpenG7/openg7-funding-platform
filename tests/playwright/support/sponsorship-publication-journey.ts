import { randomUUID } from 'node:crypto';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { publicationFeedSettingsSnapshot } from '@openg7/funding-core';
import type {
  APIRequestContext,
  BrowserContext,
  Page,
  PlaywrightWorkerArgs,
  TestInfo
} from '@playwright/test';
import sharp from 'sharp';
import type {
  AdminAuditLogResponse,
  AdminPublicationBatchesResponse,
  AdminPublicationDraftsResponse,
  AdminSponsorshipsResponse,
  AdminSponsorshipProgressResponse,
  ContributionActivityResponse,
  PublicationAutomationCommand,
  PublicationAutomationState,
  PublicationDelivery,
  PublicationFeedId,
  PublicSponsorshipsResponse,
  SponsorshipMediaResponse
} from '@openg7/funding-core';

import {
  openFollowupPanel,
  openFollowupPresentation
} from './acceptance-followup-presentation.js';
import { completePublicationModeration } from './acceptance-moderation.js';
import { signInAsAdmin, adminSessionHeaders } from './admin-auth.js';
import { acceptDisplayedSponsorshipOffer } from './acceptance-offer.js';
import { createAcceptanceCollectivePartner } from './acceptance-collective-partner.js';
import { approveAcceptanceSponsorshipDossier } from './acceptance-sponsorship-dossier.js';
import {
  confirmAcceptanceMediaUsage,
  setupAcceptanceMediaUsageViaApi
} from './acceptance-media-usage.js';
import {
  approveAcceptanceMedia,
  selectAcceptanceWebsiteMedia
} from './acceptance-media-review.js';
import { acceptanceSql } from './acceptance-database.js';
import { runAcceptancePublicationWorker } from './acceptance-publication-worker.js';
import { completeModeration, currentModerationApproval } from './moderation.js';
import {
  openSponsorshipWebsiteSettings,
  openDeclaredSponsorshipTracking,
  openSponsorshipModeration
} from './sponsorship-dossier.js';
import { test, expect } from './test.js';
import {
  prepareAndAdoptAcceptancePreflight,
  observeAcceptancePreflightRemainder
} from './acceptance-preflight.js';

const automationUrl = '/api/admin/publication-automation';
const cockpit = '/admin/fundraiser/publications/automation';
const feeds: PublicationFeedId[] = ['openg7:facebook', 'openg7:linkedin'];

export async function sponsorshipPublicationJourney(
  {
    page,
    context,
    request,
    playwright,
    baseURL
  }: {
    page: Page;
    context: BrowserContext;
    request: APIRequestContext;
    playwright: PlaywrightWorkerArgs['playwright'];
    baseURL?: string;
  },
  info: TestInfo,
  withPreflight = false
) {
  test.skip(
    process.env.OPENG7_E2E_ISOLATED !== '1',
    'Disposable simulation only.'
  );
  test.setTimeout(720000);
  context.setDefaultTimeout(15000);
  let admin = page;
  await admin.setViewportSize({ width: 1280, height: 1100 });
  const errors: string[] = [];
  context.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)));
  page.on('pageerror', (e) => errors.push(e.message));
  const stub = process.env.STRIPE_STUB_BASE_URL!;
  const companyName = `Atelier Boréal ${randomUUID().slice(0, 8)}`;
  const privateNote = 'Note privée de recette, à exclure de toute publication.';
  const privateEmail = 'contact@simulation.example.test';
  const get = async <T>(url: string, authenticated = true): Promise<T> => {
    const response = await request.get(
      url,
      authenticated ? { headers: await adminSessionHeaders(request) } : {}
    );
    expect(response.ok(), url).toBe(true);
    return response.json() as Promise<T>;
  };
  const state = () => get<PublicationAutomationState>(automationUrl);
  const command = async (
    data: PublicationAutomationCommand,
    authenticated = true
  ) =>
    request.post(automationUrl, {
      data,
      ...(authenticated ? { headers: await adminSessionHeaders(request) } : {})
    });
  const initial = await state();
  expect(initial.feeds.every((f) => f.mode === 'mock')).toBe(true);
  const sponsor = async () => {
    const result = await get<AdminSponsorshipsResponse>(
      '/api/admin/sponsorships?search=' + encodeURIComponent(companyName)
    );
    expect(result.items).toHaveLength(1);
    return result.items[0]!;
  };
  const publicSponsors = () =>
    get<PublicSponsorshipsResponse>('/api/public/sponsorships', false);
  const assertPrivate = async () =>
    expect(JSON.stringify(await publicSponsors())).not.toContain(companyName);
  const activity = () =>
    get<ContributionActivityResponse>('/api/admin/contribution-activity');
  const delivery = async (id: string) => {
    const job = (await state()).deliveries.find((d) => d.id === id);
    expect(job).toBeTruthy();
    return job!;
  };
  const receipt = (id: string) =>
    get<{ requests: unknown[]; posts: unknown[] }>(
      stub + '/__test__/social/receipts?deliveryId=' + id,
      false
    );
  const tick = (now: Date) =>
    expect
      .poll(() => runAcceptancePublicationWorker(now), {
        timeout: 15000,
        intervals: [100, 500, 1000]
      })
      .toBe(true);
  const feedCard = (id: PublicationFeedId) =>
    admin.locator('[data-og7="publication-feed-settings"] article').filter({
      hasText: new RegExp(
        'OPENG7\\s+' + (id.endsWith('facebook') ? 'Facebook' : 'LinkedIn')
      )
    });
  const openDelivery = async (id: string) => {
    await admin.goto(cockpit + '?deliveryId=' + id);
    const dialog = admin.getByRole('dialog', { name: 'Publication finale' });
    await expect(dialog).toBeVisible();
    return dialog;
  };

  await signInAsAdmin(admin);
  await admin.goto(cockpit + '?settings=feeds');
  if (initial.workerEnabled) {
    await admin.locator('[data-og7="publication-worker-toggle"]').click();
    await expect(
      admin.locator('[data-og7="publication-worker-toggle"]')
    ).toHaveAttribute('aria-checked', 'false');
  } else {
    // The migration leaves the switch nullable; persist an explicit OFF before
    // resetting this fixture's preparation window.
    expect(
      (
        await command({
          action: 'worker',
          enabled: false,
          version: initial.workerVersion,
          confirmation: 'disable-worker'
        })
      ).ok()
    ).toBe(true);
  }
  const companyContext = await playwright.chromium.launchPersistentContext(
    await mkdtemp(join(tmpdir(), 'og7-sponsorship-publication-')),
    { baseURL }
  );
  companyContext.setDefaultTimeout(15000);
  try {
    await test.step('Configure paused simulation feeds for separate private proposals', async () => {
      for (const id of feeds) {
        const card = feedCard(id);
        if (!(await state()).feeds.find((f) => f.id === id)!.paused) {
          await card
            .getByRole('button', { name: 'Pause', exact: true })
            .click();
          await expect(
            card.getByRole('button', { name: 'Reprendre', exact: true })
          ).toBeVisible();
        }
        await card
          .getByRole('button', { name: 'Réglages', exact: true })
          .click();
        const settings = admin.getByRole('dialog', { name: 'Réglages' });
        await settings
          .getByRole('button', { name: 'Vérifier la connexion', exact: true })
          .click();
        await expect(
          settings.getByRole('status').filter({ hasText: 'Connexion vérifiée' })
        ).toHaveText('Connexion vérifiée');
        await settings.locator('input[name="auto"]').check();
        // A distinct recurrence avoids reusing earlier suite fixtures' slots.
        await settings.locator('input[name="time"]').fill('08:17');
        await settings.locator('input[name="timezone"]').fill('UTC');
        await settings.locator('input[name="capacity"]').fill('2');
        await settings.locator('input[name="horizon"]').fill('28');
        for (const name of [
          'Dim.',
          'Lun.',
          'Mar.',
          'Mer.',
          'Jeu.',
          'Ven.',
          'Sam.'
        ]) {
          const day = settings.getByRole('checkbox', { name, exact: true });
          if (!(await day.isChecked())) {
            await settings.getByText(name, { exact: true }).click();
          }
          await expect(day).toBeChecked();
        }
        await settings
          .getByRole('button', { name: 'Enregistrer les réglages' })
          .click();
        await expect(
          settings.getByRole('status').filter({ hasText: 'Enregistré.' })
        ).toHaveText('Enregistré.');
        await settings
          .getByRole('button')
          .filter({ hasText: 'Fermer' })
          .click();
        await expect(settings).toBeHidden();
      }
    });

    const company =
      companyContext.pages()[0] ?? (await companyContext.newPage());
    company.on('pageerror', (e) => errors.push(e.message));
    let sessionId = '';
    let reference = '';
    let paymentIntentId = '';
    await test.step('Pay 15 CAD through the real form and signed local Checkout', async () => {
      await company.goto('/fonds-des-batisseurs?intent=sponsorship#support');
      const form = company.locator('[data-og7="contribution-form"]');
      await form
        .getByRole('button', { name: /Commandite d'entreprise/ })
        .click();
      await form.getByRole('button', { name: '15 $', exact: true }).click();
      await form.getByRole('checkbox').nth(0).check();
      await form.locator('#public-display-name').fill(companyName);
      await form.getByRole('checkbox').nth(1).uncheck();
      await form.getByRole('checkbox').nth(2).check();
      await acceptDisplayedSponsorshipOffer(form);
      const checkout = company.waitForRequest(
        (r) => r.url().endsWith('/checkout-sessions') && r.method() === 'POST'
      );
      await form.locator('button[type="submit"]').click();
      expect((await checkout).postDataJSON()).toMatchObject({
        amount: 15,
        currency: 'CAD',
        contributionType: 'sponsorship_interest',
        publicDisplayConsent: true,
        displayAmountConsent: false,
        nonCharityAcknowledged: true
      });
      await expect(company).toHaveURL(/\/checkout\/cs_test_/);
      sessionId = new URL(company.url()).pathname.split('/').at(-1)!;
      const session = await get<{
        client_reference_id: string;
        payment_intent: string;
      }>(`${stub}/v1/checkout/sessions/${sessionId}`, false);
      reference = session.client_reference_id;
      paymentIntentId = session.payment_intent;
      await company
        .getByRole('button', { name: 'Confirmer le paiement simulé' })
        .click();
      await openFollowupPanel(company, 'organization');
      await expect(company.locator('#followup-companyName')).toBeVisible();
      await assertPrivate();
      await admin.bringToFront();
      await expect(
        admin.locator('[data-og7="contribution-unread-count"]')
      ).toBeVisible({ timeout: 15000 });
      await admin.locator('[data-og7="contribution-activity-open"]').click();
      const activity = admin.getByRole('dialog', {
        name: 'Contributions reçues',
        exact: true
      });
      await expect(activity).toContainText(reference, { timeout: 15000 });
      await activity
        .getByRole('button', { name: 'Fermer', exact: true })
        .click();
    });

    await test.step('Submit the private dossier, logo and presentation photo', async () => {
      await company.locator('#followup-companyName').fill(companyName);
      await company.locator('#followup-contactName').fill('Contact de recette');
      await company.locator('#followup-contactEmail').fill(privateEmail);
      await openFollowupPresentation(company);
      await openFollowupPanel(company, 'media-section');
      await company
        .locator('#followup-websiteUrl')
        .fill('https://simulation.example.test');
      await openFollowupPresentation(company);
      await company.locator('#followup-message').fill(privateNote);
      const buffer = await sharp({
        create: { width: 800, height: 600, channels: 3, background: '#28556e' }
      })
        .png()
        .toBuffer();
      for (const [kind, filename] of [
        ['logo', 'logo-demo.png'],
        ['photo', 'photo-demo.png']
      ]) {
        const upload = company.waitForResponse(
          (r) =>
            r.url().includes('/sponsorship-followup/media') &&
            r.request().method() === 'POST'
        );
        await company
          .locator('[data-og7="followup-upload-images"]')
          .setInputFiles({ name: filename!, mimeType: 'image/png', buffer });
        await confirmAcceptanceMediaUsage(company, {
          description: `Présentation de ${companyName}, image de démonstration.`,
          filename: filename!,
          logo: kind === 'logo'
        });
        expect((await upload).ok()).toBe(true);
        await expect(
          company.locator('[data-og7="media-upload-attempt"]')
        ).toHaveCount(0, { timeout: 15000 });
        if (filename === 'photo-demo.png')
          await setupAcceptanceMediaUsageViaApi(company, filename, {
            channels: ['website', 'facebook', 'linkedin']
          });
      }
      await expect(company.locator('[data-og7="followup-media"]')).toHaveCount(
        2
      );
      await company
        .getByRole('button', { name: 'Soumettre mes informations à l’équipe' })
        .click();
      await expect(
        company
          .getByRole('status')
          .filter({ hasText: /Informations enregistrées/ })
      ).toBeVisible();
      await company.screenshot({
        path: info.outputPath('company-dossier-submitted.png'),
        fullPage: true
      });
    });

    const record = await sponsor();
    expect(
      record.commitment?.obligations.map((o) => o.benefitId).sort()
    ).toEqual([
      'facebook_batch',
      'facebook_individual',
      'linkedin_batch',
      'linkedin_individual',
      'website_mention'
    ]);
    expect(record).toMatchObject({
      amount: 15,
      currency: 'CAD',
      payment_status: 'paid',
      sponsor_review_status: 'pending_review',
      sponsor_message: privateNote,
      sponsor_details_submitted_at: expect.any(String),
      public_display_consent: true,
      display_amount_consent: false
    });
    const provider = await get<{ metadata: Record<string, string> }>(
      `${stub}/v1/payment_intents/${paymentIntentId}`,
      false
    );
    expect(provider.metadata).toMatchObject({
      sponsorCompanyName: companyName
    });
    const media = () =>
      get<SponsorshipMediaResponse>(
        '/api/admin/sponsorships/media?contributionId=' + record.id
      );
    expect((await media()).assets).toHaveLength(2);
    expect(
      (await media()).assets.every((m) => m.reviewStatus === 'pending_review')
    ).toBe(true);
    await test.step('The paid, submitted dossier cannot be planned before administrator approval', async () => {
      for (const feedId of feeds) {
        const prepared = await command({ action: 'prepare', feedId });
        expect(prepared.ok(), await prepared.text()).toBe(true);
      }
      expect(
        (await state()).deliveries.filter((job) =>
          job.sponsors.some((sponsor) => sponsor.id === record.id)
        )
      ).toEqual([]);
    });
    const preflightEvidence = withPreflight
      ? await prepareAndAdoptAcceptancePreflight(
          admin,
          request,
          record.id,
          info
        )
      : undefined;
    if (!withPreflight)
      await approveAcceptanceSponsorshipDossier(admin, request, record.id);
    const collectivePartner = await createAcceptanceCollectivePartner(
      companyContext,
      request,
      admin
    );
    await admin.goto(cockpit + '?settings=feeds');
    await expect(
      admin.locator('[data-og7="publication-worker-toggle"]')
    ).toHaveAttribute('aria-checked', 'false');

    let jobs: PublicationDelivery[] = [];
    let collectiveJobs: PublicationDelivery[] = [];
    let allJobs: PublicationDelivery[] = [];
    await test.step('After dossier approval, the worker prepares the four promised social passages without authorizing them', async () => {
      // A new scenario owns a fresh preparation window in the disposable DB.
      // Keep the real automatic planner; no approval or schedule is rewritten.
      const reset = await acceptanceSql<{ id: string }>(
        `UPDATE publication_feeds SET last_prepared_at=NULL
         WHERE id=ANY($1::text[])
           AND (SELECT enabled FROM publication_worker_settings WHERE id=TRUE) IS FALSE
         RETURNING id`,
        [feeds]
      );
      expect(reset.map((feed) => feed.id).sort()).toEqual(feeds);
      await admin.bringToFront();
      await admin.locator('[data-og7="publication-worker-toggle"]').click();
      await admin.locator('[data-og7="confirm-action"]').click();
      await expect(
        admin.locator('[data-og7="publication-worker-toggle"]')
      ).toHaveAttribute('aria-checked', 'true');
      await expect
        .poll(
          async () => {
            await runAcceptancePublicationWorker(new Date());
            allJobs = (await state()).deliveries.filter((j) =>
              j.sponsors.some((s) => s.id === record.id)
            );
            jobs = allJobs.filter(
              (job) => job.publicationFormat === 'individual_text'
            );
            collectiveJobs = allJobs.filter(
              (job) => job.publicationFormat === 'collective_text'
            );
            return allJobs
              .map((j) => `${j.feedId}:${j.publicationFormat}`)
              .sort();
          },
          { timeout: 15000, intervals: [100, 500, 1000] }
        )
        .toEqual(
          feeds
            .flatMap((feed) => [
              `${feed}:collective_text`,
              `${feed}:individual_text`
            ])
            .sort()
        );
      expect(jobs).toHaveLength(2);
      expect(collectiveJobs).toHaveLength(2);
      for (const job of allJobs) {
        expect(job).toMatchObject({
          status: 'draft',
          mode: 'mock',
          autoManaged: true,
          attempts: 0,
          approvedAt: null,
          externalPostId: null
        });
        expect(job.sponsors).toHaveLength(
          job.publicationFormat === 'collective_text' ? 2 : 1
        );
        expect(job.message).toContain(companyName);
        expect(job.message).not.toContain(privateNote);
        expect(job.message).not.toContain(privateEmail);
        expect(job.message).not.toMatch(/\b15(?:[,.]00)?\s*(?:CAD|\$)/);
      }
      if (preflightEvidence) {
        const drafts = (
          await get<AdminPublicationDraftsResponse>(
            '/api/admin/publication-drafts'
          )
        ).drafts;
        for (const adopted of preflightEvidence.adoptedDrafts) {
          const native = drafts.find((draft) => draft.id === adopted.id)!;
          expect(native.obligation_id).toBe(adopted.obligationId);
          const variant = preflightEvidence.variants.find(
            (candidate) => candidate.obligationId === adopted.obligationId
          );
          expect(variant).toBeTruthy();
          expect(native.body).toBe(variant!.body);
          const prepared = allJobs.find(
            (job) => job.batchId === native.batch_id
          );
          expect(prepared?.message).toContain(variant!.body);
          expect(
            allJobs.some(
              (job) =>
                job.batchId === native.batch_id &&
                job.feedId.endsWith(':' + adopted.channel)
            )
          ).toBe(true);
        }
        return;
      }
      const job = jobs.find((j) => j.feedId === feeds[0])!;
      const preview = await openDelivery(job.id);
      expect(job.publicationFormat).toBe('individual_text');
      await expect(
        preview.getByRole('button', { name: 'Accepter et programmer' })
      ).toBeDisabled();
      const approval: PublicationAutomationCommand = {
        action: 'approve',
        id: job.id,
        version: job.version,
        confirmation: job.id,
        approveSponsors: job.sponsors.map(({ id, version }) => ({
          id,
          version
        }))
      };
      const withoutReview = await command(approval);
      expect(withoutReview.status()).toBe(409);
      expect(await withoutReview.json()).toMatchObject({
        code: 'MODERATION_DECISION_REQUIRED'
      });
      expect((await command(approval, false)).status()).toBe(401);
      expect((await sponsor()).sponsor_review_status).toBe('approved');
      await assertPrivate();
      await preview.screenshot({
        path: info.outputPath('private-proposal-before-human-review.png')
      });
    });

    // Future delivery ticks must not advance preparation markers for any feed.
    // The automatic preparation above has already been observed end to end.
    for (const feed of (await state()).feeds) {
      if (feed.autoPrepare) {
        const response = await command({
          action: 'settings',
          expectedSettings: publicationFeedSettingsSnapshot(feed),
          settings: { ...feed, autoPrepare: false }
        });
        expect(response.ok(), await response.text()).toBe(true);
      }
    }

    await test.step('Review the uploaded media through the admin dossier', async () => {
      await admin.goto(
        '/admin/fundraiser/sponsors?sponsorshipId=' + record.id + '&tab=media'
      );
      const pendingMedia = (await media()).assets.filter(
        (asset) => asset.reviewStatus !== 'approved'
      );
      if (pendingMedia.length)
        await approveAcceptanceMedia(
          admin,
          request,
          record.id,
          pendingMedia.map((asset) => asset.id)
        );
      await expect
        .poll(async () =>
          (await media()).assets.every((m) => m.reviewStatus === 'approved')
        )
        .toBe(true);
      expect((await sponsor()).sponsor_review_status).toBe('approved');
      await assertPrivate();
    });
    const photo = (await media()).assets.find(
      (m) => m.kind === 'supporting_image'
    )!;
    expect(photo.publicUrl).toBeTruthy();
    expect(photo.altText).toContain(companyName);
    const photoPath = new URL(photo.publicUrl!, baseURL).pathname;
    expect((await request.get(photoPath)).status()).toBe(404);
    const facebook = jobs.find((j) => j.feedId === feeds[0])!;
    const linkedin = jobs.find((j) => j.feedId === feeds[1])!;
    let firstApproval: PublicationDelivery;
    await test.step('Authorize the exact Facebook proposal after dossier approval, retaining website privacy', async () => {
      const preview = await openDelivery(facebook.id);
      expect((await sponsor()).sponsor_review_status).toBe('approved');
      await expect(
        preview.locator('[data-og7="publication-sponsor-review"]')
      ).toHaveCount(0);
      await preview.getByRole('checkbox', { name: /J’approuve/ }).check();
      await preview
        .getByRole('button', { name: 'Accepter et programmer' })
        .click();
      await completePublicationModeration(admin);
      await expect(preview).toContainText('Autorisée');
      firstApproval = await delivery(facebook.id);
      expect(firstApproval).toMatchObject({
        status: 'approved',
        attempts: 0,
        publishedAt: null
      });
      expect((await sponsor()).sponsor_review_status).toBe('approved');
      expect((await delivery(linkedin.id)).status).toBe('draft');
      await assertPrivate();
      expect((await request.get(photoPath)).status()).toBe(404);
    });

    // Keep the exact future schedule approved through the minute-precision UI.
    // The disposable worker checks the boundary without waiting for wall time.
    const nearFuture = () =>
      new Date(Math.ceil((Date.now() + 60000) / 60000) * 60000);
    const editForDelivery = async (
      job: PublicationDelivery,
      message: string
    ) => {
      const preview = await openDelivery(job.id);
      await preview
        .getByRole('button', { name: 'Modifier', exact: true })
        .click();
      await preview.getByLabel('Texte exact à publier').fill(message);
      const date = nearFuture();
      const localDate = await admin.evaluate((iso) => {
        const d = new Date(iso);
        return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 16);
      }, date.toISOString());
      await preview.locator('input[name="date"]').fill(localDate);
      await preview.getByLabel('Image approuvée').selectOption(photo.id);
      const save = admin.waitForResponse(
        (r) =>
          r.url().endsWith(automationUrl) && r.request().method() === 'POST'
      );
      await preview
        .getByRole('button', { name: 'Enregistrer le brouillon' })
        .click();
      const saved = await save;
      expect(saved.ok(), await saved.text()).toBe(true);
      await expect(
        preview.getByRole('button', { name: 'Accepter et programmer' })
      ).toBeDisabled();
      await expect(preview.getByRole('img')).toBeVisible();
      return preview;
    };
    const finalMessages = {
      facebook: `${facebook.message}\n\nMerci à ${companyName} de soutenir les Bâtisseurs OpenG7. Commandite rémunérée.`,
      linkedin: `${linkedin.message}\n\n${companyName} soutient le développement de l’écosystème OpenG7. Commandite rémunérée.`
    };
    await test.step('Changing approved content revokes it; a stale approval is rejected', async () => {
      // A name and sponsorship mention alone cannot replace the source block.
      await editForDelivery(
        facebook,
        `Merci à ${companyName} de soutenir les Bâtisseurs OpenG7. Commandite rémunérée.`
      );
      const incomplete = await delivery(facebook.id);
      const missingBlock = await command({
        action: 'approve',
        id: facebook.id,
        version: incomplete.version,
        confirmation: facebook.id,
        moderationDecision: await currentModerationApproval(request, {
          type: 'publication_delivery',
          id: facebook.id
        })
      });
      expect(missingBlock.status()).toBe(409);
      expect(await missingBlock.json()).toMatchObject({
        code: 'SOURCE_CONTENT_MISSING'
      });
      expect(await delivery(facebook.id)).toMatchObject({
        status: 'draft',
        approvedAt: null,
        attempts: 0
      });
      expect((await receipt(facebook.id)).requests).toHaveLength(0);
      await editForDelivery(facebook, finalMessages.facebook);
      expect(await delivery(facebook.id)).toMatchObject({
        status: 'draft',
        approvedAt: null,
        attempts: 0,
        mediaId: photo.id,
        message: finalMessages.facebook
      });
      const stale = await command({
        action: 'approve',
        id: facebook.id,
        version: firstApproval!.version,
        confirmation: facebook.id
      });
      expect(stale.status()).toBe(409);
      expect(await stale.json()).toMatchObject({ code: 'VERSION_CONFLICT' });
    });
    await test.step('Authorize LinkedIn and resume both feeds; the unapproved Facebook edit cannot send', async () => {
      const preview = await editForDelivery(linkedin, finalMessages.linkedin);
      await preview.getByRole('checkbox', { name: /J’approuve/ }).check();
      await preview
        .getByRole('button', { name: 'Accepter et programmer' })
        .click();
      await completePublicationModeration(admin);
      await expect(preview).toContainText('Autorisée');
      await preview.screenshot({
        path: info.outputPath('linkedin-exact-approval.png')
      });
      await admin.goto(cockpit + '?settings=feeds');
      for (const id of feeds) {
        await feedCard(id)
          .getByRole('button', { name: 'Reprendre', exact: true })
          .click();
        await expect(
          feedCard(id).getByRole('button', { name: 'Pause', exact: true })
        ).toBeVisible();
      }
      await admin.close();
      const due = new Date((await delivery(linkedin.id)).scheduledAt);
      await tick(new Date(due.getTime() - 1));
      expect(await delivery(linkedin.id)).toMatchObject({
        status: 'approved',
        attempts: 0,
        publishedAt: null
      });
      expect((await receipt(linkedin.id)).requests).toHaveLength(0);
      expect((await receipt(linkedin.id)).posts).toHaveLength(0);
      await expect
        .poll(
          async () => {
            await runAcceptancePublicationWorker(due);
            return (await delivery(linkedin.id)).status;
          },
          { timeout: 15000, intervals: [100, 500, 1000] }
        )
        .toBe('published');
      await tick(due);
      expect((await receipt(linkedin.id)).requests).toHaveLength(1);
      expect((await receipt(linkedin.id)).posts).toHaveLength(1);
      expect(await delivery(facebook.id)).toMatchObject({
        status: 'draft',
        attempts: 0,
        publishedAt: null
      });
      expect((await receipt(facebook.id)).requests).toHaveLength(0);
    });
    await test.step('Explicitly reauthorize Facebook and observe its server-side simulated delivery', async () => {
      admin = await context.newPage();
      await admin.setViewportSize({ width: 1280, height: 1100 });
      // Token sessions are scoped to the tab; reopening requires a real sign-in.
      await signInAsAdmin(admin);
      const preview = await editForDelivery(facebook, finalMessages.facebook);
      await preview.getByRole('checkbox', { name: /J’approuve/ }).check();
      await preview
        .getByRole('button', { name: 'Accepter et programmer' })
        .click();
      await completePublicationModeration(admin);
      await expect(preview).toContainText('Autorisée');
      await admin.close();
      const due = new Date((await delivery(facebook.id)).scheduledAt);
      await tick(new Date(due.getTime() - 1));
      expect(await delivery(facebook.id)).toMatchObject({
        status: 'approved',
        attempts: 0,
        publishedAt: null
      });
      expect((await receipt(facebook.id)).requests).toHaveLength(0);
      expect((await receipt(facebook.id)).posts).toHaveLength(0);
      await expect
        .poll(
          async () => {
            await runAcceptancePublicationWorker(due);
            return (await delivery(facebook.id)).status;
          },
          { timeout: 15000, intervals: [100, 500, 1000] }
        )
        .toBe('published');
      await tick(due);
      for (const job of [facebook, linkedin]) {
        expect((await receipt(job.id)).requests).toHaveLength(1);
        expect((await receipt(job.id)).posts).toHaveLength(1);
        expect(await delivery(job.id)).toMatchObject({
          mode: 'mock',
          status: 'published',
          attempts: 1,
          externalPostId: 'mock-' + job.id,
          externalPostUrl: `https://social.openg7.local/${job.feedId}/${job.id}`,
          mediaId: photo.id,
          errorCode: null,
          publishedAt: expect.any(String)
        });
      }
      // Completed simulation is not a genuine social publication in the sources.
      const batches = await get<AdminPublicationBatchesResponse>(
        '/api/admin/publication-batches'
      );
      const drafts = await get<AdminPublicationDraftsResponse>(
        '/api/admin/publication-drafts'
      );
      for (const job of [facebook, linkedin]) {
        expect(
          batches.batches.find((b) => b.id === job.batchId)?.status
        ).not.toBe('published');
        const members = drafts.drafts.filter((d) => d.batch_id === job.batchId);
        expect(members).toHaveLength(1);
        expect(members[0]!.status).not.toBe('published');
        expect(members[0]!.published_at).toBeNull();
      }
      await assertPrivate();
      expect((await request.get(photoPath)).status()).toBe(404);
    });

    await test.step('Publish the website profile through its separate admin visibility decision', async () => {
      admin = await context.newPage();
      await admin.setViewportSize({ width: 1280, height: 1100 });
      await signInAsAdmin(admin);
      await selectAcceptanceWebsiteMedia(
        admin,
        request,
        record.id,
        (await media()).assets.map((asset) => asset.id)
      );
      await assertPrivate();
      await admin.goto(
        '/admin/fundraiser/sponsors?sponsorshipId=' +
          record.id +
          '&tab=publication'
      );
      await openSponsorshipWebsiteSettings(admin);
      const editor = admin.locator('[data-og7="dossier-publication-editor"]');
      await expect(editor).toBeVisible();
      await editor.getByLabel(/Slug public/i).fill('recette-' + record.id);
      await openDeclaredSponsorshipTracking(admin);
      await editor.getByLabel(/Destination feed/i).selectOption('openg7');
      await editor
        .getByRole('combobox', { name: 'Statut de suivi déclaré', exact: true })
        .selectOption('planned');
      await editor
        .getByLabel(/Resume public/i)
        .fill(
          preflightEvidence?.websiteSummary ??
            'Entreprise de démonstration pour une recette entièrement simulée.'
        );
      await admin.locator('[data-og7="publication-tracking-save"]').click();
      await expect(
        editor.getByText('Paramètres de suivi enregistrés', { exact: true })
      ).toBeVisible();
      await assertPrivate();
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
          subject: { type: 'sponsorship', id: record.id },
          level: 'N0',
          state: 'active'
        }
      });
      await expect(
        admin.locator('[data-og7="website-visibility"]')
      ).toBeEnabled();
      await admin.locator('[data-og7="website-visibility"]').click();
      await admin.locator('[data-og7="confirm-action"]').click();
      await expect
        .poll(async () => JSON.stringify(await publicSponsors()))
        .toContain(companyName);
      const directory = await publicSponsors();
      expect(
        directory.sponsorships.find((s) => s.company_name === companyName)
      ).toMatchObject({
        message: null,
        amount: null,
        public_summary:
          preflightEvidence?.websiteSummary ??
          'Entreprise de démonstration pour une recette entièrement simulée.'
      });
      expect((await sponsor()).sponsor_message).toBe(privateNote);
      const publicData = JSON.stringify(directory);
      for (const secret of [privateEmail, privateNote, reference])
        expect(publicData).not.toContain(secret);
      expect((await request.get(photoPath)).ok()).toBe(true);
      await company.goto('/commanditaires');
      await expect(
        company.getByText(companyName, { exact: true })
      ).toBeVisible();
      await company.screenshot({
        path: info.outputPath('public-sponsor-after-visibility-decision.png'),
        fullPage: true
      });
    });

    const preflightReconciliation = preflightEvidence
      ? await observeAcceptancePreflightRemainder(
          request,
          record.id,
          preflightEvidence,
          info
        )
      : undefined;
    await test.step('Replaying payment preserves one activity and both completed deliveries', async () => {
      const replay = await request.post(stub + '/__test__/checkout-delivery', {
        data: { sessionId, action: 'deliver' }
      });
      expect(replay.ok()).toBe(true);
      const received = (await activity()).items.filter(
        (i) => i.reference === reference
      );
      expect(received).toHaveLength(1);
      expect(received[0]).toMatchObject({
        amountMinor: 1500,
        currency: 'CAD',
        email: 'sent',
        sms: 'captured'
      });
      const currentJobs = (await state()).deliveries.filter((j) =>
        j.sponsors.some((s) => s.id === record.id)
      );
      expect(currentJobs).toHaveLength(4);
      const completed = currentJobs.filter(
        (job) => job.publicationFormat === 'individual_text'
      );
      const retainedCollectives = currentJobs.filter(
        (job) => job.publicationFormat === 'collective_text'
      );
      expect(retainedCollectives).toHaveLength(2);
      expect(
        retainedCollectives.every(
          (job) =>
            job.status === 'draft' &&
            job.approvedAt === null &&
            job.attempts === 0
        )
      ).toBe(true);
      for (const job of retainedCollectives)
        expect((await receipt(job.id)).requests).toHaveLength(0);
      expect(completed).toHaveLength(2);
      expect(
        completed.every(
          (j) =>
            j.status === 'published' && j.mode === 'mock' && j.attempts === 1
        )
      ).toBe(true);
      const obligations = (await sponsor()).commitment!.obligations;
      const progress = await get<AdminSponsorshipProgressResponse>(
        '/api/admin/sponsorships/progress?sponsorshipId=' + record.id
      );
      const qualifiedEvidence = progress.dossier!.fulfilmentEvidence ?? [];
      expect(qualifiedEvidence).toHaveLength(1);
      const website = obligations.find((o) => o.channel === 'website')!;
      expect(qualifiedEvidence[0]).toMatchObject({
        id: website.fulfilmentEvidenceId,
        obligationId: website.id,
        provenance: 'website_verified',
        channel: 'website'
      });
      expect(progress.dossier!.qualifiedFulfilmentEvidenceIds).toContain(
        website.fulfilmentEvidenceId
      );
      expect(obligations.map((o) => o.benefitId).sort()).toEqual([
        'facebook_batch',
        'facebook_individual',
        'linkedin_batch',
        'linkedin_individual',
        'website_mention'
      ]);
      expect(obligations.find((o) => o.channel === 'website')).toMatchObject({
        state: 'fulfilled',
        fulfilmentEvidenceId: expect.any(String)
      });
      for (const obligation of obligations.filter(
        (o) => o.channel !== 'website'
      )) {
        expect(obligation.state).not.toBe('fulfilled');
        expect(obligation.fulfilmentEvidenceId).toBeNull();
      }
      const audit = await get<AdminAuditLogResponse>('/api/admin/audit-log');
      const relevant = audit.entries.filter((e) =>
        completed.some((j) => j.id === e.entity_id)
      );
      for (const job of completed) {
        const published = relevant.filter(
          (e) =>
            e.entity_id === job.id &&
            e.action === 'publication_automation.published'
        );
        expect(published).toHaveLength(1);
        expect(published[0]).toMatchObject({
          actor: 'publication-worker',
          metadata: expect.objectContaining({
            mode: 'mock',
            feedId: job.feedId
          })
        });
      }
      await admin.goto(cockpit + '?deliveryId=' + facebook.id);
      const preview = admin.getByRole('dialog', { name: 'Publication finale' });
      await expect(preview).toContainText('Simulation');
      await expect(preview).toContainText('Publiée');
      await preview.screenshot({
        path: info.outputPath('facebook-simulation-completed.png')
      });
      await info.attach('sponsorship-publication-evidence', {
        body: JSON.stringify(
          {
            providers: 'simulated',
            workerClock: 'controlled at the approved schedule',
            amountMinor: 1500,
            currency: 'CAD',
            contributionId: record.id,
            reference,
            deliveries: completed,
            collectiveDeliveries: retainedCollectives,
            collectivePartnerId: collectivePartner.id,
            obligations,
            fulfilmentEvidence: qualifiedEvidence,
            ...(preflightEvidence ? { preflight: preflightEvidence } : {}),
            ...(preflightReconciliation ? { preflightReconciliation } : {}),
            audit: relevant
          },
          null,
          2
        ),
        contentType: 'application/json'
      });
      expect(errors).toEqual([]);
    });
  } finally {
    await companyContext.close();
    // Restore shared runner settings without deleting the synthetic evidence.
    const beforeRestore = await state();
    if (beforeRestore.workerEnabled) {
      expect(
        (
          await command({
            action: 'worker',
            enabled: false,
            version: beforeRestore.workerVersion,
            confirmation: 'disable-worker'
          })
        ).ok()
      ).toBe(true);
    }
    for (const { id } of initial.feeds) {
      const {
        paused,
        autoPrepare,
        timezone,
        weekdays,
        localTime,
        capacity,
        horizonDays
      } = initial.feeds.find((f) => f.id === id)!;
      expect(
        (
          await command({
            action: 'settings',
            expectedSettings: publicationFeedSettingsSnapshot(
              (await state()).feeds.find((f) => f.id === id)!
            ),
            settings: {
              id,
              paused,
              autoPrepare,
              timezone,
              weekdays,
              localTime,
              capacity,
              horizonDays
            }
          })
        ).ok()
      ).toBe(true);
    }
    const current = await state();
    if (current.workerEnabled !== initial.workerEnabled) {
      expect(
        (
          await command({
            action: 'worker',
            enabled: initial.workerEnabled,
            version: current.workerVersion,
            confirmation: initial.workerEnabled
              ? 'enable-worker'
              : 'disable-worker'
          })
        ).ok()
      ).toBe(true);
    }
  }
}
