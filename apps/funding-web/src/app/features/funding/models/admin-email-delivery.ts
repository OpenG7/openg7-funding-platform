import type { AdminEmailQueueMessageRecord } from '@openg7/funding-core';

/** A retained worker timestamp on a completed or exhausted message is not a scheduled retry. */
export function nextEmailAttempt(
  message: AdminEmailQueueMessageRecord
): string | null {
  return (message.status === 'queued' || message.status === 'failed') &&
    message.attempts < message.max_attempts
    ? message.next_attempt_at
    : null;
}
