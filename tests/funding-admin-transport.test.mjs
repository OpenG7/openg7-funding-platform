import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { registerHooks } from 'node:module';
import { createServer } from 'node:http';
import { once } from 'node:events';

import { createConnectorControlHttpHandler } from '../dist/apps/funding-api/src/preflight/activation-http.js';

const workspaceHook = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@openg7/funding-core')
      return {
        url: new URL(
          '../dist/packages/funding-core/src/index.js',
          import.meta.url
        ).href,
        shortCircuit: true
      };
    return nextResolve(specifier, context);
  }
});
const { AdminDashboardRequestError, FundingAdminService } =
  await import('../dist/apps/funding-web/src/app/features/funding/services/funding-admin.service.js');
workspaceHook.deregister();

const sessionKey = 'openg7-admin-session-token';
const expiryKey = 'openg7-admin-session-expires-at';
const selectionKey = 'openg7-admin-selected-sponsorship';
const syntheticToken = 'openg7-admin-session.synthetic';
const cookieMarker = 'openg7-admin-session.cookie';
const baseUrl = 'https://funding.example.test/api';

test('manifest thumbnails require the exact echoed media version and never fall back to an unversioned image', async (t) => {
  const version = '2026-11-01 12:00:00.123456+00';
  for (const returned of [version, 'different', null]) {
    const { service } = serviceFixture(t);
    const fetchMock = t.mock.method(
      globalThis,
      'fetch',
      async (url, options) => {
        const target = new URL(url);
        assert.equal(
          target.pathname,
          '/api/admin/sponsorships/media/content/asset%20%2F'
        );
        assert.equal(target.searchParams.get('variant'), 'thumbnail');
        assert.equal(target.searchParams.get('expectedVersion'), version);
        assert.equal(options.cache, 'no-store');
        return new Response(new Blob(['synthetic'], { type: 'image/webp' }), {
          headers:
            returned === null ? {} : { 'X-OpenG7-Media-Version': returned }
        });
      }
    );
    if (returned === version)
      assert.equal(
        (await service.mediaThumbnail('asset /', version)).type,
        'image/webp'
      );
    else
      await assert.rejects(
        service.mediaThumbnail('asset /', version),
        /MEDIA_PREVIEW_VERSION_UNCONFIRMED/
      );
    assert.equal(fetchMock.mock.callCount(), 1);
    fetchMock.mock.restore();
  }
  const { service } = serviceFixture(t);
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(new URL(url).searchParams.has('expectedVersion'), false);
    return new Response(new Blob(['legacy'], { type: 'image/webp' }));
  });
  assert.equal((await service.mediaThumbnail('legacy')).type, 'image/webp');
  assert.equal(fetchMock.mock.callCount(), 1);
});

test('information command propagates only the UUID ownership conflict and never retries', async (t) => {
  for (const code of [
    'INFORMATION_REQUEST_ID_CONFLICT',
    'INFORMATION_REQUEST_CONFLICT',
    'PRIVATE_DATABASE_DETAIL',
    { private: true }
  ]) {
    const { service } = serviceFixture(t);
    const fetchMock = t.mock.method(globalThis, 'fetch', async () =>
      Response.json({ code, error: 'Private detail' }, { status: 409 })
    );
    await assert.rejects(
      service.requestSponsorshipInformation(syntheticToken, informationRequest),
      (error) => {
        assert.equal(error.status, 409);
        assert.equal(
          error.code,
          code === 'INFORMATION_REQUEST_ID_CONFLICT' ? code : undefined
        );
        assert.equal(error.message, 'Admin dashboard could not be loaded.');
        return true;
      }
    );
    assert.equal(fetchMock.mock.callCount(), 1);
    fetchMock.mock.restore();
  }
});

const memoryStorage = () => {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key)
  };
};

const serviceFixture = (t, token = syntheticToken) => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const sessionStorage = memoryStorage();
  sessionStorage.setItem(sessionKey, token);
  sessionStorage.setItem(expiryKey, new Date(Date.now() + 60000).toISOString());
  sessionStorage.setItem(selectionKey, 'synthetic-selection');
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      sessionStorage,
      localStorage: memoryStorage(),
      __OPENG7_FUNDING_API_BASE_URL__: baseUrl + '/'
    }
  });
  t.after(() => {
    if (originalWindow) {
      Object.defineProperty(globalThis, 'window', originalWindow);
    } else {
      delete globalThis.window;
    }
  });
  return { service: new FundingAdminService(), sessionStorage };
};

test('connector JSON transport passes the HTTP validator for activation, suspension and receipt lookup', async (t) => {
  const { service } = serviceFixture(t);
  const writes = [];
  let receipt = null;
  const handler = createConnectorControlHttpHandler({
    publicBaseOrigin: new URL(baseUrl).origin,
    ensureAdminAccess: (req) =>
      req.headers.authorization === `Bearer ${syntheticToken}`,
    isOwner: () => true,
    actor: () => 'synthetic-owner',
    readBody: async (req) => {
      let body = '';
      for await (const chunk of req) body += chunk;
      return body;
    },
    writeJson: (_req, res, status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    },
    control: {
      change: async (input) => {
        writes.push(input);
        receipt = {
          requestId: input.requestId,
          enabled: input.enabled,
          version: input.expectedVersion + 1
        };
        return receipt;
      },
      read: async (requestId) => ({
        enabled: receipt.enabled,
        version: receipt.version,
        target: 'synthetic-tenant',
        canChange: true,
        blockers: [],
        receipt: receipt.requestId === requestId ? receipt : null
      })
    }
  });
  const server = createServer((req, res) => void handler(req, res));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(
    () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      })
  );
  const nativeFetch = globalThis.fetch;
  const fetchMock = t.mock.method(globalThis, 'fetch', (url, options) => {
    const target = new URL(url);
    return nativeFetch(
      `http://127.0.0.1:${server.address().port}${target.pathname}${target.search}`,
      {
        ...options,
        // Browsers supply Origin; Node fetch does not.
        headers: { ...options.headers, Origin: target.origin }
      }
    );
  });
  for (const [version, enabled] of [true, false].entries()) {
    const input = {
      requestId: `11111111-1111-4111-8111-11111111111${version}`,
      target: 'synthetic-tenant',
      expectedVersion: version,
      enabled,
      confirmation: enabled
        ? 'ACTIVATE_PREFLIGHT_CONNECTOR'
        : 'SUSPEND_PREFLIGHT_CONNECTOR'
    };
    assert.deepEqual(await service.preflightConnector(input), {
      receipt: { requestId: input.requestId, enabled, version: version + 1 }
    });
    assert.deepEqual(writes[version], input);
  }
  assert.deepEqual(
    (await service.preflightConnector(undefined, receipt.requestId)).receipt,
    receipt
  );
  assert.equal(writes.length, 2);
  assert.equal(fetchMock.mock.callCount(), 3);
});

for (const [method, input] of [
  [
    'preflightRepair',
    { requestId: 'synthetic-request', confirmation: 'PREPARE_REPAIR_DIAGNOSIS' }
  ],
  [
    'preflightRuntime',
    {
      requestId: 'synthetic-request',
      confirmation: 'START_PREFLIGHT',
      environment: 'development',
      target: 'preflight'
    }
  ]
]) {
  test(`${method} declares JSON and preserves refusal without retry`, async (t) => {
    const { service } = serviceFixture(t);
    const fetchMock = t.mock.method(
      globalThis,
      'fetch',
      async (url, options) => {
        const request = new Request(url, options);
        assert.equal(request.headers.get('content-type'), 'application/json');
        assert.deepEqual(await request.json(), input);
        return Response.json({ code: 'OWNER_REQUIRED' }, { status: 403 });
      }
    );
    await assert.rejects(service[method](input), { status: 403 });
    assert.equal(fetchMock.mock.callCount(), 1);
  });
}

test('sponsorship review decodes failure messages and codes once without replaying the approval', async (t) => {
  const command = {
    contributionId: 'synthetic-sponsor',
    expectedVersion: 'synthetic-version',
    reviewStatus: 'approved',
    confirmation: 'synthetic-sponsor'
  };
  const fallback = 'Sponsorship review could not be updated.';
  for (const [label, status, body, message, code] of [
    [
      'legacy media prerequisite',
      409,
      {
        code: 'SPONSORSHIP_PRESENTATION_PHOTO_REQUIRED',
        message: 'Synthetic legacy media prerequisite'
      },
      'Synthetic legacy media prerequisite',
      'SPONSORSHIP_PRESENTATION_PHOTO_REQUIRED'
    ],
    [
      'moderation refusal',
      403,
      {
        code: 'MODERATION_INDEPENDENT_REVIEW_REQUIRED',
        error: 'Synthetic refusal'
      },
      'Synthetic refusal',
      'MODERATION_INDEPENDENT_REVIEW_REQUIRED'
    ],
    [
      'non-string code',
      409,
      { code: 7, message: 'Synthetic conflict' },
      'Synthetic conflict',
      undefined
    ],
    [
      'message priority',
      503,
      { message: 'Synthetic message', error: 'Synthetic error' },
      'Synthetic message',
      undefined
    ],
    ['empty body', 503, null, fallback, undefined],
    ['non-JSON body', 503, '<html>Unavailable</html>', fallback, undefined]
  ]) {
    await t.test(label, async (child) => {
      const { service, sessionStorage } = serviceFixture(child);
      const response =
        typeof body === 'string'
          ? new Response(body, { status })
          : Response.json(body, { status });
      const decode = child.mock.method(response, 'json');
      child.mock.method(response, 'clone', () => {
        throw new Error('Review failures must be decoded once');
      });
      const fetchMock = child.mock.method(
        globalThis,
        'fetch',
        async (url, options) => {
          assert.equal(url, `${baseUrl}/admin/sponsorships/review`);
          assert.equal(options.method, 'POST');
          assert.deepEqual(JSON.parse(options.body), command);
          return response;
        }
      );
      await assert.rejects(
        service.reviewSponsorship(syntheticToken, command),
        (error) => {
          assert.ok(error instanceof AdminDashboardRequestError);
          assert.equal(error.status, status);
          assert.equal(error.message, message);
          assert.equal(error.code, code);
          return true;
        }
      );
      assert.equal(decode.mock.callCount(), 1);
      assert.equal(fetchMock.mock.callCount(), 1);
      assert.equal(sessionStorage.getItem(sessionKey), syntheticToken);
      assert.equal(service.sessionGeneration(), 0);
    });
  }
});

test('website refresh accepts only the exact captured receipt and never retries a POST automatically', async (t) => {
  const command = {
    contributionId: '10000000-0000-4000-8000-000000000401',
    expectedVersion: 'site-v1',
    visible: true,
    confirmed: true,
    refresh: {
      requestId: '10000000-0000-4000-8000-000000000601',
      obligationId: '10000000-0000-4000-8000-000000000501',
      expectedVersion: 2
    }
  };
  for (const [label, body, accepted] of [
    ['exact', { updated: true, refresh: command.refresh }, true],
    ['empty', {}, false],
    ['not-updated', { updated: false, refresh: command.refresh }, false],
    [
      'other-request',
      { updated: true, refresh: { ...command.refresh, requestId: 'another' } },
      false
    ],
    [
      'other-passage',
      {
        updated: true,
        refresh: { ...command.refresh, obligationId: 'another' }
      },
      false
    ],
    [
      'other-version',
      { updated: true, refresh: { ...command.refresh, expectedVersion: 3 } },
      false
    ]
  ])
    await t.test(label, async (child) => {
      const { service } = serviceFixture(child);
      const fetchMock = child.mock.method(
        globalThis,
        'fetch',
        async (_url, options) => {
          assert.equal(options.method, 'POST');
          assert.deepEqual(JSON.parse(options.body), command);
          return Response.json(body);
        }
      );
      const sending = service.setSponsorshipWebsiteVisibility(
        syntheticToken,
        command
      );
      if (accepted) await sending;
      else await assert.rejects(sending, /WEBSITE_REFRESH_RECEIPT_MISMATCH/);
      assert.equal(fetchMock.mock.callCount(), 1);
    });
});

test('expense receipt transport is a private GET with the exact UUID and never submits a mutation', async (t) => {
  const { service } = serviceFixture(t);
  const requestId = 'b7e09b08-bf26-4cdb-a4e7-43e2e75298dd';
  const receipt = {
    requestId,
    found: true,
    expenseId: '42',
    acceptedAt: '2026-10-19T20:50:00.000Z'
  };
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(
      url,
      `${baseUrl}/admin/expenses/create-receipt?requestId=${requestId}`
    );
    assert.equal(options.method, 'GET');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.body, undefined);
    assert.equal(options.headers.Authorization, `Bearer ${syntheticToken}`);
    return Response.json(receipt);
  });
  assert.deepEqual(
    await service.getExpenseCreateReceipt(syntheticToken, requestId),
    receipt
  );
  assert.equal(fetchMock.mock.callCount(), 1);
});

test('expense creation transport retains the UUID-conflict code without replaying a POST', async (t) => {
  const { service } = serviceFixture(t);
  const requestId = 'b7e09b08-bf26-4cdb-a4e7-43e2e75298dd';
  const fetchMock = t.mock.method(
    globalThis,
    'fetch',
    async (_url, options) => {
      assert.equal(options.method, 'POST');
      assert.equal(JSON.parse(options.body).requestId, requestId);
      return Response.json({ code: 'request_conflict' }, { status: 409 });
    }
  );
  await assert.rejects(
    service.createExpense(syntheticToken, { requestId }),
    (error) =>
      error instanceof AdminDashboardRequestError &&
      error.status === 409 &&
      error.code === 'request_conflict'
  );
  assert.equal(fetchMock.mock.callCount(), 1);
});

test('reading an already cleared admin session does not repeatedly invalidate private consumers', (t) => {
  const { service, sessionStorage } = serviceFixture(t);
  const fetchMock = t.mock.method(globalThis, 'fetch', () => {
    throw new Error('Reading an empty session must not issue a request.');
  });
  service.clearAdminSession();
  const generation = service.sessionGeneration();
  for (let read = 0; read < 20; read++) {
    assert.equal(service.getSavedAdminToken(), '');
    assert.equal(service.hasValidAdminSession(), false);
    assert.equal(service.getSelectedSponsorship(), undefined);
  }
  assert.equal(service.sessionGeneration(), generation);
  assert.equal(service.identity(), null);
  assert.equal(sessionStorage.getItem(selectionKey), null);
  assert.equal(fetchMock.mock.callCount(), 0);
});

