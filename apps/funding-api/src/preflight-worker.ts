import { pathToFileURL } from 'node:url';

import pg from 'pg';

import { createCalendarAiRelay } from './preflight/calendar-ai.js';
import { assertProductionDatabasePrivileges } from './database-runtime-security.js';
import { PreflightClient } from './preflight/client.js';
import {
  assertPreflightProducerActivation,
  loadPreflightConfig,
  PreflightConfigurationError
} from './preflight/config.js';
import { producerSettingsFromEnv } from './preflight/source.js';
import { createPreflightConnectorWorker } from './preflight/worker.js';
import { assertPreflightSchema } from './preflight/repository.js';
import { PublicationWorkshopService } from './preflight/workshop.js';

const failureCodes = new Set([
  'PREFLIGHT_DATABASE_REQUIRED',
  'PREFLIGHT_SCHEMA_REQUIRED',
  'PREFLIGHT_WORKER_CONFIGURATION_INVALID',
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  '28P01',
  '42501',
  '42P01',
  '42703',
  '23502',
  '23503',
  '23505',
  '23514',
  '53300',
  '57P01',
  '57014'
]);

/** Never serialize provider messages, query details, URLs or stack traces. */
export function preflightWorkerFailureCode(error: unknown): string {
  if (error instanceof PreflightConfigurationError)
    return 'PREFLIGHT_CONFIGURATION_INVALID';
  if (
    error &&
    typeof error === 'object' &&
    'code' in error &&
    typeof error.code === 'string' &&
    failureCodes.has(error.code)
  )
    return error.code;
  if (error instanceof Error && failureCodes.has(error.message))
    return error.message;
  return 'PREFLIGHT_WORKER_INTERNAL_ERROR';
}

export async function runPreflightWorker(
  env: NodeJS.ProcessEnv = process.env
): Promise<void> {
  let phase = 'configuration';
  try {
    await runWorker(env, (value) => {
      phase = value;
    });
  } catch (error) {
    console.error(
      JSON.stringify({
        event: 'preflight.worker_failed',
        phase,
        code: preflightWorkerFailureCode(error)
      })
    );
    throw error;
  }
}

async function runWorker(
  env: NodeJS.ProcessEnv,
  phase: (value: string) => void
): Promise<void> {
  assertPreflightProducerActivation(env);
  const config = loadPreflightConfig(env);
  if (!config.enabled) {
    console.info(JSON.stringify({ event: 'preflight.worker_disabled' }));
    return;
  }
  if (!env.DATABASE_URL) throw new Error('PREFLIGHT_DATABASE_REQUIRED');
  const pool = new pg.Pool({
    connectionString: env.DATABASE_URL,
    max: 5,
    connectionTimeoutMillis: 5000,
    statement_timeout: 15000,
    idle_in_transaction_session_timeout: 15000
  });
  pool.on('error', (error) =>
    console.error(
      JSON.stringify({
        event: 'preflight.database_pool_error',
        code: preflightWorkerFailureCode(error)
      })
    )
  );
  const client = new PreflightClient(config);
  const workshop = config.editorialConnector
    ? new PublicationWorkshopService(pool, config, { client })
    : undefined;
  const worker = createPreflightConnectorWorker({
    pool,
    settings: producerSettingsFromEnv(env),
    client,
    workshop,
    calendar: createCalendarAiRelay(pool, config, client),
    requestTimeoutMs: config.requestTimeoutMs,
    log: (record) => console.info(JSON.stringify(record))
  });
  let stopping = false;
  const stop = () => {
    stopping = true;
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  try {
    phase('database_privileges');
    await assertProductionDatabasePrivileges(
      pool,
      (env.FUNDING_PLATFORM_ENV ?? env.NODE_ENV) === 'production'
    );
    phase('schema');
    await assertPreflightSchema(pool);
    phase('workshop');
    await workshop?.ready();
    phase('settings');
    if (config.administrativeControl)
      await pool.query(
        'SELECT tenant_id,enabled,version FROM preflight_connector_settings LIMIT 0'
      );
    console.info(JSON.stringify({ event: 'preflight.worker_started' }));
    while (!stopping) {
      phase('tick');
      await worker.tick();
      if (!stopping) await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  } finally {
    process.removeListener('SIGINT', stop);
    process.removeListener('SIGTERM', stop);
    await worker.stop();
    await pool.end();
  }
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  void runPreflightWorker().catch(() => {
    process.exitCode = 1;
  });
}
