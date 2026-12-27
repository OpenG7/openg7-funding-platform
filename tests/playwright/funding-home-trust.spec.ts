import { AxeBuilder } from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';

import {
  registerSponsorshipOfferTests,
  sponsorshipOfferQuote
} from './sponsorship-offer.ui.js';
import { expect, test } from './support/test.js';

const emptyReport = {
  data_source: 'database',
  total_received: 0,
  total_fees: 0,
  total_net: 0,
  total_refunded: 0,
  total_payouts: 0,
  current_available_estimate: 0,
  contributions_count: 0,
  currency: 'CAD',
  monthly_summary: [],
  latest_public_allocations: [],
  public_builders: [],
  last_updated_at: '2026-09-11T12:00:00.000Z'
};

const fundedReport = {
  ...emptyReport,
  total_received: 250,
  total_fees: 8,
  total_net: 242,
  current_available_estimate: 242,
  contributions_count: 4,
  monthly_summary: [
    {
      month: new Date().toISOString().slice(0, 7),
      currency: 'CAD',
      total_received: 250
    }
  ]
};

function sponsorReturnPath(language: 'fr-CA' | 'en', withReference = true) {
  const query = new URLSearchParams({
    checkout: 'success',
    contributionType: 'sponsorship_interest',
    followup_token: 'test_followup_token_for_browser_only_12345'
  });
  if (withReference) {
    query.set('reference', 'OG7-TEST-REFERENCE');
  }
  return `${language === 'en' ? '/en' : ''}/fonds-des-batisseurs?${query}`;
}

function homeProgress(page: Page) {
  return page.locator('[data-og7="home-funding-progress"]');
}

test.beforeEach(async ({ page }) => {
  // Every API request is intercepted: these scenarios never touch a database,
  // Stripe account, or configured local API.
  await page.route('**/api/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === '/api/sponsorship-charter')
      return route.fulfill({
        json: {
          active: false,
          policyVersion: '1.0',
          fingerprint: null,
          text: null
        }
      });
    if (pathname === '/api/public/funding-config') {
      await route.fulfill({
        json: {
          business_sponsorship_enabled: false,
          personal_contribution_minimum_amount: 5
        }
      });
    } else if (pathname === '/api/public/fund-transparency') {
      await route.fulfill({ json: emptyReport });
    } else {
      await route.fulfill({ status: 503, json: {} });
    }
  });
});

for (const language of ['fr-CA', 'en'] as const) {
  test(`sponsor return without a server reference stays unconfirmed (${language})`, async ({
    page
  }) => {
    await page.goto(sponsorReturnPath(language, false));

    const notice = page.getByRole('region', {
      name:
        language === 'en'
          ? 'Your payment is being confirmed.'
          : 'Votre paiement est en cours de confirmation.'
    });
    await expect(notice).toBeVisible();
    await expect(notice).toContainText(
      language === 'en'
        ? 'Payment awaiting confirmation'
        : 'Paiement en attente de confirmation'
    );
    await expect(notice).not.toContainText(/Paiement reçu|Payment received/);
  });
}

for (const initialResult of ['unpaid', 'not_found', 'error'] as const) {
  test(`sponsor return stays pending after ${initialResult} until the server confirms payment`, async ({
    page
  }) => {
    await page.clock.install();
    let paid = false;
    await page.route('**/api/reference-lookup', async (route) => {
      await route.fulfill({
        status: !paid && initialResult === 'error' ? 503 : 200,
        json: {
          found: paid || initialResult !== 'not_found',
          paymentStatus: paid ? 'paid' : 'unpaid'
        }
      });
    });
    await page.goto(sponsorReturnPath('fr-CA'));

    const notice = page.locator(
      'section[aria-labelledby="checkout-sponsor-title"]'
    );
    await expect(notice).toContainText('Paiement en attente de confirmation');
    await expect(notice).not.toContainText('Paiement reçu');

    paid = true;
    await page.clock.fastForward(5001);
    await expect(notice).toContainText('Paiement reçu par Stripe');
    await expect(notice).toContainText(
      'Publication seulement après approbation'
    );
    await expect(notice).not.toContainText(
      'Paiement en attente de confirmation'
    );
  });
}

test('initial loading and an unavailable registry never display zero totals or progress', async ({
  page
}) => {
  let releaseRequest!: () => void;
  const requestHeld = new Promise<void>((resolve) => {
    releaseRequest = resolve;
  });
  await page.route('**/api/public/fund-transparency', async (route) => {
    await requestHeld;
    await route.fulfill({ status: 503, json: {} });
  });
  await page.goto('/fonds-des-batisseurs');

  const progress = homeProgress(page);
  const totals = page.locator('[data-og7="home-funding-totals"]');
  const finance = page.locator('[data-og7="home-finance-summary"]');
  await expect(progress).toContainText('Synchronisation...');
  await expect(progress).not.toContainText(/\b0\s*%/);
  await expect(totals.locator('strong').nth(0)).toHaveText(
    'Synchronisation...'
  );
  await expect(totals).not.toContainText('0 contributions confirmées');

  releaseRequest();
  await expect(progress).toContainText('Registre public indisponible');
  await expect(progress).not.toContainText('encore nécessaires');
  for (let index = 0; index < 3; index++) {
    await expect(totals.locator('strong').nth(index)).toHaveText(
      'Indisponible'
    );
    await expect(finance.locator('dd').nth(index)).toHaveText('Indisponible');
  }
  await expect(progress).not.toContainText(/\b0\s*%/);
  await expect(totals).not.toContainText('0 contributions confirmées');
});

test('an empty registry confirmed by the API displays real zero totals', async ({
  page
}) => {
  await page.goto('/fonds-des-batisseurs');

  await expect(homeProgress(page)).toContainText('0 %');
  const totals = page.locator('[data-og7="home-funding-totals"]');
  await expect(totals.locator('strong').first()).toHaveText(/0\s*\$/);
  await expect(totals).toContainText('0 contributions confirmées');
  await expect(homeProgress(page)).not.toContainText('Indisponible');
});