test('partial, invalid and expired admin sessions purge private state once before empty reads settle', async (t) => {
  for (const kind of ['partial', 'invalid', 'expired']) {
    await t.test(kind, (t) => {
      const { service, sessionStorage } = serviceFixture(t);
      service.identity.set({
        id: 'synthetic-owner',
        sessionId: 'synthetic-session',
        displayName: 'Synthetic owner',
        role: 'owner',
        expiresAt: '2099-01-01T00:00:00Z'
      });
      service.workQueue.set({ synthetic: true });
      if (kind === 'partial') sessionStorage.removeItem(sessionKey);
      if (kind === 'invalid') sessionStorage.setItem(sessionKey, 'invalid');
      if (kind === 'expired')
        sessionStorage.setItem(expiryKey, '2000-01-01T00:00:00Z');
      assert.equal(service.getSavedAdminToken(), '');
      assert.equal(service.sessionGeneration(), 1);
      assert.equal(service.identity(), null);
      assert.equal(service.workQueue(), null);
      assert.equal(sessionStorage.getItem(sessionKey), null);
      assert.equal(sessionStorage.getItem(expiryKey), null);
      assert.equal(sessionStorage.getItem(selectionKey), null);
      for (let read = 0; read < 20; read++)
        assert.equal(service.hasValidAdminSession(), false);
      assert.equal(service.sessionGeneration(), 1);
    });
  }
});

const preparationRequest = {
  contributionId: '10000000-0000-4000-8000-000000001102',
  expectedVersion: 'a'.repeat(64),
  requestId: '10000000-0000-4000-8000-000000001199',
  confirmed: true
};
const preparationRequests = [
  {
    name: 'read',
    path:
      '/admin/sponsorships/preparation?sponsorshipId=' +
      preparationRequest.contributionId,
    invoke: (service) =>
      service.getSponsorshipPreparation(preparationRequest.contributionId)
  },
  {
    name: 'approve',
    path: '/admin/sponsorships/preparation/approve',
    method: 'POST',
    body: preparationRequest,
    invoke: (service) =>
      service.approveSponsorshipPreparation(preparationRequest)
  }
];

test('dossier preparation keeps saved authentication, exact approval input and no-store reads without retrying', async (t) => {
  for (const request of preparationRequests) {
    await t.test(request.name, async (t) => {
      const { service } = serviceFixture(t);
      const receipt = {
        context: 'dossier',
        contributionId: preparationRequest.contributionId
      };
      const fetchMock = t.mock.method(
        globalThis,
        'fetch',
        async (url, options) => {
          assert.equal(url, baseUrl + request.path);
          assert.equal(options.method, request.method);
          assert.equal(options.cache, 'no-store');
          assert.equal(
            options.headers.Authorization,
            `Bearer ${syntheticToken}`
          );
          assert.equal(options.headers.Accept, 'application/json');
          assert.equal(
            options.body,
            request.body === undefined
              ? undefined
              : JSON.stringify(request.body)
          );
          return Response.json(receipt);
        }
      );
      assert.deepEqual(await request.invoke(service), receipt);
      assert.equal(fetchMock.mock.callCount(), 1);
    });
  }
});

test('dossier preparation preserves public runtime failure codes without exposing database details or changing sessions', async (t) => {
  for (const request of preparationRequests) {
    for (const status of [401, 403, 409, 503]) {
      for (const code of [
        'PREPARATION_SCHEMA_INCOMPATIBLE',
        'PREPARATION_DATABASE_ACCESS_DENIED'
      ]) {
        await t.test(`${request.name}: ${status} ${code}`, async (t) => {
          const { service, sessionStorage } = serviceFixture(t);
          const fetchMock = t.mock.method(globalThis, 'fetch', async () =>
            Response.json(
              { code, message: 'Synthetic private database detail' },
              { status }
            )
          );
          await assert.rejects(request.invoke(service), (error) => {
            assert.ok(error instanceof AdminDashboardRequestError);
            assert.equal(error.status, status);
            assert.equal(error.code, code);
            assert.equal(error.message, 'Admin dashboard could not be loaded.');
            return true;
          });
          assert.equal(fetchMock.mock.callCount(), 1);
          assert.equal(service.sessionGeneration(), 0);
          assert.equal(sessionStorage.getItem(sessionKey), syntheticToken);
          assert.equal(
            sessionStorage.getItem(selectionKey),
            'synthetic-selection'
          );
        });
      }
    }
  }
});

test('dossier preparation tolerates malformed runtime errors and propagates network failures without replay', async (t) => {
  for (const request of preparationRequests) {
    for (const [name, response] of [
      ['invalid JSON', () => new Response('not JSON', { status: 503 })],
      ['null body', () => Response.json(null, { status: 503 })],
      [
        'invalid code',
        () => Response.json({ code: { private: true } }, { status: 503 })
      ]
    ]) {
      await t.test(`${request.name}: ${name}`, async (t) => {
        const { service } = serviceFixture(t);
        const fetchMock = t.mock.method(globalThis, 'fetch', async () =>
          response()
        );
        await assert.rejects(request.invoke(service), (error) => {
          assert.ok(error instanceof AdminDashboardRequestError);
          assert.equal(error.status, 503);
          assert.equal(error.code, undefined);
          assert.equal(error.message, 'Admin dashboard could not be loaded.');
          return true;
        });
        assert.equal(fetchMock.mock.callCount(), 1);
      });
    }
    await t.test(`${request.name}: network failure`, async (t) => {
      const { service } = serviceFixture(t);
      const failure = new Error('Synthetic connection failure');
      const fetchMock = t.mock.method(globalThis, 'fetch', async () => {
        throw failure;
      });
      await assert.rejects(
        request.invoke(service),
        (error) => error === failure
      );
      assert.equal(fetchMock.mock.callCount(), 1);
    });
  }
});

test('exact JPEG previews authenticate a delivery version and verify bytes/hash headers before display', async (t) => {
  const { service } = serviceFixture(t),
    bytes = Buffer.from('synthetic prepared JPEG bytes'),
    hash = createHash('sha256').update(bytes).digest('hex');
  let responseHash = hash,
    responseVersion = '7',
    responseType = 'image/jpeg';
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(
      url,
      baseUrl +
        '/admin/publication-automation/image-preview?deliveryId=synthetic-delivery&version=7'
    );
    assert.equal(options.cache, 'no-store');
    assert.equal(options.headers.Accept, 'image/jpeg');
    assert.equal(options.headers.Authorization, `Bearer ${syntheticToken}`);
    return new Response(bytes, {
      headers: {
        'Content-Type': responseType,
        'X-Content-SHA256': responseHash,
        'X-Publication-Delivery-Version': responseVersion
      }
    });
  });
  const image = await service.publicationImagePreview(
    'synthetic-delivery',
    7,
    hash
  );
  assert.equal(image.type, 'image/jpeg');
  assert.deepEqual(Buffer.from(await image.arrayBuffer()), bytes);
  responseHash = 'b'.repeat(64);
  await assert.rejects(
    service.publicationImagePreview('synthetic-delivery', 7, hash),
    /MEDIA_CHANGED/
  );
  responseHash = hash;
  responseVersion = '8';
  await assert.rejects(
    service.publicationImagePreview('synthetic-delivery', 7, hash),
    /MEDIA_CHANGED/
  );
  responseVersion = '7';
  responseType = 'image/webp';
  await assert.rejects(
    service.publicationImagePreview('synthetic-delivery', 7, hash),
    /MEDIA_CHANGED/
  );
});
test('admin image rights and preference review transport retains confirmation version UUID and private evidence', async (t) => {
  const { service } = serviceFixture(t),
    commands = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    commands.push({ url, body: JSON.parse(options.body) });
    assert.equal(options.headers.Authorization, `Bearer ${syntheticToken}`);
    return Response.json({ updated: true });
  });
  const usage = {
    requestId: 'synthetic-request',
    assetId: 'synthetic-asset',
    expectedVersion: 'v1',
    confirmation: 'synthetic-asset',
    usage: {
      state: 'confirmed',
      channels: ['website'],
      targets: ['openg7'],
      transformations: ['technical'],
      credit: null,
      restrictions: null
    },
    evidenceReference: 'Synthetic private permission record'
  };
  const preference = {
    requestId: 'synthetic-review',
    contributionId: 'synthetic-owner',
    expectedRevision: 3,
    state: 'accepted',
    sponsorExplanation: 'This photograph is suitable for preparation.',
    confirmation: 'synthetic-owner'
  };
  await service.updateSponsorMediaUsage(usage);
  await service.decideSponsorMediaPreference(preference);
  assert.deepEqual(commands, [
    { url: baseUrl + '/admin/sponsorships/media/usage', body: usage },
    {
      url: baseUrl + '/admin/sponsorships/media/preference-review',
      body: preference
    }
  ]);
});

const backfillPreview = {
  action: 'preview',
  scope: { from: '2026-01-01', to: '2026-01-02', limit: 1 }
};
const pilotCommand = {
  requestId: 'synthetic-command',
  action: 'publication.edit',
  targetId: 'synthetic-publication',
  version: 'synthetic-version',
  confirmation: 'synthetic-publication',
  payload: { message: 'Synthetic editorial revision' }
};
const families = [
  {
    name: 'activity',
    read: (service) => service.contributionActivity({ after: 'cursor /' }),
    readPath: '/admin/contribution-activity?after=cursor+%2F',
    write: (service) => service.claimContributionToasts(['contribution-1']),
    writePath: '/admin/contribution-activity/present',
    body: { ids: ['contribution-1'] },
    timeout: 10000,
    fallback: 'ACTIVITY_UNAVAILABLE',
    clearsUnauthorizedSession: true
  },
  {
    name: 'pilotage',
    read: (service) => service.pilotage({ page: 2, domain: 'publications' }),
    readPath: '/admin/pilotage?page=2&domain=publications',
    write: (service) =>
      service.acknowledgePilotReceipt('request-1', 'reviewed'),
    writePath: '/admin/pilotage/receipt',
    body: {
      requestId: 'request-1',
      confirmation: 'request-1',
      reason: 'reviewed'
    },
    timeout: 15000,
    fallback: 'PILOTAGE_UNAVAILABLE',
    pilotageError: true,
    clearsUnauthorizedSession: true
  },
  {
    name: 'editorial programme',
    read: (service) => service.pilotageProgramme(),
    readPath: '/admin/pilotage/programme',
    write: (service) => service.proposeProgramme('openg7:facebook', 3, false),
    writePath: '/admin/pilotage/programme',
    body: { feedId: 'openg7:facebook', cadence: 3, includeApproved: false },
    timeout: 15000,
    fallback: 'PILOTAGE_UNAVAILABLE',
    pilotageError: true,
    clearsUnauthorizedSession: true
  },
  {
    name: 'editorial variant and receipt',
    read: (service) => service.pilotageReceipt('receipt /'),
    readPath: '/admin/pilotage/receipt?id=receipt%20%2F',
    write: (service) => service.editorialVariant('delivery /', 2, 'Shorten'),
    writePath: '/admin/pilotage/variant',
    body: { id: 'delivery /', version: 2, instruction: 'Shorten' },
    timeout: 15000,
    fallback: 'PILOTAGE_UNAVAILABLE',
    pilotageError: true,
    clearsUnauthorizedSession: true
  },
  {
    name: 'pilotage command',
    read: (service) => service.pilotage({ id: 'decision /', page: undefined }),
    readPath: '/admin/pilotage?id=decision+%2F',
    write: (service) => service.pilotageCommand(pilotCommand),
    writePath: '/admin/pilotage/command',
    body: pilotCommand,
    timeout: 15000,
    fallback: 'PILOTAGE_UNAVAILABLE',
    pilotageError: true,
    clearsUnauthorizedSession: true
  },
  {
    name: 'backfill',
    read: (service) => service.stripeBackfill(undefined, 'run /'),
    readPath: '/admin/stripe-backfill?id=run+%2F',
    write: (service) => service.stripeBackfill(backfillPreview),
    writePath: '/admin/stripe-backfill',
    body: backfillPreview,
    timeout: 90000,
    fallback: 'BACKFILL_UNAVAILABLE',
    clearsUnauthorizedSession: true
  },
  {
    name: 'automation',
    read: (service) =>
      service.publicationAutomation(undefined, {
        sponsorshipId: 'sponsor /',
        deliveryId: 'delivery /',
        queueOffset: 200
      }),
    readPath:
      '/admin/publication-automation?sponsorshipId=sponsor+%2F&deliveryId=delivery+%2F&queueOffset=200',
    write: (service) =>
      service.publicationAutomation(
        { action: 'check', feedId: 'openg7:facebook' },
        { sponsorshipId: 'ignored-on-command', queueOffset: 200 }
      ),
    writePath: '/admin/publication-automation',
    body: { action: 'check', feedId: 'openg7:facebook' },
    timeout: undefined,
    fallback: 'AUTOMATION_UNAVAILABLE',
    clearsUnauthorizedSession: false
  }
];

test('structured moderation transports exact content scope, version evidence and separate media metadata', async (t) => {
  const { service } = serviceFixture(t);
  const subject = { type: 'media', id: 'synthetic-media /' };
  const decision = {
    requestId: 'synthetic-request',
    policyVersion: '1.0',
    contentVersion: 9,
    contentFingerprint: 'a'.repeat(64),
    level: 'N3',
    primaryReason: 'DEHUMANIZATION',
    internalReason: 'Synthetic private rationale',
    sponsorExplanation: 'Synthetic external explanation',
    confirmation: subject.id
  };
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push({ url, options });
    return Response.json(
      url.includes('content?')
        ? { subject, contentVersion: 9, fingerprint: 'a'.repeat(64) }
        : { decision: { id: 'synthetic-decision' } }
    );
  });
  await service.moderationContent(subject);
  await service.moderationDecision(subject, decision);
  await service.moderationIndependentReview(
    'synthetic-decision',
    'synthetic-second-review'
  );
  const metadata = {
    assetId: subject.id,
    expectedVersion: 'media-v2',
    confirmation: subject.id,
    altText: 'Exact new alternate text'
  };
  await service.updateSponsorMediaMetadata(syntheticToken, metadata);
  assert.equal(
    requests[0].url,
    `${baseUrl}/admin/moderation/content?subjectType=media&subjectId=synthetic-media+%2F`
  );
  assert.equal(requests[0].options.cache, 'no-store');
  assert.deepEqual(JSON.parse(requests[1].options.body), { subject, decision });
  assert.deepEqual(JSON.parse(requests[2].options.body), {
    decisionId: 'synthetic-decision',
    requestId: 'synthetic-second-review',
    confirmation: 'synthetic-decision'
  });
  assert.equal(requests[3].url, `${baseUrl}/admin/sponsorships/media/metadata`);
  assert.deepEqual(JSON.parse(requests[3].options.body), metadata);
  await service.moderationReconsiderations(subject);
  await service.resolveModerationReconsideration(
    'synthetic-appeal',
    subject,
    decision
  );
  await service.assignModeration(subject, 'admin:synthetic-reviewer', null);
  assert.equal(
    requests[4].url,
    `${baseUrl}/admin/moderation/reconsiderations?subjectType=media&subjectId=synthetic-media+%2F`
  );
  assert.equal(requests[4].options.cache, 'no-store');
  assert.deepEqual(JSON.parse(requests[5].options.body), {
    appealId: 'synthetic-appeal',
    subject,
    decision
  });
  assert.deepEqual(JSON.parse(requests[6].options.body), {
    subject,
    assignedTo: 'admin:synthetic-reviewer',
    expectedAssignedTo: null,
    confirmation: subject.id
  });
});

