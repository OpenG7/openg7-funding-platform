#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import {
  dockerComposeFileArgs,
  fundingImagePruneCommands,
  isLocalDockerSocket,
  readComposeProject
} from './lib/docker-config.mjs';
import {
  dockerCommandEnvironment,
  readDockerConfiguration
} from './lib/docker-environment.mjs';
import { prepareLocalIdentity } from './lib/local-identity.mjs';
import { prepareLocalInitialUser } from './lib/keycloak-initial-user.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const help = `Usage: yarn docker:recreate [--build] [--prune-images] [--dry-run] [--help]

Recree Web/API avec la configuration .env/shell et les overlays actifs.
Conserve les profils Compose existants, les images et les volumes.
--build reconstruit les images Web/API avant recreation (yarn docker:rebuild).
--prune-images nettoie les images Web/API sans tag apres un build local avec yarn 4.
En HTTPS local, le pilotage Preflight autorise charge .env.preflight-connector.local
et recree aussi son relais; aucune decision d'activation n'est prise.
Avec .env, --dry-run exige Compose, sans contacter le daemon Docker.
`;

try {
  const options = process.argv.slice(2);
  if (
    options.some(
      (option) =>
        !['--help', '-h', '--dry-run', '--build', '--prune-images'].includes(
          option
        )
    )
  )
    throw new Error('Option inconnue. Consulter yarn docker:recreate --help.');
  if (options.includes('--help') || options.includes('-h')) console.log(help);
  else {
    process.chdir(root);
    const shellEnv = { ...process.env };
    const preflightNames = [
      'PREFLIGHT_CONTROL_ENABLED',
      'PREFLIGHT_ENABLED',
      'PREFLIGHT_WORKSHOP_ENABLED'
    ];
    let configurationEnv = readDockerConfiguration({
      env: shellEnv,
      additionalNames: preflightNames
    });
    const compose = [
      'compose',
      ...dockerComposeFileArgs(configurationEnv, {
        localTls:
          configurationEnv.FUNDING_PLATFORM_ENV === 'development' &&
          existsSync('traefik/certs/localhost.pem') &&
          existsSync('traefik/certs/localhost-key.pem')
      })
    ];
    const localIdentity = compose.includes('docker-compose.identity.local.yml');
    if (
      localIdentity &&
      preflightNames.some(
        (name) =>
          configurationEnv[name] !== undefined &&
          !['true', 'false'].includes(configurationEnv[name])
      )
    )
      throw new Error('Preflight switches must be true or false.');
    const connector =
      localIdentity &&
      (configurationEnv.PREFLIGHT_CONTROL_ENABLED === 'true' ||
        configurationEnv.PREFLIGHT_ENABLED === 'true');
    if (connector) {
      const profile = '.env.preflight-connector.local';
      if (!existsSync(profile))
        throw new Error(
          'Preflight local profile required: .env.preflight-connector.local.'
        );
      const stat = lstatSync(profile);
      if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 16384)
        throw new Error('Invalid Preflight local profile.');
      let names;
      try {
        names = Object.keys(parseEnv(readFileSync(profile, 'utf8')));
      } catch {
        throw new Error('Invalid Preflight local profile.');
      }
      if (names.some((name) => !name.startsWith('PREFLIGHT_')))
        throw new Error(
          'Preflight local profile may contain only PREFLIGHT_ settings.'
        );
      const envFiles = [
        ...(shellEnv.COMPOSE_ENV_FILES
          ? shellEnv.COMPOSE_ENV_FILES.split(',')
          : ['.env']),
        profile
      ];
      configurationEnv = readDockerConfiguration({
        env: { ...shellEnv, COMPOSE_ENV_FILES: envFiles.join(',') },
        additionalNames: preflightNames
      });
      if (
        configurationEnv.PREFLIGHT_CONTROL_ENABLED !== 'true' &&
        configurationEnv.PREFLIGHT_ENABLED !== 'true'
      )
        throw new Error(
          'Preflight local profile conflicts with the requested connector configuration.'
        );
      compose.splice(1, 0, ...envFiles.flatMap((file) => ['--env-file', file]));
      compose.push(
        '-f',
        'docker-compose.preflight-inbox.yml',
        '-f',
        'docker-compose.preflight.yml',
        '-f',
        'docker-compose.preflight-connector.identity.local.yml',
        '--profile',
        'preflight'
      );
    }
    const commands = [
      [...compose, 'config', '--quiet'],
      [
        ...compose,
        'up',
        '-d',
        ...(options.includes('--build') ? ['--build'] : []),
        '--force-recreate',
        ...(connector ||
        configurationEnv.FUNDING_KEYCLOAK_PROVISION_USER === 'true'
          ? ['--no-deps']
          : []),
        ...(connector ? ['--wait'] : []),
        'api',
        'web',
        ...(connector ? ['preflight-connector'] : [])
      ]
    ];
    if (options.includes('--prune-images')) {
      if (
        !options.includes('--build') ||
        configurationEnv.FUNDING_PLATFORM_ENV !== 'development' ||
        shellEnv.DOCKER_CONTEXT ||
        !isLocalDockerSocket(shellEnv.DOCKER_HOST)
      )
        throw new Error(
          'Nettoyage réservé à la reconstruction locale préparée par yarn 4.'
        );
      const project = readComposeProject(compose, shellEnv, root);
      for (const { args } of fundingImagePruneCommands(project))
        commands.push(args);
    }
    if (options.includes('--dry-run')) {
      if (localIdentity)
        console.log(
          'node scripts/prepare-local-identity.mjs (before Docker; no files written in dry-run)'
        );
      if (configurationEnv.FUNDING_KEYCLOAK_PROVISION_USER === 'true')
        console.log(
          'Preparation du compte Keycloak et des subjects proprietaires avant l\u2019application (aucun compte modifie ni contact reseau en dry-run).'
        );
      for (const args of commands) console.log(`docker ${args.join(' ')}`);
    } else {
      const commandEnv = { ...configurationEnv };
      if (localIdentity) {
        prepareLocalIdentity({ root, env: commandEnv });
        if (commandEnv.FUNDING_KEYCLOAK_INITIAL_USER_USERNAME) {
          const readiness = spawnSync(
            process.execPath,
            ['scripts/docker-ready.mjs', '--', process.execPath, '--eval', ''],
            {
              cwd: root,
              env: dockerCommandEnvironment(
                commandEnv,
                configurationEnv,
                shellEnv
              ),
              stdio: 'inherit',
              windowsHide: true
            }
          );
          if (readiness.error || readiness.signal || readiness.status !== 0)
            throw new Error(
              'Docker recreation failed before initial-user preparation.'
            );
        }
        prepareLocalInitialUser({ root, env: commandEnv, allowCreate: false });
      }
      if (commandEnv.FUNDING_KEYCLOAK_PROVISION_USER === 'true') {
        const { provisionKeycloakUser } =
          await import('./lib/keycloak-provision-user.mjs');
        await provisionKeycloakUser({
          root,
          env: commandEnv,
          requireEnrollment: commandEnv.FUNDING_PLATFORM_ENV === 'production'
        });
        console.log('Compte Keycloak et subjects proprietaires verifies.');
      }
      for (const args of commands) {
        const result = spawnSync(
          process.execPath,
          ['scripts/docker-ready.mjs', '--', 'docker', ...args],
          {
            cwd: root,
            env: dockerCommandEnvironment(
              commandEnv,
              configurationEnv,
              shellEnv
            ),
            stdio: 'inherit',
            windowsHide: true
          }
        );
        if (result.error || result.signal || result.status !== 0)
          throw new Error(
            args[0] === 'image'
              ? 'Reconstruction terminée, nettoyage des images échoué.'
              : 'Docker recreation failed.'
          );
      }
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
