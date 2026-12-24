import '@angular/compiler';
import { DOCUMENT } from '@angular/common';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BrowserTestingModule } from '@angular/platform-browser/testing';
import { platformServer, ServerModule } from '@angular/platform-server';
import { Router } from '@angular/router';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { registerHooks } from 'node:module';
import { after, before, test } from 'node:test';

const workspaceHook = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (['@openg7/funding-core', '@openg7/funding-i18n'].includes(specifier))
      return {
        url: new URL(
          `../dist/packages/${specifier.slice('@openg7/'.length)}/src/index.js`,
          import.meta.url
        ).href,
        shortCircuit: true
      };
    return nextResolve(specifier, context);
  }
});
const { createSponsorshipOfferSnapshot } =
  await import('../dist/packages/funding-core/src/index.js');
const { AdminSandboxService } =
  await import('../dist/apps/funding-web/src/app/features/funding/services/admin-sandbox.service.js');
const { AdminGuidanceService } =
  await import('../dist/apps/funding-web/src/app/features/funding/services/admin-guidance.service.js');
const { FundingAdminService } =
  await import('../dist/apps/funding-web/src/app/features/funding/services/funding-admin.service.js');
const { FundingI18nService } =
  await import('../dist/apps/funding-web/src/app/features/funding/services/funding-i18n.service.js');
const { FundingService } =
  await import('../dist/apps/funding-web/src/app/features/funding/services/funding.service.js');
workspaceHook.deregister();

before(() =>
  TestBed.initTestEnvironment(
    [BrowserTestingModule, ServerModule],
    platformServer()
  )
);
after(() => TestBed.resetTestEnvironment());

test('retained orders read receipts before provider retry and refuse mismatched or unauthorized facts', async (t) => {
  for (const outcome of [
    'confirmed',
    'unavailable',
    'wrong-kind',
    'wrong-currency',
    'session-changed'
  ]) {
    await t.test(outcome, async () => {
      const generation = signal(0);
      const calls = [];
      let receiptUnavailable = false;
      const journey = {
        contributionId: 'synthetic-contribution',
        contributionType: 'personal_support',
        paymentStatus: 'paid',
        amountMinor: 2500,
        currency: 'CAD',
        steps: [],
        reference: 'SYNTHETIC-1',
        state: 'complete',
        completed: 1,
        total: 1,
        next: null
      };
      TestBed.configureTestingModule({
        providers: [
          {
            provide: DOCUMENT,
            useValue: { defaultView: { sessionStorage: { removeItem() {} } } }
          },
          {
            provide: FundingService,
            useValue: {
              startCheckout: async () => {
                calls.push('checkout');
                throw new Error('Unexpected Checkout');
              }
            }
          },
          {
            provide: FundingAdminService,
            useValue: {
              identity: signal(null),
              sessionGeneration: generation,
              getSavedAdminToken: () => '',
              getContributions: async () => {
                calls.push('read');
                if (outcome === 'unavailable')
                  throw new Error('Synthetic authorization failure');
                if (outcome === 'session-changed') generation.set(1);
                return {
                  contributions: [
                    {
                      id: journey.contributionId,
                      stripe_session_id: 'cs_test_retained',
                      payment_status: 'paid',
                      currency: 'CAD'
                    }
                  ]
                };
              },
              getPaymentJourney: async () => {
                calls.push('receipt');
                if (receiptUnavailable)
                  throw new Error('Synthetic receipt unavailable');
                return {
                  status: 'ok',
                  journey: {
                    ...journey,
                    ...(outcome === 'wrong-kind'
                      ? { contributionType: 'sponsorship_interest' }
                      : {}),
                    ...(outcome === 'wrong-currency' ? { currency: 'USD' } : {})
                  }
                };
              }
            }
          },
          { provide: AdminGuidanceService, useValue: {} },
          { provide: FundingI18nService, useValue: {} },
          { provide: Router, useValue: {} }
        ]
      });
      const originalFetch = globalThis.fetch;
      globalThis.fetch = async () => {
        calls.push('provider');
        throw new Error('Unexpected provider retry');
      };
      try {
        const sandbox = TestBed.inject(AdminSandboxService);
        sandbox.available.set(true);
        sandbox.pending.set({
          checkoutId: 'cs_test_retained',
          kind: 'personal_support',
          amountMinor: 2500,
          publicConsent: true
        });
        sandbox.accepted.set(true);
        await sandbox.create();
        assert.equal(calls.includes('checkout'), false);
        assert.equal(calls.includes('provider'), false);
        assert.equal(
          sandbox.journey()?.contributionId ?? null,
          outcome === 'confirmed' ? journey.contributionId : null
        );
        assert.equal(sandbox.pending().checkoutId, 'cs_test_retained');
        assert.equal(calls[0], 'read');
        if (outcome === 'confirmed') {
          const initial = sandbox.journey();
          const before = calls.filter((call) => call === 'receipt').length;
          await Promise.all(
            Array.from({ length: 5 }, () => sandbox.refreshJourney())
          );
          assert.equal(
            calls.filter((call) => call === 'receipt').length - before,
            2
          );
          assert.equal(sandbox.journey(), initial);
          receiptUnavailable = true;
          await sandbox.refreshJourney();
          assert.equal(sandbox.trackingFailed(), true);
          assert.equal(sandbox.tracking(), false);
          receiptUnavailable = false;
          await sandbox.refreshJourney();
          assert.equal(sandbox.trackingFailed(), false);
          assert.equal(calls.filter((call) => call === 'read').length, 1);
          assert.equal(calls.includes('provider'), false);
          assert.equal(calls.includes('checkout'), false);

          const admin = TestBed.inject(FundingAdminService);
          const manual = Promise.withResolvers();
          admin.getPaymentJourney = () => manual.promise;
          const click = sandbox.refreshManually();
          assert.equal(sandbox.tracking(), true);
          sandbox.newPayment();
          assert.equal(sandbox.journey(), initial);
          manual.resolve({ status: 'ok', journey });
          await click;
          assert.equal(sandbox.tracking(), false);

          const late = Promise.withResolvers();
          admin.getPaymentJourney = () => late.promise;
          const background = sandbox.refreshJourney();
          assert.equal(sandbox.tracking(), false);
          sandbox.newPayment();
          assert.equal(sandbox.pending(), null);
          late.resolve({
            status: 'ok',
            journey,
            generatedAt: '2026-12-23T10:00:00Z'
          });
          await background;
          assert.equal(sandbox.journey(), null);
          assert.equal(sandbox.observedAt(), null);
          assert.equal(sandbox.trackingFailed(), false);
        }
      } finally {
        globalThis.fetch = originalFetch;
        TestBed.resetTestingModule();
      }
    });
  }
});

