import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import { feedConfig } from '../dist/apps/funding-api/src/publication-automation/policy.js';
import {
  checkPublicationCopy,
  editorialBudget,
  publicationCopy,
  sandboxSignatures,
  sandboxVisual,
  savedSandboxCopy
} from '../dist/apps/funding-api/src/publication-automation/sandbox-publication.js';
import { sendDelivery } from '../dist/apps/funding-api/src/publication-automation/provider.js';
import { selectPublicationRecognitionSources } from '../dist/packages/funding-core/src/index.js';

const fr =
  "🐉 Vous assistez à une étape du développement d'OpenG7 Funding. Cette publication provient directement de notre environnement Sandbox, dans le cadre de la validation de notre chaîne de diffusion éditoriale.";
const content = 'Notre dragon 🐉\nUne deuxième ligne.\n\nCommandite rémunérée.';
const feedId = 'openg7:facebook';
const ordinary = {
  SOCIAL_PUBLICATION_MODE: 'live',
  FUNDING_PLATFORM_ENV: 'development'
};
const live = { ...ordinary, FUNDING_SANDBOX_PUBLICATION_ENABLED: 'true' };

test('only explicit external Sandbox trials receive the signature and publication language', () => {
  for (const channel of ['facebook', 'linkedin']) {
    const id = 'openg20:' + channel;
    for (const env of [
      ordinary,
      { ...ordinary, NODE_ENV: 'test' },
      { ...ordinary, FUNDING_PLATFORM_ENV: 'production', NODE_ENV: 'test' },
      {
        ...ordinary,
        FUNDING_PLATFORM_ENV: 'test',
        FUNDING_SANDBOX_PUBLICATION_LOCALE: 'en'
      },
      { SOCIAL_PUBLICATION_MODE: 'live' },
      {
        ...ordinary,
        SOCIAL_PUBLICATION_MODE: 'mock',
        FUNDING_SANDBOX_FLOW_ENABLED: 'true'
      },
      { ...ordinary, SOCIAL_PUBLICATION_MODE: 'disabled' },
      {
        ...ordinary,
        SOCIAL_PUBLICATION_FACEBOOK_GRAPH_BASE_URL: 'http://127.0.0.1:3300',
        SOCIAL_PUBLICATION_LINKEDIN_API_BASE_URL: 'http://localhost:3399'
      }
    ]) {
      const { sandbox, config } = feedConfig(id, env);
      assert.equal(sandbox, false);
      assert.equal(config.sandboxLocale, undefined);
      assert.equal(publicationCopy(content, sandbox, 'en'), content);
    }
    for (const env of [
      live,
      { ...live, NODE_ENV: 'production' },
      {
        ...live,
        FUNDING_PLATFORM_ENV: 'test',
        FUNDING_SANDBOX_PUBLICATION_LOCALE: 'en'
      }
    ]) {
      const { sandbox, config } = feedConfig(id, env);
      assert.equal(sandbox, true);
      const expected = env.FUNDING_SANDBOX_PUBLICATION_LOCALE ?? 'fr-CA';
      assert.equal(config.sandboxLocale, expected);
      assert.equal(
        publicationCopy(content, sandbox, config.sandboxLocale),
        content + '\n\n' + sandboxSignatures[expected]
      );
    }
  }
});

test('invalid or isolated trial configurations fail before enabling a destination', () => {
  for (const invalid of [
    { FUNDING_PLATFORM_ENV: undefined, NODE_ENV: 'test' },
    { FUNDING_PLATFORM_ENV: 'production', NODE_ENV: 'development' },
    { FUNDING_SANDBOX_PUBLICATION_ENABLED: 'yes' },
    { FUNDING_SANDBOX_PUBLICATION_LOCALE: 'es' },
    { SOCIAL_PUBLICATION_MODE: 'disabled' },
    { SOCIAL_PUBLICATION_MODE: 'mock' },
    { FUNDING_SANDBOX_FLOW_ENABLED: 'true' },
    { OPENG7_E2E_ISOLATED: '1' },
    { SOCIAL_PUBLICATION_FACEBOOK_GRAPH_BASE_URL: 'https://localhost:3300' },
    { SOCIAL_PUBLICATION_LINKEDIN_API_BASE_URL: 'http://stripe-stub' }
  ]) {
    assert.throws(() => feedConfig(feedId, { ...live, ...invalid }), {
      code: 'SANDBOX_PUBLICATION_CONFIG_INVALID'
    });
  }
});

