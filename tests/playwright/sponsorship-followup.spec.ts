import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import type { SponsorMediaAsset } from '@openg7/funding-core';

import { openFollowupPanel } from './support/acceptance-followup-presentation.js';
import { registerOrganizationTests } from './sponsor-organizations.ui.js';
import { registerSponsorshipCommitmentTests } from './sponsorship-offer.ui.js';
import { expect, test } from './support/test.js';
import { confirmAcceptanceMediaUsage } from './support/acceptance-media-usage.js';
import {
  fixture,
  json,
  mock,
  path,
  token,
  visit
} from './support/sponsorship-followup.js';

registerSponsorshipCommitmentTests();
registerOrganizationTests();

for (const english of [false, true]) {
  test(`overview keeps editing private and reveals only this contribution ${english ? 'EN @mobile' : 'FR'}`, async ({
    page
  }) => {
    const calls = await mock(page);
    await visit(page, english);
    const title = page.getByRole('heading', { level: 1 });
    await expect(title).toHaveText(
      english ? 'Thank you for building with us.' : 'Merci de bâtir avec nous.'
    );
    await expect(
      page.locator('[data-og7="followup-organization"]')
    ).toContainText('Atelier Boréal');
    for (const section of [
      'organization',
      'presentation',
      'media-section',
      'publication',
      'contributions'
    ]) {
      await expect(
        page.locator(`[data-og7="followup-${section}"]`)
      ).toHaveJSProperty('open', false);
    }
    await expect(page.locator('input[type=email]')).toBeHidden();
    await expect(page.locator('[data-og7="followup-summary"]')).toBeVisible();
    await expect(
      page.locator('[data-og7="followup-benefit-progress"]')
    ).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('funding.followup.');
    const menu = page.getByRole('button', {
      name: english ? 'Primary navigation' : 'Navigation principale'
    });
    await menu.press('Enter');
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await expect(
      page.locator('[data-og7="public-progress-nav"]')
    ).toBeVisible();
    await menu.press('Enter');
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await openFollowupPanel(page, 'publication');
    await expect(
      page.locator('[data-og7="followup-publication"]')
    ).toContainText(english ? 'No delivery evidence' : 'Aucune preuve');
    await openFollowupPanel(page, 'contributions');
    const record = page.locator('[data-og7="followup-contributions"]');
    await expect(record.locator('time')).toHaveAttribute(
      'datetime',
      fixture().paidAt!
    );
    await expect(record.getByRole('link')).toHaveAttribute(
      'href',
      english ? '/en/support' : '/support'
    );
    expect(calls.posts()).toBe(0);
    expect(calls.draft().revision).toBe(0);
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze()
      ).violations
    ).toEqual([]);
  });
}

const save = (page: Page) =>
  page.getByRole('button', {
    name: 'Soumettre mes informations à l’équipe',
    exact: true
  });
const company = (page: Page) =>
  page.getByLabel("Nom de l'entreprise", { exact: false });

const draftStatus = (page: Page) =>
  page.locator('[data-og7="followup-draft-status"]');
const draftValues = (companyName: string) => ({
  companyName,
  contactName: 'Camille',
  contactEmail: 'camille@example.test',
  websiteUrl: '',
  logoUrl: '',
  message: ''
});

for (const english of [false, true]) {
  test(`approved sponsorship accepts later private images without editing text and preserves its draft ${english ? 'EN @mobile' : 'FR desktop'}`, async ({
    page
  }) => {
    await page.setViewportSize(
      english ? { width: 390, height: 844 } : { width: 1280, height: 900 }
    );
    const calls = await mock(page, {
      current: { ...fixture(), reviewStatus: 'approved' }
    });
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    );
    let mediaReads = 0;
    let uploads = 0;
    const assets: SponsorMediaAsset[] = [];
    await page.route('**/api/sponsorship-followup/media**', async (route) => {
      const request = route.request();
      const pathname = new URL(request.url()).pathname;
      if (pathname.includes('/content/'))
        return route.fulfill({ contentType: 'image/png', body: png });
      if (!pathname.endsWith('/media')) return route.fallback();
      if (request.method() === 'POST') {
        uploads++;
        const uploaded: SponsorMediaAsset = {
          id: `synthetic-later-image-${uploads}`,
          contributionId: 'synthetic-sponsorship',
          kind: 'supporting_image',
          reviewStatus: 'pending_review',
          uploadedBy: 'sponsor',
          originalFilename: `later-image-${uploads}.png`,
          originalMimeType: 'image/png',
          originalSizeBytes: png.length,
          processedMimeType: 'image/webp',
          processedSizeBytes: png.length,
          width: 1,
          height: 1,
          altText: 'Synthetic later image',
          sortOrder: uploads - 1,
          publicUrl: null,
          reviewedAt: null,
          version: `synthetic-later-image-v${uploads}`,
          createdAt: '2026-11-16T12:00:00Z'
        };
        assets.push(uploaded);
        return json(route, { uploaded: true, asset: uploaded }, 201);
      }
      mediaReads++;
      return json(route, {
        assets,
        limits: {
          maxUploadBytes: 8 * 1024 * 1024,
          maxSupportingImages: 3,
          acceptedMimeTypes: ['image/png']
        }
      });
    });
    await visit(page, english);
    await openFollowupPanel(page, 'organization');
    await openFollowupPanel(page, 'media-section');
    const companyInput = page.getByLabel(
      english ? 'Company name' : "Nom de l'entreprise",
      { exact: false }
    );
    const photos = page.getByLabel(
      english
        ? /^(Browse my files|Add images)$/
        : /^(Parcourir mes fichiers|Ajouter des images)$/
    );
    await expect(companyInput).toBeDisabled();
    await expect(photos).toBeEnabled();
    await expect(
      page.locator('[data-og7="followup-media-section"]')
    ).toContainText(
      english
        ? 'Uploading never authorizes publication.'
        : 'Leur ajout n’autorise aucune publication.'
    );
    const emptyDraft = structuredClone(calls.draft());
    await photos.setInputFiles({
      name: 'later-image-1.png',
      mimeType: 'image/png',
      buffer: png
    });
    await confirmAcceptanceMediaUsage(page);
    await expect(page.locator('[data-og7="followup-media"]')).toHaveCount(1);
    await expect(companyInput).toBeDisabled();
    expect(uploads).toBe(1);
    expect(mediaReads).toBe(2);
    expect(calls.posts()).toBe(0);
    expect(calls.reads()).toBe(1);
    expect(calls.draft()).toEqual(emptyDraft);

    await page
      .getByRole('button', {
        name: english ? 'Edit my information' : 'Modifier mes informations',
        exact: true
      })
      .click();
    await companyInput.fill('Synthetic text draft remains private');
    await expect(draftStatus(page)).toContainText(
      english ? 'Draft saved.' : 'Brouillon enregistré.'
    );
    const textDraft = structuredClone(calls.draft());
    await photos.setInputFiles({
      name: 'later-image-2.png',
      mimeType: 'image/png',
      buffer: png
    });
    await confirmAcceptanceMediaUsage(page);
    await expect(page.locator('[data-og7="followup-media"]')).toHaveCount(2);
    await expect(companyInput).toHaveValue(
      'Synthetic text draft remains private'
    );
    await expect(companyInput).toBeEnabled();
    expect(mediaReads).toBe(3);
    expect(uploads).toBe(2);
    expect(calls.draft()).toEqual(textDraft);
    expect(calls.posts()).toBe(0);
    expect(calls.reads()).toBe(1);
    expect(
      assets.every(
        (asset) =>
          asset.reviewStatus === 'pending_review' && asset.publicUrl === null
      )
    ).toBe(true);
    expect(
      (
        await new AxeBuilder({ page })
          .include('[data-og7="followup-media-section"]')
          .analyze()
      ).violations
    ).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1
      )
    ).toBe(true);
  });
}