test('opening a sandbox dossier selects its native record without starting the payment guide or replaying Checkout', async (t) => {
  for (const kind of ['personal_support', 'sponsorship_interest']) {
    for (const initiallyEnabled of [false, true]) {
      await t.test(`${kind}, guide enabled: ${initiallyEnabled}`, async () => {
        const enabled = signal(initiallyEnabled);
        const navigations = [];
        const reads = [];
        const journey = {
          contributionId: '20000000-0000-4000-8000-000000000001',
          contributionType: kind,
          paymentStatus: 'paid',
          amountMinor: 2500,
          currency: 'CAD',
          reference: 'SYNTHETIC-DOSSIER',
          steps: [],
          state: 'complete',
          completed: 1,
          total: 1,
          next: null
        };
        const bookmark = { contributionId: 'previously-followed-record' };
        TestBed.configureTestingModule({
          providers: [
            {
              provide: FundingService,
              useValue: {
                startCheckout: () =>
                  assert.fail('Opening a dossier must not create Checkout')
              }
            },
            {
              provide: FundingAdminService,
              useValue: {
                identity: signal(null),
                sessionGeneration: signal(0),
                getSavedAdminToken: () => '',
                getContributions: async () => {
                  reads.push('contributions');
                  return {
                    contributions: [
                      {
                        id: journey.contributionId,
                        stripe_session_id: 'cs_test_dossier',
                        payment_status: 'paid',
                        currency: 'CAD'
                      }
                    ]
                  };
                },
                getPaymentJourney: async () => {
                  reads.push('journey');
                  return { status: 'ok', journey };
                }
              }
            },
            {
              provide: AdminGuidanceService,
              useValue: {
                enabled,
                bookmark,
                toggle: () => enabled.update((value) => !value),
                followPayment: () =>
                  assert.fail('The payment guide is a separate action')
              }
            },
            { provide: FundingI18nService, useValue: {} },
            {
              provide: Router,
              useValue: {
                navigate: async (...args) => {
                  navigations.push(args);
                  return true;
                }
              }
            }
          ]
        });
        try {
          const sandbox = TestBed.inject(AdminSandboxService);
          await sandbox.openDossier();
          assert.deepEqual(navigations, []);
          assert.equal(enabled(), initiallyEnabled);
          sandbox.available.set(true);
          sandbox.pending.set({
            checkoutId: 'cs_test_dossier',
            kind,
            amountMinor: 2500,
            publicConsent: true
          });
          sandbox.accepted.set(true);
          await sandbox.create();
          assert.equal(
            sandbox.journey()?.contributionId,
            journey.contributionId
          );
          const readsBeforeNavigation = [...reads];
          await sandbox.openDossier();
          assert.deepEqual(
            navigations,
            kind === 'personal_support'
              ? [
                  [
                    ['/admin/fundraiser/contributions'],
                    {
                      queryParams: { contributionId: journey.contributionId },
                      fragment: 'contribution-detail'
                    }
                  ]
                ]
              : [
                  [
                    ['/admin/fundraiser/sponsors'],
                    {
                      queryParams: {
                        sponsorshipId: journey.contributionId,
                        tab: 'overview'
                      }
                    }
                  ]
                ]
          );
          assert.equal(enabled(), false);
          assert.equal(bookmark.contributionId, 'previously-followed-record');
          assert.deepEqual(reads, readsBeforeNavigation);
          assert.equal(sandbox.pending().checkoutId, 'cs_test_dossier');
        } finally {
          TestBed.resetTestingModule();
        }
      });
    }
  }
});