test('exact final paragraph is idempotent across saved edits, repairs and language changes', () => {
  const signed = publicationCopy(content, true);
  assert.equal(signed, content + '\n\n' + fr);
  assert.equal(publicationCopy(signed, true), signed);
  assert.equal(publicationCopy(signed + '\n\n' + fr, true), signed);
  assert.equal(checkPublicationCopy(signed, true), 'fr-CA');
  const translated = publicationCopy(signed, true, 'en');
  assert.equal(translated, content + '\n\n' + sandboxSignatures.en);
  assert.match(
    translated,
    /This post comes directly from our Sandbox environment/
  );
  assert.equal(checkPublicationCopy(translated, true), 'en');
  assert.deepEqual(savedSandboxCopy(translated), {
    editorialMessage: content,
    locale: 'en'
  });
  assert.equal(publicationCopy(translated, true), translated);
  assert.equal(publicationCopy(content, false, 'en'), content);
  assert.throws(() => checkPublicationCopy(signed, false), /INVALID_MESSAGE/);
  assert.throws(
    () => checkPublicationCopy(content, true),
    /DESTINATION_CHANGED/
  );
  assert.throws(() => publicationCopy('  ', true), /INVALID_MESSAGE/);
  assert.throws(
    () => publicationCopy(signed + '\n\nextra', true),
    /INVALID_MESSAGE/
  );
  assert.throws(() => publicationCopy(content, true, 'es'), /INVALID_COMMAND/);
});

test('the final message budget preserves every recognition block and defers overflow', () => {
  const budget = editorialBudget('fr-CA');
  assert.equal(editorialBudget(), 2900);
  const english = editorialBudget('en');
  assert.ok(english > budget);
  assert.equal(publicationCopy('a'.repeat(english), true, 'en').length, 2900);
  assert.equal(publicationCopy('a'.repeat(budget), true).length, 2900);
  assert.throws(
    () => publicationCopy('a'.repeat(budget + 1), true),
    /INVALID_MESSAGE/
  );
  const candidates = ['A', 'B'].map((id) => ({
    id,
    contributionId: id,
    name: id,
    title: id,
    body: 'x'.repeat(1360),
    disclosureText: 'Paid'
  }));
  assert.equal(
    selectPublicationRecognitionSources({
      candidates,
      existingSources: [],
      capacity: 2
    }).retained.length,
    2
  );
  const selection = selectPublicationRecognitionSources({
    budget,
    candidates,
    existingSources: [],
    capacity: 2
  });
  assert.deepEqual(selection.retained, [candidates[0]]);
  assert.deepEqual(selection.deferred, [candidates[1]]);
});

test('a missing or modified trial image cannot reach an adapter', async (t) => {
  let requests = 0;
  t.mock.method(globalThis, 'fetch', () => {
    requests++;
    throw new Error('unexpected call');
  });
  const id = randomUUID();
  const { snapshot, prepared } = await sandboxVisual(
    { id, publication_format: 'individual_text' },
    'fr-CA'
  );
  assert.equal(snapshot.derivedHash, prepared.sha256);
  assert.deepEqual([prepared.width, prepared.height], [1122, 1402]);
  const job = {
    feedId,
    mode: 'live',
    mediaId: id,
    mediaDerivedHash: prepared.sha256,
    sandboxPublication: { locale: 'fr-CA', editorialMessage: content },
    message: publicationCopy(content, true)
  };
  await assert.rejects(
    sendDelivery(feedConfig(feedId, ordinary).config, job, prepared.bytes),
    /DESTINATION_CHANGED/
  );
  await assert.rejects(
    sendDelivery(
      feedConfig(feedId, live).config,
      { ...job, sandboxPublication: undefined, message: content },
      prepared.bytes
    ),
    /DESTINATION_CHANGED/
  );
  for (const bytes of [null, Buffer.from('wrong-image')]) {
    await assert.rejects(
      sendDelivery(feedConfig(feedId, live).config, job, bytes),
      /MEDIA_CHANGED/
    );
  }
  assert.equal(requests, 0);
});