for (const english of [false, true]) {
  test(`refresh updates media review and availability without replacing the private draft ${english ? 'EN @mobile' : 'FR desktop'}`, async ({
    page
  }) => {
    const calls = await mock(page);
    let asset: SponsorMediaAsset = {
      id: 'synthetic-refresh-logo',
      contributionId: 'synthetic-sponsorship',
      kind: 'logo',
      reviewStatus: 'pending_review',
      uploadedBy: 'sponsor',
      originalFilename: 'logo.png',
      originalMimeType: 'image/png',
      originalSizeBytes: 68,
      processedMimeType: 'image/webp',
      processedSizeBytes: 68,
      width: 1,
      height: 1,
      altText: 'Synthetic logo',
      sortOrder: 0,
      publicUrl: null,
      reviewedAt: null,
      version: 'synthetic-version-1',
      createdAt: '2026-09-18T12:00:00Z'
    };
    await page.route('**/api/sponsorship-followup/media**', async (route) => {
      if (new URL(route.request().url()).pathname.includes('/content/'))
        await route.fulfill({
          contentType: 'image/png',
          body: Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
            'base64'
          )
        });
      else
        await json(route, {
          assets: [asset],
          limits: {
            maxUploadBytes: 8 * 1024 * 1024,
            maxSupportingImages: 3,
            acceptedMimeTypes: ['image/png']
          }
        });
    });
    await visit(page, english);
    await openFollowupPanel(page, 'organization');
    await openFollowupPanel(page, 'media-section');
    const logoInput = page.getByLabel(
      english
        ? /^(Browse my files|Add images)$/
        : /^(Parcourir mes fichiers|Ajouter des images)$/
    );
    await expect(logoInput).toBeEnabled();
    const companyInput = page.getByLabel(
      english ? 'Company name' : "Nom de l'entreprise",
      { exact: false }
    );
    await companyInput.fill('Atelier brouillon conservé');
    await expect(draftStatus(page)).toContainText(
      english ? 'Draft saved.' : 'Brouillon enregistré.'
    );
    asset = {
      ...asset,
      reviewStatus: 'approved',
      reviewedAt: '2026-11-13T12:00:00Z',
      version: 'synthetic-version-2'
    };
    await page
      .getByRole('button', {
        name: english ? 'Refresh status' : 'Actualiser le statut'
      })
      .click();
    await expect(logoInput).toBeEnabled();
    await expect(page.locator('[data-og7="followup-media"]')).toContainText(
      english ? 'Approved' : 'Approuvé'
    );
    await expect(companyInput).toHaveValue('Atelier brouillon conservé');
    expect(calls.draft().data?.companyName).toBe('Atelier brouillon conservé');
    expect(calls.posts()).toBe(0);
  });
}

test('refresh waits for an in-flight media read then loads current media limits', async ({
  page
}) => {
  const calls = await mock(page);
  let reads = 0;
  let releaseInitialRead!: () => void;
  const initialRead = new Promise<void>((resolve) => {
    releaseInitialRead = resolve;
  });
  await page.route('**/api/sponsorship-followup/media**', async (route) => {
    const first = ++reads === 1;
    if (first) await initialRead;
    await json(route, {
      assets: [],
      limits: {
        maxUploadBytes: 8 * 1024 * 1024,
        maxSupportingImages: first ? 3 : 1,
        acceptedMimeTypes: ['image/png']
      }
    });
  });
  try {
    await visit(page);
    await openFollowupPanel(page, 'media-section');
    await expect.poll(() => reads).toBe(1);
    const refresh = page.getByRole('button', { name: 'Actualiser le statut' });
    await expect(refresh).toBeEnabled();
    await refresh.click();
    await expect.poll(() => calls.reads()).toBe(2);
    await expect(refresh).toBeEnabled();
    await expect(
      page.locator('[data-og7="followup-media-consent"]')
    ).toHaveAttribute('aria-busy', 'true');
    // The older media response arrives after the newer dossier response.
    releaseInitialRead();
    await expect.poll(() => reads).toBe(2);
    await expect(
      page.locator('[data-og7="followup-media-consent"]')
    ).toHaveAttribute('aria-busy', 'false');
    // A substring assertion also matches the initial "0 / 100" limit.
    await expect(page.locator('[data-og7="followup-photo-count"]')).toHaveText(
      '0 / 1 photos enregistrées (logo séparé).'
    );
    expect(reads).toBe(2);
    expect(calls.posts()).toBe(0);
  } finally {
    releaseInitialRead();
  }
});