test('sandbox sponsorship defaults and removed presets quote the displayed 5 CAD amount, while choosing 10 CAD revokes acceptance', async (t) => {
  const quotedAmounts = [];
  TestBed.configureTestingModule({
    providers: [
      {
        provide: DOCUMENT,
        useValue: {
          defaultView: {
            location: { hostname: 'example.test' },
            sessionStorage: { removeItem() {} }
          }
        }
      },
      {
        provide: FundingService,
        useValue: {
          getSponsorshipOffer: async (amountMinor, currency) => {
            quotedAmounts.push({ amountMinor, currency });
            const snapshot = createSponsorshipOfferSnapshot(
              amountMinor,
              currency
            );
            return {
              ...snapshot,
              fingerprint: createHash('sha256')
                .update(JSON.stringify(snapshot))
                .digest('hex')
            };
          },
          getSponsorshipCharter: async () => ({ active: false })
        }
      },
      {
        provide: FundingAdminService,
        useValue: { identity: signal(null), sessionGeneration: signal(0) }
      },
      { provide: AdminGuidanceService, useValue: {} },
      { provide: FundingI18nService, useValue: {} },
      { provide: Router, useValue: {} }
    ]
  });
  t.after(() => TestBed.resetTestingModule());
  const sandbox = TestBed.inject(AdminSandboxService);
  sandbox.available.set(true);

  await sandbox.choose('sponsorship_interest');
  assert.deepEqual(sandbox.amounts(), [5, 10, 15]);
  assert.equal(sandbox.amount(), 5);
  assert.equal(sandbox.offer().amountMinor, 500);
  assert.deepEqual(
    sandbox.offer().benefits.map((benefit) => benefit.id),
    ['website_mention', 'facebook_batch', 'linkedin_batch']
  );
  assert.equal(sandbox.canCreate(), false);
  sandbox.accepted.set(true);
  assert.equal(sandbox.canCreate(), true);

  await sandbox.choose('sponsorship_interest', 10);
  assert.equal(sandbox.amount(), 10);
  assert.equal(sandbox.offer().amountMinor, 1000);
  assert.equal(sandbox.offer().benefits.length, 4);
  assert.equal(sandbox.accepted(), false);
  assert.equal(sandbox.canCreate(), false);

  await sandbox.choose('sponsorship_interest', 500);
  assert.equal(sandbox.amount(), 5);
  assert.equal(sandbox.offer().amountMinor, 500);
  assert.deepEqual(quotedAmounts, [
    { amountMinor: 500, currency: 'CAD' },
    { amountMinor: 1000, currency: 'CAD' },
    { amountMinor: 500, currency: 'CAD' }
  ]);
  // A restored Checkout has no in-memory quote. Starting a new scenario must
  // prepare its displayed amount without toggling the contribution type.
  sandbox.pending.set({
    checkoutId: 'cs_test_retained_quote',
    kind: 'sponsorship_interest',
    amountMinor: 1500,
    publicConsent: true
  });
  sandbox.amount.set(15);
  sandbox.offer.set(null);
  TestBed.tick();
  await Promise.resolve();
  assert.equal(quotedAmounts.length, 3);
  sandbox.newPayment();
  TestBed.tick();
  await new Promise((resolve) => setImmediate(resolve));
  TestBed.tick();
  assert.equal(sandbox.kind(), 'sponsorship_interest');
  assert.equal(sandbox.amount(), 15);
  assert.equal(sandbox.offer().amountMinor, 1500);
  assert.equal(quotedAmounts.length, 4);
  assert.equal(sandbox.accepted(), false);
  sandbox.accepted.set(true);
  assert.equal(sandbox.canCreate(), true);
  TestBed.tick();
  assert.equal(quotedAmounts.length, 4);
});