test('admin JSON requests preserve GET/POST, query, payload, authentication and timeout policies', async (t) => {
  for (const family of families) {
    for (const token of [syntheticToken, cookieMarker]) {
      await t.test(
        `${family.name}: ${token === cookieMarker ? 'cookie' : 'bearer'}`,
        async (t) => {
          const { service } = serviceFixture(t, token);
          const timeouts = [];
          const signals = [];
          t.mock.method(AbortSignal, 'timeout', (delay) => {
            const signal = new AbortController().signal;
            timeouts.push(delay);
            signals.push(signal);
            return signal;
          });
          const payload = { synthetic: true };
          const requests = [];
          t.mock.method(globalThis, 'fetch', async (url, options) => {
            requests.push({ url, options });
            return Response.json(payload);
          });

          assert.deepEqual(await family.read(service), payload);
          assert.deepEqual(await family.write(service), payload);
          assert.equal(requests.length, 2);
          for (const [index, request] of requests.entries()) {
            assert.equal(
              request.url,
              baseUrl + (index === 0 ? family.readPath : family.writePath)
            );
            assert.equal(request.options.method, index === 0 ? 'GET' : 'POST');
            assert.equal(request.options.cache, 'no-store');
            assert.equal(request.options.credentials, undefined);
            assert.deepEqual(request.options.headers, {
              Accept: 'application/json',
              ...(token === cookieMarker
                ? {}
                : { Authorization: `Bearer ${syntheticToken}` }),
              'Content-Type': 'application/json'
            });
            assert.equal(
              request.options.body,
              index === 0 ? undefined : JSON.stringify(family.body)
            );
            assert.equal(request.options.signal, signals[index]);
          }
          assert.deepEqual(
            timeouts,
            family.timeout === undefined ? [] : [family.timeout, family.timeout]
          );
        }
      );
    }
  }
});

test('admin JSON failures keep endpoint-specific errors and session invalidation', async (t) => {
  for (const family of families) {
    for (const status of [401, 403, 409, 503]) {
      await t.test(`${family.name}: ${status}`, async (t) => {
        const { service, sessionStorage } = serviceFixture(t);
        const fetchMock = t.mock.method(globalThis, 'fetch', async () =>
          Response.json({ code: 'SYNTHETIC_FAILURE' }, { status })
        );
        await assert.rejects(family.read(service), (error) => {
          assert.equal(
            error.message,
            family.name === 'activity'
              ? family.fallback
              : family.pilotageError && status === 401
                ? 'SESSION_EXPIRED'
                : family.pilotageError && status === 403
                  ? 'READ_ONLY'
                  : 'SYNTHETIC_FAILURE'
          );
          assert.equal(error.status, status);
          assert.equal(
            error instanceof AdminDashboardRequestError,
            ['activity', 'backfill', 'automation'].includes(family.name)
          );
          return true;
        });
        const cleared = status === 401 && family.clearsUnauthorizedSession;
        assert.equal(
          sessionStorage.getItem(sessionKey),
          cleared ? null : syntheticToken
        );
        assert.equal(
          sessionStorage.getItem(selectionKey),
          cleared ? null : 'synthetic-selection'
        );
        assert.equal(service.sessionGeneration(), cleared ? 1 : 0);
        assert.equal(fetchMock.mock.callCount(), 1);
      });
    }
  }
});

test('malformed error responses keep the existing fallback without replaying requests', async (t) => {
  for (const family of families) {
    await t.test(family.name, async (t) => {
      const { service } = serviceFixture(t);
      const fetchMock = t.mock.method(
        globalThis,
        'fetch',
        async () => new Response('not JSON', { status: 503 })
      );
      await assert.rejects(family.write(service), { message: family.fallback });
      assert.equal(fetchMock.mock.callCount(), 1);
      assert.equal(service.sessionGeneration(), 0);
    });
  }
});

test('missing or expired sessions send no bearer token and never exchange a root token', async (t) => {
  for (const family of families) {
    for (const expired of [false, true]) {
      await t.test(
        `${family.name}: ${expired ? 'expired' : 'absent'}`,
        async (t) => {
          const { service, sessionStorage } = serviceFixture(t);
          if (expired) {
            sessionStorage.setItem(expiryKey, '2000-01-01T00:00:00.000Z');
          } else {
            sessionStorage.removeItem(sessionKey);
          }
          const requests = [];
          t.mock.method(globalThis, 'fetch', async (url, options) => {
            requests.push({ url, options });
            return Response.json({ code: 'UNAUTHORIZED' }, { status: 401 });
          });
          await assert.rejects(family.read(service));
          assert.equal(requests.length, 1);
          assert.equal(requests[0].url, baseUrl + family.readPath);
          assert.equal(requests[0].options.headers.Authorization, undefined);
          assert.equal(sessionStorage.getItem(sessionKey), null);
          assert.equal(sessionStorage.getItem(selectionKey), null);
        }
      );
    }
  }
});

test('admin request timeout propagates once without retrying or clearing a valid session', async (t) => {
  for (const family of families.filter((item) => item.timeout !== undefined)) {
    await t.test(family.name, async (t) => {
      const { service, sessionStorage } = serviceFixture(t);
      const timeout = new DOMException('Synthetic timeout', 'TimeoutError');
      t.mock.method(AbortSignal, 'timeout', (delay) => {
        assert.equal(delay, family.timeout);
        const controller = new AbortController();
        queueMicrotask(() => controller.abort(timeout));
        return controller.signal;
      });
      const fetchMock = t.mock.method(
        globalThis,
        'fetch',
        async (_url, options) => {
          options.signal.throwIfAborted();
          return new Promise((_resolve, reject) => {
            options.signal.addEventListener(
              'abort',
              () => reject(options.signal.reason),
              { once: true }
            );
          });
        }
      );
      await assert.rejects(family.write(service), (error) => error === timeout);
      assert.equal(fetchMock.mock.callCount(), 1);
      assert.equal(sessionStorage.getItem(sessionKey), syntheticToken);
      assert.equal(service.sessionGeneration(), 0);
    });
  }
});

const informationRequest = {
  requestId: '10000000-0000-4000-8000-000000000901',
  contributionId: 'synthetic-contribution',
  contextVersion: 'synthetic-version',
  recipient: 'sponsor@example.test',
  subject: 'Synthetic information request',
  body: 'Synthetic message',
  confirmed: true
};
const accessRequest = {
  contributionId: 'synthetic-contribution',
  recipient: 'sponsor@example.test',
  requestId: 'synthetic-request',
  confirmed: true,
  locale: 'fr-CA'
};
const queryRequest = {
  sponsorshipId: 'synthetic-contribution',
  message: 'Synthetic question'
};
const prepareRequest = {
  language: 'fr-CA',
  type: 'admin_note',
  reference: 'synthetic-contribution'
};
const interventionRequest = {
  contributionId: 'synthetic-contribution',
  requestId: 'synthetic-request',
  kind: 'internal',
  note: 'Synthetic note',
  nextReviewOn: null
};
const detailsRequest = {
  contributionId: 'synthetic-contribution',
  companyName: 'Synthetic sponsor',
  publicName: 'Synthetic sponsor',
  contactName: 'Synthetic contact',
  contactEmail: 'sponsor@example.test',
  websiteUrl: 'https://sponsor.example.test',
  expectedVersion: 'synthetic-version',
  requestId: 'synthetic-request',
  reason: 'correction',
  confirmed: true
};
const explicitJsonRequests = [
  {
    name: 'assistant summary',
    invoke: (service, token) => service.getAssistantSummary(token),
    path: '/admin/assistant/summary',
    method: 'GET',
    summaryError: true
  },
  {
    name: 'assistant context',
    invoke: (service, token) => service.getAssistantContext(token, 'sponsor /'),
    path: '/admin/assistant/context?sponsorshipId=sponsor+%2F',
    cache: 'no-store'
  },
  {
    name: 'information request',
    invoke: (service, token) =>
      service.requestSponsorshipInformation(token, informationRequest),
    path: '/admin/sponsorships/request-information',
    method: 'POST',
    cache: 'no-store',
    body: informationRequest
  },
  {
    name: 'information request receipt',
    invoke: (service, token) =>
      service.getInformationRequestReceipt(token, {
        requestId: 'request /',
        contributionId: 'sponsor /'
      }),
    path: '/admin/sponsorships/information-request-receipt?requestId=request+%2F&contributionId=sponsor+%2F',
    cache: 'no-store'
  },
  {
    name: 'access recipient',
    invoke: (service, token) =>
      service.getSponsorshipAccessRecipient(token, 'sponsor /'),
    path: '/admin/sponsorships/followup-access?contributionId=sponsor+%2F',
    cache: 'no-store'
  },
  {
    name: 'access resend',
    invoke: (service, token) =>
      service.resendSponsorshipAccess(token, accessRequest),
    path: '/admin/sponsorships/followup-access',
    method: 'POST',
    body: accessRequest
  },
  {
    name: 'assistant query',
    invoke: (service, token) => service.queryAssistant(token, queryRequest),
    path: '/admin/assistant/query',
    method: 'POST',
    body: queryRequest
  },
  {
    name: 'assistant draft',
    invoke: (service, token) =>
      service.prepareAssistantDraft(token, prepareRequest),
    path: '/admin/assistant/prepare',
    method: 'POST',
    body: prepareRequest
  },
  {
    name: 'dossier progress',
    invoke: (service, token) =>
      service.getSponsorshipProgress(token, 'sponsor /'),
    path: '/admin/sponsorships/progress?sponsorshipId=sponsor+%2F',
    cache: 'no-store'
  },
  {
    name: 'intervention history',
    invoke: (service, token) =>
      service.getSponsorshipInterventions(token, 'sponsor /', 'cursor /'),
    path: '/admin/sponsorships/interventions?sponsorshipId=sponsor+%2F&before=cursor+%2F',
    cache: 'no-store'
  },
  {
    name: 'record intervention',
    invoke: (service, token) =>
      service.recordSponsorshipIntervention(token, interventionRequest),
    path: '/admin/sponsorships/interventions',
    method: 'POST',
    body: interventionRequest
  },
  {
    name: 'dashboard',
    invoke: (service, token) => service.getDashboard(token),
    path: '/admin/dashboard?view=overview',
    method: 'GET'
  },
  ...['metrics', 'activity', 'systems'].map((block) => ({
    name: `cockpit ${block}`,
    invoke: (service, token) => service.getCockpit(block, token),
    path: `/admin/cockpit/${block}`
  })),
  {
    name: 'qualified sponsorship obligations',
    invoke: (service, token) => service.getCockpit('obligations', token),
    path: '/admin/cockpit/obligations',
    cache: 'no-store'
  },
  {
    name: 'platform journey observations',
    invoke: (service, token) => service.getCockpit('journeys', token),
    path: '/admin/cockpit/journeys',
    cache: 'no-store'
  },
  {
    name: 'work queue',
    invoke: (service, token) =>
      service.getWorkQueue(token, { pageSize: 1, itemId: 'sponsor /' }),
    path: '/admin/attention?pageSize=1&itemId=sponsor+%2F',
    method: 'GET',
    cache: 'no-store',
    expiresSession: true
  },
  {
    name: 'Stripe event',
    invoke: (service, token) => service.getStripeEvent(token, 'event /'),
    path: '/admin/stripe-event?eventId=event+%2F',
    cache: 'no-store'
  },
  {
    name: 'dossier details',
    invoke: (service, token) =>
      service.updateSponsorshipDetails(token, detailsRequest),
    path: '/admin/sponsorships/details',
    method: 'POST',
    body: detailsRequest
  }
];
const explicitToken = 'openg7-admin-session.explicit-synthetic';
const summaryFallback = 'Admin assistant summary could not be loaded.';

test('admin JSON endpoints preserve explicit bearer/cookie authentication and each transport policy', async (t) => {
  for (const request of explicitJsonRequests) {
    for (const token of [explicitToken, cookieMarker]) {
      await t.test(
        `${request.name}: ${token === cookieMarker ? 'cookie' : 'explicit bearer'}`,
        async (t) => {
          const { service } = serviceFixture(t);
          t.mock.method(AbortSignal, 'timeout', () =>
            assert.fail('this endpoint has no client timeout')
          );
          const payload = { synthetic: true };
          const fetchMock = t.mock.method(
            globalThis,
            'fetch',
            async (url, options) => {
              assert.equal(url, baseUrl + request.path);
              assert.equal(options.method, request.method);
              assert.equal(options.cache, request.cache);
              assert.equal(options.signal, undefined);
              assert.equal(options.credentials, undefined);
              assert.deepEqual(options.headers, {
                Accept: 'application/json',
                ...(token === cookieMarker
                  ? {}
                  : { Authorization: `Bearer ${explicitToken}` }),
                ...(request.body ? { 'Content-Type': 'application/json' } : {})
              });
              assert.equal(
                options.body,
                request.body ? JSON.stringify(request.body) : undefined
              );
              return Response.json(payload);
            }
          );
          assert.deepEqual(await request.invoke(service, token), payload);
          assert.equal(fetchMock.mock.callCount(), 1);
        }
      );
    }
  }
});

