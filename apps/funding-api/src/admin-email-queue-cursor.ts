import type { AdminEmailQueueMessageStatus } from '@openg7/funding-core';

/** Sort position only. It never grants access or changes the requested scope. */
export interface EmailQueuePosition {
  readonly updatedAt: string;
  readonly createdAt: string;
  readonly id: string;
}

export function emailQueueCursor(
  position: EmailQueuePosition,
  status?: AdminEmailQueueMessageStatus
): string {
  return Buffer.from(
    [
      'v1',
      status ?? 'all',
      position.updatedAt,
      position.createdAt,
      position.id
    ].join('|')
  ).toString('base64url');
}

// Validate calendar fields while keeping PostgreSQL's full microsecond precision.
function validTime(value: string): boolean {
  if (
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/.test(value) ||
    value.startsWith('0000')
  )
    return false;
  const milliseconds = value.slice(0, 23) + 'Z';
  const time = new Date(milliseconds);
  return Number.isFinite(time.getTime()) && time.toISOString() === milliseconds;
}

export function parseEmailQueueCursor(
  cursor: string,
  status?: AdminEmailQueueMessageStatus
): EmailQueuePosition | null {
  if (!/^[A-Za-z0-9_-]{1,160}$/.test(cursor)) return null;
  const [, , updatedAt, createdAt, id] = Buffer.from(cursor, 'base64url')
    .toString()
    .split('|');
  if (
    !validTime(updatedAt) ||
    !validTime(createdAt) ||
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id)
  )
    return null;
  const position = { updatedAt, createdAt, id };
  return emailQueueCursor(position, status) === cursor ? position : null;
}
