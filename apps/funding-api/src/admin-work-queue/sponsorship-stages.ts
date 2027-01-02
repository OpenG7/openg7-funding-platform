import {
  isAwaitingSponsorForm,
  type SponsorshipStageTiming
} from '../../../../packages/funding-core/src/index.js';
import type { SponsorshipAttentionRecord } from '../sponsorship-admin-read.repository.js';
import {
  hasCompleteFiche,
  isSponsorshipAwaitingReview,
  reviewReadyAt
} from '../sponsorship-review-policy.js';
import { median } from '../median.js';

function stageTiming() {
  let waiting = 0;
  let unknownAge = 0;
  let oldestDays: number | null = null;
  const completed: number[] = [];
  function days(start: string | null, end: string | null) {
    const delta = start && end ? Date.parse(end) - Date.parse(start) : NaN;
    return Number.isFinite(delta) && delta >= 0 ? delta / 86_400_000 : null;
  }
  return {
    wait(start: string | null, now: string) {
      waiting++;
      const age = days(start, now);
      if (age === null) unknownAge++;
      else oldestDays = Math.max(oldestDays ?? 0, age);
    },
    finish(start: string | null, end: string | null) {
      const duration = days(start, end);
      if (duration !== null) completed.push(duration);
    },
    result(): SponsorshipStageTiming {
      return {
        waiting,
        unknownAge,
        oldestDays,
        medianCompletedDays: median(completed),
        completedSamples: completed.length
      };
    }
  };
}

export function sponsorshipStageTiming(
  records: readonly SponsorshipAttentionRecord[],
  now: Date
) {
  const form = stageTiming();
  const review = stageTiming();
  const observedAt = now.toISOString();
  for (const record of records) {
    const readyAt = reviewReadyAt(record);
    if (isAwaitingSponsorForm(record)) form.wait(record.paidAt, observedAt);
    if (isSponsorshipAwaitingReview(record)) review.wait(readyAt, observedAt);
    if (
      hasCompleteFiche(record) &&
      readyAt &&
      Date.parse(readyAt) <= now.getTime()
    ) {
      form.finish(record.paidAt, readyAt);
      if (
        (record.reviewStatus === 'approved' ||
          record.reviewStatus === 'rejected') &&
        record.reviewedAt &&
        Date.parse(record.reviewedAt) <= now.getTime()
      )
        review.finish(readyAt, record.reviewedAt);
    }
  }
  return { form: form.result(), review: review.result() };
}