for (const english of [false, true]) {
  test(
    'the organization card is visible on mobile and the next step moves keyboard focus ' +
      (english ? 'EN' : 'FR') +
      ' @mobile',
    async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      const calls = await mock(page, {
        current: {
          ...fixture(),
          detailsSubmitted: false,
          companyName: null,
          contactName: null,
          contactEmail: null
        }
      });
      await visit(page, english);
      const firstField = page.getByLabel(
        english ? 'Company name' : "Nom de l'entreprise",
        { exact: false }
      );
      await expect(firstField).toBeHidden();
      const organization = page.locator(
        '[data-og7="followup-organization"] > summary'
      );
      await expect(organization).toBeInViewport({ ratio: 1 });
      await page.screenshot({
        path: test
          .info()
          .outputPath('followup-initial-' + (english ? 'en' : 'fr') + '.png'),
        fullPage: false
      });
      const musicToggle = page.locator('openg7-site-music').getByRole('button');
      await expect(musicToggle).toHaveCount(1);
      await expect(
        page
          .locator('openg7-funding-header openg7-site-music')
          .getByRole('button')
      ).toHaveCount(1);
      const next = page.locator('[data-og7="followup-next-step"]');
      const complete = next.getByRole('button', {
        name: english ? 'Complete my information' : 'Compléter mes informations'
      });
      await complete.focus();
      await page.keyboard.press('Enter');
      await expect(firstField).toBeFocused();
      const form = page.getByRole('region', {
        name: english
          ? 'Sponsorship information'
          : 'Informations de commandite',
        exact: true
      });
      const summary = await page
        .locator('[data-og7="followup-summary"]')
        .elementHandle();
      // Measure both edges in one frame while keyboard focus scrolls the page.
      const summaryGap = await form.evaluate(
        (region, below) =>
          below!.getBoundingClientRect().top -
          region.getBoundingClientRect().bottom,
        summary
      );
      expect(summaryGap).toBeGreaterThan(0);
      await page.keyboard.press('Tab');
      await expect(
        page.getByLabel(english ? 'Contact name' : 'Nom du contact', {
          exact: false
        })
      ).toBeFocused();
      await firstField.fill('Atelier mobile');
      await expect(draftStatus(page)).toContainText(
        english ? 'Draft saved.' : 'Brouillon enregistré.'
      );
      expect(calls.posts()).toBe(0);
      const submit = page.getByRole('button', {
        name: english
          ? 'Submit my information to the team'
          : 'Soumettre mes informations à l’équipe',
        exact: true
      });
      await expect(submit).toHaveAccessibleDescription(
        english ? /Your draft stays private/ : /Votre brouillon reste privé/
      );
      expect(
        (
          await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
            .analyze()
        ).violations
      ).toEqual([]);
      await page.screenshot({
        path: test
          .info()
          .outputPath(
            'followup-first-action-' + (english ? 'en' : 'fr') + '.png'
          ),
        fullPage: true
      });
    }
  );
}

for (const english of [false, true]) {
  for (const viewport of [
    { width: 1536, height: 864 },
    { width: 390, height: 844 }
  ]) {
    test(`private follow-up separates text submission, optional presentation and review navigation ${english ? 'EN' : 'FR'} at ${viewport.width}px`, async ({
      page
    }) => {
      await page.setViewportSize(viewport);
      const calls = await mock(page, {
        current: {
          ...fixture(),
          detailsSubmitted: false,
          websiteUrl: null,
          message: null,
          logoUrl: null
        }
      });
      await visit(page, english);
      await openFollowupPanel(page, 'organization');
      await openFollowupPanel(page, 'media-section');
      const presentation = page.locator('[data-og7="followup-presentation"]');
      const summary = presentation.locator('summary');
      const submit = page.getByRole('button', {
        name: english
          ? 'Submit my information to the team'
          : 'Soumettre mes informations à l’équipe',
        exact: true
      });
      const website = page.locator('#followup-websiteUrl');
      const message = page.locator('#followup-message');
      const media = page.locator('openg7-sponsorship-followup-media');
      await expect(presentation).toHaveJSProperty('open', false);
      await expect(website).toBeHidden();
      await expect(
        page.locator('[data-og7="followup-coordinates"] input')
      ).toHaveCount(3);
      await expect(
        page.locator('form openg7-sponsorship-followup-media')
      ).toHaveCount(0);
      await expect(media).toHaveCount(1);
      const mediaInstance = await media.elementHandle();
      const mediaGap = await submit.evaluate(
        (button, below) =>
          below!.getBoundingClientRect().top -
          button.getBoundingClientRect().bottom,
        mediaInstance
      );
      expect(mediaGap).toBeGreaterThan(0);
      await summary.focus();
      await page.keyboard.press('Enter');
      await expect(presentation).toHaveJSProperty('open', true);
      await website.fill('https://example.test/presentation');
      await message.fill('Présentation privée conservée dans le brouillon.');
      await expect(draftStatus(page)).toContainText(
        english ? 'Draft saved.' : 'Brouillon enregistré.'
      );
      expect(calls.draft().data?.message).toBe(
        'Présentation privée conservée dans le brouillon.'
      );
      expect(calls.posts()).toBe(0);
      await summary.focus();
      await page.keyboard.press('Enter');
      await expect(presentation).toHaveJSProperty('open', false);
      const draftBeforeReview = calls.draft();
      const urlBeforeReview = page.url();
      await page.locator('[data-og7="followup-open-review"]').focus();
      await page.keyboard.press('Enter');
      await expect(
        page.locator('[data-og7="followup-review-section"]')
      ).toBeFocused();
      expect(page.url()).toBe(urlBeforeReview);
      expect(calls.draft()).toEqual(draftBeforeReview);
      expect(calls.posts()).toBe(0);
      await expect(message).toHaveValue(
        'Présentation privée conservée dans le brouillon.'
      );

      await summary.focus();
      await page.keyboard.press('Enter');
      await website.fill('http://example.test/presentation');
      await summary.focus();
      await page.keyboard.press('Enter');
      await expect(presentation).toHaveJSProperty('open', false);
      await expect(submit).toBeEnabled();
      await submit.focus();
      await page.keyboard.press('Enter');
      await expect(presentation).toHaveJSProperty('open', true);
      await expect(website).toBeFocused();
      await expect(website).toHaveAttribute('aria-invalid', 'true');
      expect(calls.posts()).toBe(0);
      await website.fill('https://example.test/presentation');
      await submit.click();
      await expect.poll(() => calls.posts()).toBe(1);
      await expect(
        page.getByRole('status').filter({
          hasText: english ? 'Information saved.' : 'Informations enregistrées.'
        })
      ).toBeVisible();
      await expect(message).toHaveValue(
        'Présentation privée conservée dans le brouillon.'
      );
      expect(
        await mediaInstance!.evaluate((element) => element.isConnected)
      ).toBe(true);
      await expect
        .poll(() =>
          page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1
          )
        )
        .toBe(true);
    });
  }
}

for (const english of [false, true]) {
  test(`restored optional presentation opens without submitting the private draft ${english ? 'EN mobile' : 'FR desktop'}`, async ({
    page
  }) => {
    await page.setViewportSize(
      english ? { width: 390, height: 844 } : { width: 1536, height: 864 }
    );
    const restored = {
      ...draftValues('Atelier brouillon complémentaire'),
      websiteUrl: 'https://example.test/restored',
      logoUrl: 'https://example.test/logo.png',
      message: 'Message privé repris du brouillon.'
    };
    const calls = await mock(page, {
      current: { ...fixture(), websiteUrl: null, logoUrl: null, message: null },
      draft: { revision: 7, data: restored, updatedAt: '2026-10-19T15:00:00Z' }
    });
    await visit(page, english);
    const presentation = page.locator('[data-og7="followup-presentation"]');
    await expect(presentation).toHaveJSProperty('open', true);
    await expect(page.locator('#followup-websiteUrl')).toHaveValue(
      restored.websiteUrl
    );
    await expect(page.locator('#followup-message')).toHaveValue(
      restored.message
    );
    await expect(page.locator('#followup-logoUrl')).toHaveValue(
      restored.logoUrl
    );
    await presentation.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(presentation).toHaveJSProperty('open', false);
    await page.reload();
    await expect(presentation).toHaveJSProperty('open', true);
    await expect(page.locator('#followup-message')).toHaveValue(
      restored.message
    );
    expect(calls.posts()).toBe(0);
    expect(calls.draft().revision).toBe(7);
  });
}

