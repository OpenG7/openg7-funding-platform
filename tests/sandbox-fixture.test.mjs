import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import { SandboxFixtureService } from '../dist/apps/funding-api/src/sandbox-fixture.service.js';
import { createSandboxFixtureHttpHandler } from '../dist/apps/funding-api/src/sandbox-fixture.http.js';
import { SponsorMediaUploadError } from '../dist/apps/funding-api/src/sponsor-media-upload.service.js';

const id = '22222222-2222-4222-8222-222222222222';
const requestId = '33333333-3333-4333-8333-333333333333';
const input = () => ({
  contributionId: id,
  requestId,
  expectedVersion: 'v1',
  confirmation: id
});
function model({
  status = 'paid',
  session = 'cs_test_stub_synthetic',
  failMedia = -1,
  failFinish = false
} = {}) {
  const state = {
    row: {
      version: 'v1',
      stripe_session_id: session,
      status,
      currency: 'CAD',
      sponsor_company_name: 'Human company',
      public_name: 'Human name',
      sponsor_contact_name: null,
      sponsor_contact_email: null,
      sponsor_website_url: 'https://human.example.test',
      sponsor_message: 'Private human message',
      sponsor_public_summary: null,
      sponsor_public_slug: 'human-slug'
    },
    audits: new Map(),
    uploads: []
  };
  const query = async (sql, params = []) => {
    if (sql.startsWith('BEGIN') || ['COMMIT', 'ROLLBACK'].includes(sql))
      return { rows: [], rowCount: 0 };
    if (sql.includes('FROM publication_deliveries')) return { rows: [] };
    if (sql.includes('FROM fund_contributions'))
      return { rows: [{ ...state.row }] };
    if (sql.includes('metadata->>'))
      return {
        rows: [state.audits.get(params[1] + ':' + params[2])].filter(Boolean)
      };
    if (sql.includes('to_regclass')) return { rows: [{ has_audit_log: true }] };
    if (sql.includes('INSERT INTO admin_audit_log')) {
      if (failFinish && params[1] === 'sandbox.fixture.finished')
        throw Error('synthetic lost final receipt');
      const metadata = JSON.parse(params[5]);
      state.audits.set(params[1] + ':' + metadata.requestId, {
        actor: params[0],
        metadata
      });
      return { rows: [], rowCount: 1 };
    }
    if (sql.startsWith('UPDATE fund_contributions')) {
      for (const match of sql.matchAll(/(\w+)=\$(\d+)/g))
        if (match[1] !== 'id')
          state.row[match[1]] = params[Number(match[2]) - 1];
      state.row.version = 'v2';
      return { rows: [], rowCount: 1 };
    }
    throw Error('Unexpected SQL: ' + sql);
  };
  const pool = { query, connect: async () => ({ query, release() {} }) };
  const media = {
    uploadSandboxFixture: async (upload) => {
      const index = state.uploads.length;
      state.uploads.push(upload);
      if (index === failMedia)
        throw new SponsorMediaUploadError(
          'SPONSOR_MEDIA_UPLOAD_UNCONFIRMED',
          503
        );
      const metadata = await sharp(upload.bytes).metadata();
      assert.equal(metadata.format, 'png');
      assert.ok(metadata.width >= 512);
      assert.equal(upload.fillOnly, true);
      assert.equal(upload.contentType, 'image/png');
      return { uploaded: true, asset: { id: 'asset-' + index } };
    }
  };
  return { state, service: new SandboxFixtureService(pool, media) };
}

