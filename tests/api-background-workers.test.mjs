import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import test from 'node:test';

import { createApiBackgroundWorkers } from '../dist/apps/funding-api/src/api-background-workers.js';

const emptyQueueResult = () => ({ attempted: 0, sent: 0, failed: 0 });
const emptyReminderResult = () => ({
  checked: true,
  skippedReason: 'nothing_due',
  dueCount: 0,
  queued: false,
  duplicate: false,
  attempted: false,
  sent: false,
  messageId: null,
  error: null
});

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
};

const fixture = (overrides = {}) => {
  const calls = [];
  const events = [];
  const timers = [];
  const logs = [];
  const dependencies = {
    hasDatabase: true,
    dbPool: { synthetic: 'database' },
    emailQueueWorkerEnabled: true,
    emailQueueBatchSize: 7,
    emailQueuePollIntervalMs: 12000,
    adminSponsorshipReviewReminderConfig: {
      enabled: true,
      minAgeDays: 2,
      pollIntervalMs: 45000,
      maxItems: 4
    },
    publicBaseUrl: 'https://funding.example.test',
    processQueuedEmailMessages: async (...args) => {
      calls.push(['email', ...args]);
      events.push('email');
      return emptyQueueResult();
    },
    queueDueSponsorshipReviewReminder: async (...args) => {
      calls.push(['reminder', ...args]);
      events.push('reminder');
      return emptyReminderResult();
    },
    buildSponsorshipReviewReminderAdminUrl: (baseUrl) =>
      `${baseUrl}/admin/sponsorships`,
    contributionActivity: {
      tick: async () => {
        calls.push(['activity']);
        events.push('activity');
      }
    },
    publicationAutomation: {
      tick: async () => {
        calls.push(['publication']);
        events.push('publication');
      }
    },
    logger: Object.fromEntries(
      ['info', 'warn', 'error'].map((level) => [
        level,
        (...args) => logs.push([level, ...args])
      ])
    ),
    setInterval: (callback, intervalMs) => {
      events.push(`interval:${intervalMs}`);
      const timer = {
        callback,
        intervalMs,
        unrefCalls: 0,
        unref() {
          this.unrefCalls += 1;
          events.push(`unref:${intervalMs}`);
        }
      };
      timers.push(timer);
      return timer;
    },
    ...overrides
  };
  return {
    workers: createApiBackgroundWorkers(dependencies),
    dependencies,
    calls,
    events,
    timers,
    logs
  };
};

test('publication presence keeps signalling while a work cycle is waiting, without relaying private errors', async () => {
  const gate = deferred();
  let signals = 0;
  const app = fixture({
    publicationAutomation: {
      tick: () => gate.promise,
      heartbeat: async () => {
        signals++;
      }
    }
  });
  app.workers.start();
  await setImmediate();
  assert.equal(signals, 1);
  const timer = app.timers.find((entry) => entry.intervalMs === 15000);
  assert.equal(timer.unrefCalls, 1);
  timer.callback();
  await setImmediate();
  assert.equal(signals, 2);
  gate.resolve();
  await setImmediate();
  app.dependencies.publicationAutomation.heartbeat = async () => {
    throw new Error('synthetic-private-database-token');
  };
  await app.workers.runPublicationHeartbeat();
  assert.equal(
    JSON.stringify(app.logs).includes('synthetic-private-database-token'),
    false
  );
  assert.equal(
    app.logs.at(-1)[1],
    'Publication activity signal unavailable; verify migration 076 and database access.'
  );
});

test('Preflight connector runs without a browser and retries with safe failure logs', async () => {
  let attempts = 0;
  const app = fixture({
    publicationWorkshop: {
      tick: async () => {
        attempts++;
        if (attempts === 1)
          throw new Error('Synthetic private connection diagnostic');
      }
    }
  });
  app.workers.start();
  await setImmediate();
  assert.equal(attempts, 1);
  assert.deepEqual(app.logs, [
    [
      'error',
      'Preflight preparation interrupted; inspect connector availability and migration 069.'
    ]
  ]);
  const timer = app.timers[0];
  assert.equal(timer.intervalMs, 2000);
  assert.equal(timer.unrefCalls, 1);
  timer.callback();
  await setImmediate();
  assert.equal(attempts, 2);
});

test('Preflight connector is not scheduled without a database or an enabled runtime service', async () => {
  let attempts = 0;
  const app = fixture({
    hasDatabase: false,
    publicationWorkshop: { tick: async () => attempts++ }
  });
  app.workers.start();
  await setImmediate();
  assert.equal(attempts, 0);
  assert.equal(app.timers.length, 0);
  const disabled = fixture({ publicationWorkshop: null });
  disabled.workers.start();
  await setImmediate();
  assert.equal(disabled.timers.length, 4);
});

