import {
  constants,
  openSync,
  closeSync,
  fstatSync,
  lstatSync,
  readSync
} from 'node:fs';

/** Private backend configuration. Disabled means no network calls and no secrets required. */
export interface DisabledPreflightConfig {
  readonly enabled: false;
}
export interface EnabledPreflightConfig {
  readonly enabled: true;
  readonly administrativeControl?: boolean;
  readonly initiallyEnabled?: boolean;
  /** Editorial requests use the connector's shared control and source ledger. */
  readonly editorialConnector?: boolean;
  readonly baseUrl: string;
  readonly tenantId: string;
  readonly tokenUrl: string;
  readonly clientId: string;
  readonly clientSecret: string;
  readonly scope?: string;
  readonly requestTimeoutMs: number;
  readonly maxCostUsd: number;
}
export type PreflightConfig = DisabledPreflightConfig | EnabledPreflightConfig;

export class PreflightConfigurationError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'PreflightConfigurationError';
  }
}

/** Read a bounded regular secret file; failures disclose neither its path nor its contents. */
function readPreflightClientSecret(env: NodeJS.ProcessEnv): string | undefined {
  const path = env.PREFLIGHT_CLIENT_SECRET_FILE;
  if (!path) return env.PREFLIGHT_CLIENT_SECRET;
  if (env.PREFLIGHT_CLIENT_SECRET)
    throw new PreflightConfigurationError('preflight_client_secret_ambiguous');
  let descriptor: number | undefined;
  try {
    if (lstatSync(path).isSymbolicLink()) throw new Error();
    descriptor = openSync(
      path,
      constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0)
    );
    const stat = fstatSync(descriptor);
    if (
      !stat.isFile() ||
      stat.size > 4096 ||
      (process.platform !== 'win32' && (stat.mode & 0o077) !== 0)
    )
      throw new Error();
    const buffer = Buffer.alloc(4097);
    const length = readSync(descriptor, buffer, 0, buffer.length, 0);
    if (length > 4096) throw new Error();
    const value = buffer.subarray(0, length).toString('utf8').trim();
    if (!value || /[\r\n\u0000]/.test(value)) throw new Error();
    return value;
  } catch {
    throw new PreflightConfigurationError(
      'preflight_client_secret_file_invalid'
    );
  } finally {
    if (descriptor !== undefined) closeSync(descriptor);
  }
}

function flag(value: string | undefined, name: string): boolean {
  if (value == null || value === 'false') return false;
  if (value === 'true') return true;
  throw new PreflightConfigurationError(`${name}_invalid`);
}

/** Validate opt-ins; when combined, the connector owns the editorial transport. */
export function assertPreflightProducerActivation(
  env: NodeJS.ProcessEnv = process.env
): void {
  flag(env.PREFLIGHT_ENABLED, 'preflight_enabled');
  flag(env.PREFLIGHT_CONTROL_ENABLED, 'preflight_control_enabled');
  flag(env.PREFLIGHT_WORKSHOP_ENABLED, 'preflight_workshop_enabled');
}
function required(value: string | undefined, name: string, max = 4096): string {
  if (!value || !value.trim() || value.length > max)
    throw new PreflightConfigurationError(`${name}_required`);
  return value;
}
function endpoint(
  raw: string | undefined,
  name: string,
  localAllowed: boolean
): string {
  let url: URL;
  try {
    url = new URL(required(raw, name));
  } catch {
    throw new PreflightConfigurationError(`${name}_invalid`);
  }
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !(
      url.protocol === 'https:' ||
      (localAllowed &&
        url.protocol === 'http:' &&
        ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname))
    )
  ) {
    throw new PreflightConfigurationError(`${name}_secure_url_required`);
  }
  return url.toString();
}

export function loadPreflightConfig(
  env: NodeJS.ProcessEnv = process.env
): PreflightConfig {
  const enabled = flag(env.PREFLIGHT_ENABLED, 'preflight_enabled');
  const administrativeControl = flag(
    env.PREFLIGHT_CONTROL_ENABLED,
    'preflight_control_enabled'
  );
  if (!enabled && !administrativeControl) return { enabled: false };
  assertPreflightProducerActivation(env);
  const platform = env.FUNDING_PLATFORM_ENV ?? env.NODE_ENV ?? 'development';
  if (!['development', 'test', 'production'].includes(platform))
    throw new PreflightConfigurationError('preflight_environment_invalid');
  const insecureLocal = flag(
    env.PREFLIGHT_ALLOW_INSECURE_LOCAL,
    'preflight_allow_insecure_local'
  );
  if (
    insecureLocal &&
    (platform === 'production' || env.NODE_ENV === 'production')
  )
    throw new PreflightConfigurationError('preflight_insecure_local_forbidden');
  const tenantId = required(
    env.PREFLIGHT_TENANT_ID,
    'preflight_tenant_id',
    128
  ).trim();
  const clientId = required(
    env.PREFLIGHT_CLIENT_ID,
    'preflight_client_id',
    256
  ).trim();
  const clientSecret = required(
    readPreflightClientSecret(env),
    'preflight_client_secret'
  );
  const timeout = Number(env.PREFLIGHT_REQUEST_TIMEOUT_MS ?? '10000');
  if (!Number.isInteger(timeout) || timeout < 100 || timeout > 60000)
    throw new PreflightConfigurationError('preflight_request_timeout_invalid');
  const scope = env.PREFLIGHT_SCOPE?.trim();
  if (scope && scope.length > 1000)
    throw new PreflightConfigurationError('preflight_scope_invalid');
  const maxCostUsd = Number(env.PREFLIGHT_MAX_COST_USD ?? '0.5');
  if (!Number.isFinite(maxCostUsd) || maxCostUsd < 0 || maxCostUsd > 100)
    throw new PreflightConfigurationError('preflight_max_cost_invalid');
  return {
    enabled: true,
    ...(env.PREFLIGHT_WORKSHOP_ENABLED === 'true'
      ? { editorialConnector: true }
      : {}),
    ...(administrativeControl
      ? { administrativeControl, initiallyEnabled: enabled }
      : {}),
    baseUrl: endpoint(
      env.PREFLIGHT_URL,
      'preflight_url',
      insecureLocal
    ).replace(/\/$/, ''),
    tokenUrl: endpoint(
      env.PREFLIGHT_TOKEN_URL,
      'preflight_token_url',
      insecureLocal
    ),
    tenantId,
    clientId,
    clientSecret,
    requestTimeoutMs: timeout,
    maxCostUsd,
    ...(scope ? { scope } : {})
  };
}
