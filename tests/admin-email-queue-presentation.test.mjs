import assert from 'node:assert/strict';
import test from 'node:test';

import {
  emailDeliveryDetail,
  nextEmailAttempt
} from '../dist/apps/funding-web/src/app/features/funding/models/admin-email-delivery.js';
import {
  filterEmailQueueMessages,
  normalizeEmailQueueStatusFilter
} from '../dist/apps/funding-web/src/app/features/funding/pages/admin-email-queue-page/admin-email-queue-presentation.js';

const date = '2026-09-23T12:00:00Z';
const message = (id, status, overrides = {}) =>
  Object.freeze({
    id,
    template_key: 'sponsorship_access_recovery',
    recipient_email: 'company@example.test',
    from_email: 'sender@example.test',
    reply_to_email: null,
    subject: 'Private access',
    status,
    attempts: 1,
    max_attempts: 5,
    next_attempt_at: date,
    sent_at: status === 'sent' ? date : null,
    last_error: status === 'failed' ? 'EMAIL_CONNECTION_ERROR' : null,
    metadata: Object.freeze({}),
    created_at: date,
    updated_at: date,
    ...overrides
  });

test('next attempt requires a waiting message and a remaining attempt', () => {
  for (const status of ['queued', 'failed']) {
    assert.equal(nextEmailAttempt(message('waiting', status)), date);
    for (const attempts of [5, 6]) {
      assert.equal(
        nextEmailAttempt(message('exhausted', status, { attempts })),
        null
      );
    }
  }
  for (const status of ['sent', 'sending', 'uncertain']) {
    assert.equal(nextEmailAttempt(message('retained-date', status)), null);
  }
});

test('inspection follows one exact ID, drops private fields and never falls back to a different row', () => {
  const other = message('other', 'sent', { subject: 'Unrelated' });
  const row = message('target', 'uncertain', {
    from_email: 'private@example.test',
    reply_to_email: 'private@example.test',
    metadata: { reference: 'synthetic-private' },
    sent_at: date
  });
  const detail = emailDeliveryDetail([other, row], row.id, 'stale');
  assert.equal(detail.subject, row.subject);
  assert.equal(detail.freshness, 'stale');
  assert.equal(detail.guidance, 'uncertain');
  assert.equal(detail.state.tone, 'danger');
  assert.equal(detail.sent, null);
  assert.equal(detail.next, null);
  assert.doesNotMatch(JSON.stringify(detail), /private|Unrelated|metadata/);
  assert.equal(emailDeliveryDetail([other], row.id, 'current'), null);
});

test('inspection distinguishes the automatic limit, a future attempt and an unknown date', () => {
  for (const status of ['queued', 'failed']) {
    const inspect = (overrides) =>
      emailDeliveryDetail([message('id', status, overrides)], 'id', 'current');
    assert.equal(inspect({}).guidance, 'scheduled');
    assert.equal(inspect({}).next, date);
    assert.equal(
      inspect({ next_attempt_at: 'bad-date' }).guidance,
      'unknownDate'
    );
    for (const attempts of [5, 6]) {
      const detail = inspect({ attempts });
      assert.equal(detail.guidance, 'limitReached');
      assert.equal(detail.attempts, attempts);
      assert.equal(detail.limit, 5);
      assert.equal(detail.next, null);
    }
  }
});

test('inspection never infers a send date from the last update or a retained worker timestamp', () => {
  for (const status of ['sent', 'sending']) {
    const row = message('id', status, { sent_at: null, created_at: 'invalid' });
    const detail = emailDeliveryDetail([row], row.id, 'refreshing');
    assert.equal(detail.guidance, status);
    assert.equal(detail.sent, null);
    assert.equal(detail.next, null);
    assert.equal(detail.updated, date);
    assert.equal(detail.created, null);
  }
});

test('email queue filters preserve distinct server delivery states and message identities', () => {
  const messages = Object.freeze(
    ['queued', 'sending', 'sent', 'failed'].map((status, index) =>
      message(`synthetic-email-${index}`, status)
    )
  );

  for (const status of ['queued', 'sending', 'sent', 'failed']) {
    assert.equal(normalizeEmailQueueStatusFilter(status), status);
    const filtered = filterEmailQueueMessages(messages, status, '');
    assert.equal(filtered.length, 1);
    assert.equal(
      filtered[0],
      messages.find((item) => item.status === status)
    );
  }
  for (const value of ['all', '', 'SENT', 'delivered', 'untrusted']) {
    assert.equal(normalizeEmailQueueStatusFilter(value), 'all');
  }
  assert.deepEqual(filterEmailQueueMessages(messages, 'all', '  '), messages);
});

test('email queue combines status with case-insensitive recipient, subject, template and safe-error searches', () => {
  const failed = message('synthetic-failed', 'failed');
  const sent = message('synthetic-sent', 'sent', {
    recipient_email: 'other@example.test',
    subject: 'Receipt',
    template_key: 'contribution_receipt'
  });
  const messages = Object.freeze([failed, sent]);

  for (const query of [
    '  COMPANY@EXAMPLE.TEST  ',
    'Private Access',
    'SPONSORSHIP_ACCESS',
    'connection_error',
    'FAILED'
  ]) {
    assert.deepEqual(filterEmailQueueMessages(messages, 'all', query), [
      failed
    ]);
  }
  assert.deepEqual(
    filterEmailQueueMessages(messages, 'sent', 'company@example.test'),
    []
  );
  assert.deepEqual(filterEmailQueueMessages(messages, 'all', 'absent'), []);
  assert.deepEqual(filterEmailQueueMessages(messages, 'sent', 'RECEIPT'), [
    sent
  ]);
});

test('hiding an accepted message leaves the server snapshot and per-message outcomes available on return', () => {
  const sent = message('synthetic-accepted', 'sent', { attempts: 2 });
  const messages = Object.freeze([sent]);
  const summary = Object.freeze({ queued_count: 11, sent_count: 41 });
  const snapshot = Object.freeze({ messages, summary });
  const outcomes = Object.freeze({ [sent.id]: 'Message sent.' });

  assert.deepEqual(
    filterEmailQueueMessages(snapshot.messages, 'failed', ''),
    []
  );
  assert.deepEqual(
    filterEmailQueueMessages(snapshot.messages, 'all', 'absent'),
    []
  );
  const restored = filterEmailQueueMessages(
    snapshot.messages,
    'all',
    ' COMPANY@EXAMPLE.TEST '
  );
  assert.equal(restored[0], sent);
  assert.equal(restored[0].status, 'sent');
  assert.equal(outcomes[restored[0].id], 'Message sent.');
  assert.equal(snapshot.summary, summary);
  assert.equal(snapshot.summary.sent_count, 41);
});