for (const scenario of [
  {
    paymentStatus: 'paid',
    reviewStatus: 'pending_review',
    detailsSubmitted: false,
    complete: true,
    message: 'Complétez votre fiche'
  },
  {
    paymentStatus: 'paid',
    reviewStatus: 'pending_review',
    detailsSubmitted: true,
    complete: false,
    message: 'Vos informations ont été soumises'
  },
  {
    paymentStatus: 'paid',
    reviewStatus: 'approved',
    detailsSubmitted: true,
    complete: false,
    message: 'Votre commandite est approuvée'
  },
  {
    paymentStatus: 'paid',
    reviewStatus: 'rejected',
    detailsSubmitted: false,
    complete: false,
    message: 'correction ou de réexamen dans ce suivi privé'
  },
  {
    paymentStatus: 'pending',
    reviewStatus: 'pending_review',
    detailsSubmitted: false,
    complete: false,
    message: 'Votre paiement est en cours de confirmation'
  }
] as const) {
  test(
    'next action follows server state: ' +
      scenario.paymentStatus +
      '/' +
      scenario.reviewStatus +
      '/' +
      scenario.detailsSubmitted,
    async ({ page }) => {
      await mock(page, {
        current: {
          ...fixture(),
          paymentStatus: scenario.paymentStatus,
          reviewStatus: scenario.reviewStatus,
          detailsSubmitted: scenario.detailsSubmitted
        }
      });
      await visit(page);
      const next = page.locator('[data-og7="followup-next-step"]');
      await expect(next).toContainText(scenario.message);
      await expect(
        next.getByRole('button', { name: 'Compléter mes informations' })
      ).toHaveCount(scenario.complete ? 1 : 0);
      await expect(
        next.getByRole('button', { name: 'Actualiser le statut' })
      ).toBeEnabled();
    }
  );
}

test('autosave survives reload without submitting an approved sponsorship', async ({
  page
}) => {
  const calls = await mock(page, {
    current: { ...fixture(), reviewStatus: 'approved' }
  });
  await visit(page);
  await openFollowupPanel(page, 'organization');
  await page.getByRole('button', { name: 'Modifier mes informations' }).click();
  await company(page).fill('Brouillon privé');
  await expect(draftStatus(page)).toContainText('Brouillon enregistré.');
  expect(calls.posts()).toBe(0);
  await page.reload();
  await expect(company(page)).toHaveValue('Brouillon privé');
  await expect(company(page)).toBeEnabled();
  await expect(
    page.getByRole('heading', { name: 'Commandite acceptée' })
  ).toBeVisible();
  await save(page).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Informations enregistrées' })
  ).toBeVisible();
  expect(calls.posts()).toBe(1);
  expect(calls.draft().data).toBeNull();
  await expect(
    page.getByRole('button', { name: 'Abandonner les modifications' })
  ).toHaveCount(0);
});

test('autosave failure preserves input and manual retry persists it', async ({
  page
}) => {
  const calls = await mock(page);
  let fail = true;
  await page.route('**/api/sponsorship-followup/draft', async (route) => {
    if (route.request().method() === 'POST' && fail) await json(route, {}, 503);
    else await route.fallback();
  });
  await visit(page);
  await openFollowupPanel(page, 'organization');
  await company(page).fill('Saisie conservée');
  await expect(draftStatus(page)).toContainText('n’a pas pu être sauvegardé');
  await expect(company(page)).toHaveValue('Saisie conservée');
  expect(calls.draft().data).toBeNull();
  fail = false;
  await draftStatus(page).getByRole('button', { name: 'Réessayer' }).click();
  await expect(draftStatus(page)).toContainText('Brouillon enregistré.');
  expect(calls.draft().data?.companyName).toBe('Saisie conservée');
});

test('a concurrent draft conflict preserves local input until explicit reload', async ({
  page
}) => {
  await mock(page);
  let conflict = false;
  await page.route('**/api/sponsorship-followup/draft**', async (route) => {
    if (route.request().method() === 'POST') {
      conflict = true;
      await json(route, { code: 'draft_conflict' }, 409);
    } else if (conflict)
      await json(route, {
        revision: 2,
        data: draftValues('Autre onglet'),
        updatedAt: new Date().toISOString()
      });
    else await route.fallback();
  });
  await visit(page);
  await openFollowupPanel(page, 'organization');
  await company(page).fill('Mon onglet');
  await expect(draftStatus(page)).toContainText('autre onglet');
  await expect(company(page)).toHaveValue('Mon onglet');
  await expect(save(page)).toBeDisabled();
  await draftStatus(page)
    .getByRole('button', { name: 'Charger le brouillon sauvegardé' })
    .click();
  await expect(company(page)).toHaveValue('Autre onglet');
  await expect(company(page)).toBeEnabled();
});

test('edits during a slow autosave are serialized and the latest values win', async ({
  page
}) => {
  await mock(page);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const writes: string[] = [];
  await page.route('**/api/sponsorship-followup/draft', async (route) => {
    if (route.request().method() === 'POST') {
      writes.push(route.request().postDataJSON().data.companyName);
      if (writes.length === 1) await gate;
    }
    await route.fallback();
  });
  await visit(page);
  await openFollowupPanel(page, 'organization');
  await company(page).fill('Première saisie');
  await expect.poll(() => writes.length).toBe(1);
  await company(page).fill('Dernière saisie');
  release();
  await expect(draftStatus(page)).toContainText('Brouillon enregistré.');
  expect(writes).toEqual(['Première saisie', 'Dernière saisie']);
  await page.reload();
  await expect(company(page)).toHaveValue('Dernière saisie');
});

test('an expired access during autosave removes the private form and offers recovery', async ({
  page
}) => {
  await mock(page);
  await page.route('**/api/sponsorship-followup/draft', async (route) => {
    if (route.request().method() === 'POST')
      await json(route, { code: 'access' }, 404);
    else await route.fallback();
  });
  await visit(page);
  await openFollowupPanel(page, 'organization');
  await company(page).fill('Données privées');
  await expect(page.locator('[data-og7="followup-recovery"]')).toBeVisible();
  await expect(company(page)).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem('openg7-sponsorship-followup-token')
    )
  ).toBeNull();
});

