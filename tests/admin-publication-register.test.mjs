import assert from 'node:assert/strict';
import test from 'node:test';

import {
  deliveryEvidence,
  publicationRegisterRows
} from '../dist/apps/funding-web/src/app/features/funding/models/admin-publication-register.js';

const filters = { search: '', feed: '', state: '', mode: '' };
const record = {
  id: 'delivery',
  status: 'published',
  mode: 'live',
  accountId: 'account-1',
  feedId: 'openg7:facebook',
  message: 'Merci à Québec',
  sponsors: [{ id: 'partner', name: 'Équipe' }],
  scheduledAt: '2026-10-12T14:00:00Z',
  publishedAt: '2026-10-14T14:00:00Z'
};
test('register sorts publication and scheduled instants without altering the API window', () => {
  const early = { ...record, id: 'early', publishedAt: null };
  const missing = {
    ...record,
    id: 'missing',
    publishedAt: null,
    scheduledAt: 'invalid'
  };
  const rows = Object.freeze([missing, early, record]);
  assert.deepEqual(publicationRegisterRows(rows, filters), [
    record,
    early,
    missing
  ]);
  for (const search of [' QUEBEC ', 'equipe', 'ACCOUNT-1', 'partner']) {
    assert.deepEqual(
      publicationRegisterRows([record], { ...filters, search }),
      [record]
    );
  }
});
test('register combines mode, feed and incident filters without treating every publication as an incident', () => {
  const other = {
    ...record,
    id: 'other',
    feedId: 'openg20:facebook',
    status: 'blocked'
  };
  const blocked = { ...record, id: 'blocked', status: 'blocked' };
  const pending = { ...record, id: 'pending', status: 'uncertain' };
  const mock = { ...pending, id: 'mock', mode: 'mock' };
  const flagged = { ...record, id: 'flagged', accountRecoveryRequired: true };
  assert.deepEqual(
    publicationRegisterRows([record, pending, other, mock, blocked, flagged], {
      ...filters,
      state: 'incidents',
      feed: record.feedId,
      mode: 'live'
    }),
    [blocked, flagged, pending]
  );
});
const proof = {
  id: 'qualified',
  deliveryId: 'delivery',
  obligationId: 'service',
  channel: 'facebook',
  target: 'openg7'
};
const dossier = {
  contributionId: 'partner',
  commitment: {
    obligations: [
      {
        id: 'service',
        fulfilmentEvidenceId: proof.id,
        channel: 'facebook',
        target: 'openg7',
        state: 'fulfilled'
      }
    ]
  },
  fulfilmentEvidence: [proof],
  qualifiedFulfilmentEvidenceIds: [proof.id]
};
test('the register accepts exact server-qualified evidence and rejects unrelated or stale observations', () => {
  assert.deepEqual(deliveryEvidence(record, 'partner', dossier), [proof]);
  for (const changes of [
    { id: 'other' },
    { sponsors: [] },
    { feedId: 'openg20:facebook' },
    { feedId: 'openg7:linkedin' },
    { status: 'uncertain' },
    { mode: 'mock' },
    { mode: 'disabled' }
  ]) {
    assert.deepEqual(
      deliveryEvidence({ ...record, ...changes }, 'partner', dossier),
      []
    );
  }
  for (const changes of [
    { contributionId: 'different' },
    { qualifiedFulfilmentEvidenceIds: [] },
    { commitment: null },
    { fulfilmentEvidence: [{ ...proof, obligationId: 'other' }] }
  ]) {
    assert.deepEqual(
      deliveryEvidence(record, 'partner', { ...dossier, ...changes }),
      []
    );
  }
});
