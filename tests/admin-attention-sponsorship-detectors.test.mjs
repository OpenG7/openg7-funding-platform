import assert from 'node:assert/strict';
import test from 'node:test';

import {
  detectSponsorshipInfoItems,
  detectSponsorshipReviewItems
} from '../dist/apps/funding-api/src/admin-assistant/attention.service.js';

import { sponsorshipStageTiming } from '../dist/apps/funding-api/src/admin-work-queue/sponsorship-stages.js';

const NOW = new Date('2026-07-24T00:00:00.000Z');
const sponsorship = (overrides) => ({
  contributionId: 'attention-age-demo',
  publicReference: 'OG7-CMD-AGE',
  amount: 300,
  currency: 'CAD',
  paymentStatus: 'paid',
  paidAt: '2026-07-01T00:00:00.000Z',
  refundStatus: 'not_requested',
  reviewStatus: 'pending_review',
  detailsSubmittedAt: '2026-07-02T00:00:00.000Z',
  hasCompanyName: true,
  hasContactEmail: true,
  hasSupportingImage: true,
  ...overrides
});

test('information priority changes only after two and seven full elapsed payment days', () => {
  for (const [paidAt, severity] of [
    ['2026-07-22T00:00:00.001Z', 'informational'],
    ['2026-07-22T00:00:00.000Z', 'today'],
    ['2026-07-17T00:00:00.001Z', 'today'],
    ['2026-07-17T00:00:00.000Z', 'urgent'],
    [null, 'this_week'],
    ['invalid-date', 'this_week']
  ]) {
    const [item] = detectSponsorshipInfoItems({
      now: NOW,
      sponsorships: [sponsorship({ paidAt, detailsSubmittedAt: null })]
    });
    assert.ok(item, String(paidAt));
    assert.equal(item.severity, severity, String(paidAt));
  }
});

test('review priority uses submission age and changes after three and seven full days', () => {
  for (const [detailsSubmittedAt, severity] of [
    ['2026-07-21T00:00:00.001Z', 'this_week'],
    ['2026-07-21T00:00:00.000Z', 'today'],
    ['2026-07-17T00:00:00.001Z', 'today'],
    ['2026-07-17T00:00:00.000Z', 'urgent'],
    ['invalid-date', 'this_week']
  ]) {
    const [item] = detectSponsorshipReviewItems({
      now: NOW,
      sponsorships: [sponsorship({ detailsSubmittedAt })]
    });
    assert.ok(item, detailsSubmittedAt);
    assert.equal(item.severity, severity, detailsSubmittedAt);
  }
});

test('stage counts and medians keep both clocks, admin completion and unknown dates distinct', () => {
  const adminReady = sponsorship({
    detailsSubmittedAt: null,
    detailsAdminCompletedAt: '2026-07-23'
  });
  const records = [
    sponsorship({ detailsSubmittedAt: null, paidAt: null }),
    sponsorship({ detailsSubmittedAt: null }),
    adminReady,
    sponsorship({ reviewStatus: 'approved', reviewedAt: '2026-07-04' }),
    sponsorship({ reviewStatus: 'rejected', reviewedAt: '2026-07-08' }),
    sponsorship({ detailsSubmittedAt: null, refundStatus: 'completed' }),
    sponsorship({ detailsSubmittedAt: 'invalid' })
  ];
  const { form, review } = sponsorshipStageTiming(records, NOW);
  assert.deepEqual(form, {
    waiting: 2,
    oldestDays: 23,
    unknownAge: 1,
    completedSamples: 3,
    medianCompletedDays: 1
  });
  assert.deepEqual(review, {
    waiting: 2,
    oldestDays: 1,
    unknownAge: 1,
    completedSamples: 2,
    medianCompletedDays: 4
  });
  const [item] = detectSponsorshipReviewItems({
    now: NOW,
    sponsorships: [adminReady]
  });
  assert.equal(item.facts.daysWaiting, 1);
  assert.deepEqual(
    detectSponsorshipInfoItems({ now: NOW, sponsorships: [adminReady] }),
    []
  );
});