test('failed refresh keeps the last amounts and timestamp with a warning, then recovers', async ({
  page
}) => {
  await page.clock.install();
  let unavailable = false;
  await page.route('**/api/public/fund-transparency', async (route) => {
    await route.fulfill({
      status: unavailable ? 503 : 200,
      json: fundedReport
    });
  });
  await page.goto('/fonds-des-batisseurs');

  const progress = homeProgress(page);
  const totals = page.locator('[data-og7="home-funding-totals"]');
  const finance = page.locator('[data-og7="home-finance-summary"]');
  await expect(totals.locator('strong').first()).toHaveText(/250\s*\$/);
  const synchronizedStatus = await progress.getByRole('status').innerText();
  const timestamp = synchronizedStatus.replace(
    'Données du registre synchronisées le ',
    ''
  );

  unavailable = true;
  await page.clock.fastForward(30001);
  await expect(progress.getByRole('status')).toContainText(
    'Actualisation impossible.'
  );
  await expect(progress.getByRole('status')).toContainText(timestamp);
  await expect(finance.getByRole('status')).toContainText(
    'les montants peuvent avoir changé'
  );
  await expect(totals.locator('strong').first()).toHaveText(/250\s*\$/);
  await expect(finance.locator('dd').last()).toHaveText(/242\s*\$/);
  await expect(totals).toContainText('4 contributions confirmées');

  unavailable = false;
  await page.clock.fastForward(30001);
  await expect(progress.getByRole('status')).toHaveText(synchronizedStatus);
  await expect(finance.getByRole('status')).toHaveCount(0);
});

test('an unavailable registry recovers to the confirmed API totals', async ({
  page
}) => {
  await page.clock.install();
  let unavailable = true;
  await page.route('**/api/public/fund-transparency', async (route) => {
    await route.fulfill({
      status: unavailable ? 503 : 200,
      json: fundedReport
    });
  });
  await page.goto('/en/fonds-des-batisseurs');
  await expect(homeProgress(page)).toContainText('Unavailable');

  unavailable = false;
  await page.clock.fastForward(30001);
  await expect(homeProgress(page)).toContainText('250');
  await expect(homeProgress(page)).toContainText(
    'Registry data synchronized on'
  );
  await expect(homeProgress(page)).not.toContainText('Unavailable');
});

test('a timed-out registry request releases refresh and cannot replace its later recovery', async ({
  page
}) => {
  await page.clock.install();
  let requests = 0;
  let firstRequestFinished = false;
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/public/fund-transparency', async (route) => {
    requests++;
    if (requests === 1) {
      await held;
      await route.fulfill({ json: emptyReport }).catch(() => {});
      firstRequestFinished = true;
      return;
    }
    await route.fulfill({ json: fundedReport });
  });
  await page.goto('/en/fonds-des-batisseurs');
  await expect.poll(() => requests).toBe(1);
  await expect(homeProgress(page)).toContainText('Synchronizing...');
  await page.clock.fastForward(15_001);
  await expect(homeProgress(page)).toContainText('Unavailable');
  await expect(homeProgress(page)).not.toContainText(/\b0\s*%/);

  await page.clock.fastForward(15_000);
  await expect.poll(() => requests).toBe(2);
  const total = page
    .locator('[data-og7="home-funding-totals"]')
    .locator('strong')
    .first();
  await expect(total).toContainText('250');
  release();
  await expect.poll(() => firstRequestFinished).toBe(true);
  await expect(total).toContainText('250');
  await expect(homeProgress(page)).not.toContainText('Unavailable');
});