test('fixture command fills blanks, preserves human content, uses native private uploads and returns the same durable receipt', async () => {
  const { state, service } = model();
  const result = await service.fill(input(), 'owner');
  assert.equal(result.status, 'complete');
  assert.equal(result.assets.length, 3);
  assert.equal(state.row.sponsor_company_name, 'Human company');
  assert.equal(state.row.public_name, 'Human name');
  assert.equal(state.row.sponsor_message, 'Private human message');
  assert.equal(state.row.sponsor_website_url, 'https://human.example.test');
  assert.equal(state.row.sponsor_public_slug, 'human-slug');
  assert.match(state.row.sponsor_contact_email, /@simulation\.example\.test$/);
  assert.ok(state.row.sponsor_public_summary);
  assert.equal(state.uploads[0].kind, 'logo');
  assert.equal(state.uploads[1].kind, 'supporting_image');
  assert.equal(state.uploads[2].kind, 'supporting_image');
  assert.equal(new Set(state.uploads.map((item) => item.requestId)).size, 3);
  assert.deepEqual(await service.fill({ ...input() }, 'owner'), result);
  assert.equal(state.uploads.length, 3);
  assert.deepEqual(
    (await service.observe(id, 'owner', requestId)).receipt,
    result
  );
  assert.ok(
    !JSON.stringify([...state.audits.values()]).includes(
      'Private human message'
    )
  );
  await assert.rejects(
    () => service.fill({ ...input(), expectedVersion: 'other' }, 'owner'),
    { code: 'SANDBOX_FIXTURE_REQUEST_CONFLICT' }
  );
  await assert.rejects(() => service.observe(id, 'other-owner', requestId), {
    status: 403
  });
});
test('partial uploads and a lost final audit never trigger a replay', async () => {
  for (const options of [{ failMedia: 1 }, { failFinish: true }]) {
    const { service, state } = model(options);
    if (options.failFinish)
      await assert.rejects(() => service.fill(input(), 'owner'));
    else
      assert.equal((await service.fill(input(), 'owner')).status, 'incomplete');
    const calls = state.uploads.length;
    const receipt = await service.fill(input(), 'owner');
    assert.equal(
      receipt.status,
      options.failFinish ? 'requested' : 'incomplete'
    );
    assert.equal(state.uploads.length, calls);
  }
});
test('existing identity is preserved and may be completed administratively only if its native validation passes', async () => {
  for (const email of ['human@example.test', 'invalid-human-email']) {
    const { state, service } = model();
    Object.assign(state.row, {
      sponsor_contact_name: 'Human contact',
      sponsor_contact_email: email,
      sponsor_public_summary: 'Human summary',
      sponsor_details_submitted_at: null,
      identity_completed_by_admin: false
    });
    const result = await service.fill(input(), 'owner');
    assert.equal(state.row.sponsor_contact_email, email);
    assert.equal(result.fields.length, 0);
    assert.equal(
      state.audits.has('sponsorship.details.update:' + requestId),
      email.includes('@')
    );
  }
});
test('real, unpaid or stale targets cannot receive fixture writes', async () => {
  for (const options of [
    { status: 'pending' },
    { session: 'cs_live_synthetic' },
    { session: 'cs_test_real_stripe_session' }
  ]) {
    const { service, state } = model(options);
    assert.equal((await service.observe(id, 'owner')).canFill, false);
    await assert.rejects(() => service.fill(input(), 'owner'), {
      code: 'SANDBOX_FIXTURE_TARGET_REQUIRED'
    });
    assert.equal(state.uploads.length, 0);
    assert.equal(state.audits.size, 0);
  }
  const { service, state } = model();
  await assert.rejects(
    () => service.fill({ ...input(), expectedVersion: 'stale' }, 'owner'),
    { code: 'SANDBOX_FIXTURE_VERSION_CONFLICT' }
  );
  assert.equal(state.uploads.length, 0);
});
test('fixture HTTP validates owner, origin, confirmation, query and method before effects', async () => {
  let owner = false,
    authorized = true,
    fail = false;
  const calls = [];
  const handler = createSandboxFixtureHttpHandler({
    publicBaseOrigin: 'https://local.example.test',
    ensureAdminAccess: () => authorized,
    isOwner: () => owner,
    actor: () => 'owner',
    readBody: async (req, max) => {
      assert.equal(max, 4096);
      return req.raw ?? JSON.stringify(input());
    },
    writeJson: (_req, res, status, body) =>
      Object.assign(res, { status, body }),
    service: {
      observe: async () => {
        calls.push('read');
        return { canFill: true, version: 'v1', receipt: null };
      },
      fill: async () => {
        calls.push('write');
        if (fail) throw Error('PRIVATE_CANARY');
        return { status: 'complete' };
      }
    }
  });
  const post = {
    url: '/api/admin/engine-room/sandbox-fixture',
    method: 'POST',
    headers: {
      origin: 'https://local.example.test',
      'content-type': 'application/json'
    }
  };
  let res = { setHeader() {} };
  await handler(post, res);
  assert.equal(res.status, 403);
  assert.deepEqual(calls, []);
  owner = true;
  authorized = false;
  res = { setHeader() {} };
  await handler(post, res);
  assert.deepEqual(calls, []);
  authorized = true;
  for (const change of [
    { headers: { ...post.headers, origin: 'https://other.example.test' } },
    { raw: JSON.stringify({ ...input(), confirmation: 'wrong' }) },
    { raw: JSON.stringify({ ...input(), extra: true }) },
    { raw: 'null' },
    { raw: '{' },
    { method: 'DELETE' },
    {
      method: 'GET',
      url: post.url + '?contributionId=' + id + '&contributionId=' + id
    }
  ]) {
    res = { setHeader() {} };
    await handler({ ...post, ...change }, res);
    assert.ok([400, 403, 405].includes(res.status));
    assert.deepEqual(calls, []);
  }
  fail = true;
  res = { setHeader() {} };
  await handler(post, res);
  assert.equal(res.status, 503);
  assert.ok(!JSON.stringify(res.body).includes('PRIVATE_CANARY'));
  res = { setHeader() {} };
  await handler(
    { url: post.url + '?contributionId=' + id, method: 'GET', headers: {} },
    res
  );
  assert.equal(res.status, 200);
});