test('admin JSON failures keep their error types and endpoint session policies', async (t) => {
  for (const request of explicitJsonRequests) {
    for (const status of [401, 403, 409, 503]) {
      await t.test(`${request.name}: ${status}`, async (t) => {
        const { service, sessionStorage } = serviceFixture(t);
        const fetchMock = t.mock.method(globalThis, 'fetch', async () =>
          Response.json(
            {
              message: 'Synthetic server message',
              error: 'Secondary message',
              code: 'IGNORED_CODE'
            },
            { status }
          )
        );
        await assert.rejects(
          request.invoke(service, explicitToken),
          (error) => {
            assert.equal(
              error instanceof AdminDashboardRequestError,
              !request.summaryError
            );
            assert.equal(
              error.status,
              request.summaryError ? undefined : status
            );
            assert.equal(
              error.message,
              request.summaryError
                ? 'Synthetic server message'
                : 'Admin dashboard could not be loaded.'
            );
            assert.equal(error.code, undefined);
            return true;
          }
        );
        const expired = request.expiresSession && status === 401;
        assert.equal(
          sessionStorage.getItem(sessionKey),
          expired ? null : explicitToken
        );
        assert.equal(
          sessionStorage.getItem(selectionKey),
          expired ? null : 'synthetic-selection'
        );
        assert.equal(service.sessionGeneration(), expired ? 1 : 0);
        assert.equal(fetchMock.mock.callCount(), 1);
      });
    }
  }
});

test('standard admin status errors preserve malformed error bodies without decoding them', async (t) => {
  for (const request of explicitJsonRequests.filter(
    (request) => !request.summaryError
  )) {
    await t.test(request.name, async (t) => {
      const { service, sessionStorage } = serviceFixture(t);
      const response = new Response('not JSON', { status: 503 });
      const jsonMock = t.mock.method(response, 'json', () =>
        assert.fail('standard status errors do not read response bodies')
      );
      const fetchMock = t.mock.method(
        globalThis,
        'fetch',
        async () => response
      );
      await assert.rejects(request.invoke(service, explicitToken), {
        name: 'AdminDashboardRequestError',
        status: 503,
        message: 'Admin dashboard could not be loaded.'
      });
      assert.equal(jsonMock.mock.callCount(), 0);
      assert.equal(fetchMock.mock.callCount(), 1);
      assert.equal(sessionStorage.getItem(sessionKey), explicitToken);
      assert.equal(service.sessionGeneration(), 0);
    });
  }
});

test('financial read errors preserve each endpoint message and currency-code policy', async (t) => {
  const currencyCode = 'ADMIN_FINANCIAL_CURRENCY_CONFLICT';
  for (const [name, fallback, acceptsAnyCode] of [
    ['getDashboard', 'Admin dashboard could not be loaded.'],
    ['getContributions', 'Admin contributions could not be loaded.'],
    ['getExpenses', 'Admin expenses could not be loaded.'],
    ['getTransparency', 'Admin transparency could not be loaded.'],
    ['getSponsorshipInvoices', 'Synthetic server message', true]
  ]) {
    for (const code of [currencyCode, 'SYNTHETIC_CODE']) {
      await t.test(`${name}: ${code}`, async (t) => {
        const { service, sessionStorage } = serviceFixture(t);
        const fetchMock = t.mock.method(globalThis, 'fetch', async () =>
          Response.json(
            {
              code,
              message: 'Synthetic server message',
              error: 'Secondary server message'
            },
            { status: 409 }
          )
        );
        const expectedCode =
          acceptsAnyCode || code === currencyCode ? code : undefined;
        await assert.rejects(service[name](explicitToken), (error) => {
          assert.ok(error instanceof AdminDashboardRequestError);
          assert.equal(error.status, 409);
          assert.equal(error.message, fallback);
          assert.equal(error.code, expectedCode);
          return true;
        });
        assert.equal(fetchMock.mock.callCount(), 1);
        assert.equal(sessionStorage.getItem(sessionKey), explicitToken);
        assert.equal(service.sessionGeneration(), 0);
      });
    }
  }
});

test('invoice errors discard non-string codes and retain messages or the fallback for invalid bodies', async (t) => {
  for (const [name, response, expected] of [
    [
      'numeric code',
      () =>
        Response.json(
          { code: 409, message: 'Synthetic message' },
          { status: 503 }
        ),
      'Synthetic message'
    ],
    [
      'object code',
      () =>
        Response.json(
          { code: { private: true }, error: 'Synthetic error' },
          { status: 503 }
        ),
      'Synthetic error'
    ],
    ['null body', () => Response.json(null, { status: 503 })],
    ['malformed JSON', () => new Response('not JSON', { status: 503 })]
  ]) {
    await t.test(name, async (t) => {
      const { service } = serviceFixture(t);
      t.mock.method(globalThis, 'fetch', async () => response());
      await assert.rejects(
        service.getSponsorshipInvoices(explicitToken),
        (error) => {
          assert.ok(error instanceof AdminDashboardRequestError);
          assert.equal(error.status, 503);
          assert.equal(error.code, undefined);
          assert.equal(
            error.message,
            expected ?? 'Admin sponsorship invoices could not be loaded.'
          );
          return true;
        }
      );
    });
  }
});

test('assistant summary retains error/message priority and malformed-response fallback', async (t) => {
  for (const [name, response, expected] of [
    [
      'error string',
      () =>
        Response.json(
          { message: 1, error: 'Synthetic error' },
          { status: 503 }
        ),
      'Synthetic error'
    ],
    [
      'unknown fields',
      () => Response.json({ code: 'IGNORED_CODE' }, { status: 503 }),
      summaryFallback
    ],
    [
      'malformed JSON',
      () => new Response('not JSON', { status: 503 }),
      summaryFallback
    ]
  ]) {
    await t.test(name, async (t) => {
      const { service } = serviceFixture(t);
      t.mock.method(globalThis, 'fetch', async () => response());
      await assert.rejects(service.getAssistantSummary(explicitToken), {
        message: expected
      });
    });
  }
});

test('admin JSON endpoints propagate malformed success JSON and network errors without retry', async (t) => {
  for (const request of explicitJsonRequests) {
    for (const networkFailure of [false, true]) {
      await t.test(
        `${request.name}: ${networkFailure ? 'network failure' : 'malformed success'}`,
        async (t) => {
          const { service } = serviceFixture(t);
          const failure = new TypeError('Synthetic network failure');
          const fetchMock = t.mock.method(globalThis, 'fetch', async () => {
            if (networkFailure) throw failure;
            return new Response('not JSON', { status: 200 });
          });
          await assert.rejects(
            request.invoke(service, explicitToken),
            (error) =>
              networkFailure ? error === failure : error instanceof SyntaxError
          );
          assert.equal(fetchMock.mock.callCount(), 1);
          assert.equal(service.sessionGeneration(), 0);
        }
      );
    }
  }
});

test('explicit empty authentication neither falls back to a saved token nor creates another session', async (t) => {
  for (const request of explicitJsonRequests) {
    await t.test(request.name, async (t) => {
      const { service, sessionStorage } = serviceFixture(t);
      const fetchMock = t.mock.method(
        globalThis,
        'fetch',
        async (url, options) => {
          assert.equal(url, baseUrl + request.path);
          assert.equal(options.headers.Authorization, undefined);
          return Response.json(
            { message: 'Synthetic unauthorized' },
            { status: 401 }
          );
        }
      );
      await assert.rejects(request.invoke(service, ''));
      assert.equal(fetchMock.mock.callCount(), 1);
      assert.equal(sessionStorage.getItem(sessionKey), syntheticToken);
      assert.equal(service.sessionGeneration(), 0);
    });
  }
});

test('admin JSON transport remains usable during SSR without browser storage', async (t) => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  delete globalThis.window;
  t.after(() => {
    if (originalWindow)
      Object.defineProperty(globalThis, 'window', originalWindow);
  });
  const service = new FundingAdminService();
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.ok(url.startsWith('/api/admin/'));
    assert.equal(options.headers.Authorization, `Bearer ${explicitToken}`);
    return Response.json({ synthetic: true });
  });
  for (const request of explicitJsonRequests) {
    assert.deepEqual(await request.invoke(service, explicitToken), {
      synthetic: true
    });
  }
  assert.equal(fetchMock.mock.callCount(), explicitJsonRequests.length);
});

const syntheticIdentity = {
  id: 'synthetic-account',
  sessionId: 'synthetic-session',
  displayName: 'Synthetic owner',
  role: 'owner',
  expiresAt: new Date(Date.now() + 60000).toISOString()
};
const syntheticQueue = { available: true, items: [] };

test('token sign-in preserves its exchange and clears private data only after a successful save', async (t) => {
  for (const success of [true, false]) {
    await t.test(
      success ? 'successful exchange' : 'refused exchange',
      async (t) => {
        const { service, sessionStorage } = serviceFixture(t);
        service.identity.set(syntheticIdentity);
        service.workQueue.set(syntheticQueue);
        const session = {
          sessionToken: explicitToken,
          expiresAt: syntheticIdentity.expiresAt,
          ttlSeconds: 60
        };
        const fetchMock = t.mock.method(
          globalThis,
          'fetch',
          async (url, options) => {
            assert.equal(url, baseUrl + '/admin/session');
            assert.deepEqual(options, {
              method: 'POST',
              headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({ token: ' synthetic-root-token ' })
            });
            return Response.json(session, { status: success ? 200 : 503 });
          }
        );

        if (success) {
          assert.deepEqual(
            await service.signIn(' synthetic-root-token '),
            session
          );
          assert.equal(sessionStorage.getItem(sessionKey), explicitToken);
          assert.equal(sessionStorage.getItem(expiryKey), session.expiresAt);
          assert.equal(sessionStorage.getItem(selectionKey), null);
          assert.equal(service.workQueue(), null);
        } else {
          await assert.rejects(service.signIn(' synthetic-root-token '), {
            message: 'Admin session could not be created.'
          });
          assert.equal(sessionStorage.getItem(sessionKey), syntheticToken);
          assert.equal(
            sessionStorage.getItem(selectionKey),
            'synthetic-selection'
          );
          assert.equal(service.workQueue(), syntheticQueue);
        }
        assert.equal(service.identity(), null);
        assert.equal(service.sessionGeneration(), success ? 1 : 0);
        assert.equal(fetchMock.mock.callCount(), 1);
      }
    );
  }
});

test('a replacement token session distinguishes a pending old read and survives its late refusal', async (t) => {
  const { service, sessionStorage } = serviceFixture(t);
  const started = Promise.withResolvers();
  const oldResponse = Promise.withResolvers();
  const originalGeneration = service.sessionGeneration();
  const originalIdentity = service.identity();
  const session = {
    sessionToken: explicitToken,
    expiresAt: new Date(Date.now() + 120000).toISOString(),
    ttlSeconds: 120
  };
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url === baseUrl + '/admin/session') return Response.json(session);
    if (url === baseUrl + '/admin/payment-journey?contributionId=old-payment') {
      assert.equal(options.headers.Authorization, `Bearer ${syntheticToken}`);
      started.resolve();
      return oldResponse.promise;
    }
    assert.equal(
      url,
      baseUrl + '/admin/payment-journey?contributionId=new-payment'
    );
    assert.equal(options.headers.Authorization, `Bearer ${explicitToken}`);
    return Response.json({ status: 'not_found' });
  });

  const pending = service.getPaymentJourney('old-payment');
  await started.promise;
  assert.deepEqual(await service.signIn('synthetic-root-token'), session);
  assert.equal(originalIdentity, null);
  assert.equal(service.identity(), null);
  assert.equal(service.sessionGeneration(), originalGeneration + 1);
  assert.equal(sessionStorage.getItem(sessionKey), explicitToken);
  assert.equal(sessionStorage.getItem(expiryKey), session.expiresAt);
  assert.equal(sessionStorage.getItem(selectionKey), null);

  oldResponse.resolve(Response.json({}, { status: 401 }));
  await assert.rejects(pending, (error) => {
    assert.ok(error instanceof AdminDashboardRequestError);
    assert.equal(error.status, 401);
    return true;
  });
  assert.equal(service.sessionGeneration(), originalGeneration + 1);
  assert.equal(sessionStorage.getItem(sessionKey), explicitToken);
  assert.deepEqual(await service.getPaymentJourney('new-payment'), {
    status: 'not_found'
  });
  assert.equal(service.sessionGeneration(), originalGeneration + 1);
  assert.equal(fetchMock.mock.callCount(), 3);
});

test('saving an unchanged token session or refusing its replacement does not announce a new session', async (t) => {
  const { service, sessionStorage } = serviceFixture(t);
  const session = {
    sessionToken: syntheticToken,
    expiresAt: sessionStorage.getItem(expiryKey),
    ttlSeconds: 60
  };
  let refused = false;
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json(session, { status: refused ? 401 : 200 })
  );
  await service.signIn('synthetic-root-token');
  assert.equal(service.sessionGeneration(), 0);
  sessionStorage.setItem(selectionKey, 'new-selection');
  refused = true;
  await assert.rejects(service.signIn('synthetic-root-token'), {
    message: 'Admin session could not be created.'
  });
  assert.equal(service.sessionGeneration(), 0);
  assert.equal(sessionStorage.getItem(sessionKey), syntheticToken);
  assert.equal(sessionStorage.getItem(expiryKey), session.expiresAt);
  assert.equal(sessionStorage.getItem(selectionKey), 'new-selection');
});

test('root-token requests reuse a valid saved session and exchange expired sessions once', async (t) => {
  for (const expired of [false, true]) {
    await t.test(expired ? 'expired session' : 'valid session', async (t) => {
      const { service, sessionStorage } = serviceFixture(t);
      if (expired)
        sessionStorage.setItem(expiryKey, '2000-01-01T00:00:00.000Z');
      window.sessionStorage.setItem(
        'openg7-admin-token',
        'synthetic-legacy-token'
      );
      window.localStorage.setItem(
        'openg7-admin-token',
        'synthetic-legacy-token'
      );
      const paths = [];
      t.mock.method(globalThis, 'fetch', async (url, options) => {
        paths.push(url.slice(baseUrl.length));
        if (url.endsWith('/admin/session')) {
          assert.equal(
            options.body,
            JSON.stringify({ token: 'synthetic-root-token' })
          );
          assert.equal(options.headers.Authorization, undefined);
          return Response.json({
            sessionToken: explicitToken,
            expiresAt: syntheticIdentity.expiresAt,
            ttlSeconds: 60
          });
        }
        assert.equal(url, baseUrl + '/admin/dashboard?view=overview');
        assert.equal(
          options.headers.Authorization,
          `Bearer ${expired ? explicitToken : syntheticToken}`
        );
        return Response.json({ synthetic: true });
      });

      await service.getDashboard(' synthetic-root-token ');
      await service.getDashboard(' synthetic-root-token ');
      assert.deepEqual(paths, [
        ...(expired ? ['/admin/session'] : []),
        '/admin/dashboard?view=overview',
        '/admin/dashboard?view=overview'
      ]);
      assert.equal(service.sessionGeneration(), expired ? 2 : 0);
      assert.equal(window.sessionStorage.getItem('openg7-admin-token'), null);
      assert.equal(window.localStorage.getItem('openg7-admin-token'), null);
    });
  }
});