test('failed runtime configuration keeps a requested sponsorship disabled without reading availability', async ({
  page
}) => {
  let availabilityRequests = 0;
  await page.route('**/api/public/funding-config', (route) =>
    route.fulfill({ status: 503, json: {} })
  );
  await page.route(
    '**/api/public/sponsorship-batches/availability',
    (route) => {
      availabilityRequests++;
      return route.fulfill({
        json: { data_source: 'empty', availability: [], slots: [] }
      });
    }
  );
  await page.goto('/fonds-des-batisseurs?intent=sponsorship');
  await expect(
    page.getByRole('radio', { name: /Commandite d'entreprise/i })
  ).toBeDisabled();
  await expect(
    contributionForm(page).getByRole('radio', {
      name: /Contribution personnelle/i
    })
  ).toBeChecked();
  expect(availabilityRequests).toBe(0);
});

async function enableSponsorship(
  page: Page,
  amounts = [5, 10, 25, 50],
  personalMinimum: number | null = 5
) {
  await page.route('**/api/sponsorship-offer?**', (route) =>
    route.fulfill({
      json: sponsorshipOfferQuote(
        Number(new URL(route.request().url()).searchParams.get('amountMinor'))
      )
    })
  );
  await page.route('**/api/public/funding-config', (route) =>
    route.fulfill({
      json: {
        business_sponsorship_enabled: true,
        allowed_contribution_amounts: amounts,
        ...(personalMinimum === null
          ? {}
          : { personal_contribution_minimum_amount: personalMinimum })
      }
    })
  );
  await page.route('**/api/public/sponsorship-batches/availability', (route) =>
    route.fulfill({
      json: { data_source: 'empty', availability: [], slots: [] }
    })
  );
}

const contributionForm = (page: Page) =>
  page.locator('[data-og7="contribution-form"]');
const checkoutButton = (page: Page) =>
  contributionForm(page).getByRole('button', {
    name: /Continuer vers le paiement/i
  });
const acknowledge = (page: Page) =>
  page.getByLabel(/OpenG7 est un projet ind.pendant en d.veloppement/i).check();

async function captureMockedCheckouts(page: Page) {
  const requests: Record<string, unknown>[] = [];
  await page.route('**/api/checkout-sessions', (route) => {
    expect(route.request().method()).toBe('POST');
    requests.push(route.request().postDataJSON());
    return route.fulfill({
      json: {
        status: 'mocked',
        checkoutId: 'personal-browser-test-' + requests.length,
        redirectUrl: 'https://example.test/unused'
      }
    });
  });
  return requests;
}

async function expectConfirmationSpacing(
  page: Page,
  confirmations: Locator,
  count: number
) {
  const labels = confirmations.locator('label').filter({
    has: page.getByRole('checkbox')
  });
  await expect(labels).toHaveCount(count);
  const rectangles = await labels.evaluateAll((elements) =>
    elements.map((element) => {
      const rectangle = element.getBoundingClientRect();
      return { top: rectangle.top, bottom: rectangle.bottom };
    })
  );
  for (let index = 1; index < rectangles.length; index++) {
    expect(
      rectangles[index].top - rectangles[index - 1].bottom
    ).toBeGreaterThanOrEqual(8);
  }
}

registerSponsorshipOfferTests(enableSponsorship);

for (const english of [false, true]) {
  for (const width of [390, 820, 1440]) {
    test(`contribution redesign keeps summary, eligibility and keyboard choices synchronized ${english ? 'EN' : 'FR'} ${width}px`, async ({
      page
    }, testInfo) => {
      await page.setViewportSize({ width, height: 1000 });
      await enableSponsorship(page);
      await page.goto(`${english ? '/en' : ''}/fonds-des-batisseurs`);
      const form = contributionForm(page);
      const personal = form.getByRole('radio', {
        name: english ? 'Personal contribution' : 'Contribution personnelle',
        exact: true
      });
      const business = form.getByRole('radio', {
        name: english ? 'Business sponsorship' : "Commandite d'entreprise",
        exact: true
      });
      const summary = form.locator('[data-og7="contribution-summary"]');
      const amount = form.locator('#custom-contribution');
      const benefit = (id: string) =>
        form.locator(`[data-og7="contribution-benefit"][data-og7-id="${id}"]`);
      const money = (value: number) =>
        new Intl.NumberFormat(english ? 'en' : 'fr-CA', {
          style: 'currency',
          currency: 'CAD',
          minimumFractionDigits: Number.isInteger(value) ? 0 : 2
        }).format(value);
      await expect(personal).toBeChecked();
      await expect(
        form.locator('[data-og7="contribution-benefits"]')
      ).toContainText(
        english
          ? 'After payment confirmation, your name may appear on OpenG7.org if you allow it to be displayed publicly.'
          : 'Après confirmation du paiement, votre nom peut apparaître sur OpenG7.org si vous autorisez son affichage public.'
      );
      await expect(summary).toContainText(money(25));
      await expect(form.locator('button[type="submit"]')).toHaveCount(1);
      await expect(
        form.locator('[data-og7="contribution-benefit"]')
      ).toHaveCount(0);
      await personal.focus();
      await page.keyboard.press('ArrowRight');
      await expect(business).toBeChecked();
      await expect(business).toBeFocused();
      for (const [id, network] of [
        ['facebook_batch', 'facebook'],
        ['facebook_individual', 'facebook'],
        ['linkedin_batch', 'linkedin'],
        ['linkedin_individual', 'linkedin']
      ]) {
        const logo = benefit(id).locator('img');
        await expect(logo).toHaveAttribute(
          'src',
          `assets/brands/${network}-logo.png`
        );
        await expect(logo).toHaveAttribute('alt', '');
        await expect
          .poll(() =>
            logo.evaluate((img: HTMLImageElement) => img.naturalWidth)
          )
          .toBeGreaterThan(0);
      }
      for (const [value, eligibleCount] of [
        [5, 3],
        [10, 4],
        [15, 5]
      ]) {
        await form
          .getByRole('button', { name: money(value), exact: true })
          .click();
        await expect(summary).toContainText(money(value));
        await expect(
          form.locator('[data-og7="contribution-benefit"]')
        ).toHaveCount(5);
        await expect(
          form.getByText(
            english ? 'Eligible at this amount' : 'Admissible à ce montant',
            { exact: false }
          )
        ).toHaveCount(eligibleCount);
      }
      await amount.fill('25,50');
      await amount.blur();
      await expect(summary).toContainText(money(25.5));
      await expect(
        form.locator(
          '[data-og7="contribution-amount-presets"] [aria-pressed="true"]'
        )
      ).toHaveCount(0);
      await expect(benefit('linkedin_individual')).toContainText(
        english ? 'Eligible at this amount' : 'Admissible à ce montant'
      );
      await amount.fill('4.999');
      await expect(summary).toContainText(
        english ? 'Check your amount' : 'Montant à corriger'
      );
      await expect(form.locator('button[type="submit"]')).toBeDisabled();
      await expect(
        form.getByText(
          english ? 'Eligible at this amount' : 'Admissible à ce montant',
          { exact: false }
        )
      ).toHaveCount(0);
      await amount.fill('25');
      await expect(form.locator('[data-og7="offer-acceptance"]')).toBeVisible();
      await form.locator('[data-og7="offer-acceptance"]').check();
      await business.focus();
      await page.keyboard.press('ArrowLeft');
      await expect(personal).toBeChecked();
      await expect(form.locator('[data-og7="offer-acceptance"]')).toHaveCount(
        0
      );
      await page.keyboard.press('ArrowRight');
      await expect(
        form.locator('[data-og7="offer-acceptance"]')
      ).not.toBeChecked();
      await expect(summary).toContainText('CAD');
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      ).toBe(true);
      // Read both rectangles in one frame while keyboard scrolling settles.
      const gap = await form.evaluate((el, desktop) => {
        const choices = el
          .querySelector('[data-og7="contribution-choices"]')!
          .getBoundingClientRect();
        const summary = el
          .querySelector('[data-og7="contribution-summary"]')!
          .getBoundingClientRect();
        return desktop
          ? summary.left - choices.right
          : summary.top - choices.bottom;
      }, width > 1050);
      if (width > 1050) expect(gap).toBeGreaterThan(0);
      else expect(gap).toBeGreaterThanOrEqual(0);
      await form.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: testInfo.outputPath(
          `contribution-${english ? 'en' : 'fr'}-${width}.png`
        ),
        fullPage: true
      });
      const scan = await new AxeBuilder({ page })
        .include('[data-og7="contribution-form"]')
        .analyze();
      expect(scan.violations).toEqual([]);
    });
  }
}

