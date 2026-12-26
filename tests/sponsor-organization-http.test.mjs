import test from 'node:test';
import assert from 'node:assert/strict';
import { createOrganizationHandler } from '../dist/apps/funding-api/src/sponsor-organizations/http.js';

test('organization endpoints enforce private POST contracts before touching storage', async () => {
  const url = '/api/sponsorship-followup/organization';
  const token = 'synthetic-organization-access-fixture-only';
  const calls = [];
  const handler = createOrganizationHandler({
    origin: 'https://example.invalid',
    pool: {
      connect() {
        calls.push('unexpected database access');
        throw Error();
      }
    },
    readBody: async (request, max) => {
      assert.equal(max, 4096);
      return JSON.stringify(request.body);
    },
    writeJson: (_req, res, status, body, headers) =>
      Object.assign(res, { status, body, headers })
  });
  for (const [path, method, type, body, expected] of [
    [url, 'GET', 'application/json', {}, 405],
    [url, 'POST', 'text/plain', {}, 415],
    [
      url + '/access',
      'POST',
      'application/json',
      { token, locale: 'fr-CA', email: 'other@example.invalid' },
      400
    ],
    [
      url,
      'POST',
      'application/json',
      { token, action: 'read', organizationId: 'test' },
      400
    ],
    [
      url,
      'POST',
      'application/json',
      { token, action: 'link', confirmed: false },
      400
    ],
    [
      url,
      'POST',
      'application/json',
      { token, action: 'content', sourceId: 'not-valid' },
      400
    ],
    [
      url,
      'POST',
      'application/json',
      { action: 'images', token: 'invalid' },
      400
    ]
  ]) {
    const response = {};
    assert.equal(
      await handler(
        { url: path, method, headers: { 'content-type': type }, body },
        response
      ),
      true
    );
    assert.equal(response.status, expected);
    assert.equal(response.headers['Cache-Control'], 'private, no-store');
    assert.deepEqual(response.body, { code: 'ORGANIZATION_UNAVAILABLE' });
  }
  assert.deepEqual(calls, []);
  assert.equal(
    await handler({ url: '/api/sponsorship-followup/media' }, {}),
    false
  );
});