test('cookie restoration and sign-out preserve their authentication and failure policies', async (t) => {
  const { service, sessionStorage } = serviceFixture(t, cookieMarker);
  service.workQueue.set(syntheticQueue);
  let refuseLogout = true;
  const paths = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    paths.push(url.slice(baseUrl.length));
    if (url.endsWith('/admin/auth/current')) {
      assert.deepEqual(options, { cache: 'no-store' });
      return Response.json(syntheticIdentity);
    }
    assert.equal(url, baseUrl + '/admin/auth/logout');
    assert.deepEqual(options, { method: 'POST' });
    return new Response(null, { status: refuseLogout ? 503 : 204 });
  });

  assert.equal(await service.restoreSession(), true);
  assert.deepEqual(service.identity(), syntheticIdentity);
  assert.equal(sessionStorage.getItem(expiryKey), syntheticIdentity.expiresAt);
  await assert.rejects(service.signOut(), { message: 'Sign-out unavailable.' });
  assert.deepEqual(service.identity(), syntheticIdentity);
  assert.equal(sessionStorage.getItem(sessionKey), cookieMarker);
  assert.equal(service.workQueue(), syntheticQueue);
  assert.equal(service.sessionGeneration(), 0);

  refuseLogout = false;
  await service.signOut();
  assert.deepEqual(paths, [
    '/admin/auth/current',
    '/admin/auth/logout',
    '/admin/auth/logout'
  ]);
  assert.equal(service.identity(), null);
  assert.equal(service.workQueue(), null);
  assert.equal(sessionStorage.getItem(sessionKey), null);
  assert.equal(sessionStorage.getItem(selectionKey), null);
  assert.equal(service.sessionGeneration(), 1);
});

test('session restoration skips bearer requests and clears private state on cookie failures', async (t) => {
  for (const failure of [null, 'refused', 'network', 'malformed']) {
    await t.test(failure ?? 'saved bearer', async (t) => {
      const { service, sessionStorage } = serviceFixture(
        t,
        failure ? cookieMarker : syntheticToken
      );
      service.identity.set(syntheticIdentity);
      service.workQueue.set(syntheticQueue);
      const fetchMock = t.mock.method(globalThis, 'fetch', async () => {
        if (failure === 'network')
          throw new TypeError('Synthetic network failure');
        if (failure === 'malformed') return new Response('not JSON');
        return new Response(null, { status: 503 });
      });
      assert.equal(await service.restoreSession(), !failure);
      assert.equal(fetchMock.mock.callCount(), failure ? 1 : 0);
      assert.equal(service.sessionGeneration(), failure ? 1 : 0);
      assert.equal(service.identity(), failure ? null : syntheticIdentity);
      assert.equal(service.workQueue(), failure ? null : syntheticQueue);
      assert.equal(
        sessionStorage.getItem(sessionKey),
        failure ? null : syntheticToken
      );
    });
  }
});

test('clearing a session prevents an in-flight work queue from restoring private state', async (t) => {
  const { service, sessionStorage } = serviceFixture(t);
  service.identity.set(syntheticIdentity);
  service.workQueue.set(syntheticQueue);
  let finishRequest;
  let requestStarted;
  const started = new Promise((resolve) => {
    requestStarted = resolve;
  });
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, baseUrl + '/admin/attention?pageSize=1');
    assert.equal(options.headers.Authorization, `Bearer ${syntheticToken}`);
    requestStarted();
    return new Promise((resolve) => {
      finishRequest = resolve;
    });
  });

  const pending = service.getWorkQueue(syntheticToken, { pageSize: 1 });
  await started;
  service.clearAdminSession();
  finishRequest(Response.json(syntheticQueue));
  assert.deepEqual(await pending, syntheticQueue);
  assert.equal(service.workQueue(), null);
  assert.equal(service.identity(), null);
  assert.equal(service.sessionGeneration(), 1);
  assert.equal(sessionStorage.getItem(sessionKey), null);
});

test('work queue keeps the latest snapshot when an older request completes or fails', async (t) => {
  for (const olderFails of [false, true]) {
    await t.test(olderFails ? 'older failure' : 'older success', async (t) => {
      const { service, sessionStorage } = serviceFixture(t);
      let finishOlder;
      let failOlder;
      let olderStarted;
      const started = new Promise((resolve) => {
        olderStarted = resolve;
      });
      const latestQueue = { ...syntheticQueue, total: 2 };
      const fetchMock = t.mock.method(globalThis, 'fetch', async (url) => {
        if (url.endsWith('page=1')) {
          olderStarted();
          return new Promise((resolve, reject) => {
            finishOlder = resolve;
            failOlder = reject;
          });
        }
        return Response.json(latestQueue);
      });

      const older = service.getWorkQueue(explicitToken, { page: 1 });
      await started;
      assert.deepEqual(
        await service.getWorkQueue(explicitToken, { page: 2 }),
        latestQueue
      );
      if (olderFails) {
        const failure = new TypeError('Synthetic network failure');
        failOlder(failure);
        await assert.rejects(older, (error) => error === failure);
      } else {
        finishOlder(Response.json(syntheticQueue));
        assert.deepEqual(await older, syntheticQueue);
      }
      assert.deepEqual(service.workQueue(), latestQueue);
      assert.equal(sessionStorage.getItem(sessionKey), explicitToken);
      assert.equal(service.sessionGeneration(), 0);
      assert.equal(fetchMock.mock.callCount(), 2);
    });
  }
});

test('simultaneous badge refreshes share a read only within the same identity and data revision', async (t) => {
  const { service } = serviceFixture(t, cookieMarker);
  service.identity.set(syntheticIdentity);
  const fetchMock = t.mock.method(globalThis, 'fetch', async () =>
    Response.json(syntheticQueue)
  );
  const first = service.refreshWorkQueue();
  const duplicate = service.refreshWorkQueue();
  service.identity.set({ ...syntheticIdentity, sessionId: 'another-session' });
  await Promise.all([first, duplicate, service.refreshWorkQueue()]);
  assert.equal(fetchMock.mock.callCount(), 2);
  assert.deepEqual(service.workQueue(), syntheticQueue);
  await service.refreshWorkQueue();
  assert.equal(fetchMock.mock.callCount(), 3);
});

test('a current work queue refusal expires bearer and cookie sessions without replaying a refresh', async (t) => {
  for (const token of [syntheticToken, cookieMarker]) {
    for (const background of [false, true]) {
      await t.test(
        `${token}: ${background ? 'background' : 'direct'}`,
        async (t) => {
          const { service, sessionStorage } = serviceFixture(t, token);
          service.identity.set(syntheticIdentity);
          service.workQueue.set(syntheticQueue);
          const fetchMock = t.mock.method(
            globalThis,
            'fetch',
            async (url, options) => {
              assert.equal(url, baseUrl + '/admin/attention?pageSize=1');
              assert.equal(options.method, 'GET');
              assert.equal(options.cache, 'no-store');
              assert.equal(
                options.headers.Authorization,
                token === cookieMarker ? undefined : `Bearer ${token}`
              );
              return Response.json(
                { code: 'SESSION_REVOKED' },
                { status: 401 }
              );
            }
          );

          if (background)
            assert.equal(await service.refreshWorkQueue(), undefined);
          else
            await assert.rejects(service.getWorkQueue(token, { pageSize: 1 }), {
              name: 'AdminDashboardRequestError',
              status: 401
            });
          assert.equal(service.workQueue(), null);
          assert.equal(service.identity(), null);
          assert.equal(service.sessionGeneration(), 1);
          assert.equal(sessionStorage.getItem(sessionKey), null);
          assert.equal(sessionStorage.getItem(expiryKey), null);
          assert.equal(sessionStorage.getItem(selectionKey), null);
          await service.refreshWorkQueue();
          assert.equal(service.sessionGeneration(), 1);
          assert.equal(fetchMock.mock.callCount(), 1);
        }
      );
    }
  }
});

test('a late work queue refusal cannot clear a newer queue, session, actor, role or token', async (t) => {
  for (const change of ['queue', 'session', 'actor', 'role', 'token']) {
    await t.test(change, async (t) => {
      const { service, sessionStorage } = serviceFixture(t);
      service.identity.set(syntheticIdentity);
      const started = Promise.withResolvers();
      const response = Promise.withResolvers();
      const latestQueue = { ...syntheticQueue, total: 2 };
      const fetchMock = t.mock.method(
        globalThis,
        'fetch',
        async (url, options) => {
          assert.equal(options.method, 'GET');
          if (url.endsWith('page=1')) {
            started.resolve();
            return response.promise;
          }
          assert.equal(url, baseUrl + '/admin/attention?page=2');
          return Response.json(latestQueue);
        }
      );
      const pending = service.getWorkQueue(syntheticToken, { page: 1 });
      await started.promise;
      let expectedIdentity = syntheticIdentity;
      if (change === 'queue')
        await service.getWorkQueue(syntheticToken, { page: 2 });
      else {
        if (change === 'session') {
          service.clearAdminSession();
          service.saveAdminToken(explicitToken);
          sessionStorage.setItem(expiryKey, syntheticIdentity.expiresAt);
          expectedIdentity = null;
        } else if (change === 'actor' || change === 'role') {
          expectedIdentity = {
            ...syntheticIdentity,
            ...(change === 'actor'
              ? { id: 'replacement-account' }
              : { role: 'reader' })
          };
          service.identity.set(expectedIdentity);
        } else service.saveAdminToken(explicitToken);
        service.workQueue.set(latestQueue);
      }

      response.resolve(Response.json({}, { status: 401 }));
      await assert.rejects(pending, { status: 401 });
      assert.deepEqual(service.workQueue(), latestQueue);
      assert.equal(service.identity(), expectedIdentity);
      assert.equal(service.sessionGeneration(), change === 'session' ? 1 : 0);
      assert.equal(
        sessionStorage.getItem(sessionKey),
        change === 'session' || change === 'token'
          ? explicitToken
          : syntheticToken
      );
      assert.equal(fetchMock.mock.callCount(), change === 'queue' ? 2 : 1);
    });
  }
});

test('access, setup and email-test failures preserve shared status errors and session invalidation', async (t) => {
  const reads = [
    (service) => service.accessAccounts(),
    (service) =>
      service.updateAccess({
        sessionId: 'synthetic-session',
        confirmation: 'synthetic-session'
      }),
    (service) => service.getSetupStatus(syntheticToken),
    (service) =>
      service.sendEmailTest(syntheticToken, {
        recipient: 'owner@example.test'
      }),
    (service) => service.getEmailTest(syntheticToken, 'synthetic-request')
  ];
  for (const [index, invoke] of reads.entries()) {
    for (const status of [401, 403, 409, 503]) {
      await t.test(`endpoint ${index}: ${status}`, async (t) => {
        const { service, sessionStorage } = serviceFixture(t);
        const fetchMock = t.mock.method(globalThis, 'fetch', async () =>
          Response.json({ code: 'SYNTHETIC_ACCESS_FAILURE' }, { status })
        );
        await assert.rejects(invoke(service), (error) => {
          assert.ok(error instanceof AdminDashboardRequestError);
          assert.equal(error.status, status);
          assert.equal(error.message, 'SYNTHETIC_ACCESS_FAILURE');
          return true;
        });
        assert.equal(
          sessionStorage.getItem(sessionKey),
          status === 401 ? null : syntheticToken
        );
        assert.equal(service.sessionGeneration(), status === 401 ? 1 : 0);
        assert.equal(fetchMock.mock.callCount(), 1);
      });
    }
  }
});

test('SSR session APIs avoid browser storage and restoration requests', async (t) => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  delete globalThis.window;
  t.after(() => {
    if (originalWindow)
      Object.defineProperty(globalThis, 'window', originalWindow);
  });
  const service = new FundingAdminService();
  const fetchMock = t.mock.method(globalThis, 'fetch', () =>
    assert.fail('no restoration request during SSR')
  );
  assert.equal(service.getSavedAdminToken(), '');
  assert.equal(service.getSelectedSponsorship(), undefined);
  service.saveAdminToken(syntheticToken);
  service.selectSponsorship('synthetic-selection');
  assert.equal(await service.restoreSession(), false);
  assert.equal(
    service.identitySignInUrl('/admin/fundraiser?scope=synthetic'),
    '/api/admin/auth/start?returnUrl=%2Fadmin%2Ffundraiser%3Fscope%3Dsynthetic'
  );
  service.clearAdminSession();
  assert.equal(service.sessionGeneration(), 1);
  assert.equal(fetchMock.mock.callCount(), 0);
});