test('media analysis and cleanup resume independently without overlapping ticks or private failure logs', async () => {
  const pending = deferred();
  let analyses = 0;
  let cleanups = 0;
  const f = fixture({
    mediaAnalysis: {
      tick: async () => {
        analyses++;
        await pending.promise;
        throw new Error('Private image bytes and storage path');
      }
    },
    mediaReview: {
      tick: async () => {
        cleanups++;
      }
    }
  });
  f.workers.start();
  const mediaTimer = f.timers[0];
  assert.equal(mediaTimer.intervalMs, 2000);
  assert.equal(mediaTimer.unrefCalls, 1);
  mediaTimer.callback();
  await setImmediate();
  assert.equal(analyses, 1);
  assert.equal(cleanups, 0);
  pending.resolve();
  await setImmediate();
  assert.equal(cleanups, 1);
  mediaTimer.callback();
  await setImmediate();
  assert.equal(analyses, 2);
  assert.equal(cleanups, 2);
  assert.doesNotMatch(JSON.stringify(f.logs), /Private image|storage path/);
  const noDatabase = fixture({
    hasDatabase: false,
    mediaAnalysis: { tick: () => assert.fail('no database') },
    mediaReview: { tick: () => assert.fail('no database') }
  });
  noDatabase.workers.start();
  assert.equal(noDatabase.timers.length, 0);
});

test('preparation assistance resumes through its bounded worker without logging private failures', async () => {
  let ticks = 0;
  const f = fixture({
    preparationAssistance: {
      tick: async () => {
        ticks++;
        throw new Error('private source text');
      }
    }
  });
  f.workers.start();
  await setImmediate();
  assert.equal(ticks, 1);
  assert.equal(f.timers.length, 5);
  assert.equal(f.timers[0].intervalMs, 2000);
  assert.equal(f.timers[0].unrefCalls, 1);
  f.timers[0].callback();
  await setImmediate();
  assert.equal(ticks, 2);
  assert.doesNotMatch(JSON.stringify(f.logs), /private source text/);
  const noDatabase = fixture({
    hasDatabase: false,
    preparationAssistance: { tick: () => assert.fail('no database') }
  });
  noDatabase.workers.start();
  assert.equal(noDatabase.timers.length, 0);
});

test('a pending preparation analysis prevents overlapping local claims and releases after completion', async () => {
  const pending = deferred();
  let ticks = 0;
  const f = fixture({
    preparationAssistance: {
      tick: async () => {
        ticks++;
        await pending.promise;
      }
    }
  });
  const first = f.workers.runPreparationAssistanceWorker();
  await f.workers.runPreparationAssistanceWorker();
  assert.equal(ticks, 1);
  pending.resolve();
  await first;
  await f.workers.runPreparationAssistanceWorker();
  assert.equal(ticks, 2);
});

test('public visibility startup remains absent by default and explicit opt-in adds only its bounded service timer', async () => {
  const disabled = fixture();
  disabled.workers.start();
  await setImmediate();
  assert.equal(disabled.timers.length, 4);
  let checks = 0;
  const enabled = fixture({
    sponsorshipVisibility: {
      tick: async () => {
        checks++;
        if (checks === 1) throw new Error('Synthetic private transport detail');
        return { checked: 1, incidents: 0 };
      }
    },
    sponsorshipVisibilityIntervalMs: 900000
  });
  enabled.workers.start();
  await setImmediate();
  assert.equal(checks, 1);
  assert.equal(enabled.timers.length, 5);
  const timer = enabled.timers.find((entry) => entry.intervalMs === 900000);
  assert.equal(timer.unrefCalls, 1);
  assert.deepEqual(enabled.logs, [
    [
      'error',
      'Public visibility observation interrupted; inspect timing incidents and database availability.'
    ]
  ]);
  timer.callback();
  await setImmediate();
  assert.equal(checks, 2);
  const noDatabase = fixture({
    hasDatabase: false,
    sponsorshipVisibility: {
      tick: () => assert.fail('No database means no sample')
    }
  });
  noDatabase.workers.start();
  await setImmediate();
  assert.equal(noDatabase.timers.length, 0);
});

test('startup is gated by hasDatabase even when injected services are present', async () => {
  const { workers, calls, timers, logs } = fixture({ hasDatabase: false });
  workers.start();
  await setImmediate();
  assert.deepEqual(calls, []);
  assert.deepEqual(timers, []);
  assert.deepEqual(logs, []);
});