test('contribution redesign uses the server offer and clears stale eligibility while loading', async ({
  page
}) => {
  await enableSponsorship(page);
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/sponsorship-offer?**', async (route) => {
    const amountMinor = Number(
      new URL(route.request().url()).searchParams.get('amountMinor')
    );
    if (amountMinor === 1000) await held;
    const quote = sponsorshipOfferQuote(amountMinor);
    // Synthetic server terms deliberately differ from the current browser catalog.
    return route.fulfill({
      json: {
        ...quote,
        benefits: quote.benefits.filter(
          (benefit) => benefit.id !== 'facebook_individual'
        )
      }
    });
  });
  await page.goto('/fonds-des-batisseurs?intent=sponsorship');
  const form = contributionForm(page);
  const facebook = form.locator(
    '[data-og7="contribution-benefit"][data-og7-id="facebook_individual"]'
  );
  await form.getByRole('button', { name: '15 $', exact: true }).click();
  await expect(facebook).toContainText('Non comprise dans cette offre');
  await expect(
    form.getByText('Admissible à ce montant', { exact: false })
  ).toHaveCount(4);
  await form.getByRole('button', { name: '10 $', exact: true }).click();
  await expect(
    form.getByText('Admissibilité à confirmer', { exact: false })
  ).toHaveCount(5);
  await expect(
    form.getByText('Admissible à ce montant', { exact: false })
  ).toHaveCount(0);
  await expect(form.locator('button[type="submit"]')).toBeDisabled();
  release();
  await expect(
    form.getByText('Admissible à ce montant', { exact: false })
  ).toHaveCount(3);
  await expect(facebook).toContainText('Non comprise dans cette offre');
});

for (const english of [false, true]) {
  const suffix = english ? 'EN mobile' : 'FR desktop';
  const visibilityLegend = english
    ? 'Public visibility — optional'
    : 'Visibilité publique — facultatif';
  const confirmationsLegend = english
    ? 'Required confirmations'
    : 'Confirmations obligatoires';
  const confirmationsHelp = english
    ? 'Check all required confirmations to continue. Public visibility choices are optional.'
    : 'Cochez toutes les confirmations obligatoires pour continuer. Les choix de visibilité publique sont facultatifs.';

  test(`sponsorship offer consent groups keep public visibility optional and explain required confirmations ${suffix}`, async ({
    page
  }) => {
    await enableSponsorship(page);
    await page.setViewportSize(
      english ? { width: 390, height: 844 } : { width: 1280, height: 900 }
    );
    await page.goto(`${english ? '/en' : ''}/fonds-des-batisseurs`);

    const form = contributionForm(page);
    const visibility = form.getByRole('group', {
      name: visibilityLegend,
      exact: true
    });
    const confirmations = form.getByRole('group', {
      name: confirmationsLegend,
      exact: true
    });
    const optionalChoices = visibility.getByRole('checkbox');
    const help = form.locator('[data-og7="contribution-confirmations-help"]');
    const submit = form.getByRole('button', {
      name: english ? 'Continue to payment' : 'Continuer vers le paiement',
      exact: true
    });
    await expect(visibility).toBeVisible();
    await expect(confirmations).toBeVisible();
    await expect(optionalChoices).toHaveCount(2);
    for (const choice of await optionalChoices.all()) {
      await expect(choice).not.toBeChecked();
      await expect(choice).toHaveJSProperty('required', false);
    }
    await expect(confirmations.getByRole('checkbox')).toHaveCount(1);
    const acknowledgment = confirmations.getByLabel(
      english
        ? /OpenG7 is an independent project/i
        : /OpenG7 est un projet indépendant en développement/i
    );
    await expect(acknowledgment).toHaveJSProperty('required', true);
    await expect(help).toHaveText(confirmationsHelp);
    await expect(submit).toBeDisabled();
    await expect(submit).toHaveAttribute(
      'aria-describedby',
      'contribution-confirmations-help'
    );

    await acknowledgment.focus();
    await acknowledgment.press('Space');
    await expect(acknowledgment).toBeChecked();
    await expect(submit).toBeEnabled();
    await expect(help).toHaveCount(0);
    await expect(submit).not.toHaveAttribute('aria-describedby');
    await acknowledgment.uncheck();
    await expect(help).toHaveText(confirmationsHelp);

    await form
      .getByRole('radio', {
        name: english ? 'Business sponsorship' : /Commandite d'entreprise/i
      })
      .click();
    await expect(confirmations.getByRole('checkbox')).toHaveCount(2);
    const offerAcceptance = confirmations.locator(
      '[data-og7="offer-acceptance"]'
    );
    await expect(offerAcceptance).toHaveJSProperty('required', true);
    await expectConfirmationSpacing(page, confirmations, 2);

    await acknowledgment.check();
    await expect(submit).toBeDisabled();
    await expect(help).toHaveText(confirmationsHelp);
    await offerAcceptance.check();
    await expect(submit).toBeEnabled();
    await expect(help).toHaveCount(0);
    await expect(submit).not.toHaveAttribute('aria-describedby');
    for (const choice of await optionalChoices.all()) {
      await expect(choice).not.toBeChecked();
    }
    await offerAcceptance.uncheck();
    await expect(submit).toBeDisabled();
    await expect(help).toHaveText(confirmationsHelp);
    await expect(submit).toHaveAttribute(
      'aria-describedby',
      'contribution-confirmations-help'
    );
    await form.screenshot({ path: test.info().outputPath('consents.png') });
  });

  test(`sponsorship offer consent groups keep an active charter in required confirmations ${suffix}`, async ({
    page
  }) => {
    await enableSponsorship(page);
    await page.setViewportSize(
      english ? { width: 390, height: 844 } : { width: 1280, height: 900 }
    );
    await page.route('**/api/sponsorship-charter', (route) =>
      route.fulfill({
        json: {
          active: true,
          policyVersion: '1.0',
          fingerprint: 'a'.repeat(64),
          text: {
            fr: 'Charte synthétique pour le test des confirmations.',
            en: 'Synthetic charter for the confirmation test.'
          }
        }
      })
    );
    await page.goto(`${english ? '/en' : ''}/fonds-des-batisseurs`);
    const form = contributionForm(page);
    await form
      .getByRole('radio', {
        name: english ? 'Business sponsorship' : /Commandite d'entreprise/i
      })
      .click();

    const confirmations = form.getByRole('group', {
      name: confirmationsLegend,
      exact: true
    });
    const requiredChoices = confirmations.getByRole('checkbox');
    const charterAcceptance = confirmations.locator(
      '[data-og7="charter-acceptance"]'
    );
    const help = form.locator('[data-og7="contribution-confirmations-help"]');
    const submit = form.getByRole('button', {
      name: english ? 'Continue to payment' : 'Continuer vers le paiement',
      exact: true
    });
    await expect(requiredChoices).toHaveCount(3);
    await expectConfirmationSpacing(page, confirmations, 3);
    for (const choice of await requiredChoices.all()) {
      await expect(choice).toHaveJSProperty('required', true);
    }
    await confirmations
      .getByLabel(
        english
          ? /OpenG7 is an independent project/i
          : /OpenG7 est un projet indépendant en développement/i
      )
      .check();
    await confirmations.locator('[data-og7="offer-acceptance"]').check();
    await expect(charterAcceptance).not.toBeChecked();
    await expect(submit).toBeDisabled();
    await expect(help).toHaveText(confirmationsHelp);
    await charterAcceptance.check();
    await expect(submit).toBeEnabled();
    await expect(help).toHaveCount(0);
    const optionalChoices = form
      .getByRole('group', { name: visibilityLegend, exact: true })
      .getByRole('checkbox');
    for (const choice of await optionalChoices.all()) {
      await expect(choice).not.toBeChecked();
    }
    await charterAcceptance.uncheck();
    await expect(submit).toBeDisabled();
    await expect(help).toHaveText(confirmationsHelp);
    await form.screenshot({ path: test.info().outputPath('consents.png') });
  });
}