const backupRequest = {
  requestId: 'synthetic-backup',
  confirmation: 'BACKUP_DATABASE'
};
const emailTestRequest = {
  requestId: 'synthetic-email-test',
  to: 'owner@example.test'
};
const emailRetryRequest = { messageId: 'synthetic-message' };
const invoiceBackfillRequest = {
  confirmation: 'BACKFILL_INVOICES',
  contributionId: 'synthetic-contribution',
  limit: 1
};
const invoiceResendRequest = {
  invoiceId: 'synthetic-invoice',
  to: 'sponsor@example.test',
  confirmation: 'synthetic-invoice',
  requestId: 'synthetic-invoice-resend'
};
const creditNoteResendRequest = {
  creditNoteId: 'synthetic-credit-note',
  to: 'sponsor@example.test',
  confirmation: 'synthetic-credit-note',
  requestId: 'synthetic-credit-note-resend'
};
const operationalRequests = [
  {
    name: 'document resend receipt',
    errorKind: 'status',
    invoke: (service, token) =>
      service.getDocumentResendReceipt(token, {
        requestId: 'receipt /',
        documentKind: 'invoice',
        documentId: 'invoice /'
      }),
    path: '/admin/sponsorship-documents/resend-receipt?requestId=receipt+%2F&documentKind=invoice&documentId=invoice+%2F',
    method: 'GET',
    fallback: 'Document receipt unavailable.'
  },
  {
    name: 'backup status',
    savedAuth: true,
    invoke: (service) => service.databaseBackups('backup /'),
    path: '/admin/backups?requestId=backup%20%2F',
    method: 'GET',
    errorKind: 'backup',
    fallback: 'Database backup request failed.',
    clearsUnauthorizedSession: true
  },
  {
    name: 'backup request',
    savedAuth: true,
    invoke: (service) => service.databaseBackups(undefined, backupRequest),
    path: '/admin/backups',
    method: 'POST',
    body: backupRequest,
    errorKind: 'backup',
    fallback: 'Database backup request failed.',
    clearsUnauthorizedSession: true
  },
  {
    name: 'setup status',
    invoke: (service, token) => service.getSetupStatus(token),
    path: '/admin/setup-status',
    method: 'GET',
    errorKind: 'access',
    fallback: 'ACCESS_UNAVAILABLE',
    clearsUnauthorizedSession: true
  },
  {
    name: 'email test send',
    invoke: (service, token) => service.sendEmailTest(token, emailTestRequest),
    path: '/admin/email/test',
    method: 'POST',
    body: emailTestRequest,
    errorKind: 'access',
    fallback: 'ACCESS_UNAVAILABLE',
    clearsUnauthorizedSession: true
  },
  {
    name: 'email test status',
    invoke: (service, token) => service.getEmailTest(token, 'request /'),
    path: '/admin/email/test?requestId=request%20%2F',
    errorKind: 'access',
    fallback: 'ACCESS_UNAVAILABLE',
    clearsUnauthorizedSession: true
  },
  {
    name: 'email queue',
    errorKind: 'status',
    invoke: (service, token) => service.getEmailQueue(token, 'message /'),
    path: '/admin/email-queue?messageId=message%20%2F',
    method: 'GET',
    fallback: 'Admin email queue could not be loaded.'
  },
  {
    name: 'email queue by status',
    errorKind: 'status',
    invoke: (service, token) =>
      service.getEmailQueue(token, undefined, 'uncertain'),
    path: '/admin/email-queue?status=uncertain',
    method: 'GET',
    fallback: 'Admin email queue could not be loaded.'
  },
  {
    name: 'older messages in the same email status',
    errorKind: 'status',
    invoke: (service, token) =>
      service.getEmailQueue(token, undefined, 'failed', 'synthetic_cursor'),
    path: '/admin/email-queue?status=failed&cursor=synthetic_cursor',
    method: 'GET',
    fallback: 'Admin email queue could not be loaded.'
  },
  {
    name: 'email retry',
    errorKind: 'status',
    invoke: (service, token) =>
      service.retryEmailQueueMessage(token, emailRetryRequest),
    path: '/admin/email-queue/retry',
    method: 'POST',
    body: emailRetryRequest,
    fallback: 'Email queue message could not be retried.'
  },
  {
    name: 'invoices',
    exposesCode: true,
    invoke: (service, token) =>
      service.getSponsorshipInvoices(token, 'sponsor /'),
    path: '/admin/sponsorship-invoices?contributionId=sponsor%20%2F',
    method: 'GET',
    errorKind: 'status',
    fallback: 'Admin sponsorship invoices could not be loaded.'
  },
  {
    name: 'invoice backfill',
    errorKind: 'status',
    invoke: (service, token) =>
      service.backfillSponsorshipInvoices(token, invoiceBackfillRequest),
    path: '/admin/sponsorship-invoices/backfill',
    method: 'POST',
    body: invoiceBackfillRequest,
    fallback: 'Sponsorship invoices could not be backfilled.'
  },
  {
    name: 'invoice resend',
    errorKind: 'status',
    invoke: (service, token) =>
      service.resendSponsorshipInvoice(token, invoiceResendRequest),
    path: '/admin/sponsorship-invoices/resend',
    method: 'POST',
    body: invoiceResendRequest,
    fallback: 'Sponsorship invoice could not be resent.'
  },
  {
    name: 'invoice PDF',
    invoke: (service, token) =>
      service.getSponsorshipInvoicePdf(token, 'invoice /'),
    path: '/admin/sponsorship-invoices/pdf?invoiceId=invoice+%2F',
    method: 'GET',
    pdf: true,
    errorKind: 'status',
    fallback: 'Sponsorship invoice PDF could not be downloaded.'
  },
  {
    name: 'credit-note resend',
    errorKind: 'status',
    invoke: (service, token) =>
      service.resendSponsorshipCreditNote(token, creditNoteResendRequest),
    path: '/admin/sponsorship-credit-notes/resend',
    method: 'POST',
    body: creditNoteResendRequest,
    fallback: 'Sponsorship credit note could not be resent.'
  },
  {
    name: 'credit-note PDF',
    errorKind: 'status',
    invoke: (service, token) =>
      service.getSponsorshipCreditNotePdf(token, 'credit /'),
    path: '/admin/sponsorship-credit-notes/pdf?creditNoteId=credit+%2F',
    method: 'GET',
    pdf: true,
    fallback: 'Sponsorship credit note PDF could not be downloaded.'
  }
];

test('operational transport preserves saved/explicit auth, queries, methods, payloads and PDF bytes', async (t) => {
  const pdfBytes = new Uint8Array([37, 80, 68, 70, 45, 0, 255]);
  for (const request of operationalRequests) {
    for (const token of [explicitToken, cookieMarker]) {
      await t.test(`${request.name}: ${token}`, async (t) => {
        const { service, sessionStorage } = serviceFixture(
          t,
          request.savedAuth ? token : syntheticToken
        );
        t.mock.method(AbortSignal, 'timeout', () =>
          assert.fail('this endpoint has no client timeout')
        );
        const fetchMock = t.mock.method(
          globalThis,
          'fetch',
          async (url, options) => {
            assert.equal(url, baseUrl + request.path);
            assert.equal(options.method, request.method);
            assert.equal(options.cache, undefined);
            assert.equal(options.signal, undefined);
            assert.equal(options.credentials, undefined);
            assert.deepEqual(options.headers, {
              Accept: request.pdf ? 'application/pdf' : 'application/json',
              ...(token === cookieMarker
                ? {}
                : { Authorization: `Bearer ${token}` }),
              ...(request.body ? { 'Content-Type': 'application/json' } : {})
            });
            assert.equal(
              options.body,
              request.body ? JSON.stringify(request.body) : undefined
            );
            const response = request.pdf
              ? new Response(pdfBytes, {
                  headers: { 'Content-Type': 'application/pdf' }
                })
              : Response.json({ synthetic: true });
            if (request.pdf)
              t.mock.method(response, 'json', () =>
                assert.fail('PDF bytes are not JSON')
              );
            return response;
          }
        );
        const result = await request.invoke(service, token);
        if (request.pdf) {
          assert.ok(result instanceof Blob);
          assert.equal(result.type, 'application/pdf');
          assert.deepEqual(
            new Uint8Array(await result.arrayBuffer()),
            pdfBytes
          );
        } else {
          assert.deepEqual(result, { synthetic: true });
        }
        assert.equal(sessionStorage.getItem(sessionKey), token);
        assert.equal(service.sessionGeneration(), 0);
        assert.equal(fetchMock.mock.callCount(), 1);
      });
    }
  }
});

test('operational HTTP failures retain their error body, type and 401 invalidation policies', async (t) => {
  for (const request of operationalRequests) {
    for (const status of [401, 403, 409, 503]) {
      await t.test(`${request.name}: ${status}`, async (t) => {
        const { service, sessionStorage } = serviceFixture(t);
        service.identity.set(syntheticIdentity);
        service.workQueue.set(syntheticQueue);
        const fetchMock = t.mock.method(globalThis, 'fetch', async () =>
          Response.json(
            {
              message: 'Synthetic server message',
              error: 'Secondary error',
              code: 'SYNTHETIC_CODE'
            },
            { status }
          )
        );
        await assert.rejects(
          request.invoke(service, explicitToken),
          (error) => {
            assert.equal(
              error instanceof AdminDashboardRequestError,
              Boolean(request.errorKind)
            );
            assert.equal(error.status, request.errorKind ? status : undefined);
            assert.equal(
              error.message,
              request.errorKind === 'backup'
                ? request.fallback
                : request.errorKind === 'access'
                  ? 'SYNTHETIC_CODE'
                  : 'Synthetic server message'
            );
            assert.equal(
              error.code,
              request.errorKind === 'backup' || request.exposesCode
                ? 'SYNTHETIC_CODE'
                : undefined
            );
            return true;
          }
        );
        const cleared = status === 401 && request.clearsUnauthorizedSession;
        assert.equal(
          sessionStorage.getItem(sessionKey),
          cleared ? null : request.savedAuth ? syntheticToken : explicitToken
        );
        assert.equal(
          sessionStorage.getItem(selectionKey),
          cleared ? null : 'synthetic-selection'
        );
        assert.equal(service.identity(), cleared ? null : syntheticIdentity);
        assert.equal(service.workQueue(), cleared ? null : syntheticQueue);
        assert.equal(service.sessionGeneration(), cleared ? 1 : 0);
        assert.equal(fetchMock.mock.callCount(), 1);
      });
    }
  }
});

test('operational error decoding preserves fallback and message/error/code priority without replay', async (t) => {
  for (const request of operationalRequests) {
    for (const body of [
      'not JSON',
      { code: 'SYNTHETIC_CODE' },
      { message: 1, error: 'Synthetic error' }
    ]) {
      await t.test(`${request.name}: ${JSON.stringify(body)}`, async (t) => {
        const { service } = serviceFixture(t);
        const fetchMock = t.mock.method(globalThis, 'fetch', async () =>
          typeof body === 'string'
            ? new Response(body, { status: 503 })
            : Response.json(body, { status: 503 })
        );
        const expected =
          request.errorKind === 'backup'
            ? request.fallback
            : request.errorKind === 'access'
              ? (body.code ?? request.fallback)
              : (body.error ?? request.fallback);
        await assert.rejects(request.invoke(service, explicitToken), {
          message: expected
        });
        assert.equal(service.sessionGeneration(), 0);
        assert.equal(fetchMock.mock.callCount(), 1);
      });
    }
  }
});

test('operational requests propagate network and decode failures once with the session intact', async (t) => {
  for (const request of operationalRequests) {
    for (const networkFailure of [false, true]) {
      await t.test(
        `${request.name}: ${networkFailure ? 'network' : 'decode'}`,
        async (t) => {
          const { service, sessionStorage } = serviceFixture(t);
          const failure = new TypeError('Synthetic transport failure');
          const fetchMock = t.mock.method(globalThis, 'fetch', async () => {
            if (networkFailure) throw failure;
            const response = new Response('not JSON');
            if (request.pdf)
              t.mock.method(response, 'blob', async () => {
                throw failure;
              });
            return response;
          });
          await assert.rejects(
            request.invoke(service, explicitToken),
            (error) =>
              networkFailure || request.pdf
                ? error === failure
                : error instanceof SyntaxError
          );
          assert.equal(
            sessionStorage.getItem(sessionKey),
            request.savedAuth ? syntheticToken : explicitToken
          );
          assert.equal(service.sessionGeneration(), 0);
          assert.equal(fetchMock.mock.callCount(), 1);
        }
      );
    }
  }
});

test('operational empty auth never falls back to a saved bearer or exchanges another root token', async (t) => {
  for (const request of operationalRequests) {
    for (const expired of request.savedAuth ? [false, true] : [false]) {
      await t.test(
        `${request.name}: ${expired ? 'expired' : 'empty'}`,
        async (t) => {
          const { service, sessionStorage } = serviceFixture(t);
          if (request.savedAuth) {
            if (expired)
              sessionStorage.setItem(expiryKey, '2000-01-01T00:00:00.000Z');
            else sessionStorage.removeItem(sessionKey);
          }
          const fetchMock = t.mock.method(
            globalThis,
            'fetch',
            async (url, options) => {
              assert.equal(url, baseUrl + request.path);
              assert.equal(options.headers.Authorization, undefined);
              return request.pdf
                ? new Response('synthetic PDF')
                : Response.json({ synthetic: true });
            }
          );
          await request.invoke(service, '');
          assert.equal(
            sessionStorage.getItem(sessionKey),
            request.savedAuth ? null : syntheticToken
          );
          assert.equal(service.sessionGeneration(), request.savedAuth ? 1 : 0);
          assert.equal(fetchMock.mock.callCount(), 1);
        }
      );
    }
  }
});

test('operational collection reads omit the optional ID query', async (t) => {
  const { service } = serviceFixture(t);
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    requests.push(url.slice(baseUrl.length));
    return Response.json({ synthetic: true });
  });
  await service.databaseBackups();
  await service.getEmailQueue(explicitToken);
  await service.getSponsorshipInvoices(explicitToken);
  assert.deepEqual(requests, [
    '/admin/backups',
    '/admin/email-queue',
    '/admin/sponsorship-invoices'
  ]);
});

