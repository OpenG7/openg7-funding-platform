import { createHash } from 'node:crypto';

import { AxeBuilder } from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import {
  createSponsorshipOfferSnapshot,
  normalizeSponsorshipOfferSnapshot,
  type CheckoutRequest,
  type SponsorshipOfferFormatOptions
} from '@openg7/funding-core';

import { checkoutIntentPayload } from '../../apps/funding-web/src/app/features/funding/services/checkout-intent.js';
import { CHECKOUT_RECOVERY_DATABASE } from '../../apps/funding-web/src/app/features/funding/services/checkout-recovery-store.js';

import { expect, test } from './support/test.js';
import {
  fixture,
  json,
  mock,
  path,
  visit
} from './support/sponsorship-followup.js';

/** Synthetic server terms: use the public normalization contract, never browser pricing as authority. */
export function sponsorshipOfferQuote(
  amountMinor: number,
  version = 'sponsorship-v4',
  quantity = 1,
  formats?: SponsorshipOfferFormatOptions
) {
  const current = createSponsorshipOfferSnapshot(
    amountMinor,
    'CAD',
    undefined,
    formats
  );
  const snapshot = normalizeSponsorshipOfferSnapshot({
    ...current,
    version,
    benefits: current.benefits.map((benefit) => ({ ...benefit, quantity }))
  });
  return {
    ...snapshot,
    fingerprint: createHash('sha256')
      .update(JSON.stringify(snapshot))
      .digest('hex')
  };
}

interface CheckoutLockFixture {
  held: boolean;
  release?: () => void;
  task: Promise<void>;
}

async function expectStaticOfferCards(summary: Locator, version: string) {
  await expect(
    summary.locator('details, summary, button, a, [role="button"], [tabindex]')
  ).toHaveCount(0);
  await expect(
    summary.locator(
      '[data-og7="offer-benefit-terms"], [data-og7="offer-snapshot-version"], [data-og7="offer-snapshot-amount"], [data-og7="offer-benefit-group-size"]'
    )
  ).toHaveCount(0);
  await expect(summary).not.toContainText(version);
  await expect(summary).not.toContainText(
    /Sponsorship amount|Montant de commandite|Destination\s*:|Required elements|Éléments requis|publication deadline|délai de publication|Délai de réalisation|exposure duration|durée d’exposition/i
  );
}

async function canonicalRecovery(
  page: Page,
  snapshot?: Record<string, string>
) {
  return page.evaluate(
    async ({ name, snapshot }) => {
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(name, 1);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        return await new Promise<Record<string, string>>((resolve, reject) => {
          const transaction = database.transaction(
            'recovery',
            snapshot ? 'readwrite' : 'readonly'
          );
          const records = transaction.objectStore('recovery');
          const request = snapshot
            ? records.put(snapshot, 'snapshot')
            : records.get('snapshot');
          transaction.oncomplete = () => resolve(snapshot ?? request.result);
          transaction.onabort = () => reject(transaction.error);
          transaction.onerror = () => reject(transaction.error);
        });
      } finally {
        database.close();
      }
    },
    { name: CHECKOUT_RECOVERY_DATABASE, snapshot }
  );
}

