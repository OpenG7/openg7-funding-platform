import assert from 'node:assert/strict';
import test from 'node:test';

import { engineSupervision } from '../dist/apps/funding-web/src/app/features/funding/components/engine-supervision/engine-supervision.js';

const now = Date.parse('2026-12-02T12:00:00Z');
const at = (offset) => new Date(now + offset).toISOString();
const snapshot = (activity) => ({
  observedAt: at(0),
  scope: {},
  publications: {
    available: true,
    workerEnabled: true,
    workerActivity: activity,
    feeds: [],
    deliveries: [],
    partial: false
  },
  preflight: {
    available: false,
    connectorEnabled: false,
    localPreparationEnabled: false,
    connection: 'disabled',
    lastWorkerSeenAt: null,
    pending: null,
    quarantined: null
  }
});
const activity = (overrides = {}) => ({
  available: true,
  lastSeenAt: at(-1000),
  lastCycleStartedAt: at(-2000),
  lastCycleCompletedAt: at(-1500),
  lastPausedAt: null,
  lastErrorAt: null,
  lastErrorCode: null,
  ...overrides
});
const model = (source) =>
  engineSupervision(snapshot(source), 'publications', null, now);

test('worker settings and provider readiness never manufacture a process signal', () => {
  assert.equal(
    model(undefined).observations.find((fact) => fact.id === 'execution').state,
    'unmeasured'
  );
  assert.equal(
    model(activity({ lastSeenAt: null })).workerActivity.presence,
    'unknown'
  );
  assert.equal(
    model(activity({ lastSeenAt: at(1000) })).workerActivity.presence,
    'unknown'
  );
  assert.equal(
    model(activity({ lastSeenAt: 'invalid' })).workerActivity.lastSeenAt,
    null
  );
  assert.equal(
    model(activity({ lastSeenAt: at(-46000) })).workerActivity.presence,
    'stale'
  );
  const fresh = model(activity());
  assert.equal(
    fresh.observations.find((fact) => fact.id === 'execution').tone,
    'enabled'
  );
  assert.equal(fresh.workerActivity.presence, 'recent');
});

test('a completed cycle after an error is a dated fact rather than a publication or provider health claim', () => {
  const failed = model(
    activity({
      lastCycleCompletedAt: null,
      lastErrorAt: at(-2000),
      lastErrorCode: 'WORKER_CYCLE_FAILED'
    })
  );
  assert.equal(failed.workerActivity.recovered, false);
  assert.equal(failed.issues[0].id, 'workerCycleError');
  const later = model(
    activity({ lastErrorAt: at(-3000), lastErrorCode: 'WORKER_CYCLE_FAILED' })
  );
  assert.equal(later.workerActivity.recovered, true);
  assert.equal(later.workerActivity.lastErrorAt, at(-3000));
  assert.equal(
    model(
      activity({
        lastErrorAt: at(-3000),
        lastErrorCode: 'synthetic-private-code'
      })
    ).workerActivity.lastErrorCode,
    null
  );
  const unavailable = model(
    activity({ available: false, lastErrorAt: at(-3000) })
  );
  assert.equal(unavailable.workerActivity.presence, 'unavailable');
  assert.equal(unavailable.workerActivity.lastCycleCompletedAt, null);
  assert.equal(unavailable.workerActivity.lastErrorAt, null);
  assert.equal(unavailable.workerActivity.recovered, false);
});