test('a late refresh cannot restore private information after access expires during autosave', async ({
  page
}) => {
  let releaseRead!: () => void;
  let releaseSave!: () => void;
  const readGate = new Promise<void>((resolve) => {
    releaseRead = resolve;
  });
  const saveGate = new Promise<void>((resolve) => {
    releaseSave = resolve;
  });
  let writing = false;
  let refreshing = false;
  await mock(page, {
    get: async (route, count) => {
      if (count > 1) {
        refreshing = true;
        await readGate;
      }
      await json(route, fixture());
    }
  });
  await page.route('**/api/sponsorship-followup/draft', async (route) => {
    if (route.request().method() === 'POST') {
      writing = true;
      await saveGate;
      await json(route, { code: 'access' }, 404);
    } else await route.fallback();
  });
  await visit(page);
  await openFollowupPanel(page, 'organization');
  await company(page).fill('Saisie privée');
  await expect.poll(() => writing).toBe(true);
  await page.getByRole('button', { name: 'Actualiser le statut' }).click();
  await expect.poll(() => refreshing).toBe(true);
  releaseSave();
  await expect(page.locator('[data-og7="followup-recovery"]')).toBeVisible();
  const finished = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/sponsorship-followup'
  );
  releaseRead();
  await (await finished).finished();
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
  );
  await expect(company(page)).toHaveCount(0);
  await expect(page.locator('[data-og7="followup-recovery"]')).toBeVisible();
});

test('recovery validates the address and offers a retry after network failure', async ({
  page
}) => {
  await mock(page);
  let attempts = 0;
  await page.route('**/api/sponsorship-followup/recover', (route) =>
    ++attempts === 1
      ? route.abort('failed')
      : json(route, { accepted: true }, 202)
  );
  await page.goto(path);
  const recovery = page.locator('[data-og7="followup-recovery"]');
  await recovery.getByRole('button').click();
  await expect(recovery.getByRole('status')).toContainText(
    'adresse courriel valide'
  );
  expect(attempts).toBe(0);
  await recovery.locator('input').fill('payer@example.test');
  await recovery.getByRole('button').click();
  await expect(recovery.getByRole('status')).toContainText(
    'n’a pas pu être transmise'
  );
  await recovery.getByRole('button').click();
  await expect(recovery.getByRole('status')).toContainText('Si une commandite');
});

test('discarding an incomplete restored draft clears it on the server', async ({
  page
}) => {
  const calls = await mock(page, {
    draft: {
      revision: 1,
      data: { ...draftValues('Incomplet'), contactEmail: 'invalide' },
      updatedAt: null
    }
  });
  await visit(page);
  await expect(company(page)).toHaveValue('Incomplet');
  await page
    .getByRole('button', { name: 'Abandonner les modifications' })
    .click();
  await expect(company(page)).toHaveValue('Atelier Boréal');
  expect(calls.draft().data).toBeNull();
  expect(calls.posts()).toBe(0);
});

for (const english of [false, true]) {
  test(
    'missing access offers email recovery with a uniform response ' +
      (english ? 'EN' : 'FR'),
    async ({ page }) => {
      await mock(page);
      let received: Record<string, unknown> = {};
      await page.route('**/api/sponsorship-followup/recover', async (route) => {
        received = route.request().postDataJSON();
        await json(route, { accepted: true }, 202);
      });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto((english ? '/en' : '') + path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        english ? 'Access my sponsorship' : 'Accéder à ma commandite'
      );
      const recovery = page.locator('[data-og7="followup-recovery"]');
      const inputBox = await recovery.locator('input').boundingBox();
      const buttonBox = await recovery.getByRole('button').boundingBox();
      expect(buttonBox!.y).toBeGreaterThan(inputBox!.y + inputBox!.height);
      expect(buttonBox!.y + buttonBox!.height).toBeLessThan(844);
      await recovery.locator('input').fill('absent@example.test');
      await recovery.getByRole('button').click();
      await expect(recovery.getByRole('status')).toContainText(
        english ? 'If a sponsorship' : 'Si une commandite'
      );
      expect(received).toEqual({
        email: 'absent@example.test',
        locale: english ? 'en' : 'fr-CA'
      });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      ).toBe(true);
    }
  );
}

test('an unavailable service is retryable and never reported as an invalid link', async ({
  page
}) => {
  await mock(page, {
    get: (route, count) => json(route, fixture(), count === 1 ? 503 : 200)
  });
  await visit(page);
  await expect(page.getByRole('alert')).toContainText(
    'temporairement indisponible'
  );
  await expect(
    page.getByRole('heading', { name: 'Lien introuvable' })
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Réessayer', exact: true }).click();
  await expect(company(page)).toHaveValue('Atelier Boréal');
});

test('refresh confirms pending payment from the server and preserves typed details', async ({
  page
}) => {
  await mock(page, {
    get: (route, count) =>
      json(route, {
        ...fixture(),
        paymentStatus: count === 1 ? 'pending' : 'paid'
      })
  });
  await visit(page);
  await openFollowupPanel(page, 'organization');
  await expect(company(page)).toBeDisabled();
  await page.getByRole('button', { name: 'Actualiser le statut' }).click();
  await expect(company(page)).toBeEnabled();
  await company(page).fill('Mon brouillon');
  await page.getByRole('button', { name: 'Actualiser le statut' }).click();
  await expect(company(page)).toHaveValue('Mon brouillon');
});

test('a confirmed save stays saved when refresh fails and cannot be submitted twice', async ({
  page
}) => {
  let releaseRead: (() => void) | undefined;
  const readGate = new Promise<void>((resolve) => {
    releaseRead = resolve;
  });
  const calls = await mock(page, {
    get: async (route, count) => {
      if (count > 1) {
        await readGate;
        await json(route, {}, 503);
      } else await json(route, { ...fixture(), detailsSubmitted: false });
    }
  });
  await visit(page);
  await openFollowupPanel(page, 'organization');
  await company(page).fill('Nouveau nom');
  await save(page).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Informations enregistrées' })
  ).toBeVisible();
  await expect(company(page)).toBeDisabled();
  await page.locator('form').evaluate((form) => {
    form.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true })
    );
  });
  expect(calls.posts()).toBe(1);
  releaseRead!();
  await expect(page.getByRole('alert')).toContainText('actualisation a échoué');
  await expect(page.locator('[data-og7="followup-next-step"]')).toContainText(
    'Vos informations ont été soumises'
  );
  await expect(
    page.getByRole('button', { name: 'Compléter mes informations' })
  ).toHaveCount(0);
  await expect(company(page)).toHaveValue('Nouveau nom');
  await expect(save(page)).toBeDisabled();
  await expect(
    page.getByRole('status').filter({ hasText: 'Informations enregistrées' })
  ).toBeVisible();
});

