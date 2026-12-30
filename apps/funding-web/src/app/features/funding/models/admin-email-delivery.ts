import type {
  AdminEmailQueueMessageRecord,
  AdminEmailQueueMessageStatus
} from '@openg7/funding-core';

/** One status vocabulary for the queue and its read-only inspector. */
export const emailDeliveryStates = {
  queued: { label: 'admin.legacy.en_file', tone: 'warning', icon: 'clock' },
  sending: { label: 'admin.legacy.envoi', tone: 'neutral', icon: 'refresh' },
  sent: { label: 'admin.messages.envoye', tone: 'success', icon: 'check' },
  failed: { label: 'admin.messages.echec', tone: 'danger', icon: 'warning' },
  uncertain: {
    label: 'admin.emailDelivery.uncertain',
    tone: 'danger',
    icon: 'info'
  }
} as const satisfies Record<AdminEmailQueueMessageStatus, object>;

/** A retained worker timestamp on a completed or exhausted message is not a scheduled retry. */
export function nextEmailAttempt(
  message: AdminEmailQueueMessageRecord
): string | null {
  return (message.status === 'queued' || message.status === 'failed') &&
    message.attempts < message.max_attempts
    ? message.next_attempt_at
    : null;
}

export type EmailDeliveryFreshness = 'current' | 'refreshing' | 'stale';

function knownDate(value: string | null): string | null {
  return value && Number.isFinite(Date.parse(value)) ? value : null;
}

/** Project only the selected row. The queue contains no per-attempt event log. */
export function emailDeliveryDetail(
  messages: readonly AdminEmailQueueMessageRecord[],
  id: string,
  freshness: EmailDeliveryFreshness
) {
  const message = messages.find((row) => row.id === id);
  if (!message) return null;
  const { status, attempts, max_attempts: limit } = message;
  const waiting = status === 'queued' || status === 'failed';
  const next = knownDate(nextEmailAttempt(message));
  const guidance = waiting
    ? attempts >= limit
      ? 'limitReached'
      : next
        ? 'scheduled'
        : 'unknownDate'
    : status;
  return {
    freshness,
    state: emailDeliveryStates[status],
    guidance,
    subject: message.subject,
    recipient: message.recipient_email,
    template: message.template_key,
    attempts,
    limit,
    error: message.last_error,
    created: knownDate(message.created_at),
    updated: knownDate(message.updated_at),
    sent: status === 'sent' ? knownDate(message.sent_at) : null,
    next
  } as const;
}

export type EmailDeliveryDetail = NonNullable<
  ReturnType<typeof emailDeliveryDetail>
>;
