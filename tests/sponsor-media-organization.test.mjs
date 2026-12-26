import assert from 'node:assert/strict';
import test from 'node:test';
import { organizeSponsorMedia } from '../dist/apps/funding-api/src/sponsor-media/organize.js';

const input = {
  assetId: '10000000-0000-4000-8000-000000000002',
  requestId: '10000000-0000-4000-8000-000000000003',
  change: 'logo',
  confirmed: true,
  expectedVersion: 'v1'
};
const contribution = '10000000-0000-4000-8000-000000000001';
function fixture(overrides = {}, blocked = false, owned = true) {
  const writes = [];
  let receipt;
  const db = {
    release() {},
    async query(sql, args) {
      let rows = [{ revision: '1', has_audit_log: true }];
      if (sql.includes('SELECT payload_fingerprint'))
        rows = receipt ? [receipt] : [];
      if (sql.includes('INSERT INTO sponsor_media_workspace_commands'))
        receipt = {
          payload_fingerprint: args[2],
          result: JSON.parse(args[3]),
          actor: args[4]
        };
      if (sql.includes('SELECT status,'))
        rows = [{ status: 'paid', sponsor_review_status: 'pending_review' }];
      if (sql.includes('SELECT id FROM sponsor_media_assets WHERE id=')) {
        assert.deepEqual(args, [input.assetId, contribution]);
        if (!owned) rows = [];
      }
      if (sql.includes('AS version'))
        rows = [
          {
            version: 'v1',
            review_status: 'pending_review',
            kind: 'supporting_image',
            uploaded_by: 'sponsor',
            public_url: null,
            ...overrides
          }
        ];
      if (sql.includes('UNION ALL')) rows = blocked ? [{}] : [];
      if (sql.startsWith('UPDATE sponsor_media_assets'))
        writes.push({ sql, args });
      return { rows, rowCount: rows.length };
    }
  };
  return { pool: { connect: async () => db }, writes };
}
test('private organization checks ownership, version, validation and logo exclusivity before editing', async () => {
  for (const [row, blocked, owned, code] of [
    [{}, false, false, 'MEDIA_NOT_FOUND'],
    [{ version: 'v2' }, false, true, 'VERSION_CONFLICT'],
    [{ review_status: 'approved' }, false, true, 'MEDIA_LOCKED'],
    [{ uploaded_by: 'admin' }, false, true, 'MEDIA_LOCKED'],
    [{}, true, true, 'MEDIA_LOCKED']
  ]) {
    const { pool, writes } = fixture(row, blocked, owned);
    await assert.rejects(organizeSponsorMedia(pool, contribution, input), {
      code
    });
    assert.equal(writes.length, 0);
  }
});
test('organizing a private image is idempotent and preserves review and usage fields', async () => {
  for (const command of [
    input,
    { ...input, change: 'description', altText: '  Synthetic image  ' }
  ]) {
    const { pool, writes } = fixture();
    for (let i = 0; i < 2; i++)
      assert.deepEqual(
        await organizeSponsorMedia(pool, contribution, command),
        { updated: true, assetId: input.assetId }
      );
    assert.equal(writes.length, 1);
    assert.doesNotMatch(writes[0].sql, /review_status|usage_rights|public_url/);
    if (command.change === 'description')
      assert.equal(writes[0].args[1], 'Synthetic image');
    else assert.match(writes[0].sql, /kind='logo'/);
  }
});