test('absent PostgreSQL skips email and reminder runners; absent tick services are harmless', async () => {
  const { workers, calls, logs } = fixture({
    dbPool: null,
    contributionActivity: null,
    publicationAutomation: null
  });
  await Promise.all([
    workers.runEmailQueueWorker(),
    workers.runAdminSponsorshipReviewReminderWorker(),
    workers.runContributionActivity(),
    workers.runPublicationWorker()
  ]);
  assert.deepEqual(calls, []);
  assert.deepEqual(logs, []);
});

test('startup runs each worker immediately in order and unreferences all four configured intervals', async () => {
  const { workers, events, calls, timers, dependencies } = fixture();
  assert.equal(workers.start(), undefined);
  assert.deepEqual(events, [
    'email',
    'activity',
    'interval:2000',
    'unref:2000',
    'publication',
    'interval:30000',
    'unref:30000',
    'reminder',
    'interval:12000',
    'unref:12000',
    'interval:45000',
    'unref:45000'
  ]);
  assert.equal(timers.length, 4);
  assert.ok(timers.every((timer) => timer.unrefCalls === 1));
  assert.deepEqual(calls[0], ['email', dependencies.dbPool, { limit: 7 }]);
  assert.deepEqual(calls[3], [
    'reminder',
    dependencies.dbPool,
    {
      config: dependencies.adminSponsorshipReviewReminderConfig,
      adminUrl: 'https://funding.example.test/admin/sponsorships'
    }
  ]);

  await setImmediate();
  calls.length = 0;
  for (const timer of timers) assert.equal(timer.callback(), undefined);
  await setImmediate();
  assert.deepEqual(
    calls.map(([name]) => name),
    ['activity', 'publication', 'email', 'reminder']
  );
});

test('pausing email claims preserves polling, reminders, activity and publication', async () => {
  const { workers, calls, timers } = fixture({
    emailQueueWorkerEnabled: false
  });
  workers.start();
  await setImmediate();
  assert.deepEqual(
    calls.map(([name]) => name),
    ['activity', 'publication', 'reminder']
  );
  assert.equal(timers.length, 4);
  for (const timer of timers) timer.callback();
  await setImmediate();
  await workers.runEmailQueueWorker();
  assert.deepEqual(
    calls.map(([name]) => name),
    [
      'activity',
      'publication',
      'reminder',
      'activity',
      'publication',
      'reminder'
    ]
  );
});

test('reminder enablement and recipient policy remain delegated to the reminder service', async () => {
  const config = {
    enabled: false,
    minAgeDays: 1,
    pollIntervalMs: 8000,
    maxItems: 2
  };
  const { workers, dependencies, calls } = fixture({
    adminSponsorshipReviewReminderConfig: config,
    publicBaseUrl: null,
    buildSponsorshipReviewReminderAdminUrl: (baseUrl) => {
      assert.equal(baseUrl, null);
      return '/admin/sponsorships';
    }
  });
  await workers.runAdminSponsorshipReviewReminderWorker();
  assert.deepEqual(calls, [
    [
      'reminder',
      dependencies.dbPool,
      { config, adminUrl: '/admin/sponsorships' }
    ]
  ]);
});

test('email logs only completed sends or failures with the existing counters', async () => {
  const results = [
    { attempted: 2, sent: 0, failed: 0 },
    { attempted: 3, sent: 2, failed: 1 },
    { attempted: 1, sent: 0, failed: 1 },
    { attempted: 1, sent: 1, failed: 0 }
  ];
  const { workers, logs } = fixture({
    processQueuedEmailMessages: async () => results.shift()
  });
  for (let index = 0; index < 4; index += 1)
    await workers.runEmailQueueWorker();
  assert.deepEqual(logs, [
    ['info', 'Email queue processed 3 message(s): 2 sent, 1 failed.'],
    ['info', 'Email queue processed 1 message(s): 0 sent, 1 failed.'],
    ['info', 'Email queue processed 1 message(s): 1 sent, 0 failed.']
  ]);
});

test('reminder logs preserve checked, duplicate, delivery and error conditions', async () => {
  const patches = [
    { checked: false, queued: true, error: 'unchecked' },
    { duplicate: true, sent: true, error: 'duplicate' },
    {},
    { queued: true, dueCount: 3 },
    { sent: true, dueCount: 4 },
    { error: 'synthetic delivery failure' },
    { queued: true, dueCount: 5, error: 'synthetic queued failure' }
  ];
  const { workers, logs } = fixture({
    queueDueSponsorshipReviewReminder: async () => ({
      ...emptyReminderResult(),
      ...patches.shift()
    })
  });
  for (let index = 0; index < 7; index += 1)
    await workers.runAdminSponsorshipReviewReminderWorker();
  assert.deepEqual(logs, [
    [
      'info',
      'Admin sponsorship review reminder queued for 3 pending sponsorship(s).'
    ],
    [
      'info',
      'Admin sponsorship review reminder queued for 4 pending sponsorship(s).'
    ],
    [
      'warn',
      'Admin sponsorship review reminder could not be delivered.',
      'synthetic delivery failure'
    ],
    [
      'info',
      'Admin sponsorship review reminder queued for 5 pending sponsorship(s).'
    ],
    [
      'warn',
      'Admin sponsorship review reminder could not be delivered.',
      'synthetic queued failure'
    ]
  ]);
});

