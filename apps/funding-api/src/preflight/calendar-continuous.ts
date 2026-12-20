import type {
  CalendarAiContext,
  CalendarAiOption,
  PublicationFeedSettings
} from '@openg7/funding-core';

import { recurrenceTimes } from '../publication-automation/policy.js';

import type { CalendarDb } from './calendar-job.js';
import { emptyCalendarRecurrenceSql } from './calendar-reservation-policy.js';
import { workshopDigest } from './workshop-source.js';

type Feed = PublicationFeedSettings;
const minute = 60_000;
const minimumReviewTime = 2 * minute;
type Cadence = NonNullable<CalendarAiContext['items'][number]['cadence']>;

/** The same private calendar is read at projection and again under the planning lock.
 * A cancelled slot frees its window. A published delivery counts at its actual time. */
export async function continuousCalendar(
  db: CalendarDb,
  feed: Feed,
  now: Date
) {
  const intervalMinutes = feed.continuousIntervalMinutes ?? 6;
  const gap = intervalMinutes * minute;
  const end = now.getTime() + feed.horizonDays * 86400000;
  // node-postgres reads timestamptz at millisecond precision. Protect both
  // sides of each sub-millisecond instant when testing the spacing in JS.
  const { rows } = await db.query<{
    at: Date;
    published: boolean;
    fractional: boolean;
  }>(
    `SELECT at,published,at>date_trunc('milliseconds',at) AS fractional FROM (
    SELECT starts_at AS at,false AS published FROM publication_slots s
    WHERE feed_target=split_part($1,':',1) AND channel=split_part($1,':',2)
    AND starts_at BETWEEN $2 AND $3 AND status IN ('open','scheduled') AND NOT ${emptyCalendarRecurrenceSql()}
    UNION ALL SELECT scheduled_at,false FROM publication_deliveries
    WHERE feed_id=$1 AND status IN ('draft','approved','publishing','uncertain','blocked') AND scheduled_at BETWEEN $2 AND $3
    UNION ALL SELECT published_at,true FROM publication_deliveries
    WHERE feed_id=$1 AND status='published' AND published_at BETWEEN $2 AND $3
    UNION ALL SELECT scheduled_at,false FROM sponsor_publication_drafts
    WHERE feed_target=split_part($1,':',1) AND channel=split_part($1,':',2)
    AND status='scheduled' AND scheduled_at BETWEEN $2 AND $3
    ) busy ORDER BY at`,
    [feed.id, new Date(now.getTime() - gap), new Date(end + gap)]
  );
  const last = rows.filter((r) => r.published).at(-1);
  const roundedUp = (r: (typeof rows)[number]) =>
    r.at.getTime() + (r.fractional ? 1 : 0);
  // Protect configured appointments even before an editorial delivery is composed.
  const times = [
    ...new Set([
      ...rows.flatMap((r) => [r.at.getTime(), roundedUp(r)]),
      ...recurrenceTimes(feed, now).map((at) => Date.parse(at))
    ])
  ].sort((a, b) => a - b);
  const cadence: Cadence = {
    intervalMinutes,
    notBefore: new Date(now.getTime() + minimumReviewTime).toISOString(),
    lastPublishedAt: last ? new Date(roundedUp(last)).toISOString() : null
  };
  const idleAt =
    Math.floor(now.getTime() / minute) * minute +
    Math.min(6, intervalMinutes) * minute;
  return { cadence, times, end, idleAt };
}

export function continuousTimeAvailable(
  calendar: Awaited<ReturnType<typeof continuousCalendar>>,
  startsAt: string
) {
  const gap = calendar.cadence.intervalMinutes * minute;
  const at = Date.parse(startsAt);
  return (
    gap > 0 &&
    at <= calendar.end &&
    calendar.times.every((busy) => Math.abs(busy - at) >= gap)
  );
}

export function continuousOptions(
  feed: Feed,
  calendar: Awaited<ReturnType<typeof continuousCalendar>>,
  held: readonly number[],
  limit: number
): CalendarAiOption[] {
  const { cadence, times, end } = calendar;
  const gap = cadence.intervalMinutes * minute;
  if (!gap) return [];
  const busy = [...times, ...held].sort((a, b) => a - b);
  const options: CalendarAiOption[] = [];
  // Leave time for human review when the destination has been idle.
  const first = Date.parse(cadence.notBefore);
  let at = Math.max(
    first,
    cadence.lastPublishedAt
      ? Date.parse(cadence.lastPublishedAt) + gap
      : calendar.idleAt
  );
  for (let i = 0; at <= end && options.length < limit;) {
    while (i < busy.length && busy[i]! <= at - gap) i++;
    if (i < busy.length && busy[i]! < at + gap) {
      at = busy[i]! + gap;
      continue;
    }
    const startsAt = new Date(at).toISOString();
    options.push({
      id:
        'flow-' +
        workshopDigest({ feedId: feed.id, at: startsAt }).slice(0, 32),
      startsAt,
      feedId: feed.id,
      timezone: feed.timezone
    });
    at += gap;
  }
  return options;
}