test('switching the default personal amount to sponsorship submits a valid 5 CAD amount only once', async ({
  page
}) => {
  await enableSponsorship(page);
  const requests: {
    amount: number;
    currency: string;
    contributionType: string;
    idempotencyKey: string;
  }[] = [];
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/checkout-sessions', async (route) => {
    requests.push(route.request().postDataJSON());
    await held;
    await route.fulfill({
      json: {
        status: 'mocked',
        checkoutId: 'local-browser-test',
        redirectUrl: 'https://example.test/local-checkout'
      }
    });
  });
  await page.goto('/fonds-des-batisseurs');
  await page.getByRole('radio', { name: /Commandite d'entreprise/i }).click();
  await expect(
    contributionForm(page).getByRole('button', { name: /^5\s*\$$/ })
  ).toHaveAttribute('aria-pressed', 'true');
  await acknowledge(page);
  await page.locator('[data-og7="offer-acceptance"]').check();
  await checkoutButton(page).click();
  await expect(checkoutButton(page)).toBeDisabled();
  // A second form submission must not start another checkout.
  await contributionForm(page).dispatchEvent('submit');
  await expect.poll(() => requests.length).toBe(1);
  expect(requests[0]).toMatchObject({
    amount: 5,
    currency: 'CAD',
    contributionType: 'sponsorship_interest'
  });
  expect(requests[0].idempotencyKey).toMatch(/^[a-f0-9-]{36}$/i);
  release();
  await expect(contributionForm(page).getByRole('status')).toContainText(
    /Mode local/i
  );
});

for (const english of [false, true]) {
  test(`moderation V1 charter retains the dispatched key when activated acceptance changes ${english ? 'EN mobile' : 'FR desktop'}`, async ({
    page
  }) => {
    await enableSponsorship(page);
    await page.setViewportSize(
      english ? { width: 390, height: 844 } : { width: 1280, height: 900 }
    );
    let revision = 1;
    const requests: Record<string, unknown>[] = [];
    await page.route('**/api/sponsorship-charter', (route) =>
      route.fulfill({
        json: {
          active: true,
          policyVersion: '1.0',
          fingerprint: (revision === 1 ? 'a' : 'b').repeat(64),
          text: {
            fr: `Texte exact synthétique serveur ${revision}`,
            en: `Exact synthetic server text ${revision}`
          }
        }
      })
    );
    await page.route('**/api/checkout-sessions', async (route) => {
      requests.push(route.request().postDataJSON());
      if (requests.length === 1) {
        revision = 2;
        return route.fulfill({
          status: 409,
          json: { code: 'CHARTER_VERSION_CHANGED' }
        });
      }
      return route.fulfill({
        json: {
          status: 'mocked',
          checkoutId: 'synthetic-charter-test',
          redirectUrl: 'https://example.test/unused'
        }
      });
    });
    await page.goto((english ? '/en' : '') + '/fonds-des-batisseurs');
    await page
      .getByRole('radio', {
        name: english ? 'Business sponsorship' : /Commandite d'entreprise/i
      })
      .click();
    const form = contributionForm(page);
    await form
      .getByLabel(
        english
          ? /OpenG7 is an independent project/
          : /OpenG7 est un projet indépendant/
      )
      .check();
    const submit = form.getByRole('button', {
      name: english ? 'Continue to payment' : 'Continuer vers le paiement',
      exact: true
    });
    const acceptance = form.locator('[data-og7="charter-acceptance"]');
    await form.locator('[data-og7="offer-acceptance"]').check();
    await expect(
      form.locator('[data-og7="sponsorship-charter"]')
    ).toContainText(
      english
        ? 'Exact synthetic server text 1'
        : 'Texte exact synthétique serveur 1'
    );
    await expect(submit).toBeDisabled();
    await acceptance.check();
    await submit.click();
    await expect(
      form.locator('[data-og7="sponsorship-charter"]')
    ).toContainText(
      english
        ? 'Exact synthetic server text 2'
        : 'Texte exact synthétique serveur 2'
    );
    await expect(acceptance).not.toBeChecked();
    await expect(submit).toBeDisabled();
    const retained = await page.evaluate(() =>
      localStorage.getItem('openg7.checkout-attempts.v2')
    );
    expect(retained).toContain(String(requests[0].idempotencyKey));
    await acceptance.check();
    await submit.click();
    await expect(form.getByRole('alert')).toContainText(
      english ? 'requires verification' : 'nécessite une vérification'
    );
    await expect(submit).toBeDisabled();
    expect(requests).toHaveLength(1);
    expect(requests[0].charterAcceptance).toEqual({
      accepted: true,
      policyVersion: '1.0',
      fingerprint: 'a'.repeat(64),
      locale: english ? 'en' : 'fr-CA'
    });
    expect(
      await page.evaluate(() =>
        localStorage.getItem('openg7.checkout-attempts.v2')
      )
    ).toBe(retained);
  });
}