export function registerSponsorshipCommitmentTests() {
  for (const english of [false, true]) {
    const suffix = english ? 'EN mobile @mobile' : 'FR desktop';
    test(`sponsorship offer summarizes recorded benefits without exposing timing details or inventing delivery ${suffix} @offer-ui`, async ({
      page
    }) => {
      await page.setViewportSize(
        english ? { width: 390, height: 844 } : { width: 1280, height: 900 }
      );
      const startedAt = '2026-09-12T12:00:00Z',
        dueAt = '2026-10-12T12:00:00Z';
      const originalTerms = createSponsorshipOfferSnapshot(25000, 'CAD');
      const terms = normalizeSponsorshipOfferSnapshot({
        ...originalTerms,
        benefits: originalTerms.benefits.map((benefit) => ({
          ...benefit,
          durationDays:
            benefit.channel === 'website' ? 30 : benefit.durationDays
        }))
      });
      const offer = {
        ...terms,
        fingerprint: createHash('sha256')
          .update(JSON.stringify(terms))
          .digest('hex')
      };
      await mock(page, {
        current: {
          ...fixture(),
          commitment: {
            provenance: 'qualified_historical',
            state: 'active',
            offer,
            obligations: [
              {
                id: 'website-duration',
                channel: 'website',
                target: 'openg7',
                ordinal: 1,
                state: 'pending',
                format: null,
                version: 1,
                fulfilmentEvidenceId: null,
                blockedReason: null,
                timing: {
                  version: 1,
                  deadlineDays: null,
                  durationDays: 30,
                  originAt: null,
                  originProvenance: null,
                  dueAt: null,
                  overdue: false,
                  durationState: 'awaiting_review',
                  startObservation: {
                    id: 'synthetic-observation',
                    observedAt: startedAt,
                    earliestCompletionAt: dueAt
                  }
                }
              }
            ]
          }
        }
      });
      await visit(page, english);
      await expect(
        page.locator('[data-og7="followup-current-obligations"]')
      ).toHaveCount(0);
      await expect(
        page.locator('[data-og7="followup-obligation-timing"]')
      ).toHaveCount(0);
      await expect(
        page.locator('[data-og7="followup-fulfilment-evidence"]')
      ).toHaveCount(0);
      const recap = page.locator('[data-og7="followup-offer-terms"]');
      await expect(recap).toHaveJSProperty('open', false);
      await recap.locator(':scope > summary').focus();
      await page.keyboard.press('Enter');
      const benefit = recap.locator(
        'article[data-og7="offer-benefit-card"][data-og7-id="website_mention"]'
      );
      await expect(benefit).toBeVisible();
      await expect(benefit).toHaveAccessibleName(/OpenG7|OPENG7/i);
      const cards = recap.locator('[data-og7="offer-compact-summary"]');
      await expectStaticOfferCards(cards, offer.version);
      await expect(cards.locator('time')).toHaveCount(0);
      await expect(
        page.locator('[data-og7="followup-fulfilment-evidence"]')
      ).toHaveCount(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1
        )
      ).toBe(true);
    });
    test(`sponsorship offer keeps recorded evidence separate from static cards without inventing evidence for other passages ${suffix} @offer-ui`, async ({
      page
    }) => {
      await page.setViewportSize(
        english ? { width: 390, height: 844 } : { width: 1280, height: 900 }
      );
      const deliveredAt = '2026-10-11T12:00:00Z';
      const evidence = {
        id: 'passage-one-proof',
        obligationId: 'passage-one',
        deliveryId: null,
        channel: 'facebook' as const,
        target: 'openg7' as const,
        provenance: 'provider_acknowledged' as const,
        deliveredAt,
        externalPostUrl: 'https://www.facebook.com/synthetic-passage-one',
        visibility: 'unknown' as const,
        visibilityObservedAt: null
      };
      const base = {
        benefitId: 'facebook_post',
        channel: 'facebook' as const,
        target: 'openg7' as const,
        version: 1,
        format: 'collective_text' as const,
        blockedReason: null
      };
      await mock(page, {
        current: {
          ...fixture(),
          commitment: {
            provenance: 'accepted_offer',
            state: 'active',
            offer: sponsorshipOfferQuote(25000, 'two-passages', 2),
            obligations: [
              {
                ...base,
                id: 'passage-one',
                ordinal: 1,
                state: 'fulfilled',
                fulfilmentEvidenceId: evidence.id
              },
              {
                ...base,
                id: 'passage-two',
                ordinal: 2,
                state: 'pending',
                fulfilmentEvidenceId: null
              },
              {
                ...base,
                id: 'passage-mismatched',
                ordinal: 3,
                state: 'fulfilled',
                fulfilmentEvidenceId: evidence.id
              }
            ]
          },
          fulfilmentEvidence: [evidence]
        }
      });
      await visit(page, english);
      await expect(
        page.locator('[data-og7="followup-current-obligations"]')
      ).toHaveCount(0);
      const section = page.locator('[data-og7="followup-fulfilment-evidence"]');
      await expect(section).toBeVisible();
      const progress = page.locator('[data-og7="followup-benefit-progress"]');
      await expect(progress.locator('li')).toHaveCount(3);
      await expect(
        progress.locator('[data-og7-id="passage-one"]')
      ).toContainText(english ? 'Delivered' : 'Réalisée');
      await expect(
        progress.locator('[data-og7-id="passage-two"]')
      ).toContainText(english ? 'To be delivered' : 'À réaliser');
      await expect(
        progress.locator('[data-og7-id="passage-mismatched"]')
      ).toContainText(english ? 'To confirm' : 'À confirmer');
      await expect(section.locator('li')).toHaveCount(1);
      const proof = page.locator('#sponsorship-evidence-passage-one-proof');
      const publication = page.locator('[data-og7="followup-publication"]');
      await publication.locator(':scope > summary').click();
      await expect(proof).toBeHidden();
      const openProof = progress.locator('[data-og7="followup-open-proof"]');
      await expect(openProof).toHaveCount(1);
      const urlBeforeProof = page.url();
      await openProof.press('Enter');
      await expect(proof).toBeFocused();
      expect(page.url()).toBe(urlBeforeProof);
      await expect(proof.locator('time')).toHaveAttribute(
        'datetime',
        deliveredAt
      );
      await expect(proof).toContainText(
        english ? 'Visibility unverified' : 'Visibilité non vérifiée'
      );
      await expect(proof.getByRole('link')).toHaveAttribute(
        'href',
        evidence.externalPostUrl
      );
      await expect(proof.getByRole('link')).toHaveAttribute('target', '_blank');
      await expect(proof.getByRole('link')).toHaveAttribute(
        'rel',
        'noopener noreferrer'
      );
      const recap = page.locator('[data-og7="followup-offer-terms"]');
      await expect(recap).toHaveJSProperty('open', false);
      await recap.locator(':scope > summary').click();
      const benefit = recap.locator(
        'article[data-og7="offer-benefit-card"][data-og7-id="facebook_batch"]'
      );
      await expect(benefit).toHaveAccessibleName(/2\s*×/);
      await expect(
        benefit.locator('[data-og7="offer-benefit-header"]')
      ).toBeVisible();
      await expectStaticOfferCards(
        recap.locator('[data-og7="offer-compact-summary"]'),
        'two-passages'
      );
      await expect(section.locator('li')).toHaveCount(1);
      await expect(recap.getByRole('link')).toHaveCount(0);
      expect(new URL(page.url()).searchParams.has('token')).toBe(false);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1
        )
      ).toBe(true);
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-og7="followup-summary"]')
            .analyze()
        ).violations
      ).toEqual([]);
    });
    test(`sponsorship offer private delivery evidence preserves dated facts and safe links within its dossier ${suffix} @offer-ui`, async ({
      page
    }) => {
      await page.setViewportSize(
        english ? { width: 390, height: 844 } : { width: 1280, height: 900 }
      );
      const firstToken = 'a'.repeat(43),
        secondToken = 'b'.repeat(43);
      const deliveredAt = '2026-10-11T12:00:00Z';
      const observedAt = '2026-10-12T10:00:00Z';
      const evidence = {
        id: 'first-dossier-evidence',
        obligationId: 'first-dossier-obligation',
        deliveryId: 'first-dossier-delivery',
        channel: 'facebook' as const,
        target: 'openg20' as const,
        provenance: 'provider_acknowledged' as const,
        deliveredAt,
        externalPostUrl: 'https://www.facebook.com/synthetic-post',
        visibility: 'unknown' as const,
        visibilityObservedAt: null,
        internalReason: 'Private moderation rationale never shown',
        otherContactEmail: 'another-dossier-contact@example.invalid',
        privateStorageKey: 'private/evidence/source-not-for-dom'
      };
      const first = {
        ...fixture(),
        companyName: 'First synthetic dossier',
        fulfilmentEvidence: [
          evidence,
          {
            ...evidence,
            id: 'first-unsafe-evidence',
            channel: 'linkedin' as const,
            provenance: 'provider_verified' as const,
            externalPostUrl: 'javascript:alert("synthetic")',
            visibility: 'changed' as const,
            visibilityObservedAt: observedAt
          }
        ]
      };
      const second = {
        ...fixture(),
        companyName: 'Second synthetic dossier',
        fulfilmentEvidence: [
          {
            ...evidence,
            id: 'second-dossier-evidence',
            channel: 'website' as const,
            target: 'openg7' as const,
            provenance: 'website_verified' as const,
            externalPostUrl:
              'https://synthetic-user:synthetic-password@example.test/post',
            visibility: 'visible' as const,
            visibilityObservedAt: observedAt
          }
        ]
      };
      const reads: string[] = [];
      await mock(page, {
        get: (route) => {
          const requested = new URL(route.request().url()).searchParams.get(
            'token'
          );
          expect([firstToken, secondToken]).toContain(requested);
          reads.push(requested!);
          return json(route, requested === firstToken ? first : second);
        }
      });
      const entry = (token: string) =>
        (english ? '/en' : '') + path + '?token=' + token;
      await page.goto(entry(firstToken));
      const section = page.locator('[data-og7="followup-fulfilment-evidence"]');
      const firstCard = section.locator(
        '[data-og7-id="first-dossier-evidence"]'
      );
      await expect(firstCard).toContainText('OPENG20');
      await expect(firstCard).toContainText(
        english
          ? 'Delivery acknowledged by the provider'
          : 'Envoi confirmé par le fournisseur'
      );
      await expect(firstCard).toContainText(
        english ? 'Visibility unverified' : 'Visibilité non vérifiée'
      );
      await expect(firstCard.locator('time')).toHaveAttribute(
        'datetime',
        deliveredAt
      );
      await expect(firstCard.locator('time')).not.toBeEmpty();
      const link = firstCard.getByRole('link');
      await expect(link).toHaveAttribute('href', evidence.externalPostUrl);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      await expect(
        section.locator('[data-og7-id="first-unsafe-evidence"] a')
      ).toHaveCount(0);
      await expect(
        section.locator('[data-og7-id="first-unsafe-evidence"] time').last()
      ).toHaveAttribute('datetime', observedAt);
      await expect(section).toContainText(
        english
          ? 'proves neither presence nor absence'
          : 'ne prouve ni présence ni absence'
      );
      for (const secret of [
        evidence.internalReason,
        evidence.otherContactEmail,
        evidence.privateStorageKey
      ])
        await expect(page.locator('body')).not.toContainText(secret);
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-og7="followup-fulfilment-evidence"]')
            .analyze()
        ).violations
      ).toEqual([]);
      await page.goto(entry(secondToken));
      const secondCard = section.locator(
        '[data-og7-id="second-dossier-evidence"]'
      );
      await expect(secondCard).toContainText('OPENG7');
      await expect(secondCard).toContainText(
        english
          ? 'Publication recorded in the OpenG7 directory'
          : 'Publication enregistrée dans l’annuaire OpenG7'
      );
      await expect(secondCard).toContainText(
        english ? 'Visibility verified' : 'Visibilité vérifiée'
      );
      await expect(
        section.locator('[data-og7-id="first-dossier-evidence"]')
      ).toHaveCount(0);
      await expect(section.getByRole('link')).toHaveCount(0);
      await expect(section.locator('time').last()).toHaveAttribute(
        'datetime',
        observedAt
      );
      for (const secret of [
        evidence.internalReason,
        evidence.otherContactEmail,
        evidence.privateStorageKey,
        'synthetic-password'
      ])
        await expect(page.locator('body')).not.toContainText(secret);
      expect(reads).toEqual([firstToken, secondToken]);
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-og7="followup-fulfilment-evidence"]')
            .analyze()
        ).violations
      ).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1
        )
      ).toBe(true);
    });
    test(`sponsorship offer icon terms preserve separate collective and individual promises after later adjustments ${suffix}`, async ({
      page
    }) => {
      await page.setViewportSize(
        english ? { width: 390, height: 844 } : { width: 1280, height: 900 }
      );
      const saved = sponsorshipOfferQuote(50000, 'immutable-original-offer', 4);
      await mock(page, {
        current: {
          ...fixture(),
          commitment: {
            provenance: 'accepted_offer',
            state: 'active',
            offer: saved,
            obligations: [
              {
                id: 'synthetic-obligation',
                channel: 'facebook',
                target: 'openg20',
                ordinal: 1,
                state: 'blocked',
                format: 'individual_portrait',
                version: 3,
                fulfilmentEvidenceId: null,
                blockedReason: 'moderation_review_required',
                timing: {
                  version: 1,
                  deadlineDays: 7,
                  durationDays: 30,
                  originAt: null,
                  originProvenance: null,
                  dueAt: null,
                  overdue: false,
                  durationState: 'unsupported',
                  startObservation: null
                }
              },
              {
                id: 'synthetic-website-obligation',
                channel: 'website',
                format: null,
                target: 'openg7',
                ordinal: 1,
                state: 'pending',
                version: 1,
                fulfilmentEvidenceId: null,
                blockedReason: null,
                timing: {
                  version: 2,
                  deadlineDays: 7,
                  durationDays: 30,
                  originAt: '2026-01-01T00:00:00.000Z',
                  originProvenance: 'owner_recorded',
                  dueAt: '2026-01-08T00:00:00.000Z',
                  overdue: true,
                  durationState: 'awaiting_review',
                  startObservation: {
                    id: 'synthetic-start-observation',
                    observedAt: '2026-01-01T00:00:00.000Z',
                    earliestCompletionAt: '2026-01-31T00:00:00.000Z'
                  }
                }
              }
            ]
          }
        }
      });
      await visit(page, english);
      const summary = page.locator('[data-og7="followup-commitment"]'),
        recap = summary.locator('[data-og7="followup-offer-terms"]');
      await expect(
        summary.locator('[data-og7="followup-current-obligations"]')
      ).toHaveCount(0);
      await expect(
        summary.locator('[data-og7="followup-obligation-timing"]')
      ).toHaveCount(0);
      await expect(recap).toHaveJSProperty('open', false);
      await recap.locator(':scope > summary').focus();
      await page.keyboard.press('Enter');
      await expect(
        recap.locator('[data-og7="sponsorship-terms-count"]')
      ).toHaveText(english ? '5 benefits included' : '5 prestations incluses');
      const notice = recap.locator(
        'aside[data-og7="sponsorship-terms-notice"]'
      );
      await expect(notice).toBeVisible();
      await expect(notice).toContainText(
        english
          ? 'Publications require approval'
          : 'Publications soumises à validation'
      );
      await expect(notice).toContainText(
        english ? 'manual decision' : 'décision manuelle'
      );
      await expect(notice).toContainText(
        english
          ? 'never published automatically upon payment'
          : 'jamais publiées automatiquement au paiement'
      );
      const compact = recap.locator('[data-og7="offer-compact-summary"]');
      await expect(compact).toBeVisible();
      await expect(
        compact.locator('article[data-og7="offer-benefit-card"]')
      ).toHaveCount(saved.benefits.length);
      if (english) {
        const cards = await compact
          .locator('article[data-og7="offer-benefit-card"]')
          .evaluateAll((elements) =>
            elements.map((element) => {
              const { left, top, bottom } = element.getBoundingClientRect();
              return { left, top, bottom };
            })
          );
        for (let index = 1; index < cards.length; index++) {
          expect(
            Math.abs(cards[index].left - cards[0].left)
          ).toBeLessThanOrEqual(1);
          expect(cards[index].top).toBeGreaterThanOrEqual(
            cards[index - 1].bottom
          );
        }
      }
      await summary.screenshot({
        path: test
          .info()
          .outputPath(`sponsorship-terms-${english ? 'en' : 'fr'}.png`)
      });
      const collective = compact.locator(
        'article[data-og7="offer-benefit-card"][data-og7-id="facebook_batch"]'
      );
      const individual = compact.locator(
        'article[data-og7="offer-benefit-card"][data-og7-id="facebook_individual"]'
      );
      await expect(
        compact.locator(
          '[data-og7="offer-benefit-card"][data-og7-id="website_mention"] [data-og7="offer-benefit-category"]'
        )
      ).toHaveAttribute('data-og7-id', 'web');
      await expect(
        compact.locator(
          '[data-og7="offer-benefit-card"][data-og7-id="website_mention"] [data-og7="offer-benefit-category"]'
        )
      ).toHaveText('Web');
      await expect(
        collective.locator('[data-og7="offer-benefit-category"]')
      ).toHaveAttribute('data-og7-id', 'collective');
      await expect(
        collective.locator('[data-og7="offer-benefit-category"]')
      ).toHaveText(english ? 'Collective' : 'Collectif');
      await expect(
        individual.locator('[data-og7="offer-benefit-category"]')
      ).toHaveAttribute('data-og7-id', 'individual');
      await expect(
        individual.locator('[data-og7="offer-benefit-category"]')
      ).toHaveText(english ? 'Individual' : 'Individuel');
      for (const card of [collective, individual]) {
        await expect(card).toHaveAccessibleName(/4\s*×/);
        await expect(card).toHaveAccessibleName(/Facebook/i);
        await expect(card).toHaveAccessibleName(/OPENG7/i);
        await expect(
          card.locator('div[data-og7="offer-benefit-header"]')
        ).toBeVisible();
        await expect(card).not.toHaveCSS('cursor', 'pointer');
      }
      await expect(collective).toHaveAccessibleName(
        english ? /Collective text/ : /Texte collectif/
      );
      await expect(individual).toHaveAccessibleName(
        english ? /Individual text/ : /Texte individuel/
      );
      await expectStaticOfferCards(compact, saved.version);
      await expect(compact).not.toContainText('OPENG20');
      await expect(compact).not.toContainText(
        english ? 'Individual portrait' : 'Portrait individuel'
      );
      await expect(compact).not.toContainText('moderation_review_required');
      await expect(compact.locator('time')).toHaveCount(0);
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-og7="followup-commitment"]')
            .analyze()
        ).violations
      ).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1
        )
      ).toBe(true);
      if (!english) {
        await page.setViewportSize({ width: 900, height: 900 });
        const cards = compact.locator('article[data-og7="offer-benefit-card"]');
        const [first, second] = await Promise.all([
          cards.nth(0).boundingBox(),
          cards.nth(1).boundingBox()
        ]);
        expect(first).not.toBeNull();
        expect(second).not.toBeNull();
        expect(Math.abs(first!.y - second!.y)).toBeLessThanOrEqual(1);
        expect(second!.x).toBeGreaterThan(first!.x);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1
          )
        ).toBe(true);
        await summary.screenshot({
          path: test.info().outputPath('sponsorship-terms-wide-fr.png')
        });
      }
    });
    test(`sponsorship offer private follow-up preserves frozen benefits without technical details or current pricing ${suffix}`, async ({
      page
    }) => {
      await page.setViewportSize(
        english ? { width: 390, height: 844 } : { width: 1280, height: 900 }
      );
      const saved = normalizeSponsorshipOfferSnapshot({
        version: 'sponsorship-v3',
        amountMinor: 25000,
        currency: 'CAD',
        benefits: [
          {
            id: 'website_mention',
            channel: 'website',
            target: 'openg20',
            quantity: 1,
            requiredElements: ['company_name'],
            deadlineDays: null,
            durationDays: null
          },
          {
            id: 'facebook_batch',
            channel: 'facebook',
            target: 'openg20',
            quantity: 4,
            requiredElements: ['company_name'],
            deadlineDays: null,
            durationDays: null
          }
        ]
      });
      await mock(page, {
        current: {
          ...fixture(),
          commitment: {
            provenance: 'accepted_offer',
            state: 'active',
            offer: saved
          }
        }
      });
      let quotes = 0;
      await page.route('**/api/sponsorship-offer?**', (route) => {
        quotes++;
        return route.fulfill({
          json: sponsorshipOfferQuote(25000, 'new-tariff-v2')
        });
      });
      await visit(page, english);
      const summary = page.locator('[data-og7="followup-commitment"]'),
        terms = summary.locator('[data-og7="followup-offer-terms"]'),
        toggle = terms.locator(':scope > summary'),
        savedOffer = terms.locator('openg7-sponsorship-offer-summary');
      await expect(summary.getByRole('heading', { level: 3 })).toHaveText(
        english ? 'Your sponsorship terms' : 'Conditions de votre commandite'
      );
      await expect(toggle).toHaveText(
        english ? 'View terms' : 'Voir les conditions'
      );
      await expect(terms).toHaveJSProperty('open', false);
      await expect(savedOffer).toBeHidden();
      await toggle.focus();
      await toggle.press('Enter');
      await expect(terms).toHaveJSProperty('open', true);
      await expect(
        terms.locator('[data-og7="sponsorship-terms-count"]')
      ).toHaveText(english ? '2 benefits included' : '2 prestations incluses');
      await expect(
        terms.locator('aside[data-og7="sponsorship-terms-notice"]')
      ).toBeVisible();
      await expect(savedOffer).toBeVisible();
      await expect(
        savedOffer.locator('article[data-og7="offer-benefit-card"]')
      ).toHaveCount(saved.benefits.length);
      await expect(
        savedOffer.locator('[data-og7-id="facebook_individual"]')
      ).toHaveCount(0);
      await expect(
        savedOffer.locator('[data-og7-id="linkedin_individual"]')
      ).toHaveCount(0);
      const benefit = savedOffer.locator(
        'article[data-og7="offer-benefit-card"][data-og7-id="facebook_batch"]'
      );
      const header = benefit.locator('div[data-og7="offer-benefit-header"]');
      await expect(header).toContainText('4 ×');
      await expect(benefit).toHaveAccessibleName(/Facebook/);
      await expect(benefit).toHaveAccessibleName(/4\s*×/);
      await expect(benefit).toHaveAccessibleName(/OPENG20/);
      await expect(
        benefit.locator('[data-og7="offer-benefit-category"]')
      ).toHaveCount(0);
      await expect(
        benefit.locator('[data-og7="offer-benefit-format"]')
      ).toHaveCount(0);
      await expect(savedOffer).not.toContainText('OPENG7');
      await expectStaticOfferCards(savedOffer, saved.version);
      await expect(summary).not.toContainText('new-tariff-v2');
      expect(quotes).toBe(0);
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-og7="followup-commitment"]')
            .analyze()
        ).violations
      ).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1
        )
      ).toBe(true);
      await toggle.focus();
      await toggle.press('Enter');
      await expect(terms).toHaveJSProperty('open', false);
      await expect(savedOffer).toBeHidden();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1
        )
      ).toBe(true);
    });

    test(`sponsorship offer historical commitments remain to be clarified until the server qualifies them ${suffix}`, async ({
      page
    }) => {
      await page.setViewportSize(
        english ? { width: 390, height: 844 } : { width: 1280, height: 900 }
      );
      const initial = {
        ...fixture(),
        sponsorshipBenefits: [],
        commitment: {
          provenance: 'historical_unverified' as const,
          state: 'needs_confirmation' as const,
          offer: null
        }
      };
      let current = initial as ReturnType<typeof fixture>;
      await mock(page, { current, get: (route) => json(route, current) });
      await visit(page, english);
      const summary = page.locator('[data-og7="followup-commitment"]');
      await expect(summary).toContainText(
        english
          ? 'does not mean that no benefit was agreed'
          : 'ne signifie pas qu’aucune prestation n’a été convenue'
      );
      await expect(summary.getByRole('status')).toBeVisible();
      await expect(
        summary.locator('[data-og7="followup-offer-terms"]')
      ).toHaveCount(0);
      await expect(
        summary.locator('[data-og7="sponsorship-terms-count"]')
      ).toHaveCount(0);
      await expect(summary.locator('li')).toHaveCount(0);
      current = {
        ...current,
        commitment: {
          provenance: 'qualified_historical',
          state: 'active',
          offer: sponsorshipOfferQuote(25000, 'qualified-history-v1', 2)
        }
      };
      await page
        .locator('[data-og7="followup-next-step"]')
        .getByRole('button', {
          name: english ? 'Refresh status' : 'Actualiser le statut',
          exact: true
        })
        .click();
      const terms = summary.locator('[data-og7="followup-offer-terms"]');
      await expect(terms).toHaveJSProperty('open', false);
      await terms.locator(':scope > summary').click();
      const benefit = terms.locator(
        'article[data-og7="offer-benefit-card"][data-og7-id="website_mention"]'
      );
      await expect(benefit).toBeVisible();
      await expect(benefit).toHaveAccessibleName(/2\s*×/);
      await expectStaticOfferCards(
        terms.locator('[data-og7="offer-compact-summary"]'),
        'qualified-history-v1'
      );
      await expect(summary).toContainText(
        english ? 'clarified and recorded' : 'clarifiées et consignées'
      );
      await expect(summary.getByRole('status')).toHaveCount(0);
    });
  }
}

