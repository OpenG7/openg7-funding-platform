import { fundingBaseTranslations } from './support/funding-base-translations.mjs';
import { translatedUiSource } from './support/translated-ui-source.mjs';
import { readFundingApiSource } from './support/funding-api-source.mjs';
import { readAdminSurfaceSource } from './support/admin-surface-source.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const read = (path) => fs.readFileSync(path, 'utf8');
const readPage = () => readAdminSurfaceSource('assistant');

const assertIncludesAll = (source, values, label) => {
  source = translatedUiSource(source);
  for (const value of values) {
    assert.ok(source.includes(value), `${label} must include ${value}`);
  }
};

test('the assistant is wired into the Angular admin shell', () => {
  const routes = read('apps/funding-web/src/app/admin.routes.ts');
  const nav = read(
    'apps/funding-web/src/app/features/funding/components/admin-nav/admin-navigation.ts'
  );
  const service = [
    'funding-admin.service.ts',
    'funding-admin-assistant.client.ts'
  ]
    .map((file) =>
      read(`apps/funding-web/src/app/features/funding/services/${file}`)
    )
    .join('\n');
  const page = readPage();

  assertIncludesAll(
    routes,
    ['fundraiser/assistant', 'AdminAssistantPageComponent'],
    'app.routes.ts'
  );
  assertIncludesAll(
    nav,
    ['/admin/fundraiser/assistant', "key: 'assistant'"],
    'admin-nav'
  );
  assertIncludesAll(
    service,
    [
      'getAssistantSummary',
      'queryAssistant',
      'prepareAssistantDraft',
      '/admin/assistant/summary',
      '/admin/assistant/query',
      '/admin/assistant/prepare'
    ],
    'funding-admin.service'
  );
  assertIncludesAll(
    page,
    [
      'openg7-admin-assistant-page',
      'getWorkQueue',
      'WORK_QUEUE_TYPES',
      'WORK_QUEUE_PRIORITIES',
      'Poser une question',
      'openg7-admin-drawer'
    ],
    'admin-assistant-page'
  );
  assertIncludesAll(
    read('packages/funding-core/src/admin-work-queue.ts'),
    [
      'sponsorship_needs_info',
      'sponsorship_needs_review',
      'publication_needs_preparation',
      'publication_late',
      'email_delivery_failed',
      'financial_data_warning'
    ],
    'admin work queue catalogue'
  );
});

test('the assistant prepares drafts (iteration 2) as generation only', () => {
  const api = readFundingApiSource();
  const preparation = read(
    'apps/funding-api/src/admin-assistant/preparation.service.ts'
  );
  const page = readPage();

  assertIncludesAll(
    api,
    [
      '/admin/assistant/prepare',
      '/api/admin/assistant/prepare',
      'prepareAdminAssistantDraft',
      "'admin_assistant.prepare'"
    ],
    'assistant prepare endpoint'
  );
  assertIncludesAll(
    preparation,
    ['sent: false', 'published: false', 'persisted: false', 'GENERATION ONLY'],
    'preparation.service'
  );
  assertIncludesAll(
    page,
    [
      'prepare_reminder',
      'openg7-admin-assistant-draft',
      'prepareAssistantDraft'
    ],
    'admin-assistant-page prepare UI'
  );
});

test('the admin assistant page exposes every required UI state', () => {
  const page = readPage();
  const operationalQueueRoot =
    'apps/funding-web/src/app/features/funding/components/admin-operational-queue/';
  const operationalQueue = [
    read(operationalQueueRoot + 'admin-operational-queue.component.ts'),
    read(operationalQueueRoot + 'admin-operational-queue.component.html'),
    read('apps/funding-web/src/assets/i18n/admin-operational-queue.fr-CA.json'),
    read('apps/funding-web/src/assets/i18n/admin-operational-queue.en.json')
  ].join('\n');
  assertIncludesAll(
    `${page}\n${operationalQueue}`,
    [
      "summaryState() === 'loading'",
      "summaryState() === 'error'",
      "answerState() === 'loading'",
      "t('noHuman')",
      'humanNotObserved'
    ],
    'admin-assistant and operational-queue states'
  );
  for (const language of ['fr-CA', 'en']) {
    const labels = fundingBaseTranslations(language).admin.context.queryStatus;
    for (const status of [
      'ok',
      'assistant_disabled',
      'provider_not_configured',
      'no_results',
      'timeout',
      'provider_error'
    ])
      assert.ok(labels[status]);
  }
});

test('the API exposes the read-only assistant endpoints with guards', () => {
  const api = readFundingApiSource();
  assertIncludesAll(
    api,
    [
      '/admin/assistant/summary',
      '/api/admin/assistant/summary',
      '/admin/assistant/query',
      '/api/admin/assistant/query',
      'buildAdminAssistantSummary',
      'runAdminAssistantQuery',
      'recordAdminAssistantAudit',
      'adminAssistantConfig.maxMessageLength'
    ],
    'assistant endpoints'
  );
  // The query endpoint must never GET, and the summary must stay behind admin
  // access (deterministic fallback still requires authentication).
  assert.ok(
    api.includes("entityType: 'admin_assistant'"),
    'assistant usage must be audited'
  );
});

test('the assistant ships disabled by default and never exposes the API key', () => {
  const env = read('.env.example');
  assertIncludesAll(
    env,
    [
      'ADMIN_AI_ASSISTANT_ENABLED=false',
      'ADMIN_AI_PROVIDER=',
      'ADMIN_AI_MODEL=',
      'ADMIN_AI_API_KEY=',
      'ADMIN_AI_MAX_TOOL_CALLS=',
      'ADMIN_AI_TIMEOUT_MS=',
      'ADMIN_AI_MAX_MESSAGE_LENGTH=',
      'ADMIN_AI_MAX_ITEMS_PER_TOOL='
    ],
    '.env.example'
  );

  const config = read('apps/funding-api/src/admin-assistant/config.ts');
  assert.ok(
    config.includes('never logged'),
    'the config must document that the API key is never logged'
  );
  const provider = read('apps/funding-api/src/admin-assistant/provider.ts');
  assert.ok(
    !provider.includes('ADMIN_AI_API_KEY'),
    'provider selection must use the private credential from validated configuration'
  );
});
