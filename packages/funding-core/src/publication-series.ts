import type {
  SponsorFeedTarget,
  SponsorFeedChannel
} from './publication-contracts.js';
import { publicationDateTimeUtc } from './publication-date-time.js';

export interface PublicationSeriesRequest {
  readonly requestId: string;
  readonly feedTarget: SponsorFeedTarget;
  readonly channel: SponsorFeedChannel;
  readonly startDate: string;
  readonly endDate: string;
  readonly localTime: string;
  readonly timezone: string;
  readonly capacity: number;
}
export interface PublicationSeriesResult {
  readonly seriesId: string | null;
  readonly occurrences: readonly string[];
  readonly conflicts: readonly string[];
  readonly replayed: boolean;
}
/** Inclusive, bounded civil dates. Missing/repeated DST instants require another time. */
export function publicationSeriesOccurrences(
  input: PublicationSeriesRequest
): string[] {
  const date = (value: string) => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
      throw new RangeError('INVALID_SERIES');
    const ms = Date.parse(value + 'T00:00:00Z');
    if (
      !Number.isFinite(ms) ||
      new Date(ms).toISOString().slice(0, 10) !== value
    )
      throw new RangeError('INVALID_SERIES');
    return ms;
  };
  if (
    !input ||
    !['openg7', 'openg20'].includes(input.feedTarget) ||
    !['facebook', 'linkedin'].includes(input.channel) ||
    typeof input.requestId !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      input.requestId
    ) ||
    !Number.isInteger(input.capacity) ||
    input.capacity < 1 ||
    input.capacity > 50 ||
    typeof input.timezone !== 'string' ||
    input.timezone.length > 64 ||
    typeof input.localTime !== 'string' ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.localTime)
  )
    throw new RangeError('INVALID_SERIES');
  const start = date(input.startDate),
    end = date(input.endDate);
  const days = (end - start) / 86400000 + 1;
  if (days < 1 || days > 366) throw new RangeError('INVALID_SERIES');
  return Array.from({ length: days }, (_, i) =>
    publicationDateTimeUtc(
      new Date(start + i * 86400000).toISOString().slice(0, 10) +
        'T' +
        input.localTime,
      input.timezone
    )
  );
}