export function registerSponsorshipOfferTests(
  enableSponsorship: (page: Page) => Promise<void>
) {
  for (const english of [false, true]) {
    const suffix = english ? 'EN mobile' : 'FR desktop';
    const setup = async (page: Page) => {
      await page.setViewportSize(
        english ? { width: 390, height: 844 } : { width: 1280, height: 900 }
      );
      await enableSponsorship(page);
    };
    const open = async (page: Page) => {
      await page.goto(
        (english ? '/en' : '') + '/fonds-des-batisseurs?intent=sponsorship'
      );
      const form = page.locator('[data-og7="contribution-form"]');
      await form
        .getByLabel(
          english
            ? /OpenG7 is an independent project/
            : /OpenG7 est un projet indépendant/
        )
        .check();
      return {
        form,
        offer: form.locator('[data-og7="sponsorship-offer-status"]'),
        acceptance: form.locator('[data-og7="offer-acceptance"]'),
        submit: form.locator('button[type="submit"]')
      };
    };

    test(
      `sponsorship offer is prepared by the server without displaying technical choices ${suffix}`,
      { tag: '@offer-ui' },
      async ({ page }) => {
        await setup(page);
        const { form, acceptance, submit } = await open(page);
        await expect(acceptance).toBeVisible();
        await expect(
          form.getByRole('heading', {
            name: english
              ? 'Confirm the sponsorship offer'
              : 'Offre de commandite à confirmer'
          })
        ).toHaveCount(0);
        await expect(
          form.locator('[data-og7="sponsorship-offer"]')
        ).toHaveCount(0);
        await expect(
          form.locator('openg7-sponsorship-offer-summary')
        ).toHaveCount(0);
        await expect(
          form.locator('[data-og7-id^="offer-format:"]')
        ).toHaveCount(0);
        await expect(acceptance).not.toBeChecked();
        await expect(submit).toBeDisabled();
        await acceptance.focus();
        await page.keyboard.press('Space');
        await expect(acceptance).toBeChecked();
        await expect(submit).toBeEnabled();
      }
    );

    test(`sponsorship offer accessible tiers preserve each cumulative collective and individual service ${suffix} @offer-ui`, async ({
      page
    }) => {
      await setup(page);
      const quotes: ReturnType<typeof sponsorshipOfferQuote>[] = [];
      const requests: CheckoutRequest[] = [];
      await page.route('**/api/sponsorship-offer?**', (route) => {
        const quoted = sponsorshipOfferQuote(
          Number(new URL(route.request().url()).searchParams.get('amountMinor'))
        );
        quotes.push(quoted);
        return route.fulfill({ json: quoted });
      });
      await page.route('**/api/checkout-sessions', (route) => {
        requests.push(route.request().postDataJSON());
        return route.fulfill({
          json: {
            status: 'mocked',
            checkoutId: `synthetic-accessible-tier-${requests.length}`,
            redirectUrl: 'https://example.test/unused'
          }
        });
      });
      const { form, acceptance, submit } = await open(page);
      const benefits = form.locator('[data-og7="contribution-benefits"]');
      await expect(
        benefits.locator('[data-og7="contribution-benefit"]')
      ).toHaveCount(5);
      for (const id of [
        'website_mention',
        'facebook_batch',
        'linkedin_batch',
        'facebook_individual',
        'linkedin_individual'
      ]) {
        await expect(benefits.locator(`[data-og7-id="${id}"]`)).toBeVisible();
      }
      const money = (amount: number) =>
        new Intl.NumberFormat(english ? 'en' : 'fr-CA', {
          style: 'currency',
          currency: 'CAD',
          minimumFractionDigits: 0,
          maximumFractionDigits: 2
        }).format(amount);
      const expected = ['website_mention', 'facebook_batch', 'linkedin_batch'];
      for (const amount of [5, 10, 15]) {
        await form
          .getByRole('button', { name: money(amount), exact: true })
          .click();
        await expect.poll(() => quotes.at(-1)?.amountMinor).toBe(amount * 100);
        await expect(acceptance.locator('..')).toContainText(money(amount));
        await expect(acceptance).not.toBeChecked();
        await expect(submit).toBeDisabled();
        if (amount === 10) expected.push('facebook_individual');
        if (amount === 15) expected.push('linkedin_individual');
        const quoted = quotes.at(-1)!;
        expect(quoted.version).toBe('sponsorship-v4');
        expect(quoted.benefits.map((benefit) => benefit.id)).toEqual(expected);
        expect(quoted.benefits.every((benefit) => benefit.quantity === 1)).toBe(
          true
        );
        await acceptance.check();
        await expect(submit).toBeEnabled();
        await submit.click();
        await expect
          .poll(() => requests.length)
          .toBe([5, 10, 15].indexOf(amount) + 1);
        expect(requests.at(-1)).toMatchObject({
          amount,
          offerAcceptance: {
            version: quoted.version,
            fingerprint: quoted.fingerprint
          }
        });
      }
      await expect(
        form.locator('openg7-sponsorship-offer-summary')
      ).toHaveCount(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1
        )
      ).toBe(true);
    });

    test(`sponsorship offer two tabs retain one key after a lost response and a concurrent refusal ${suffix} @offer-ui`, async ({
      page,
      context
    }) => {
      const other = await context.newPage();
      // The parent suite intercepts only its first page; isolate the second too.
      const isolate = (tab: Page) =>
        tab.route('**/api/**', (route) => {
          const pathname = new URL(route.request().url()).pathname;
          return pathname === '/api/sponsorship-charter'
            ? route.fulfill({
                json: {
                  active: false,
                  policyVersion: '1.0',
                  fingerprint: null,
                  text: null
                }
              })
            : route.fulfill({ status: 503, json: {} });
        });
      await isolate(other);
      const pages = [page, other];
      let reopened: Page | undefined;
      const requests: Record<string, unknown>[] = [];
      let release!: () => void;
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      const checkout = (tab: Page) =>
        tab.route('**/api/checkout-sessions', async (route) => {
          requests.push(route.request().postDataJSON());
          const index = requests.length;
          if (index <= 2) {
            await held;
            return tab === page
              ? route.abort('failed')
              : route.fulfill({
                  status: 409,
                  json: { code: 'SPONSORSHIP_OFFER_CHANGED' }
                });
          }
          return route.fulfill({
            json: {
              status: 'mocked',
              checkoutId: 'synthetic-two-tab-checkout',
              redirectUrl: 'https://example.test/unused'
            }
          });
        });
      for (const tab of pages) {
        await setup(tab);
        await checkout(tab);
      }
      const lockName = 'openg7.checkout-attempts.v2';
      try {
        const forms = [];
        for (const tab of pages) {
          const form = await open(tab);
          await form.acceptance.check();
          await expect(form.submit).toBeEnabled();
          forms.push(form);
        }
        await page.evaluate((name) => {
          const state = { held: false } as CheckoutLockFixture;
          (
            window as unknown as { checkoutLockFixture: CheckoutLockFixture }
          ).checkoutLockFixture = state;
          state.task = navigator.locks
            .request(name, async () => {
              state.held = true;
              await new Promise<void>((resolve) => {
                state.release = resolve;
              });
              state.held = false;
            })
            .then(() => undefined);
        }, lockName);
        await expect
          .poll(() =>
            page.evaluate(
              () =>
                (
                  window as unknown as {
                    checkoutLockFixture: CheckoutLockFixture;
                  }
                ).checkoutLockFixture.held
            )
          )
          .toBe(true);
        await Promise.all(forms.map((form) => form.submit.click()));
        await expect
          .poll(() =>
            page.evaluate(async (name) => {
              const snapshot = await navigator.locks.query();
              return (
                snapshot.pending?.filter((lock) => lock.name === name).length ??
                0
              );
            }, lockName)
          )
          .toBeGreaterThanOrEqual(2);
        expect(requests).toHaveLength(0);
        await page.evaluate(async () => {
          const state = (
            window as unknown as { checkoutLockFixture: CheckoutLockFixture }
          ).checkoutLockFixture;
          state.release?.();
          await state.task;
        });
        // Cache coordination releases the lock before either API response arrives.
        await expect.poll(() => requests.length).toBe(2);
        expect(requests[1]).toEqual(requests[0]);
        release();
        for (const form of forms)
          await expect(form.form.getByRole('alert')).toBeVisible();
        await expect(forms[0].submit).toBeEnabled();
        const retained = await page.evaluate(() => ({
          attempts: localStorage.getItem('openg7.checkout-attempts.v2'),
          offer: localStorage.getItem('openg7.checkout-offer-recovery.v1')
        }));
        for (const serialized of [retained.attempts, retained.offer]) {
          expect(serialized).not.toBeNull();
          expect(Object.values(JSON.parse(serialized!))).toEqual([
            expect.objectContaining({
              idempotencyKey: requests[0].idempotencyKey,
              expiresAt: expect.any(Number)
            })
          ]);
        }
        await Promise.all(pages.map((tab) => tab.close()));
        reopened = await context.newPage();
        await isolate(reopened);
        await setup(reopened);
        await checkout(reopened);
        const resumed = await open(reopened);
        await expect(resumed.offer).toContainText(
          english
            ? 'resuming a submitted attempt'
            : 'reprenez une tentative déjà soumise'
        );
        await expect(resumed.acceptance).not.toBeChecked();
        await expect(resumed.submit).toBeDisabled();
        await resumed.form.locator('#custom-contribution').fill('250');
        await resumed.offer
          .getByRole('button', {
            name: english ? /Resume the/ : /Reprendre la/
          })
          .click();
        await resumed.form
          .getByLabel(
            english
              ? /OpenG7 is an independent project/
              : /OpenG7 est un projet indépendant/
          )
          .check();
        await resumed.acceptance.check();
        await resumed.submit.click();
        await expect.poll(() => requests.length).toBe(3);
        expect(requests[2]).toEqual(requests[0]);
        await expect
          .poll(() =>
            reopened!.evaluate(() => ({
              attempts: localStorage.getItem('openg7.checkout-attempts.v2'),
              offer: localStorage.getItem('openg7.checkout-offer-recovery.v1')
            }))
          )
          .toEqual({ attempts: null, offer: null });
      } finally {
        release();
        if (!page.isClosed())
          await page.evaluate(async () => {
            const state = (
              window as unknown as {
                checkoutLockFixture?: CheckoutLockFixture;
              }
            ).checkoutLockFixture;
            state?.release?.();
            await state?.task;
          });
        await other.close();
        await reopened?.close();
      }
    });
    test(
      `sponsorship offer cannot replace an uncertain operation after changing its consent ${suffix}`,
      { tag: '@offer-ui' },
      async ({ page }) => {
        await setup(page);
        const requests: Record<string, unknown>[] = [];
        await page.route('**/api/checkout-sessions', (route) => {
          requests.push(route.request().postDataJSON());
          return route.abort('failed');
        });
        const { form, acceptance, submit } = await open(page);
        await acceptance.check();
        await submit.click();
        await expect(form.getByRole('alert')).toBeVisible();
        expect(requests).toHaveLength(1);
        expect(requests[0].displayAmountConsent).toBe(false);
        const retained = await page.evaluate(() => ({
          attempts: localStorage.getItem('openg7.checkout-attempts.v2'),
          offer: localStorage.getItem('openg7.checkout-offer-recovery.v1')
        }));
        for (const serialized of [retained.attempts, retained.offer])
          expect(Object.values(JSON.parse(serialized!))).toEqual([
            expect.objectContaining({
              idempotencyKey: requests[0].idempotencyKey
            })
          ]);
        await form
          .getByLabel(
            english
              ? /individual amount to be displayed/i
              : /affichage du montant/i
          )
          .check();
        await submit.click();
        await expect(form.getByRole('alert')).toContainText(
          english ? 'requires verification' : 'nécessite une vérification'
        );
        await expect(submit).toBeDisabled();
        await form.dispatchEvent('submit');
        expect(requests).toHaveLength(1);
        expect(
          await page.evaluate(() => ({
            attempts: localStorage.getItem('openg7.checkout-attempts.v2'),
            offer: localStorage.getItem('openg7.checkout-offer-recovery.v1')
          }))
        ).toEqual(retained);
        // The canonical block restores the message even when a process sees
        // an empty compatibility mirror after navigation.
        await page.evaluate(() => {
          for (const key of [
            'openg7.checkout-attempts.v2',
            'openg7.checkout-offer-recovery.v1',
            'openg7.checkout-verification-required.v1'
          ])
            localStorage.removeItem(key);
        });
        await page.reload();
        const restoredVerification = form
          .locator('[data-og7="contribution-summary"]')
          .getByRole('alert');
        await expect(restoredVerification).toBeVisible();
        await expect(restoredVerification).toContainText(
          english ? 'requires verification' : 'nécessite une vérification'
        );
        await expect(submit).toBeDisabled();
        expect(requests).toHaveLength(1);
      }
    );

    test(
      `sponsorship offer reports unavailable recovery without claiming payment uncertainty ${suffix}`,
      { tag: '@offer-ui' },
      async ({ page, context }) => {
        await setup(page);
        await context.addInitScript(() => {
          const original = IDBFactory.prototype.open;
          (
            window as unknown as { restoreCheckoutStorage: () => void }
          ).restoreCheckoutStorage = () => {
            IDBFactory.prototype.open = original;
          };
          IDBFactory.prototype.open = function (name, version) {
            if (name.startsWith('openg7.checkout'))
              throw new DOMException(
                'Synthetic denied storage',
                'SecurityError'
              );
            return version === undefined
              ? original.call(this, name)
              : original.call(this, name, version);
          };
        });
        let reads = 0;
        let calls = 0;
        await page.route('**/api/sponsorship-offer?**', (route) => {
          reads++;
          return route.fulfill({
            json: sponsorshipOfferQuote(
              Number(
                new URL(route.request().url()).searchParams.get('amountMinor')
              )
            )
          });
        });
        await page.route('**/api/checkout-sessions', (route) => {
          calls++;
          return route.fulfill({
            json: {
              status: 'mocked',
              checkoutId: 'synthetic-storage-retry',
              redirectUrl: 'https://example.test/unused'
            }
          });
        });
        const { form, offer, acceptance, submit } = await open(page);
        await expect(offer.getByRole('alert')).toContainText(
          english
            ? 'Recovery cannot be read or retained'
            : 'La reprise ne peut pas être lue ou conservée'
        );
        await expect(offer.getByRole('alert')).not.toContainText(
          english ? 'requires verification' : 'nécessite une vérification'
        );
        await expect(submit).toBeDisabled();
        expect(reads).toBe(0);
        expect(calls).toBe(0);
        await page.evaluate(() =>
          (
            window as unknown as { restoreCheckoutStorage: () => void }
          ).restoreCheckoutStorage()
        );
        await offer
          .getByRole('button', {
            name: english ? 'Try again' : 'Réessayer',
            exact: true
          })
          .click();
        await expect(offer).toHaveAttribute('aria-busy', 'false');
        await expect(acceptance).toBeVisible();
        await expect(acceptance).not.toBeChecked();
        await expect(submit).toBeDisabled();
        expect(reads).toBe(1);
        expect(calls).toBe(0);
        await acceptance.check();
        await submit.click();
        await expect.poll(() => calls).toBe(1);
        await expect(
          form
            .getByRole('status')
            .filter({ hasText: english ? /Local mode/ : /Mode local/ })
        ).toBeVisible();
      }
    );

    test(
      `sponsorship offer prevents the first Checkout call when storing its public terms fails ${suffix}`,
      { tag: '@offer-ui' },
      async ({ page, context }) => {
        await setup(page);
        await context.addInitScript(() => {
          const original = IDBObjectStore.prototype.put;
          IDBObjectStore.prototype.put = function (value, key) {
            const request =
              key === undefined
                ? original.call(this, value)
                : original.call(this, value, key);
            if (
              this.name === 'recovery' &&
              value?.['openg7.checkout-offer-recovery.v1']
            )
              request.addEventListener('success', () =>
                this.transaction.abort()
              );
            return request;
          };
        });
        let calls = 0;
        await page.route('**/api/checkout-sessions', (route) => {
          calls++;
          return route.fulfill({
            json: {
              status: 'mocked',
              checkoutId: 'synthetic-storage-failure',
              redirectUrl: 'https://example.test/unused'
            }
          });
        });
        const { form, acceptance, submit } = await open(page);
        await acceptance.check();
        await submit.click();
        await expect(form.getByRole('alert')).toContainText(
          english
            ? 'Recovery cannot be read or retained'
            : 'La reprise ne peut pas être lue ou conservée'
        );
        expect(calls).toBe(0);
        expect(
          await page.evaluate(() => ({
            attempts: localStorage.getItem('openg7.checkout-attempts.v2'),
            offer: localStorage.getItem('openg7.checkout-offer-recovery.v1'),
            verification: localStorage.getItem(
              'openg7.checkout-verification-required.v1'
            )
          }))
        ).toEqual({ attempts: null, offer: null, verification: null });
        expect(await canonicalRecovery(page)).toEqual({});
      }
    );

    test(
      `sponsorship offer resumes historical 4.50 CAD terms below the current minimum and blocks a new payment after cleanup ${suffix}`,
      { tag: '@offer-ui' },
      async ({ page }) => {
        await setup(page);
        const terms = normalizeSponsorshipOfferSnapshot({
          ...sponsorshipOfferQuote(500),
          benefits: sponsorshipOfferQuote(500).benefits.filter(
            (b) => b.id === 'website_mention'
          ),
          amountMinor: 450,
          version: 'synthetic-retained-v0'
        });
        const historical = {
          ...terms,
          fingerprint: createHash('sha256')
            .update(JSON.stringify(terms))
            .digest('hex')
        };
        let quoteReads = 0;
        const requests: CheckoutRequest[] = [];
        await page.route('**/api/sponsorship-offer?**', (route) => {
          quoteReads++;
          const amountMinor = Number(
            new URL(route.request().url()).searchParams.get('amountMinor')
          );
          if (amountMinor === 450)
            return route.fulfill({
              status: 400,
              json: { code: 'INVALID_SPONSORSHIP_AMOUNT' }
            });
          return route.fulfill({
            json: sponsorshipOfferQuote(amountMinor, 'synthetic-current-v2')
          });
        });
        await page.route('**/api/checkout-sessions', (route) => {
          requests.push(route.request().postDataJSON());
          return requests.length === 1
            ? route.abort('failed')
            : route.fulfill({
                json: {
                  status: 'mocked',
                  checkoutId: 'synthetic-historical-retry',
                  redirectUrl: 'https://example.test/unused'
                }
              });
        });
        const { form, offer, acceptance, submit } = await open(page);
        await expect(acceptance).toBeVisible();
        await acceptance.check();
        await expect(submit).toBeEnabled();
        await submit.click();
        await expect(form.getByRole('alert')).toBeVisible();
        expect(requests).toHaveLength(1);
        expect(requests[0].amount).toBe(5);
        const retained = await page.evaluate(() => ({
          attempts: localStorage.getItem('openg7.checkout-attempts.v2'),
          offer: localStorage.getItem('openg7.checkout-offer-recovery.v1')
        }));
        for (const serialized of [retained.attempts, retained.offer])
          expect(Object.values(JSON.parse(serialized!))).toEqual([
            expect.objectContaining({
              idempotencyKey: requests[0].idempotencyKey,
              expiresAt: expect.any(Number)
            })
          ]);
        // A past server offer can be below today's compiled minimum. Preserve
        // the actual reservation's UUID and expiries while rebuilding its exact
        // historical intent digest with the same production normalization.
        const { idempotencyKey, ...capturedIntent } = requests[0];
        const historicalIntent = {
          ...capturedIntent,
          amount: 4.5,
          offerAcceptance: {
            version: historical.version,
            fingerprint: historical.fingerprint
          }
        };
        const historicalRequest = { ...historicalIntent, idempotencyKey };
        const historicalDigest = createHash('sha256')
          .update(checkoutIntentPayload(historicalIntent))
          .digest('hex');
        const attemptRecord = Object.values(JSON.parse(retained.attempts!))[0];
        const offerRecord = Object.values(JSON.parse(retained.offer!))[0];
        await canonicalRecovery(page, {
          'openg7.checkout-attempts.v2': JSON.stringify({
            [historicalDigest]: attemptRecord
          }),
          'openg7.checkout-offer-recovery.v1': JSON.stringify({
            [historicalDigest]: {
              ...(offerRecord as Record<string, unknown>),
              quote: historical
            }
          })
        });
        const readsBeforeReload = quoteReads;
        await page.reload();
        await expect(acceptance).toBeVisible();
        await expect(acceptance.locator('..')).toContainText(
          english ? '4.50' : '4,50'
        );
        expect(quoteReads).toBe(readsBeforeReload);
        await expect(acceptance).not.toBeChecked();
        await expect(submit).toBeDisabled();
        await offer
          .getByRole('button', {
            name: english ? /Resume the/ : /Reprendre la/
          })
          .click();
        const benefits = form.locator('[data-og7="contribution-benefit"]');
        // Resume reloads the saved quote asynchronously. Wait for the eligible
        // historical benefit before checking the entire restored catalog.
        await expect(
          form.locator(
            '[data-og7="contribution-benefit"][data-og7-id="website_mention"]'
          )
        ).toContainText(
          english ? 'Eligible at this amount' : 'Admissible à ce montant'
        );
        await expect(benefits).toHaveCount(1);
        await expect(benefits).toHaveAttribute(
          'data-og7-id',
          'website_mention'
        );
        await expect(
          benefits.getByText(english ? /^From / : /^Dès /)
        ).toHaveCount(0);
        await form
          .getByLabel(
            english
              ? /OpenG7 is an independent project/
              : /OpenG7 est un projet indépendant/
          )
          .check();
        await acceptance.check();
        await expect(submit).toBeEnabled();
        await submit.click();
        await expect.poll(() => requests.length).toBe(2);
        expect(requests[1]).toEqual(historicalRequest);
        expect(quoteReads).toBe(readsBeforeReload);
        await expect
          .poll(() =>
            page.evaluate(() => ({
              attempts: localStorage.getItem('openg7.checkout-attempts.v2'),
              offer: localStorage.getItem('openg7.checkout-offer-recovery.v1')
            }))
          )
          .toEqual({ attempts: null, offer: null });
        await page.reload();
        await expect(acceptance).toBeVisible();
        await expect(benefits).toHaveCount(5);
        await expect(
          form.locator(
            '[data-og7="contribution-benefit"][data-og7-id="website_mention"]'
          )
        ).toContainText(english ? /From\s+CA\$5/ : /Dès\s+5\s*\$/);
        await form.locator('#custom-contribution').fill('4.50');
        await expect(form.locator('#custom-contribution')).toHaveAttribute(
          'aria-invalid',
          'true'
        );
        await expect(submit).toBeDisabled();
        await form.dispatchEvent('submit');
        expect(requests).toHaveLength(2);
        expect(
          await page.evaluate(() => ({
            attempts: localStorage.getItem('openg7.checkout-attempts.v2'),
            offer: localStorage.getItem('openg7.checkout-offer-recovery.v1')
          }))
        ).toEqual({ attempts: null, offer: null });
      }
    );

    test(
      `sponsorship offer uses server default formats and keeps an uncertain retry after an amount change ${suffix}`,
      { tag: '@offer-ui' },
      async ({ page }) => {
        await setup(page);
        const requests: Record<string, unknown>[] = [],
          quotes: URLSearchParams[] = [];
        await page.route('**/api/sponsorship-offer?**', (route) => {
          const params = new URL(route.request().url()).searchParams;
          quotes.push(params);
          return route.fulfill({
            json: sponsorshipOfferQuote(
              Number(params.get('amountMinor')),
              'sponsorship-v2'
            )
          });
        });
        await page.route('**/api/checkout-sessions', (route) => {
          requests.push(route.request().postDataJSON());
          return requests.length === 1
            ? route.fulfill({
                status: 503,
                json: { error: 'Synthetic uncertain result' }
              })
            : route.fulfill({
                json: {
                  status: 'mocked',
                  checkoutId: 'synthetic-format-retry',
                  redirectUrl: 'https://example.test/unused'
                }
              });
        });
        const { form, acceptance, submit } = await open(page);
        await acceptance.check();
        await form.locator('#custom-contribution').fill('500');
        await expect(acceptance.locator('..')).toContainText('500');
        await expect(acceptance).not.toBeChecked();
        await expect(submit).toBeDisabled();
        const quote = sponsorshipOfferQuote(50000, 'sponsorship-v2');
        await acceptance.check();
        await submit.click();
        await expect.poll(() => requests.length).toBe(1);
        await expect(submit).toBeEnabled();
        const lastQuoteCount = quotes.length;
        await submit.click();
        await expect.poll(() => requests.length).toBe(2);
        expect(requests[1]).toEqual(requests[0]);
        expect(requests[0].amount).toBe(500);
        expect(requests[0]).not.toHaveProperty('offerFormats');
        expect(requests[0].offerAcceptance).toEqual({
          version: quote.version,
          fingerprint: quote.fingerprint
        });
        expect(quotes).toHaveLength(lastQuoteCount);
        for (const params of quotes)
          expect([...params.keys()].some((key) => key.endsWith('Format'))).toBe(
            false
          );
        await expect(
          form.locator('[data-og7-id^="offer-format:"]')
        ).toHaveCount(0);
      }
    );

    test(
      `sponsorship offer retains the dispatched key when changed server terms require verification ${suffix}`,
      { tag: '@offer-ui' },
      async ({ page }) => {
        await setup(page);
        let version = 1;
        const requests: Record<string, unknown>[] = [];
        const quotes: string[] = [];
        await page.route('**/api/sponsorship-offer?**', (route) => {
          const quote = sponsorshipOfferQuote(
            Number(
              new URL(route.request().url()).searchParams.get('amountMinor')
            ),
            `sponsorship-v${version}`,
            version
          );
          quotes.push(quote.version);
          return route.fulfill({ json: quote });
        });
        await page.route('**/api/checkout-sessions', (route) => {
          requests.push(route.request().postDataJSON());
          if (requests.length === 1) {
            version = 2;
            return route.fulfill({
              status: 409,
              json: { code: 'SPONSORSHIP_OFFER_CHANGED' }
            });
          }
          return route.fulfill({
            json: {
              status: 'mocked',
              checkoutId: 'synthetic-offer-current',
              redirectUrl: 'https://example.test/unused'
            }
          });
        });
        const { form, acceptance, submit } = await open(page);
        await expect(acceptance).toBeVisible();
        await expect(submit).toBeDisabled();
        await acceptance.check();
        await submit.click();
        await expect.poll(() => quotes.at(-1)).toBe('sponsorship-v2');
        await expect(acceptance).toBeVisible();
        await expect(acceptance).not.toBeChecked();
        await expect(submit).toBeDisabled();
        await form.dispatchEvent('submit');
        expect(requests).toHaveLength(1);
        await acceptance.check();
        await submit.click();
        await expect(form.getByRole('alert')).toContainText(
          english ? 'requires verification' : 'nécessite une vérification'
        );
        await expect(submit).toBeDisabled();
        expect(requests).toHaveLength(1);
        const quoted = sponsorshipOfferQuote(500, 'sponsorship-v1', 1);
        expect(requests[0].offerAcceptance).toEqual({
          version: quoted.version,
          fingerprint: quoted.fingerprint
        });
        const retained = await page.evaluate(() => ({
          attempts: localStorage.getItem('openg7.checkout-attempts.v2'),
          offer: localStorage.getItem('openg7.checkout-offer-recovery.v1')
        }));
        expect(Object.values(JSON.parse(retained.attempts!))).toEqual([
          expect.objectContaining({
            idempotencyKey: requests[0].idempotencyKey
          })
        ]);
        expect(retained.offer).toContain(quoted.fingerprint);
        expect(retained.offer).not.toContain(
          sponsorshipOfferQuote(500, 'sponsorship-v2', 2).fingerprint
        );
        expect(requests[0]).not.toHaveProperty('offerQuote');
      }
    );

    test(
      `sponsorship offer resumes an uncertain submission without replacing its quote or payment key ${suffix}`,
      { tag: '@offer-ui' },
      async ({ page }) => {
        await setup(page);
        let quotes = 0;
        let version = 1;
        const requests: Record<string, unknown>[] = [];
        const beforeFailure: {
          attempts: string | null;
          offer: string | null;
        }[] = [];
        await page.route('**/api/sponsorship-offer?**', (route) => {
          quotes++;
          return route.fulfill({
            json: sponsorshipOfferQuote(
              Number(
                new URL(route.request().url()).searchParams.get('amountMinor')
              ),
              `sponsorship-v${version}`
            )
          });
        });
        await page.route('**/api/checkout-sessions', async (route) => {
          requests.push(route.request().postDataJSON());
          if (requests.length === 1) {
            beforeFailure.push(
              await page.evaluate(() => ({
                attempts: localStorage.getItem('openg7.checkout-attempts.v2'),
                offer: localStorage.getItem('openg7.checkout-offer-recovery.v1')
              }))
            );
            return route.fulfill({
              status: 503,
              json: { code: 'SYNTHETIC_LOST_RESPONSE' }
            });
          }
          return route.fulfill({
            json: {
              status: 'mocked',
              checkoutId: 'synthetic-exact-retry',
              redirectUrl: 'https://example.test/unused'
            }
          });
        });
        const { form, offer, acceptance, submit } = await open(page);
        await form.locator('#custom-contribution').fill('250');
        await expect(acceptance.locator('..')).toContainText('250');
        await acceptance.check();
        await submit.click();
        await expect(form.getByRole('alert')).toBeVisible();
        expect(requests).toHaveLength(1);
        expect(beforeFailure).toHaveLength(1);
        const retained = beforeFailure[0]!;
        for (const serialized of [retained.attempts, retained.offer]) {
          expect(serialized).not.toBeNull();
          expect(Object.values(JSON.parse(serialized!))).toEqual([
            expect.objectContaining({
              idempotencyKey: requests[0].idempotencyKey,
              expiresAt: expect.any(Number)
            })
          ]);
        }
        const quoteCount = quotes;
        version = 2;
        await page.reload();
        await expect(offer).toContainText(
          english
            ? 'resuming a submitted attempt'
            : 'reprenez une tentative déjà soumise'
        );
        await expect(acceptance).not.toBeChecked();
        await expect(submit).toBeDisabled();
        await offer
          .getByRole('button', {
            name: english ? /Resume the/ : /Reprendre la/
          })
          .click();
        await expect(form.locator('#custom-contribution')).toHaveValue('');
        await expect(acceptance.locator('..')).toContainText('250');
        await form
          .getByLabel(
            english
              ? /OpenG7 is an independent project/
              : /OpenG7 est un projet indépendant/
          )
          .check();
        await acceptance.check();
        await submit.click();
        await expect.poll(() => requests.length).toBe(2);
        expect(requests[1]).toEqual(requests[0]);
        expect(quotes).toBe(quoteCount);
        await expect(
          form
            .getByRole('status')
            .filter({ hasText: english ? /Local mode/ : /Mode local/ })
        ).toBeVisible();
        expect(
          await page.evaluate(() => ({
            attempts: localStorage.getItem('openg7.checkout-attempts.v2'),
            offer: localStorage.getItem('openg7.checkout-offer-recovery.v1')
          }))
        ).toEqual({ attempts: null, offer: null });
      }
    );

    test(
      `sponsorship offer clears loading and failed contexts before accepting another amount ${suffix}`,
      { tag: '@offer-ui' },
      async ({ page }) => {
        await setup(page);
        let release!: () => void;
        const held = new Promise<void>((resolve) => {
          release = resolve;
        });
        let heldRequests = 0;
        let failCurrent = true;
        await page.route('**/api/sponsorship-offer?**', async (route) => {
          const amountMinor = Number(
            new URL(route.request().url()).searchParams.get('amountMinor')
          );
          if (amountMinor === 500) {
            heldRequests++;
            await held;
            return route
              .fulfill({ json: sponsorshipOfferQuote(500, 'stale-offer') })
              .catch(() => {});
          }
          return failCurrent
            ? route.fulfill({ status: 503, json: {} })
            : route.fulfill({
                json: sponsorshipOfferQuote(amountMinor, 'current-offer', 2)
              });
        });
        const checkouts: Record<string, unknown>[] = [];
        await page.route('**/api/checkout-sessions', (route) => {
          checkouts.push(route.request().postDataJSON());
          return route.fulfill({ status: 503, json: {} });
        });
        const { form, offer, acceptance, submit } = await open(page);
        try {
          await expect.poll(() => heldRequests).toBe(1);
          await expect(offer).toHaveAttribute('aria-busy', 'true');
          await expect(submit).toBeDisabled();
          await form.locator('#custom-contribution').fill('250');
          await expect(offer.getByRole('alert')).toBeVisible();
          await expect(acceptance).toHaveCount(0);
          await expect(submit).toBeDisabled();
          failCurrent = false;
          await offer
            .getByRole('button', { name: english ? /Try again/ : /Réessayer/ })
            .click();
          await expect(acceptance).toBeVisible();
          release();
          await expect(acceptance).not.toBeChecked();
          await expect(submit).toBeDisabled();
          await acceptance.focus();
          await page.keyboard.press('Space');
          await expect(acceptance).toBeChecked();
          await expect(submit).toBeEnabled();
          await submit.click();
          await expect.poll(() => checkouts.length).toBe(1);
          const quoted = sponsorshipOfferQuote(25000, 'current-offer', 2);
          expect(checkouts[0].offerAcceptance).toEqual({
            version: quoted.version,
            fingerprint: quoted.fingerprint
          });
          await form.locator('#custom-contribution').fill('-50');
          await expect(offer).toHaveCount(0);
          await expect(submit).toBeDisabled();
          await form.dispatchEvent('submit');
          expect(checkouts).toHaveLength(1);
        } finally {
          release();
        }
      }
    );
  }
}