test('a pending POST cannot be submitted twice and the confirmed draft becomes pristine', async ({
  page
}) => {
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const calls = await mock(page, {
    post: async (route) => {
      await gate;
      await json(route, { received: true, recorded: true });
    },
    get: (route, count) =>
      json(route, {
        ...fixture(),
        companyName: count === 1 ? 'Atelier Boréal' : 'Nouveau nom'
      })
  });
  await visit(page);
  await openFollowupPanel(page, 'organization');
  await company(page).fill('Nouveau nom');
  await save(page).click();
  await expect(company(page)).toBeDisabled();
  await page
    .locator('form')
    .evaluate((form) =>
      form.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true })
      )
    );
  expect(calls.posts()).toBe(1);
  release!();
  await expect(save(page)).toBeDisabled();
  await expect(company(page)).toHaveValue('Nouveau nom');
});

test('recorded false preserves the draft and permits a retry without a success message', async ({
  page
}) => {
  let attempt = 0;
  const calls = await mock(page, {
    post: (route) => json(route, { received: true, recorded: ++attempt > 1 })
  });
  await visit(page);
  await openFollowupPanel(page, 'organization');
  await company(page).fill('Brouillon non enregistré');
  await save(page).click();
  await expect(page.getByRole('alert')).toContainText('n’a pas confirmé');
  await expect(company(page)).toHaveValue('Brouillon non enregistré');
  await expect(
    page.getByRole('status').filter({ hasText: 'Informations enregistrées' })
  ).toHaveCount(0);
  await save(page).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Informations enregistrées' })
  ).toBeVisible();
  expect(calls.posts()).toBe(2);
});

test('received false never announces saved details even when recorded is true', async ({
  page
}) => {
  let attempt = 0;
  const calls = await mock(page, {
    post: (route) => json(route, { received: ++attempt > 1, recorded: true })
  });
  await visit(page);
  await openFollowupPanel(page, 'organization');
  await company(page).fill('Réception à confirmer');
  await save(page).click();
  await expect(page.getByRole('alert')).toContainText('n’a pas confirmé');
  await expect(company(page)).toHaveValue('Réception à confirmer');
  await expect(
    page.getByRole('status').filter({ hasText: 'Informations enregistrées' })
  ).toHaveCount(0);
  await expect(save(page)).toBeEnabled();
  await save(page).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Informations enregistrées' })
  ).toBeVisible();
  expect(calls.posts()).toBe(2);
});

test('details submission uses the revision from its completed draft flush', async ({
  page
}) => {
  let payload: Record<string, unknown> = {};
  await mock(page, {
    post: async (route) => {
      payload = route.request().postDataJSON();
      await json(route, { received: true, recorded: true });
    }
  });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let writing = false;
  await page.route('**/api/sponsorship-followup/draft', async (route) => {
    if (route.request().method() === 'POST') {
      writing = true;
      await gate;
    }
    await route.fallback();
  });
  await visit(page);
  await openFollowupPanel(page, 'organization');
  await company(page).fill('Brouillon avant soumission');
  await save(page).click();
  await expect.poll(() => writing).toBe(true);
  expect(payload).toEqual({});
  await expect(company(page)).toBeDisabled();
  release();
  await expect(
    page.getByRole('status').filter({ hasText: 'Informations enregistrées' })
  ).toBeVisible();
  expect(payload.companyName).toBe('Brouillon avant soumission');
  expect(payload.draftRevision).toBe(1);
});

test('a details submission conflict preserves local fields until the server draft is explicitly reloaded', async ({
  page
}) => {
  let conflicted = false;
  await mock(page, {
    post: async (route) => {
      conflicted = true;
      await json(route, { code: 'draft_conflict' }, 409);
    }
  });
  await page.route('**/api/sponsorship-followup/draft**', async (route) => {
    if (route.request().method() === 'GET' && conflicted)
      await json(route, {
        revision: 7,
        data: draftValues('Correction dans un autre onglet'),
        updatedAt: '2026-09-18T12:00:00Z'
      });
    else await route.fallback();
  });
  await visit(page);
  await openFollowupPanel(page, 'organization');
  await company(page).fill('Ma modification locale');
  await save(page).click();
  await expect(draftStatus(page)).toContainText('autre onglet');
  await expect(company(page)).toHaveValue('Ma modification locale');
  await expect(save(page)).toBeDisabled();
  await draftStatus(page)
    .getByRole('button', { name: 'Charger le brouillon sauvegardé' })
    .click();
  await expect(company(page)).toHaveValue('Correction dans un autre onglet');
  await expect(company(page)).toBeEnabled();
});

test('network failure on save preserves the draft and permits a retry', async ({
  page
}) => {
  let attempt = 0;
  await mock(page, {
    post: (route) =>
      ++attempt === 1
        ? route.abort('failed')
        : json(route, { received: true, recorded: true })
  });
  await visit(page);
  await openFollowupPanel(page, 'organization');
  await company(page).fill('Brouillon réseau');
  await save(page).click();
  await expect(page.getByRole('alert')).toContainText(
    'enregistrement a échoué'
  );
  await expect(company(page)).toHaveValue('Brouillon réseau');
  await save(page).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Informations enregistrées' })
  ).toBeVisible();
});

test('approved sponsorship requires explicit editing; unchanged information is never resubmitted', async ({
  page
}) => {
  const calls = await mock(page, {
    current: { ...fixture(), reviewStatus: 'approved' }
  });
  await visit(page);
  await openFollowupPanel(page, 'organization');
  await expect(company(page)).toBeDisabled();
  await expect(page.locator('[data-og7="followup-publication"]')).toContainText(
    'ne confirme ni planification ni publication'
  );
  await page.getByRole('button', { name: 'Modifier mes informations' }).click();
  await expect(company(page)).toBeEnabled();
  await expect(save(page)).toBeDisabled();
  await expect(
    page.getByText('Soumettre une modification remettra', { exact: false })
  ).toBeVisible();
  await company(page).fill('Atelier modifié');
  await page.getByRole('button', { name: 'Annuler la saisie' }).click();
  await expect(company(page)).toHaveValue('Atelier Boréal');
  expect(calls.posts()).toBe(0);
  await page.getByRole('button', { name: 'Modifier mes informations' }).click();
  await company(page).fill('Atelier modifié');
  await save(page).click();
  await expect(
    page.getByRole('heading', { name: 'Commandite acceptée' })
  ).toHaveCount(0);
  expect(calls.posts()).toBe(1);
});