const remainingPayload = {
  contributionId: 'synthetic-contribution',
  expectedVersion: 'synthetic-version',
  confirmation: 'synthetic-contribution',
  requestId: 'synthetic-request',
  nested: { note: 'synthetic content', enabled: false }
};
const remainingReadRequests = [
  [
    'getContributions',
    '/contributions?contributionId=target+%2F',
    'Admin contributions could not be loaded.',
    { errorKind: 'status-default' }
  ],
  [
    'getExpenses',
    '/expenses?expenseId=target%20%2F',
    'Admin expenses could not be loaded.',
    { cache: 'no-store', errorKind: 'status-fixed' }
  ],
  [
    'getTransparency',
    '/transparency',
    'Admin transparency could not be loaded.',
    { cache: 'no-store', errorKind: 'status-fixed' }
  ],
  [
    'getPublicationDrafts',
    '/publication-drafts?draftId=target%20%2F',
    'Admin publication drafts could not be loaded.',
    { errorKind: 'status-fixed' }
  ],
  [
    'getPublicationBatches',
    '/publication-batches?batchId=target%20%2F',
    'Admin publication batches could not be loaded.',
    { errorKind: 'status-fixed' }
  ],
  [
    'getPublicationSlots',
    '/publication-slots?slotId=target%20%2F',
    'Admin publication slots could not be loaded.',
    { errorKind: 'status-fixed' }
  ],
  [
    'getSocialPublicationJobs',
    '/social-publication-jobs',
    'Admin social publication jobs could not be loaded.',
    { errorKind: 'status-fixed' }
  ],
  [
    'getAuditLog',
    '/audit-log?entryId=target%20%2F',
    'Admin audit log could not be loaded.',
    { cache: 'no-store', errorKind: 'status-fixed' }
  ],
  [
    'getSponsorLogoPreview',
    '/sponsorships/logo?contributionId=target+%2F',
    'Sponsor logo preview could not be loaded.',
    { accept: 'image/*', result: 'blob' }
  ],
  [
    'getSponsorMedia',
    '/sponsorships/media?contributionId=target+%2F',
    'Sponsor media could not be loaded.',
    { method: undefined, errorKind: 'status-message' }
  ],
  [
    'getSponsorMediaPreview',
    '/sponsorships/media/content/target%20%2F',
    'Sponsor media preview could not be loaded.',
    {
      method: undefined,
      accept: 'image/*',
      result: 'blob',
      errorKind: 'status-fixed'
    }
  ]
].map(([name, path, fallback, policy = {}]) => ({
  name,
  path: '/admin' + path,
  fallback,
  method: 'GET',
  invoke: (service, token) =>
    name === 'getSocialPublicationJobs'
      ? service[name](token)
      : service[name](token, 'target /'),
  ...policy
}));
const remainingMutationRequests = [
  [
    'createExpense',
    '/expenses',
    'Admin expense could not be created.',
    { errorKind: 'status-fixed' }
  ],
  [
    'updateExpense',
    '/expenses/update',
    'Admin expense could not be updated.',
    { versionConflict: true, errorKind: 'status-fixed' }
  ],
  [
    'createPublicationDraft',
    '/publication-drafts',
    'Admin publication draft could not be created.',
    { errorKind: 'status-fixed' }
  ],
  [
    'updatePublicationDraft',
    '/publication-drafts/update',
    'Admin publication draft could not be updated.',
    { errorKind: 'status-fixed' }
  ],
  [
    'createPublicationBatch',
    '/publication-batches',
    'Admin publication batch could not be created.',
    { errorKind: 'status-fixed' }
  ],
  [
    'createPublicationSlot',
    '/publication-slots',
    'Admin publication slot could not be created.',
    { errorKind: 'status-fixed' }
  ],
  [
    'updatePublicationSlot',
    '/publication-slots/update',
    'Admin publication slot could not be updated.',
    { errorKind: 'status-fixed' }
  ],
  [
    'assignBatchToPublicationSlot',
    '/publication-slots/assign-batch',
    'Batch could not be assigned to the publication slot.',
    { errorKind: 'status-fixed' }
  ],
  [
    'assignDraftToPublicationSlot',
    '/publication-slots/assign-draft',
    'Draft could not be assigned to the publication slot.',
    { errorKind: 'status-fixed' }
  ],
  [
    'publishPublicationSlot',
    '/publication-slots/publish',
    'Publication slot could not be published.',
    { errorKind: 'status-fixed' }
  ],
  [
    'cancelPublicationSlot',
    '/publication-slots/cancel',
    'Publication slot could not be cancelled.',
    { errorKind: 'status-fixed' }
  ],
  [
    'assignDraftToBatch',
    '/publication-batches/assign',
    'Draft could not be assigned to the publication batch.',
    { errorKind: 'status-fixed' }
  ],
  [
    'unassignDraftFromBatch',
    '/publication-batches/unassign',
    'Draft could not be removed from the publication batch.',
    { errorKind: 'status-fixed' }
  ],
  [
    'schedulePublicationBatch',
    '/publication-batches/schedule',
    'Publication batch could not be scheduled.',
    { errorKind: 'status-fixed' }
  ],
  [
    'publishPublicationBatch',
    '/publication-batches/publish',
    'Publication batch could not be published.',
    { errorKind: 'status-fixed' }
  ],
  [
    'publishSocialPublicationBatch',
    '/publication-batches/publish-social',
    'Publication batch could not be sent to the social provider.',
    { errorKind: 'status-message' }
  ],
  [
    'cancelPublicationBatch',
    '/publication-batches/cancel',
    'Publication batch could not be cancelled.',
    { errorKind: 'status-fixed' }
  ],
  [
    'reviewSponsorMedia',
    '/sponsorships/media/review',
    'Sponsor media review could not be completed.',
    { errorKind: 'status-message' }
  ],
  [
    'deleteSponsorMedia',
    '/sponsorships/media/delete',
    'Sponsor media could not be deleted.',
    { errorKind: 'status-message' }
  ],
  [
    'reviewSponsorship',
    '/sponsorships/review',
    'Sponsorship review could not be updated.',
    { errorKind: 'status-message', exposesCode: true }
  ],
  [
    'refundSponsorship',
    '/sponsorships/refund',
    'Sponsorship refund could not be created.',
    { errorKind: 'refund' }
  ],
  [
    'updateSponsorshipPublication',
    '/sponsorships/publication',
    'Sponsorship publication could not be updated.',
    { errorKind: 'status-message' }
  ],
  [
    'setSponsorshipWebsiteVisibility',
    '/sponsorships/website-visibility',
    'Website visibility could not be updated.',
    { errorKind: 'status-fixed', result: 'void' }
  ]
].map(([name, path, fallback, policy = {}]) => ({
  name,
  path: '/admin' + path,
  fallback,
  method: 'POST',
  body: remainingPayload,
  invoke: (service, token) => service[name](token, remainingPayload),
  ...policy
}));
const logoFile = new File(
  [new Uint8Array([0, 255, 127, 80])],
  'synthetic-logo.png',
  {
    type: 'image/png'
  }
);
const sponsorshipQuery = {
  page: 2,
  pageSize: 6,
  search: '  synthetic /  ',
  reviewStatus: 'approved',
  feedStatus: 'planned',
  paymentStatus: 'paid',
  sort: 'company',
  direction: 'desc'
};
const remainingRequests = [
  ...remainingReadRequests,
  ...remainingMutationRequests,
  {
    name: 'publicationMedia',
    savedAuth: true,
    path: '/admin/publication-automation/media',
    cache: 'no-store',
    errorKind: 'status-fixed',
    fallback: 'AUTOMATION_UNAVAILABLE',
    invoke: (service) => service.publicationMedia()
  },
  {
    name: 'search',
    path: '/admin/search',
    method: 'POST',
    cache: 'no-store',
    body: remainingPayload,
    errorKind: 'status-default',
    fallback: 'Admin dashboard could not be loaded.',
    invoke: (service, token, signal) =>
      service.search(token, remainingPayload, signal)
  },
  {
    name: 'getContributionsCsv',
    path: '/admin/contributions.csv',
    method: 'POST',
    cache: 'no-store',
    body: remainingPayload,
    accept: 'text/csv',
    result: 'text',
    errorKind: 'status-default',
    fallback: 'Admin dashboard could not be loaded.',
    invoke: (service, token) =>
      service.getContributionsCsv(token, remainingPayload)
  },
  {
    name: 'getSponsorships',
    path: '/admin/sponsorships?page=2&pageSize=6&search=synthetic+%2F&reviewStatus=approved&feedStatus=planned&paymentStatus=paid&sort=company&direction=desc&view=list',
    method: 'GET',
    errorKind: 'status-message',
    fallback: 'Admin sponsorships could not be loaded.',
    invoke: (service, token) => service.getSponsorships(token, sponsorshipQuery)
  },
  {
    name: 'uploadSponsorLogo',
    path: '/admin/sponsorships/logo',
    method: 'POST',
    multipart: true,
    errorKind: 'status-message',
    fallback: 'Sponsor logo could not be uploaded.',
    invoke: (service, token) =>
      service.uploadSponsorLogo(token, 'target /', 'version-2', logoFile)
  },
  {
    name: 'deleteSponsorLogo',
    path: '/admin/sponsorships/logo/delete',
    method: 'POST',
    body: {
      contributionId: 'target /',
      expectedVersion: 'version-2',
      confirmation: 'target /'
    },
    errorKind: 'status-message',
    fallback: 'Sponsor logo could not be deleted.',
    invoke: (service, token) =>
      service.deleteSponsorLogo(token, 'target /', 'version-2', 'target /')
  }
];

const remainingResponse = (request) => {
  if (request.result === 'void') return new Response('deliberately not JSON');
  if (request.result === 'text') return new Response('synthetic,csv\r\n1,2');
  if (request.result === 'blob')
    return new Response(new Uint8Array([0, 255, 127, 80]));
  return Response.json({ synthetic: true });
};

test('remaining admin endpoints preserve all request policies, binary data and multipart uploads', async (t) => {
  assert.equal(remainingRequests.length, 40);
  for (const request of remainingRequests) {
    for (const token of [explicitToken, cookieMarker]) {
      await t.test(`${request.name}: ${token}`, async (t) => {
        const { service } = serviceFixture(t, token);
        const signal = new AbortController().signal;
        const fetchMock = t.mock.method(
          globalThis,
          'fetch',
          async (url, options) => {
            assert.equal(url, baseUrl + request.path);
            assert.equal(options.method, request.method);
            assert.equal(options.cache, request.cache);
            assert.equal(options.credentials, undefined);
            assert.equal(
              options.signal,
              request.name === 'search' ? signal : undefined
            );
            assert.deepEqual(options.headers, {
              Accept: request.accept ?? 'application/json',
              ...(token === cookieMarker
                ? {}
                : { Authorization: `Bearer ${token}` }),
              ...(request.body ? { 'Content-Type': 'application/json' } : {})
            });
            if (request.multipart) {
              assert.ok(options.body instanceof FormData);
              assert.deepEqual(
                [...options.body.keys()],
                ['contributionId', 'expectedVersion', 'logo']
              );
              assert.equal(options.body.get('contributionId'), 'target /');
              assert.equal(options.body.get('expectedVersion'), 'version-2');
              const uploaded = options.body.get('logo');
              assert.equal(uploaded.name, logoFile.name);
              assert.equal(uploaded.type, logoFile.type);
              assert.deepEqual(
                await uploaded.arrayBuffer(),
                await logoFile.arrayBuffer()
              );
            } else {
              assert.equal(
                options.body,
                request.body ? JSON.stringify(request.body) : undefined
              );
            }
            return remainingResponse(request);
          }
        );
        const result = await request.invoke(service, token, signal);
        if (request.result === 'void') assert.equal(result, undefined);
        else if (request.result === 'text')
          assert.equal(result, 'synthetic,csv\r\n1,2');
        else if (request.result === 'blob')
          assert.deepEqual(
            new Uint8Array(await result.arrayBuffer()),
            new Uint8Array([0, 255, 127, 80])
          );
        else assert.deepEqual(result, { synthetic: true });
        assert.equal(fetchMock.mock.callCount(), 1);
      });
    }
  }
});

test('remaining HTTP failures retain endpoint errors and private state without replaying mutations', async (t) => {
  for (const request of remainingRequests) {
    for (const status of [401, 403, 409, 503]) {
      await t.test(`${request.name}: ${status}`, async (t) => {
        const { service, sessionStorage } = serviceFixture(t);
        service.identity.set(syntheticIdentity);
        service.workQueue.set(syntheticQueue);
        const fetchMock = t.mock.method(globalThis, 'fetch', async () =>
          Response.json(
            {
              message: 'Synthetic message',
              error: 'Synthetic error',
              code: 'SYNTHETIC_CODE'
            },
            { status }
          )
        );
        const expected =
          request.versionConflict && status === 409
            ? 'version_conflict'
            : request.errorKind === 'refund'
              ? 'Synthetic error'
              : request.errorKind?.endsWith('message')
                ? 'Synthetic message'
                : request.fallback;
        await assert.rejects(
          request.invoke(service, explicitToken, new AbortController().signal),
          (error) => {
            assert.equal(error.message, expected);
            assert.equal(
              error instanceof AdminDashboardRequestError,
              Boolean(
                request.errorKind?.startsWith('status') ||
                request.errorKind === 'refund'
              )
            );
            assert.equal(
              error.status,
              error instanceof AdminDashboardRequestError ? status : undefined
            );
            assert.equal(
              error.code,
              request.errorKind === 'refund' || request.exposesCode
                ? 'SYNTHETIC_CODE'
                : undefined
            );
            return true;
          }
        );
        assert.equal(
          sessionStorage.getItem(sessionKey),
          request.savedAuth ? syntheticToken : explicitToken
        );
        assert.equal(
          sessionStorage.getItem(selectionKey),
          'synthetic-selection'
        );
        assert.equal(service.identity(), syntheticIdentity);
        assert.equal(service.workQueue(), syntheticQueue);
        assert.equal(service.sessionGeneration(), 0);
        assert.equal(fetchMock.mock.callCount(), 1);
      });
    }
  }
});

test('remaining error decoders preserve malformed responses, error priority and refund codes', async (t) => {
  for (const request of remainingRequests) {
    for (const body of [
      'not JSON',
      { error: 'Synthetic error' },
      { message: 7, error: 'Synthetic error' },
      { code: 'SYNTHETIC_CODE' }
    ]) {
      await t.test(`${request.name}: ${JSON.stringify(body)}`, async (t) => {
        const { service } = serviceFixture(t);
        const fetchMock = t.mock.method(globalThis, 'fetch', async () =>
          typeof body === 'string'
            ? new Response(body, { status: 503 })
            : Response.json(body, { status: 503 })
        );
        const expected =
          request.errorKind === 'refund' ||
          request.errorKind?.endsWith('message')
            ? (body.error ?? request.fallback)
            : request.fallback;
        await assert.rejects(
          request.invoke(service, explicitToken, new AbortController().signal),
          {
            message: expected,
            ...(request.errorKind === 'refund' || request.exposesCode
              ? { code: body.code }
              : {})
          }
        );
        assert.equal(service.sessionGeneration(), 0);
        assert.equal(fetchMock.mock.callCount(), 1);
      });
    }
  }
});

test('remaining endpoints propagate transport and decoding failures once without invalidating the session', async (t) => {
  for (const request of remainingRequests) {
    for (const networkFailure of request.result === 'void'
      ? [true]
      : [false, true]) {
      await t.test(
        `${request.name}: ${networkFailure ? 'network' : 'decode'}`,
        async (t) => {
          const { service, sessionStorage } = serviceFixture(t);
          const failure = new TypeError('Synthetic transport failure');
          const fetchMock = t.mock.method(globalThis, 'fetch', async () => {
            if (networkFailure) throw failure;
            const response = new Response('not JSON');
            if (request.result === 'text' || request.result === 'blob')
              t.mock.method(response, request.result, async () => {
                throw failure;
              });
            return response;
          });
          await assert.rejects(
            request.invoke(
              service,
              explicitToken,
              new AbortController().signal
            ),
            (error) =>
              networkFailure || request.result
                ? error === failure
                : error instanceof SyntaxError
          );
          assert.equal(
            sessionStorage.getItem(sessionKey),
            request.savedAuth ? syntheticToken : explicitToken
          );
          assert.equal(service.sessionGeneration(), 0);
          assert.equal(fetchMock.mock.callCount(), 1);
        }
      );
    }
  }
});

test('remaining empty authentication sends no saved bearer and never exchanges another root token', async (t) => {
  for (const request of remainingRequests) {
    await t.test(request.name, async (t) => {
      const { service, sessionStorage } = serviceFixture(t);
      if (request.savedAuth) sessionStorage.removeItem(sessionKey);
      const fetchMock = t.mock.method(
        globalThis,
        'fetch',
        async (url, options) => {
          assert.equal(url, baseUrl + request.path);
          assert.equal(options.headers.Authorization, undefined);
          return remainingResponse(request);
        }
      );
      await request.invoke(service, '', new AbortController().signal);
      assert.equal(
        sessionStorage.getItem(sessionKey),
        request.savedAuth ? null : syntheticToken
      );
      assert.equal(fetchMock.mock.callCount(), 1);
    });
  }
});

