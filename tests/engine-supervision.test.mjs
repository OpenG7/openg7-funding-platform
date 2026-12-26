import assert from 'node:assert/strict';
import test from 'node:test';
import {
  engineSupervision,
  observedTimestamp
} from '../dist/apps/funding-web/src/app/features/funding/components/engine-supervision/engine-supervision.js';

const date = '2026-11-27T12:00:00Z';
const now = Date.parse(date);
function snapshot() {
  return {
    observedAt: date,
    scope: {},
    publications: {
      available: true,
      workerEnabled: true,
      partial: false,
      deliveries: [],
      feeds: [
        {
          id: 'openg7:facebook',
          configured: true,
          mode: 'live',
          paused: false,
          connection: 'ready',
          checkedAt: date
        }
      ]
    },
    preflight: {
      available: true,
      connectorEnabled: true,
      localPreparationEnabled: false,
      connection: 'not_verified',
      lastWorkerSeenAt: date,
      pending: 0,
      quarantined: 0
    }
  };
}
const project = (
  data,
  engine = 'publications',
  feed = 'openg7:facebook',
  time = now
) => engineSupervision(data, engine, feed, time);

test('a configured verified enabled destination never establishes process execution', () => {
  const model = project(snapshot());
  assert.deepEqual(
    model.observations.map(({ id, state }) => [id, state]),
    [
      ['configuration', 'recorded'],
      ['verification', 'ready'],
      ['activation', 'enabled'],
      ['execution', 'unmeasured']
    ]
  );
  assert.deepEqual(
    model.issues.map(({ id }) => id),
    ['review']
  );
  assert.equal(
    model.observations.find(({ id }) => id === 'configuration').tone,
    'configured'
  );
  assert.equal(
    model.observations.find(({ id }) => id === 'verification').tone,
    'ready'
  );
  assert.equal(
    model.observations.find(({ id }) => id === 'execution').tone,
    'unknown'
  );
});

test('missing credentials, unchecked access and pauses use separate existing actions', () => {
  const data = snapshot();
  Object.assign(data.publications.feeds[0], {
    configured: false,
    connection: 'unchecked',
    checkedAt: null,
    paused: true
  });
  const model = project(data);
  assert.deepEqual(
    model.issues.map(({ id, action }) => [id, action]),
    [
      ['missing', { kind: 'configure', section: 'access' }],
      ['paused', { kind: 'configure', section: 'activation' }]
    ]
  );
  assert.equal(model.observations[0].state, 'missing');
  assert.equal(model.observations[1].state, 'unchecked');
});

test('simulated checks and disabled modes do not become real verification or activation', () => {
  const data = snapshot();
  data.publications.feeds[0].mode = 'mock';
  assert.equal(project(data).observations[1].state, 'simulated');
  assert.equal(project(data).issues[0].id, 'simulation');
  data.publications.feeds[0].mode = 'disabled';
  const disabled = project(data);
  assert.equal(disabled.observations[2].state, 'disabled');
  assert.equal(disabled.issues[0].id, 'disabled');
  assert.ok(!disabled.issues.some(({ id }) => id === 'review'));
});

test('uncertain delivery offers its exact native record and never a retry, including old snapshots', () => {
  const data = snapshot();
  data.publications.deliveries = [
    { id: 'other-delivery', feedId: 'openg20:linkedin', status: 'uncertain' },
    { id: 'exact-delivery', feedId: 'openg7:facebook', status: 'uncertain' }
  ];
  const model = project(data, 'publications', 'openg7:facebook', now + 180_001);
  assert.equal(model.issues[0].id, 'stale');
  assert.deepEqual(model.issues[1], {
    id: 'uncertain',
    tone: 'error',
    action: {
      kind: 'workspace',
      workspace: 'publications',
      deliveryId: 'exact-delivery'
    }
  });
  assert.equal(model.observations[1].state, 'stale');
  assert.doesNotMatch(JSON.stringify(model), /retry|other-delivery/);
});

test('blocked delivery, paused destination and global worker setting remain independent', () => {
  const data = snapshot();
  data.publications.deliveries = [
    { id: 'blocked-delivery', feedId: 'openg7:facebook', status: 'blocked' }
  ];
  data.publications.feeds[0].paused = true;
  data.publications.workerEnabled = false;
  data.publications.partial = true;
  assert.deepEqual(
    project(data).issues.map(({ id }) => id),
    ['blocked', 'paused', 'workerOff', 'partial']
  );
  assert.equal(project(data).issues[0].action.deliveryId, 'blocked-delivery');
});

test('global guidance selects only a returned dependency and does not invent a destination', () => {
  const data = snapshot();
  data.publications.feeds[0].configured = false;
  assert.deepEqual(project(data, 'publications', null).issues[0].action, {
    kind: 'select',
    feedId: 'openg7:facebook'
  });
  data.publications.feeds = [];
  assert.equal(project(data, 'publications', null).issues[0].id, 'review');
});

