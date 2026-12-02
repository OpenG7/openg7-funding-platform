import {
  assertPreflightProducerActivation,
  loadPreflightConfig,
  PreflightConfigurationError,
  type PreflightConfig
} from './config.js';

export interface PreflightInboxConfig {
  readonly connection: PreflightConfig;
  readonly consoleUrl: string | null;
}

function consoleUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    )
      throw new Error();
    return url.toString();
  } catch {
    throw new PreflightConfigurationError('preflight_console_url_invalid');
  }
}

/** Inbox activation never changes PREFLIGHT_ENABLED, reserved for the durable connector. */
export function loadPreflightInboxConfig(
  env: NodeJS.ProcessEnv = process.env
): PreflightInboxConfig {
  const enabled = env.PREFLIGHT_INBOX_ENABLED;
  if (enabled != null && enabled !== 'true' && enabled !== 'false')
    throw new PreflightConfigurationError('preflight_inbox_enabled_invalid');
  return {
    consoleUrl: consoleUrl(env.PREFLIGHT_CONSOLE_URL),
    connection: loadPreflightConfig({
      ...env,
      PREFLIGHT_ENABLED: enabled === 'true' ? 'true' : 'false',
      PREFLIGHT_CONTROL_ENABLED: 'false',
      PREFLIGHT_WORKSHOP_ENABLED: 'false'
    })
  };
}

/** Combined opt-ins select one connector-controlled editorial transport. */
export function loadPreflightWorkshopConfig(
  env: NodeJS.ProcessEnv = process.env
): PreflightConfig {
  assertPreflightProducerActivation(env);
  if (
    env.PREFLIGHT_WORKSHOP_ENABLED === 'true' &&
    (env.PREFLIGHT_ENABLED === 'true' ||
      env.PREFLIGHT_CONTROL_ENABLED === 'true')
  )
    return loadPreflightConfig(env);
  return loadPreflightConfig({
    ...env,
    PREFLIGHT_ENABLED: env.PREFLIGHT_WORKSHOP_ENABLED,
    PREFLIGHT_CONTROL_ENABLED: 'false',
    PREFLIGHT_WORKSHOP_ENABLED: 'false'
  });
}