for (const [status, label] of [
  ['failed', 'Échoué'],
  ['expired', 'Expiré'],
  ['refunded', 'Remboursé'],
  ['disputed', 'En litige']
]) {
  test(
    'payment ' + status + ' has its own message and never claims to be pending',
    async ({ page }) => {
      await mock(page, { current: { ...fixture(), paymentStatus: status! } });
      await visit(page);
      await expect(
        page.getByRole('heading', { name: label!, exact: true })
      ).toBeVisible();
      await expect(
        page.getByText('Paiement en confirmation', { exact: false })
      ).toHaveCount(0);
    }
  );
}

test('required errors wait for submission and lead keyboard focus to the first invalid field', async ({
  page
}) => {
  const calls = await mock(page, {
    current: {
      ...fixture(),
      detailsSubmitted: false,
      companyName: null,
      contactName: null,
      contactEmail: null
    }
  });
  await visit(page);
  await openFollowupPanel(page, 'organization');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await save(page).click();
  await expect(company(page)).toBeFocused();
  await expect(page.getByRole('alert')).toContainText(
    'Vérifiez les champs suivants'
  );
  await company(page).fill('   ');
  await save(page).click();
  expect(calls.posts()).toBe(0);
  await page
    .getByRole('link', { name: /Courriel du contact : ce champ est requis/ })
    .click();
  await expect(page.getByLabel('Courriel du contact')).toBeFocused();
});

test('unsafe website URLs and malformed contact emails cannot be submitted', async ({
  page
}) => {
  const calls = await mock(page);
  await visit(page);
  await openFollowupPanel(page, 'organization');
  await openFollowupPanel(page, 'presentation');
  const website = page.locator('#followup-websiteUrl');
  for (const value of [
    'https://user:pass@example.test',
    'https://127.0.0.1/',
    'https://app.local/'
  ]) {
    await website.fill(value);
    await save(page).click();
    await expect(website).toHaveAttribute('aria-invalid', 'true');
    await expect(website).toBeFocused();
    expect(calls.posts()).toBe(0);
  }
  await website.fill('https://example.test/company');
  const email = page.locator('#followup-contactEmail');
  await email.fill('a..b@example.test');
  await save(page).click();
  await expect(email).toHaveAttribute('aria-invalid', 'true');
  expect(calls.posts()).toBe(0);
  await email.fill('camille+fund@example.test');
  await save(page).click();
  await expect.poll(() => calls.posts()).toBe(1);
});

test('expired access clears the displayed record and token instead of retaining private information', async ({
  page
}) => {
  await mock(page, {
    get: (route, count) => json(route, fixture(), count === 1 ? 200 : 404)
  });
  await visit(page);
  await openFollowupPanel(page, 'organization');
  await expect(company(page)).toBeVisible();
  await page.getByRole('button', { name: 'Actualiser le statut' }).click();
  await expect(
    page.getByRole('heading', { name: 'Lien introuvable' })
  ).toBeVisible();
  await expect(company(page)).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem('openg7-sponsorship-followup-token')
    )
  ).toBeNull();
});

test('an explicit invalid token never opens a different record from session storage', async ({
  page
}) => {
  const calls = await mock(page);
  await visit(page);
  await openFollowupPanel(page, 'organization');
  await expect(company(page)).toBeVisible();
  await page.goto(path + '?token=invalid');
  await expect(
    page.getByRole('heading', { name: 'Lien introuvable' })
  ).toBeVisible();
  expect(calls.reads()).toBe(1);
  expect(new URL(page.url()).searchParams.has('token')).toBe(false);
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem('openg7-sponsorship-followup-token')
    )
  ).toBeNull();
});

test('unavailable session storage allows a URL-token visit and preserves other URL state', async ({
  page
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'sessionStorage', {
      configurable: true,
      get: () => {
        throw new Error('Synthetic storage denial');
      }
    });
  });
  const calls = await mock(page);
  await page.goto(path + '?token=' + token + '&campaign=synthetic#details');
  await expect(company(page)).toHaveValue('Atelier Boréal');
  const url = new URL(page.url());
  expect(url.searchParams.has('token')).toBe(false);
  expect(url.searchParams.get('campaign')).toBe('synthetic');
  expect(url.hash).toBe('#details');
  expect(calls.reads()).toBe(1);
  await openFollowupPanel(page, 'organization');
  await company(page).fill('Saisie sans stockage');
  await save(page).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Informations enregistrées' })
  ).toBeVisible();
  expect(calls.posts()).toBe(1);
});

test('English mobile follow-up is translated and language navigation keeps the same record without exposing the token', async ({
  page
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mock(page);
  await visit(page, true);
  await openFollowupPanel(page, 'organization');
  await openFollowupPanel(page, 'media-section');
  await expect(page.getByLabel('Company name')).toHaveValue('Atelier Boréal');
  await expect(page.getByRole('heading', { name: 'My media' })).toBeVisible();
  await expect(
    page.getByRole('button', {
      name: 'Submit my information to the team',
      exact: true
    })
  ).toBeVisible();
  expect(new URL(page.url()).searchParams.has('token')).toBe(false);
  await page.screenshot({
    path: test.info().outputPath('followup-mobile-en.png'),
    fullPage: true
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true);
  await page
    .getByRole('button', { name: 'Changer la langue du site vers le français' })
    .click();
  await expect(page).toHaveURL(new RegExp(path + '$'));
  await expect(company(page)).toHaveValue('Atelier Boréal');
  await page.reload();
  await expect(company(page)).toHaveValue('Atelier Boréal');
});

test('a rejected sponsorship keeps details and uploads disabled', async ({
  page
}) => {
  await mock(page, { current: { ...fixture(), reviewStatus: 'rejected' } });
  await visit(page);
  await openFollowupPanel(page, 'organization');
  await openFollowupPanel(page, 'media-section');
  await expect(
    page.getByRole('heading', { name: 'Commandite refusée' })
  ).toBeVisible();
  await expect(company(page)).toBeDisabled();
  await expect(
    page.getByLabel(/^(Parcourir mes fichiers|Ajouter des images)$/)
  ).toBeDisabled();
  await expect(save(page)).toBeDisabled();
});

test('server validation failure preserves the record and draft for correction', async ({
  page
}) => {
  await mock(page, {
    post: (route) => json(route, { error: 'Invalid field' }, 400)
  });
  await visit(page);
  await openFollowupPanel(page, 'organization');
  await company(page).fill('À corriger');
  await save(page).click();
  await expect(page.getByRole('alert')).toContainText(
    'enregistrement a échoué'
  );
  await expect(company(page)).toHaveValue('À corriger');
  await expect(
    page.getByRole('heading', { name: 'Lien introuvable' })
  ).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem('openg7-sponsorship-followup-token')
    )
  ).toBe(token);
});

