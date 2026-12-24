import { spawnSync } from 'node:child_process';
import { validateKeycloakConfig } from './keycloak-config.mjs';
import {
  localIdentityHostname,
  validateLocalIdentityConfig
} from './local-identity.mjs';

// Startup and update share configuration; each retains its own choices/defaults.
export function normalizeDockerBuildEnvironment(value) {
  const normalized = value?.trim().toLowerCase();
  if (normalized === 'prod') return 'production';
  if (normalized === 'dev') return 'development';
  return normalized;
}

export function dockerBuildEnvironment(environment, env) {
  return {
    ...env,
    FUNDING_PLATFORM_ENV: environment,
    ANGULAR_CONFIGURATION: environment
  };
}

export const dockerComposeProfileArgs = (useDatabase) =>
  useDatabase ? ['--profile', 'database'] : [];

export const isLocalDockerSocket = (endpoint) =>
  /^(unix:\/\/\/|npipe:\/\/\/\/\.\/pipe\/)/.test(endpoint ?? '');

// Capture both streams privately. The resolved model and diagnostics can include secrets.
export function readComposeProject(compose, env, cwd = process.cwd()) {
  const result = spawnSync(
    'docker',
    [...compose, 'config', '--format', 'json'],
    {
      cwd,
      env,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 30000,
      windowsHide: true
    }
  );
  if (result.error || result.status !== 0) return null;
  try {
    return JSON.parse(result.stdout).name;
  } catch {
    return null;
  }
}

export function fundingImagePruneCommands(project, webOnly = false) {
  if (typeof project !== 'string' || !/^[a-z0-9][a-z0-9_-]*$/.test(project)) {
    console.warn('Projet Compose non vérifié. Nettoyage des images ignoré.');
    return [];
  }
  return (webOnly ? ['web'] : ['web', 'api']).map((service) => ({
    command: 'docker',
    args: [
      'image',
      'prune',
      '-f',
      '--filter',
      'label=com.docker.compose.project=' + project,
      '--filter',
      'label=com.docker.compose.service=' + service
    ]
  }));
}

export function dockerOperationsEnabled(env) {
  // Match the existing Bash switch: unset or empty leaves the worker disabled.
  const value = env.FUNDING_OPERATIONS_WATCHER_ENABLED || 'false';
  if (!['true', 'false'].includes(value))
    throw new Error(
      'FUNDING_OPERATIONS_WATCHER_ENABLED must be true or false.'
    );
  return value === 'true';
}

export function dockerComposeFileArgs(env, { localTls = false } = {}) {
  const identity = validateKeycloakConfig(env);
  const localIdentity =
    identity && env.FUNDING_KEYCLOAK_HOSTNAME === localIdentityHostname;
  if (localIdentity) validateLocalIdentityConfig(env);
  if (localIdentity && !localTls)
    throw new Error(
      'Local identity requires local TLS. Run yarn tls:local:setup --renew --no-restart.'
    );
  const operations = dockerOperationsEnabled(env);
  if (env.COMPOSE_FILE) {
    if (identity)
      throw new Error(
        'Use the managed Keycloak overlay without COMPOSE_FILE; select custom Compose files explicitly.'
      );
    return [];
  }
  if (!identity && !operations && !localTls) return [];
  return [
    '-f',
    'docker-compose.yml',
    ...(localTls ? ['-f', 'docker-compose.local-tls.yml'] : []),
    ...(operations ? ['-f', 'docker-compose.operations.yml'] : []),
    ...(identity ? ['-f', 'docker-compose.identity.yml'] : []),
    ...(localIdentity ? ['-f', 'docker-compose.identity.local.yml'] : [])
  ];
}