for (const [runner, dependency, result, errorMessage] of [
  [
    'runEmailQueueWorker',
    'processQueuedEmailMessages',
    emptyQueueResult,
    'Failed to process email queue.'
  ],
  [
    'runAdminSponsorshipReviewReminderWorker',
    'queueDueSponsorshipReviewReminder',
    emptyReminderResult,
    'Failed to queue admin sponsorship review reminder.'
  ]
]) {
  test(`${runner} skips overlap and allows the next pass after completion`, async () => {
    const pending = deferred();
    let attempts = 0;
    const { workers } = fixture({
      [dependency]: () => {
        attempts += 1;
        return attempts === 1 ? pending.promise : Promise.resolve(result());
      }
    });
    const first = workers[runner]();
    await workers[runner]();
    assert.equal(attempts, 1);
    pending.resolve(result());
    await first;
    await workers[runner]();
    assert.equal(attempts, 2);
  });

  test(`${runner} releases its guard after failure without adding an immediate retry`, async () => {
    const pending = deferred();
    const failure = new Error('Synthetic worker failure');
    let attempts = 0;
    const { workers, logs } = fixture({
      [dependency]: () => {
        attempts += 1;
        return attempts === 1 ? pending.promise : Promise.resolve(result());
      }
    });
    const first = workers[runner]();
    pending.reject(failure);
    await first;
    await setImmediate();
    assert.equal(attempts, 1);
    assert.deepEqual(logs, [['error', errorMessage, failure]]);
    await workers[runner]();
    assert.equal(attempts, 2);
  });
}

test('a pending email pass does not block other workers or interval scheduling', async () => {
  const email = deferred();
  const reminder = deferred();
  let emailAttempts = 0;
  let reminderAttempts = 0;
  const { workers, calls, timers } = fixture({
    processQueuedEmailMessages: () => {
      emailAttempts += 1;
      return email.promise;
    },
    queueDueSponsorshipReviewReminder: () => {
      reminderAttempts += 1;
      return reminder.promise;
    }
  });
  workers.start();
  assert.deepEqual(calls, [['activity'], ['publication']]);
  assert.equal(timers.length, 4);
  assert.equal(emailAttempts, 1);
  assert.equal(reminderAttempts, 1);
  timers[2].callback();
  timers[3].callback();
  assert.equal(emailAttempts, 1);
  assert.equal(reminderAttempts, 1);
  email.resolve(emptyQueueResult());
  reminder.resolve(emptyReminderResult());
  await setImmediate();
  timers[2].callback();
  timers[3].callback();
  await setImmediate();
  assert.equal(emailAttempts, 2);
  assert.equal(reminderAttempts, 2);
});

for (const [runner, dependency, timerIndex, errorMessage] of [
  [
    'runContributionActivity',
    'contributionActivity',
    0,
    'Contribution activity worker interrupted; verify migration 027 and database availability.'
  ],
  [
    'runPublicationWorker',
    'publicationAutomation',
    1,
    'Publication worker interrupted; inspect publication exceptions and database availability.'
  ]
]) {
  test(`${runner} keeps safe failure logs and resumes on its next interval`, async () => {
    let attempts = 0;
    const { workers, logs, timers } = fixture({
      [dependency]: {
        tick: async () => {
          attempts += 1;
          if (attempts === 1) throw new Error('Synthetic private diagnostic');
        }
      }
    });
    workers.start();
    await setImmediate();
    assert.equal(attempts, 1);
    assert.deepEqual(logs, [['error', errorMessage]]);
    timers[timerIndex].callback();
    await setImmediate();
    assert.equal(attempts, 2);
  });

  test(`${runner} leaves overlapping tick coordination to its service`, async () => {
    const pending = deferred();
    let attempts = 0;
    const { workers } = fixture({
      [dependency]: {
        tick: () => {
          attempts += 1;
          return pending.promise;
        }
      }
    });
    const first = workers[runner]();
    const second = workers[runner]();
    assert.equal(attempts, 2);
    pending.resolve();
    await Promise.all([first, second]);
  });
}
