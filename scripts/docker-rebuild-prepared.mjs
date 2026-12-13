#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { preparePreflightRepair } from './prepare-preflight-repair.mjs';
import { readDockerConfiguration } from './lib/docker-environment.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
try {
  const args = process.argv.slice(2);
  if (
    args.length > 1 ||
    args.some((arg) => !['--dry-run', '--help'].includes(arg))
  )
    throw new Error('Usage : yarn 4 [--dry-run | --help]');
  if (args.includes('--help')) {
    console.log('Usage : yarn 4 [--dry-run | --help]');
    process.exit(0);
  }
  const configuration = readDockerConfiguration({ cwd: root });
  if (configuration.FUNDING_PLATFORM_ENV !== 'development')
    throw new Error('yarn 4 exige FUNDING_PLATFORM_ENV=development.');
  if (process.env.DOCKER_HOST || process.env.DOCKER_CONTEXT)
    throw new Error(
      'yarn 4 refuse les substitutions DOCKER_HOST et DOCKER_CONTEXT.'
    );
  const context = spawnSync('docker', ['context', 'inspect'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true
  });
  let endpoint;
  try {
    if (context.error || context.status !== 0) throw new Error();
    endpoint = JSON.parse(context.stdout)[0].Endpoints.docker.Host;
  } catch {
    throw new Error('Impossible de vérifier la cible Docker locale.');
  }
  if (
    !/^unix:\/\/\//.test(endpoint) &&
    !/^npipe:\/\/\/\/\.\/pipe\//.test(endpoint)
  )
    throw new Error(
      'yarn 4 exige un socket Docker local (unix ou named pipe).'
    );
  const dryRun = args.includes('--dry-run');
  const { revision } = preparePreflightRepair(root, { check: dryRun });
  console.log(`Révision Funding : ${revision}`);
  const result = spawnSync(
    process.execPath,
    [
      'scripts/docker-recreate.mjs',
      '--build',
      ...(dryRun ? ['--dry-run'] : [])
    ],
    {
      cwd: root,
      env: {
        ...process.env,
        DOCKER_HOST: endpoint,
        FUNDING_PLATFORM_ENV: 'development',
        PREFLIGHT_REPAIR_SOURCE_REVISION: revision
      },
      stdio: 'inherit',
      windowsHide: true
    }
  );
  if (result.error || result.signal || result.status !== 0)
    throw new Error('Reconstruction Docker échouée.');
} catch (error) {
  console.error(
    error instanceof Error && !('status' in error)
      ? error.message
      : 'Préparation impossible : vérifiez Git et la racine Funding.'
  );
  process.exitCode = 1;
}
