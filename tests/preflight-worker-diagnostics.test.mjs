import assert from 'node:assert/strict';
import test from 'node:test';
import {
  preflightWorkerFailureCode,
  runPreflightWorker
} from '../dist/apps/funding-api/src/preflight-worker.js';

test('worker diagnostics allow known codes but never private error details', () => {
  const privateText = 'postgres://synthetic:private@example.invalid/private';
  for (const code of ['42703', '42501', 'ECONNREFUSED']) {
    const error = Object.assign(new Error(privateText), {
      code,
      detail: privateText,
      query: privateText
    });
    assert.equal(preflightWorkerFailureCode(error), code);
  }
  for (const error of [
    new Error(privateText),
    { code: privateText },
    privateText,
    null
  ])
    assert.equal(
      preflightWorkerFailureCode(error),
      'PREFLIGHT_WORKER_INTERNAL_ERROR'
    );
  assert.equal(
    preflightWorkerFailureCode(new Error('PREFLIGHT_SCHEMA_REQUIRED')),
    'PREFLIGHT_SCHEMA_REQUIRED'
  );
});

test('configuration failure logs its phase without exposing configuration values', async (t) => {
  const records = [];
  t.mock.method(console, 'error', (value) => records.push(JSON.parse(value)));
  await assert.rejects(
    runPreflightWorker({ PREFLIGHT_ENABLED: 'private-invalid-value' })
  );
  assert.deepEqual(records, [
    {
      event: 'preflight.worker_failed',
      phase: 'configuration',
      code: 'PREFLIGHT_CONFIGURATION_INVALID'
    }
  ]);
});
