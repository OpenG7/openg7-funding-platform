#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { preparePreflightRepair } from './prepare-preflight-repair.mjs';
import {
  fundingImagePruneCommands,
  isLocalDockerSocket,
  readComposeProject
} from './lib/docker-config.mjs';
import { readDockerConfiguration } from './lib/docker-environment.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
try {
  const args = process.argv.slice(2);
  const webOnly = args[0] === '--web-only';
  if (webOnly) args.shift();
  const shortcut = webOnly ? 'yarn 5' : 'yarn 4';
  const usage = `Usage : ${shortcut} [--dry-run | --help]`;
  if (
    args.length > 1 ||
    args.some((arg) => !['--dry-run', '--help'].includes(arg))
  )
    throw new Error(usage);
  if (args.includes('--help')) {
    console.log(usage);
    process.exit(0);
  }
  const configuration = readDockerConfiguration({ cwd: root });
  const development = configuration.FUNDING_PLATFORM_ENV === 'development';
  if (!webOnly && !development)
    throw new Error(`${shortcut} exige FUNDING_PLATFORM_ENV=development.`);
  if (!webOnly && (process.env.DOCKER_HOST || process.env.DOCKER_CONTEXT))
    throw new Error(
      `${shortcut} refuse les substitutions DOCKER_HOST et DOCKER_CONTEXT.`
    );
  const context = spawnSync('docker', ['context', 'inspect'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true
  });
  let endpoint;
  try {
    if (context.error || context.status !== 0) throw new Error();
    endpoint =
      (!process.env.DOCKER_CONTEXT && process.env.DOCKER_HOST) ||
      JSON.parse(context.stdout)[0].Endpoints.docker.Host;
  } catch {
    throw new Error('Impossible de vérifier la cible Docker locale.');
  }
  const local = isLocalDockerSocket(endpoint);
  if (!webOnly && !local)
    throw new Error(
      `${shortcut} exige un socket Docker local (unix ou named pipe).`
    );
  const dryRun = args.includes('--dry-run');
  const env = { ...process.env };
  if (local) {
    delete env.DOCKER_CONTEXT;
    env.DOCKER_HOST = endpoint;
  }
  const run = (command, argv, failure) => {
    if (dryRun && command === 'docker') {
      console.log('docker ' + argv.join(' '));
      return;
    }
    const result = spawnSync(command, argv, {
      cwd: root,
      env,
      stdio: 'inherit',
      windowsHide: true
    });
    if (result.error || result.signal || result.status !== 0)
      throw new Error(failure);
  };
  const failure = 'Reconstruction Docker échouée.';
  if (webOnly) {
    const cleanup =
      local && development
        ? fundingImagePruneCommands(
            readComposeProject(['compose'], env, root),
            true
          )
        : [];
    run(
      'docker',
      [
        'compose',
        'up',
        '-d',
        '--build',
        '--force-recreate',
        '--no-deps',
        'web'
      ],
      failure
    );
    for (const { command, args: pruneArgs } of cleanup)
      run(
        command,
        pruneArgs,
        'Reconstruction terminée, nettoyage des images échoué.'
      );
  } else {
    const { revision } = preparePreflightRepair(root, { check: dryRun });
    console.log(`Révision Funding : ${revision}`);
    env.FUNDING_PLATFORM_ENV = 'development';
    env.PREFLIGHT_REPAIR_SOURCE_REVISION = revision;
    run(
      process.execPath,
      [
        'scripts/docker-recreate.mjs',
        '--build',
        '--prune-images',
        ...(dryRun ? ['--dry-run'] : [])
      ],
      failure
    );
  }
} catch (error) {
  console.error(
    error instanceof Error && !('status' in error)
      ? error.message
      : 'Préparation impossible : vérifiez Git et la racine Funding.'
  );
  process.exitCode = 1;
}