test('search checks cancellation after authentication and never sends an already aborted query', async (t) => {
  const { service, sessionStorage } = serviceFixture(t);
  const controller = new AbortController();
  const failure = new DOMException('Synthetic cancellation', 'AbortError');
  controller.abort(failure);
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('Search must not be sent');
  });
  await assert.rejects(
    service.search(explicitToken, remainingPayload, controller.signal),
    (error) => error === failure
  );
  assert.equal(sessionStorage.getItem(sessionKey), explicitToken);
  assert.equal(service.sessionGeneration(), 0);
  assert.equal(fetchMock.mock.callCount(), 0);
});

test('search cancelled while resolving a session completes authentication without sending the query', async (t) => {
  const { service, sessionStorage } = serviceFixture(t);
  sessionStorage.setItem(expiryKey, '2000-01-01T00:00:00.000Z');
  const controller = new AbortController();
  const failure = new DOMException('Synthetic cancellation', 'AbortError');
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, baseUrl + '/admin/session');
    assert.equal(
      options.body,
      JSON.stringify({ token: 'synthetic-root-token' })
    );
    controller.abort(failure);
    return Response.json({
      sessionToken: explicitToken,
      expiresAt: new Date(Date.now() + 60000).toISOString()
    });
  });
  await assert.rejects(
    service.search('synthetic-root-token', remainingPayload, controller.signal),
    (error) => error === failure
  );
  assert.equal(sessionStorage.getItem(sessionKey), explicitToken);
  assert.equal(fetchMock.mock.callCount(), 1);
});

test('JSON encoding failures occur after authentication without sending or replaying a mutation', async (t) => {
  const { service, sessionStorage } = serviceFixture(t);
  const cyclic = {};
  cyclic.self = cyclic;
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('An unencodable mutation must not be sent');
  });
  await assert.rejects(service.createExpense(explicitToken, cyclic), TypeError);
  assert.equal(sessionStorage.getItem(sessionKey), explicitToken);
  assert.equal(service.sessionGeneration(), 0);
  assert.equal(fetchMock.mock.callCount(), 0);
});

test('remaining transport works during SSR without accessing browser storage', async (t) => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  delete globalThis.window;
  t.after(() => {
    if (originalWindow)
      Object.defineProperty(globalThis, 'window', originalWindow);
  });
  for (const request of remainingRequests) {
    await t.test(request.name, async (t) => {
      const service = new FundingAdminService();
      const fetchMock = t.mock.method(
        globalThis,
        'fetch',
        async (url, options) => {
          assert.equal(url, '/api' + request.path);
          assert.equal(
            options.headers.Authorization,
            request.savedAuth ? undefined : `Bearer ${explicitToken}`
          );
          return remainingResponse(request);
        }
      );
      await request.invoke(
        service,
        explicitToken,
        new AbortController().signal
      );
      assert.equal(fetchMock.mock.callCount(), 1);
    });
  }
});

test('collection queries preserve omitted IDs and default sponsorship filters', async (t) => {
  const { service } = serviceFixture(t);
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    requests.push(url.slice(baseUrl.length));
    return Response.json({ synthetic: true });
  });
  await service.getContributions(explicitToken);
  await service.getExpenses(explicitToken);
  await service.getPublicationDrafts(explicitToken);
  await service.getPublicationBatches(explicitToken);
  await service.getPublicationSlots(explicitToken);
  await service.getAuditLog(explicitToken);
  await service.getAssistantContext(explicitToken);
  await service.contributionActivity();
  await service.pilotage();
  await service.getSponsorships(explicitToken);
  await service.getSponsorships(explicitToken, {
    page: 1,
    pageSize: 6,
    search: '  ',
    reviewStatus: 'all',
    feedStatus: 'all',
    paymentStatus: 'all'
  });
  assert.deepEqual(requests, [
    '/admin/contributions',
    '/admin/expenses',
    '/admin/publication-drafts',
    '/admin/publication-batches',
    '/admin/publication-slots',
    '/admin/audit-log',
    '/admin/assistant/context?',
    '/admin/contribution-activity?',
    '/admin/pilotage?',
    '/admin/sponsorships?view=list',
    '/admin/sponsorships?page=1&pageSize=6&view=list'
  ]);
});

test('publication media preserves saved authentication and encodes the optional delivery scope', async (t) => {
  for (const token of [explicitToken, cookieMarker]) {
    await t.test(token, async (t) => {
      const { service } = serviceFixture(t, token);
      const requests = [];
      t.mock.method(globalThis, 'fetch', async (url, options) => {
        requests.push(url);
        assert.equal(options.cache, 'no-store');
        assert.equal(options.body, undefined);
        assert.deepEqual(options.headers, {
          Accept: 'application/json',
          ...(token === cookieMarker
            ? {}
            : { Authorization: `Bearer ${token}` })
        });
        return Response.json([]);
      });
      assert.deepEqual(await service.publicationMedia('delivery /?&'), []);
      assert.deepEqual(await service.publicationMedia(), []);
      assert.deepEqual(requests, [
        baseUrl +
          '/admin/publication-automation/media?deliveryId=delivery+%2F%3F%26',
        baseUrl + '/admin/publication-automation/media'
      ]);
    });
  }
});

test('sponsorship and publication requests share session expiry, cache invalidation and revocation', async (t) => {
  const { service, sessionStorage } = serviceFixture(t);
  sessionStorage.setItem(expiryKey, '2000-01-01T00:00:00.000Z');
  service.identity.set(syntheticIdentity);
  service.workQueue.set(syntheticQueue);
  const paths = [];
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    const path = url.slice(baseUrl.length);
    paths.push(path);
    if (path === '/admin/session') {
      assert.equal(
        options.body,
        JSON.stringify({ token: 'synthetic-root-token' })
      );
      return Response.json({
        sessionToken: explicitToken,
        expiresAt: new Date(Date.now() + 60000).toISOString()
      });
    }
    assert.equal(
      options.headers.Authorization,
      paths.length === 4 ? undefined : `Bearer ${explicitToken}`
    );
    return Response.json({ synthetic: true });
  });
  await service.getSponsorships('synthetic-root-token');
  assert.equal(service.sessionGeneration(), 2);
  assert.equal(service.identity(), null);
  assert.equal(service.workQueue(), null);
  assert.equal(sessionStorage.getItem(sessionKey), explicitToken);
  await service.publicationAutomation();
  assert.equal(service.sessionGeneration(), 2);
  await service.signOut();
  assert.equal(service.sessionGeneration(), 3);
  assert.equal(sessionStorage.getItem(sessionKey), null);
  await service.publicationMedia();
  assert.deepEqual(paths, [
    '/admin/session',
    '/admin/sponsorships?view=list',
    '/admin/publication-automation',
    '/admin/publication-automation/media'
  ]);
  assert.equal(fetchMock.mock.callCount(), 4);
});

test('operation refusals keep facade invalidation and prevent a pending queue from restoring private state', async (t) => {
  for (const operation of [
    {
      name: 'stripe backfill',
      path: '/admin/stripe-backfill',
      invoke: (service) => service.stripeBackfill(backfillPreview)
    },
    {
      name: 'database backup',
      path: '/admin/backups',
      invoke: (service) => service.databaseBackups(undefined, backupRequest)
    }
  ]) {
    await t.test(operation.name, async (t) => {
      const { service, sessionStorage } = serviceFixture(t);
      service.identity.set(syntheticIdentity);
      service.workQueue.set(syntheticQueue);
      const queueStarted = Promise.withResolvers();
      const queueResponse = Promise.withResolvers();
      const paths = [];
      const fetchMock = t.mock.method(globalThis, 'fetch', async (url) => {
        const path = url.slice(baseUrl.length);
        paths.push(path);
        if (path === '/admin/attention?') {
          queueStarted.resolve();
          return queueResponse.promise;
        }
        assert.ok(path === '/admin/audit-log' || path === operation.path);
        return Response.json({ code: 'SESSION_REVOKED' }, { status: 401 });
      });
      const clearSession = service.clearAdminSession.bind(service);
      let clearCalls = 0;
      service.clearAdminSession = () => {
        clearCalls++;
        clearSession();
      };

      const pendingQueue = service.getWorkQueue(syntheticToken);
      await queueStarted.promise;
      await assert.rejects(service.getAuditLog(syntheticToken), {
        name: 'AdminDashboardRequestError',
        status: 401,
        message: 'Admin audit log could not be loaded.'
      });
      assert.equal(clearCalls, 0);
      assert.equal(service.sessionGeneration(), 0);
      assert.equal(service.identity(), syntheticIdentity);
      assert.equal(service.workQueue(), syntheticQueue);
      assert.equal(sessionStorage.getItem(sessionKey), syntheticToken);

      await assert.rejects(operation.invoke(service), (error) => {
        assert.ok(error instanceof AdminDashboardRequestError);
        assert.equal(error.status, 401);
        return true;
      });
      assert.equal(clearCalls, 1);
      assert.equal(service.sessionGeneration(), 1);
      assert.equal(service.identity(), null);
      assert.equal(service.workQueue(), null);
      assert.equal(sessionStorage.getItem(sessionKey), null);
      assert.equal(sessionStorage.getItem(selectionKey), null);

      queueResponse.resolve(Response.json(syntheticQueue));
      assert.deepEqual(await pendingQueue, syntheticQueue);
      assert.equal(service.workQueue(), null);
      assert.deepEqual(paths, [
        '/admin/attention?',
        '/admin/audit-log',
        operation.path
      ]);
      assert.equal(fetchMock.mock.callCount(), 3);
    });
  }
});

test('restoring a different account, session or role detaches all previous pilotage and preflight reads', async (t) => {
  for (const replacement of [
    { id: 'another-actor' },
    { sessionId: 'renewed-session' },
    { role: 'reader' }
  ]) {
    await t.test(Object.keys(replacement)[0], async (t) => {
      const { service, sessionStorage } = serviceFixture(t, cookieMarker);
      const gate = Promise.withResolvers();
      let identity = syntheticIdentity;
      let reads = 0;
      t.mock.method(globalThis, 'fetch', async (url) => {
        if (url.endsWith('/admin/auth/current')) return Response.json(identity);
        reads++;
        await gate.promise;
        return new Response(null, { status: 401 });
      });
      assert.equal(await service.restoreSession(), true);
      const id = '10000000-0000-4000-8000-000000000001';
      service.selectSponsorship(id);
      service.workQueue.set(syntheticQueue);
      assert.equal(await service.restoreSession(), true);
      assert.equal(service.sessionGeneration(), 0);
      assert.equal(service.getSelectedSponsorship(), id);
      assert.equal(service.workQueue(), syntheticQueue);
      const pending = Promise.allSettled([
        service.pilotage(),
        service.preflightInbox.read(1),
        service.preflightDesk.read({ page: 1, pageSize: 20, stage: 'all' }),
        service.preflightWorkSessions.read(),
        service.preflightRehearsal.read(),
        service.contributionActivity()
      ]);
      await new Promise((resolve) => setImmediate(resolve));
      assert.equal(reads, 6);
      identity = { ...identity, ...replacement };
      assert.equal(await service.restoreSession(), true);
      assert.equal(service.sessionGeneration(), 1);
      assert.equal(service.workQueue(), null);
      assert.equal(service.getSelectedSponsorship(), undefined);
      assert.equal(sessionStorage.getItem(selectionKey), null);
      gate.resolve();
      for (const result of await pending)
        assert.equal(result.status, 'rejected');
      assert.deepEqual(service.identity(), identity);
      assert.equal(service.sessionGeneration(), 1);
      assert.equal(sessionStorage.getItem(sessionKey), cookieMarker);
    });
  }
});

test('a cookie response arriving after session cleanup cannot restore an identity', async (t) => {
  const { service, sessionStorage } = serviceFixture(t, cookieMarker);
  const gate = Promise.withResolvers();
  t.mock.method(globalThis, 'fetch', () => gate.promise);
  const restoring = service.restoreSession();
  service.clearAdminSession();
  gate.resolve(Response.json(syntheticIdentity));
  assert.equal(await restoring, false);
  assert.equal(service.identity(), null);
  assert.equal(sessionStorage.getItem(sessionKey), null);
});

test('consultation POSTs do not invalidate operational reads and concurrent progress only shares the same revision', async (t) => {
  const { service } = serviceFixture(t);
  const gate = Promise.withResolvers();
  let reads = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal('consultation' in options, false);
    if (url.includes('/sponsorships/progress?')) {
      reads++;
      await gate.promise;
    }
    return Response.json({});
  });
  const id = '10000000-0000-4000-8000-000000000001';
  const read = () => service.getSponsorshipProgress(syntheticToken, id);
  const a = read();
  const revision = service.dataRevision();
  await service.queryAssistant(syntheticToken, queryRequest);
  await service.prepareAssistantDraft(syntheticToken, prepareRequest);
  await service.search(syntheticToken, remainingPayload);
  await service.claimContributionToasts([id]);
  assert.equal(service.dataRevision(), revision);
  const b = read();
  await service.pilotageCommand(pilotCommand);
  assert.equal(service.dataRevision(), revision + 1);
  const c = read();
  gate.resolve();
  await Promise.all([a, b, c]);
  assert.equal(reads, 2);
  await read();
  assert.equal(reads, 3);
});

test('a late 401 on a system request cannot revoke the next session or role', async (t) => {
  for (const request of operationalRequests.filter(
    (item) => item.clearsUnauthorizedSession
  )) {
    for (const change of ['account', 'role', 'token']) {
      await t.test(request.name + ' / ' + change, async (t) => {
        const { service, sessionStorage } = serviceFixture(t);
        service.identity.set(syntheticIdentity);
        const started = Promise.withResolvers();
        const response = Promise.withResolvers();
        t.mock.method(globalThis, 'fetch', async () => {
          started.resolve();
          return response.promise;
        });
        const pending = request.invoke(service, syntheticToken);
        await started.promise;
        if (change === 'token') service.saveAdminToken(explicitToken);
        else
          service.identity.set({
            ...syntheticIdentity,
            ...(change === 'account'
              ? { id: 'next-account' }
              : { role: 'reader' })
          });
        const current = service.identity();
        response.resolve(Response.json({}, { status: 401 }));
        await assert.rejects(pending, { status: 401 });
        assert.equal(service.identity(), current);
        assert.equal(service.sessionGeneration(), 0);
        assert.equal(
          sessionStorage.getItem(sessionKey),
          change === 'token' ? explicitToken : syntheticToken
        );
      });
    }
  }
});