test('independent source failures stay unknown and do not erase the other capability', () => {
  const data = snapshot();
  data.publications.available = false;
  assert.equal(project(data).issues[0].id, 'unavailable');
  assert.equal(project(data).observations[0].state, 'unmeasured');
  assert.equal(
    project(data, 'preflight', null).observations[0].state,
    'enabled'
  );
  assert.equal(
    project(data, 'preflight', null).observations[1].state,
    'notAvailable'
  );
});

test('recent relay and workshop presence cannot prove remote verification, producer activation or execution', () => {
  const data = snapshot();
  data.preflight.localPreparationEnabled = true;
  const model = project(data, 'preflight', null);
  assert.deepEqual(
    model.observations.map(({ id, state }) => [id, state]),
    [
      ['connector', 'enabled'],
      ['preparation', 'available'],
      ['relay', 'recent'],
      ['verification', 'unchecked'],
      ['execution', 'unmeasured']
    ]
  );
  assert.equal(model.issues[0].id, 'preflightReview');
  data.preflight.connectorEnabled = false;
  const off = project(data, 'preflight', null);
  assert.equal(off.issues[0].id, 'connectorOff');
  assert.equal(off.observations[1].state, 'available');
  assert.equal(off.observations[2].state, 'disabled');
});

test('connector activation lights only a fresh available setting, without remote verification', () => {
  const data = snapshot();
  data.preflight.lastWorkerSeenAt = null;
  const enabled = project(data, 'preflight', null);
  assert.equal(enabled.observations[0].tone, 'enabled');
  assert.equal(enabled.observations[3].tone, 'unknown');
  assert.equal(enabled.observations[4].tone, 'unknown');
  const stale = project(data, 'preflight', null, now + 180_001);
  assert.equal(stale.observations[0].state, 'stale');
  assert.equal(stale.observations[0].tone, 'unknown');
  data.preflight.available = false;
  const unavailable = project(data, 'preflight', null);
  assert.equal(unavailable.observations[0].state, 'unavailable');
  assert.equal(unavailable.observations[0].tone, 'unknown');
  data.preflight.available = true;
  data.preflight.connectorEnabled = false;
  const disabled = project(data, 'preflight', null);
  assert.equal(disabled.observations[0].state, 'disabled');
  assert.equal(disabled.observations[0].tone, 'off');
});

test('relay boundary, future dates and quarantine scope remain explicit without replaying missions', () => {
  const data = snapshot();
  data.preflight.quarantined = 2;
  assert.equal(
    project(data, 'preflight', null, now + 45_000).observations[2].state,
    'recent'
  );
  assert.deepEqual(
    project(data, 'preflight', null, now + 45_001).issues.map(({ id }) => id),
    ['relayStale', 'quarantine']
  );
  data.preflight.lastWorkerSeenAt = '2026-11-27T12:01:00Z';
  const model = project(data, 'preflight', null);
  assert.equal(model.observations[2].state, 'unknown');
  assert.equal(model.observations[2].at, null);
  assert.deepEqual(model.issues[1].action, {
    kind: 'workspace',
    workspace: 'preflight',
    view: 'proposals'
  });
});

test('malformed, missing and future verification dates cannot establish a dated account check', () => {
  assert.equal(observedTimestamp(null, now), null);
  assert.equal(observedTimestamp('invalid', now), null);
  assert.equal(observedTimestamp('2026-11-27T12:00:01Z', now), null);
  for (const checkedAt of [null, 'invalid', '2026-11-27T12:00:01Z']) {
    const data = snapshot();
    data.publications.feeds[0].checkedAt = checkedAt;
    assert.equal(project(data).observations[1].state, 'unchecked');
    assert.equal(project(data).issues[0].id, 'unchecked');
  }
});

test('preparation presence requires amber validation and absence does not prove an ecosystem outage', () => {
  const data = snapshot();
  data.preflight.localPreparationEnabled = true;
  assert.equal(
    project(data, 'preflight', null).observations[1].tone,
    'attention'
  );
  data.preflight.localPreparationEnabled = false;
  assert.equal(
    project(data, 'preflight', null).observations[1].tone,
    'unknown'
  );
  data.preflight.localPreparationEnabled = true;
  assert.equal(
    project(data, 'preflight', null, now + 180_001).observations[1].tone,
    'unknown'
  );
});

test('lane diagnostics skip disabled destinations and target the active incident', () => {
  const data = snapshot();
  const disabled = {
    ...data.publications.feeds[0],
    mode: 'disabled',
    configured: false
  };
  data.publications.feeds = [disabled];
  const monitor = () =>
    engineSupervision(data, 'publications', null, now, true);
  assert.equal(
    monitor().issues.some((issue) => issue.id === 'destination'),
    false
  );
  data.publications.feeds.push({
    ...disabled,
    id: 'openg7:linkedin',
    configured: true,
    mode: 'mock',
    paused: true
  });
  assert.deepEqual(monitor().issues[0].action, {
    kind: 'select',
    feedId: 'openg7:linkedin'
  });
  assert.equal(
    project(data, 'publications', null).issues[0].action.feedId,
    'openg7:facebook'
  );
});
