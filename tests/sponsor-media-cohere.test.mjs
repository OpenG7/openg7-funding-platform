import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import sharp from 'sharp';
import {
  activeGrants,
  authorizeRun,
  withCohereQueue
} from '../dist/apps/funding-api/src/sponsor-media-analysis/cohere-queue.js';
import { cohereAltAdapter } from '../dist/apps/funding-api/src/sponsor-media-analysis/cohere.js';

test('media vision requires two private files and a valid bounded grant', () => {
  const local = { tick: async () => {} };
  for (const env of [
    {},
    { FUNDING_MEDIA_COHERE_KEY_FILE: 'key' },
    { FUNDING_MEDIA_COHERE_GRANTS_FILE: 'grants' }
  ])
    assert.equal(withCohereQueue(local, null, null, env), local);
  const grant = {
    cohereAltText: true,
    locale: 'en',
    authorizationId: randomUUID(),
    contributionId: randomUUID(),
    from: '2026-01-01T00:00:00Z',
    until: '2026-01-02T00:00:00Z'
  };
  assert.deepEqual(activeGrants([grant], Date.parse(grant.from)), [grant]);
  assert.deepEqual(activeGrants([grant], Date.parse(grant.until)), []);
  for (const list of [
    [grant, grant],
    [{ ...grant, cohereAltText: false }],
    [{ ...grant, authorizationId: '' }],
    Array(101).fill(grant)
  ])
    assert.throws(() => activeGrants(list));
});
test('expired leases and revoked grants cannot trigger an external retry', async () => {
  await assert.rejects(authorizeRun(null, { attempts: 2 }, []), /STALE/);
  await assert.rejects(
    authorizeRun({ query: async () => ({ rows: [] }) }, { attempts: 1 }, []),
    /STALE/
  );
});
test('vision rejects invalid output, never sends on refusal and contains provider failures', async () => {
  const input = {
    bytes: await sharp({
      create: { width: 1, height: 1, channels: 3, background: '#fff' }
    })
      .webp()
      .toBuffer(),
    signal: new AbortController().signal,
    technical: { width: 1, height: 1 }
  };
  const permit = async () => ({ key: 'synthetic', locale: 'en' });
  let calls = 0;
  const deny = cohereAltAdapter(
    async () => {
      throw Error('revoked');
    },
    async () => {
      calls++;
    }
  );
  await assert.rejects(deny.analyze(input), /revoked/);
  assert.equal(calls, 0);
  for (const text of [
    '',
    '<script>',
    'x'.repeat(301),
    'https://example.test'
  ]) {
    const adapter = cohereAltAdapter(permit, async () =>
      Response.json({
        finish_reason: 'COMPLETE',
        message: { content: [{ type: 'text', text }] }
      })
    );
    await assert.rejects(adapter.analyze(input), /INVALID/);
  }
  await assert.rejects(
    cohereAltAdapter(
      permit,
      async () => new Response('private', { status: 503 })
    ).analyze(input),
    /MEDIA_ANALYSIS_FAILED/
  );
});