test('moderation V1 proposed charter remains inactive and imposes no fabricated acceptance', async ({
  page
}) => {
  await enableSponsorship(page);
  await page.goto('/fonds-des-batisseurs');
  await page.getByRole('radio', { name: /Commandite d'entreprise/i }).click();
  await acknowledge(page);
  await expect(page.locator('[data-og7="charter-acceptance"]')).toHaveCount(0);
  await expect(page.locator('[data-og7="sponsorship-charter"]')).toHaveCount(0);
  await page.locator('[data-og7="offer-acceptance"]').check();
  await expect(checkoutButton(page)).toBeEnabled();
});

for (const language of ['fr-CA', 'en'] as const) {
  test(`verification of a nondefault checkout survives reload and language navigation (${language})`, async ({
    page
  }) => {
    const requests: {
      amount: number;
      publicDisplayConsent: boolean;
      publicDisplayName: string;
      idempotencyKey: string;
    }[] = [];
    await page.route('**/api/checkout-sessions', async (route) => {
      requests.push(route.request().postDataJSON());
      await route.fulfill({
        status: 409,
        json: { code: 'CHECKOUT_RECONCILIATION_REQUIRED' }
      });
    });
    await page.goto(`${language === 'en' ? '/en' : ''}/fonds-des-batisseurs`);
    const form = contributionForm(page);
    const submit = form.locator('button[type="submit"]');
    const acknowledgment = page.getByLabel(
      language === 'en'
        ? /OpenG7 is an independent project/i
        : /OpenG7 est un projet ind.pendant en d.veloppement/i
    );
    const verifyBlocked = async (locale: 'fr-CA' | 'en' = language) => {
      await expect(form.getByRole('alert')).toContainText(
        locale === 'en'
          ? /Contact the OpenG7 team/i
          : /Contactez l’équipe OpenG7/i
      );
      await expect(submit).toBeDisabled();
    };
    await form.getByRole('button', { name: /^(?:CA)?\$?\s*50\s*\$?$/ }).click();
    await form
      .getByLabel(
        language === 'en'
          ? /^Display my name publicly/i
          : /^Afficher mon nom publiquement/i
      )
      .check();
    await form.locator('#public-display-name').fill('Synthetic contributor');
    await acknowledgment.check();
    await submit.click();
    await verifyBlocked();
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      amount: 50,
      publicDisplayConsent: true,
      publicDisplayName: 'Synthetic contributor'
    });
    expect(requests[0].idempotencyKey).toMatch(/^[a-f0-9-]{36}$/i);
    const savedAttempts = await page.evaluate(() =>
      localStorage.getItem('openg7.checkout-attempts.v2')
    );
    expect(savedAttempts).not.toBeNull();
    const storedAttempts = JSON.parse(savedAttempts!);
    expect(Object.keys(storedAttempts)).toEqual([
      expect.stringMatching(/^[a-f0-9]{64}$/)
    ]);
    expect(Object.values(storedAttempts)).toEqual([
      {
        idempotencyKey: requests[0].idempotencyKey,
        expiresAt: expect.any(Number)
      }
    ]);
    await form.dispatchEvent('submit');
    expect(requests).toHaveLength(1);

    await page.reload();
    await verifyBlocked();
    await expect(
      form.getByRole('button', { name: /^(?:CA)?\$?\s*25\s*\$?$/ })
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(form.locator('#public-display-name')).toHaveCount(0);
    await acknowledgment.check();
    await form.getByRole('button', { name: /^(?:CA)?\$?\s*10\s*\$?$/ }).click();
    await verifyBlocked();
    await form.dispatchEvent('submit');
    expect(requests).toHaveLength(1);

    await page
      .getByRole('button', {
        name:
          language === 'en'
            ? 'Changer la langue du site vers le français'
            : 'Switch site language to English'
      })
      .click();
    await verifyBlocked(language === 'en' ? 'fr-CA' : 'en');
    await form.dispatchEvent('submit');
    expect(requests).toHaveLength(1);
    expect(
      await page.evaluate(() =>
        localStorage.getItem('openg7.checkout-attempts.v2')
      )
    ).toBe(savedAttempts);
  });
}

for (const language of ['fr-CA', 'en'] as const) {
  test(`personal suggestions allow exact custom amounts from 5 CAD and retain required consent (${language})`, async ({
    page
  }) => {
    await enableSponsorship(page, [15, 75]);
    const requests = await captureMockedCheckouts(page);
    await page.setViewportSize(
      language === 'en'
        ? { width: 390, height: 844 }
        : { width: 1280, height: 900 }
    );
    await page.goto(`${language === 'en' ? '/en' : ''}/fonds-des-batisseurs`);
    const form = contributionForm(page);
    const amount = form.locator('#custom-contribution');
    const submit = form.locator('button[type="submit"]');
    const acknowledgment = form.getByLabel(
      language === 'en'
        ? /OpenG7 is an independent project/i
        : /OpenG7 est un projet ind.pendant en d.veloppement/i
    );
    const preset = (value: number) =>
      form.getByRole('button', {
        name: new RegExp(`^(?:CA)?\\$?\\s*${value}\\s*\\$?$`)
      });
    await expect(preset(15)).toHaveAttribute('aria-pressed', 'true');
    await expect(amount).toBeVisible();
    await expect(form.locator('[data-og7="offer-acceptance"]')).toHaveCount(0);
    await expect(
      form.locator('[data-og7="sponsorship-offer-status"]')
    ).toHaveCount(0);

    await acknowledgment.check();
    for (const value of ['0', '4.99', '-5', '1e3', '7.001']) {
      await amount.fill(value);
      await expect(amount).toHaveValue(value);
      await amount.blur();
      await expect(amount).toHaveAttribute('aria-invalid', 'true');
      await expect(submit).toBeDisabled();
      await form.dispatchEvent('submit');
    }
    // The existing maxlength limits typed text; the parser must also reject
    // unsafe minor units if an input event supplies a longer value.
    const unsafeAmount = '90071992547409.92';
    await amount.evaluate((element: HTMLInputElement, value) => {
      element.value = value;
      element.dispatchEvent(new Event('input', { bubbles: true }));
    }, unsafeAmount);
    await amount.blur();
    await expect(amount).toHaveValue(unsafeAmount);
    await expect(amount).toHaveAttribute('aria-invalid', 'true');
    await expect(submit).toBeDisabled();
    await form.dispatchEvent('submit');
    expect(requests).toHaveLength(0);

    for (const [value, expected] of [
      ['7', 7],
      ['20', 20],
      ['75', 75],
      ['12,34', 12.34],
      ['12.34', 12.34]
    ] as const) {
      await acknowledgment.uncheck();
      await amount.fill(value);
      await amount.blur();
      await expect(amount).toHaveAttribute('aria-invalid', 'false');
      await expect(submit).toBeDisabled();
      const before = requests.length;
      await form.dispatchEvent('submit');
      expect(requests).toHaveLength(before);
      await acknowledgment.check();
      await expect(submit).toBeEnabled();
      await submit.click();
      await expect.poll(() => requests.length).toBe(before + 1);
      expect(requests[before]).toMatchObject({
        amount: expected,
        currency: 'CAD',
        contributionType: 'personal_support',
        nonCharityAcknowledged: true,
        publicDisplayConsent: false,
        displayAmountConsent: false
      });
      expect(requests[before]).not.toHaveProperty('offerAcceptance');
      expect(requests[before]).not.toHaveProperty('charterAcceptance');
      await expect(form).toHaveAttribute('aria-busy', 'false');
    }
    await preset(75).click();
    await expect(amount).toHaveValue('');
    await expect(preset(75)).toHaveAttribute('aria-pressed', 'true');
    await expect(submit).toBeEnabled();
    await submit.click();
    await expect.poll(() => requests.length).toBe(6);
    expect(requests[5]).toMatchObject({
      amount: 75,
      currency: 'CAD',
      contributionType: 'personal_support',
      nonCharityAcknowledged: true
    });
  });
}

test('an older API without a personal minimum keeps personal presets usable and hides the custom field', async ({
  page
}) => {
  await enableSponsorship(page, [15, 75], null);
  const requests = await captureMockedCheckouts(page);
  await page.goto('/fonds-des-batisseurs');
  const form = contributionForm(page);
  await expect(form.locator('#custom-contribution')).toBeHidden();
  await expect(form.getByRole('button', { name: /^15\s*\$$/ })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await form.getByRole('button', { name: /^75\s*\$$/ }).click();
  await acknowledge(page);
  await expect(checkoutButton(page)).toBeEnabled();
  await checkoutButton(page).click();
  await expect.poll(() => requests.length).toBe(1);
  expect(requests[0]).toMatchObject({
    amount: 75,
    currency: 'CAD',
    contributionType: 'personal_support',
    nonCharityAcknowledged: true
  });
});

test('invalid sponsorship input is preserved and blocked instead of silently changing the amount', async ({
  page
}) => {
  await enableSponsorship(page);
  const requests = await captureMockedCheckouts(page);
  await page.goto('/fonds-des-batisseurs');
  await page.getByRole('radio', { name: /Commandite d'entreprise/i }).click();
  await acknowledge(page);
  const form = contributionForm(page);
  const amount = form.locator('#custom-contribution');
  for (const value of ['-50', '1e3', '50.999', '4']) {
    await amount.fill(value);
    await amount.blur();
    await expect(amount).toHaveValue(value);
    await expect(amount).toHaveAttribute('aria-invalid', 'true');
    await expect(checkoutButton(page)).toBeDisabled();
  }
  await amount.fill('50.25');
  await amount.blur();
  const retainedAmount = await amount.inputValue();
  expect(retainedAmount.replace(',', '.')).toBe('50.25');
  await expect(amount).toHaveAttribute('aria-invalid', 'false');
  await page.locator('[data-og7="offer-acceptance"]').check();
  await expect(checkoutButton(page)).toBeEnabled();
  await page.getByRole('radio', { name: /Contribution personnelle/i }).click();
  await expect(amount).toHaveValue(retainedAmount);
  await expect(amount).toHaveAttribute('aria-invalid', 'false');
  await expect(form.locator('[data-og7="offer-acceptance"]')).toHaveCount(0);
  await expect(checkoutButton(page)).toBeEnabled();
  await checkoutButton(page).click();
  await expect.poll(() => requests.length).toBe(1);
  expect(requests[0]).toMatchObject({
    amount: 50.25,
    currency: 'CAD',
    contributionType: 'personal_support',
    nonCharityAcknowledged: true
  });
  expect(requests[0]).not.toHaveProperty('offerAcceptance');
});

test('monthly progress ignores historical contributions and advances at the UTC month boundary', async ({
  page
}) => {
  await page.clock.install({ time: new Date('2026-09-30T23:59:45Z') });
  await page.route('**/api/public/fund-transparency', (route) =>
    route.fulfill({
      json: {
        ...fundedReport,
        total_received: 1162,
        monthly_summary: [
          { month: '2026-08', currency: 'CAD', total_received: 1000 },
          { month: '2026-09', currency: 'CAD', total_received: 135 },
          { month: '2026-10', currency: 'CAD', total_received: 27 }
        ]
      }
    })
  );
  await page.goto('/fonds-des-batisseurs');
  await expect(homeProgress(page)).toContainText('50 %');
  await expect(homeProgress(page)).toContainText(/135\s*\$/);
  await expect(page.locator('[data-og7="home-funding-totals"]')).toContainText(
    /1\s*162\s*\$/
  );
  await page.clock.fastForward(30001);
  await expect(homeProgress(page)).toContainText('10 %');
  await expect(homeProgress(page)).toContainText(/27\s*\$/);
  await expect(homeProgress(page)).toContainText(
    /243\s*\$\s+sont encore nécessaires/
  );
});

test('closing a slow payment lookup prevents overlapping requests and late confirmation', async ({
  page
}) => {
  await page.clock.install();
  let requests = 0;
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/reference-lookup', async (route) => {
    requests++;
    await held;
    await route
      .fulfill({ json: { found: true, paymentStatus: 'paid' } })
      .catch(() => {});
  });
  await page.goto(sponsorReturnPath('fr-CA'));
  await expect.poll(() => requests).toBe(1);
  await page.clock.fastForward(5001);
  expect(requests).toBe(1);
  const notice = page.getByRole('region', {
    name: 'Votre paiement est en cours de confirmation.'
  });
  await notice.getByRole('button', { name: /Fermer/i }).click();
  release();
  await page.clock.fastForward(30001);
  await expect(notice).toHaveCount(0);
  await expect(page.getByText('Paiement reçu par Stripe')).toHaveCount(0);
  expect(requests).toBe(1);
  await expect(page).not.toHaveURL(/followup_token|reference|checkout=/);
});

test('payment verification pauses after twelve attempts and can be retried manually', async ({
  page
}) => {
  await page.clock.install();
  let requests = 0;
  let paid = false;
  await page.route('**/api/reference-lookup', (route) => {
    requests++;
    return route.fulfill({
      json: { found: true, paymentStatus: paid ? 'paid' : 'unpaid' }
    });
  });
  await page.goto(sponsorReturnPath('fr-CA'));
  for (let count = 1; count <= 12; count++) {
    await expect.poll(() => requests).toBe(count);
    // Wait for the completed lookup before advancing its next scheduled attempt.
    await expect(
      page.locator('openg7-funding-checkout-notice')
    ).toHaveAttribute('aria-busy', 'false');
    if (count < 12) {
      await page.clock.fastForward(5001);
    }
  }
  const retry = page.getByRole('button', { name: 'Vérifier à nouveau' });
  await expect(retry).toBeVisible();
  await page.clock.fastForward(60001);
  expect(requests).toBe(12);
  paid = true;
  await retry.click();
  await expect(page.getByText('Paiement reçu par Stripe')).toBeVisible();
  expect(requests).toBe(13);
});

test('the support action moves keyboard focus and English amounts use the active locale', async ({
  page
}) => {
  await page.goto('/en/fonds-des-batisseurs');
  await page
    .locator('#funding-purpose')
    .getByRole('button', { name: 'Support OpenG7', exact: true })
    .first()
    .click();
  await expect(page.locator('#support')).toBeFocused();
  await homeProgress(page).getByRole('button').click();
  await expect(page.locator('#support')).toBeFocused();
  await expect(
    contributionForm(page).getByRole('button', { name: 'CA$25', exact: true })
  ).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Tab');
  await expect(
    contributionForm(page).getByRole('radio', {
      name: /Personal contribution/i
    })
  ).toBeFocused();
});

test('leaving the page cancels a pending lookup without restarting it', async ({
  page
}) => {
  await page.clock.install();
  let requests = 0;
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/reference-lookup', async (route) => {
    requests++;
    await held;
    await route.fulfill({ json: { found: false } }).catch(() => {});
  });
  await page.goto(sponsorReturnPath('fr-CA'));
  await expect.poll(() => requests).toBe(1);
  await page
    .getByRole('link', { name: 'Contacter le support', exact: true })
    .click();
  await expect(page).toHaveURL(/\/support$/);
  release();
  await page.clock.fastForward(30001);
  expect(requests).toBe(1);
  await expect(page.locator('openg7-funding-checkout-notice')).toHaveCount(0);
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1440, height: 1000 }
]) {
  test(`funding form and optimized artwork render at ${viewport.width}px`, async ({
    page
  }, testInfo) => {
    await page.setViewportSize(viewport);
    await enableSponsorship(page);
    await page.goto('/fonds-des-batisseurs');
    await page.getByRole('radio', { name: /Commandite d'entreprise/i }).click();
    const cards = page.locator('[data-og7="ecosystem-card"]');
    await expect(cards).toHaveCount(13);
    await cards.first().scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        cards
          .first()
          .locator('img')
          .evaluate((image: HTMLImageElement) => image.naturalWidth)
      )
      .toBeGreaterThan(0);
    await expect(cards.first().locator('img')).toHaveAttribute(
      'loading',
      'lazy'
    );
    expect(
      await cards
        .first()
        .locator('img')
        .evaluate((image: HTMLImageElement) => image.currentSrc)
    ).toMatch(/\.webp$/);
    await contributionForm(page).scrollIntoViewIfNeeded();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth
      )
    ).toBe(true);
    await expect(checkoutButton(page)).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath(`funding-home-${viewport.width}.png`),
      fullPage: true
    });
  });
}