test('native autofill is synchronized before saving even without input events', async ({
  page
}) => {
  let received: Record<string, unknown> = {};
  await mock(page, {
    current: { ...fixture(), detailsSubmitted: false },
    post: async (route) => {
      received = route.request().postDataJSON();
      await json(route, { received: true, recorded: true });
    }
  });
  await visit(page);
  await openFollowupPanel(page, 'organization');
  await company(page).evaluate((input: HTMLInputElement) => {
    input.value = 'Nom rempli par le navigateur';
  });
  await save(page).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Informations enregistrées' })
  ).toBeVisible();
  expect(received.companyName).toBe('Nom rempli par le navigateur');
});

test('media uses server limits, preserves uploads after refresh failure and confirms deletion', async ({
  page
}) => {
  await mock(page);
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64'
  );
  let uploaded = false;
  let deleted = false;
  let reloadFails = true;
  let posts = 0;
  let deletes = 0;
  const asset = {
    id: 'media-local-1',
    kind: 'supporting_image',
    reviewStatus: 'pending_review',
    altText: 'Atelier',
    width: 1,
    height: 1,
    processedSizeBytes: png.length,
    version: 'v1'
  };
  await page.route('**/api/sponsorship-followup/media**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/delete')) {
      expect(route.request().postDataJSON().confirmed).toBe(true);
      deletes++;
      deleted = true;
      await json(route, { deleted: true, assetId: asset.id });
    } else if (url.pathname.includes('/content/'))
      await route.fulfill({ contentType: 'image/png', body: png });
    else if (route.request().method() === 'POST') {
      posts++;
      uploaded = true;
      await json(route, { asset });
    } else if (uploaded && reloadFails) await json(route, {}, 503);
    else
      await json(route, {
        assets: uploaded && !deleted ? [asset] : [],
        limits: {
          maxUploadBytes: 1024,
          maxSupportingImages: 1,
          acceptedMimeTypes: ['image/png']
        }
      });
  });
  await visit(page);
  await openFollowupPanel(page, 'media-section');
  const input = page.getByLabel(
    /^(Parcourir mes fichiers|Ajouter des images)$/
  );
  await expect(input).toBeEnabled();
  await input.setInputFiles([
    { name: 'invalid.gif', mimeType: 'image/gif', buffer: png },
    { name: 'atelier.png', mimeType: 'image/png', buffer: png }
  ]);
  await confirmAcceptanceMediaUsage(page);
  await expect(
    page.getByRole('alert').filter({ hasText: 'Les médias' })
  ).toBeVisible();
  expect(posts).toBe(1);
  await expect(
    page
      .locator('[data-og7="media-upload-attempt"]')
      .filter({ hasText: 'atelier.png' })
  ).toContainText('Téléversement réussi');
  await expect(input).toBeDisabled();
  await expect(page.locator('[data-og7="followup-photo-count"]')).toContainText(
    '1 / 1 photos enregistrées'
  );
  reloadFails = false;
  await page.getByRole('button', { name: 'Réessayer', exact: true }).click();
  await expect(page.locator('[data-og7="followup-media"]')).toHaveCount(1);
  await expect(
    page
      .locator('[data-og7="media-upload-attempt"]')
      .filter({ hasText: 'atelier.png' })
  ).toHaveCount(0);
  await expect(input).toBeDisabled();
  await expect(
    page.getByRole('img', { name: 'Atelier', exact: true })
  ).toBeVisible();
  await page.locator('[data-og7="followup-media"]').click();
  page.once('dialog', (dialog) => dialog.dismiss());
  await page.getByRole('button', { name: 'Supprimer le fichier' }).click();
  expect(deletes).toBe(0);
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Supprimer le fichier' }).click();
  await expect(page.locator('[data-og7="followup-media"]')).toHaveCount(0);
  await expect(input).toBeEnabled();
  await expect(page.locator('[data-og7="followup-photo-count"]')).toContainText(
    '0 / 1 photos enregistrées'
  );
  expect(deletes).toBe(1);
});

for (const english of [false, true]) {
  test(`media accepts only three photos across ${english ? 'successive selections EN @mobile' : 'a selection of four FR'}`, async ({
    page
  }) => {
    await mock(page);
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    );
    const assets: {
      id: string;
      kind: string;
      reviewStatus: string;
      width: number;
      height: number;
      version: string;
    }[] = [];
    let posts = 0;
    await page.route('**/api/sponsorship-followup/media**', async (route) => {
      if (new URL(route.request().url()).pathname.includes('/content/'))
        await route.fulfill({ contentType: 'image/png', body: png });
      else if (route.request().method() === 'POST') {
        // Deliberately permissive: the browser must enforce its own capacity.
        posts++;
        const asset = {
          id: `synthetic-${posts}`,
          kind: 'supporting_image',
          reviewStatus: 'pending_review',
          width: 1,
          height: 1,
          version: 'v1'
        };
        assets.push(asset);
        await json(route, { asset });
      } else
        await json(route, {
          assets,
          limits: {
            maxUploadBytes: 1024,
            maxSupportingImages: 3,
            acceptedMimeTypes: ['image/png']
          }
        });
    });
    await visit(page, english);
    await openFollowupPanel(page, 'media-section');
    const input = page.getByLabel(
      english
        ? /^(Browse my files|Add images)$/
        : /^(Parcourir mes fichiers|Ajouter des images)$/
    );
    await expect(input).toBeEnabled();
    const files = [1, 2, 3, 4].map((number) => ({
      name: `photo-${number}.png`,
      mimeType: 'image/png',
      buffer: png
    }));
    if (english) {
      await input.setInputFiles(files.slice(0, 2));
      await confirmAcceptanceMediaUsage(page);
      await expect(page.locator('[data-og7="followup-media"]')).toHaveCount(2);
      await expect(input).toBeEnabled();
    }
    await input.setInputFiles(english ? files.slice(2) : files);
    await confirmAcceptanceMediaUsage(page);
    await expect(page.locator('[data-og7="followup-media"]')).toHaveCount(3);
    await expect(input).toBeDisabled();
    expect(posts).toBe(3);
    const refused = page
      .locator('[data-og7="media-upload-attempt"]')
      .filter({ hasText: 'photo-4.png' });
    await expect(refused.getByRole('alert')).toContainText(
      english ? 'limit of 3' : 'limite de 3'
    );
    await expect(refused.getByRole('img')).toHaveCount(0);
    await expect(
      page.locator('[data-og7="followup-photo-count"]')
    ).toContainText(
      english ? '3 / 3 photos saved' : '3 / 3 photos enregistrées'
    );
    await expect(
      page.locator('[data-og7="followup-media-consent"] input[type=file]')
    ).toHaveCount(1);
    await expect(input).toBeDisabled();
  });
}
