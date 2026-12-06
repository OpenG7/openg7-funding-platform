import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile, rename } from 'node:fs/promises';

export function dockerCommand(
  args,
  cwd,
  timeout = 150000,
  environment = process.env
) {
  return new Promise((resolve, reject) => {
    const env = { ...environment };
    for (const key of [
      'DOCKER_HOST',
      'DOCKER_CONTEXT',
      ...(args[0] === '--host' ? [] : ['DOCKER_TLS_VERIFY', 'DOCKER_CERT_PATH'])
    ])
      delete env[key];
    execFile(
      'docker',
      args,
      { cwd, timeout, env, windowsHide: true, maxBuffer: 1024 * 1024 },
      (error, stdout) =>
        error ? reject(new Error('DOCKER_UNAVAILABLE')) : resolve(stdout)
    );
  });
}

export function composeState(output, services) {
  const trimmed = output.trim();
  const rows = trimmed
    ? trimmed.startsWith('[')
      ? JSON.parse(trimmed)
      : trimmed.split(/\r?\n/).map((line) => JSON.parse(line))
    : [];
  if (!Array.isArray(rows)) throw new Error('INVALID_DOCKER_STATE');
  const selected = rows.filter((row) => services.includes(row.Service));
  if (
    !selected.length ||
    selected.every((row) => ['exited', 'created', 'dead'].includes(row.State))
  )
    return 'stopped';
  if (
    services.every((service) =>
      selected.some((row) => row.Service === service)
    ) &&
    selected.every((row) => row.State === 'running' && row.Health === 'healthy')
  )
    return 'running';
  return 'unknown';
}

/** One durable journal, one agent process. An interrupted start is never replayed. */
export async function createPreflightRuntime(config, run = dockerCommand) {
  const fingerprint = createHash('sha256')
    .update(
      JSON.stringify({
        environment: config.environment,
        target: config.target,
        context: config.context,
        ...(config.dockerHost ? { dockerHost: config.dockerHost } : {}),
        root: config.root,
        project: config.project,
        envFile: config.envFile,
        files: config.files,
        profiles: [...config.profiles].sort(),
        services: [...config.services].sort()
      })
    )
    .digest('hex');
  let journal = { fingerprint, operations: [] };
  try {
    journal = JSON.parse(await readFile(config.stateFile, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (journal.fingerprint !== fingerprint || !Array.isArray(journal.operations))
    throw new Error('INVALID_RUNTIME_JOURNAL');
  let writing = Promise.resolve();
  const save = () => {
    const snapshot = JSON.stringify(journal);
    writing = writing
      .catch(() => {})
      .then(async () => {
        await writeFile(config.stateFile + '.tmp', snapshot, { mode: 0o600 });
        await rename(config.stateFile + '.tmp', config.stateFile);
      });
    return writing;
  };
  for (const operation of journal.operations) {
    if (operation.state === 'starting') operation.state = 'uncertain';
  }
  await save();
  let accepting = false;
  let active = Promise.resolve();
  const args = [
    ...(config.dockerHost
      ? ['--host', config.dockerHost]
      : ['--context', config.context]),
    'compose',
    '--project-directory',
    config.root,
    '--project-name',
    config.project,
    '--env-file',
    config.envFile,
    ...config.files.flatMap((file) => ['-f', file]),
    ...config.profiles.flatMap((profile) => ['--profile', profile])
  ];
  const observe = async () => {
    try {
      return composeState(
        await run(
          [...args, 'ps', '--all', '--format', 'json', ...config.services],
          config.root,
          10000
        ),
        config.services
      );
    } catch {
      return 'unknown';
    }
  };
  const publicOperation = (operation) =>
    operation
      ? {
          requestId: operation.requestId,
          state: operation.state,
          startedAt: operation.startedAt,
          finishedAt: operation.finishedAt
        }
      : null;
  const status = async (requestId) => {
    const state = await observe();
    if (
      !accepting &&
      state === 'running' &&
      journal.operations.some((op) => op.state === 'uncertain')
    ) {
      for (const op of journal.operations)
        if (op.state === 'uncertain') {
          op.state = 'succeeded';
          op.finishedAt = new Date().toISOString();
        }
      await save();
    }
    return {
      environment: config.environment,
      target: config.target,
      state,
      observedAt: new Date().toISOString(),
      operation: publicOperation(
        requestId
          ? journal.operations.find((op) => op.requestId === requestId)
          : journal.operations.at(-1)
      )
    };
  };
  const start = async (requestId, actor) => {
    const previous = journal.operations.find(
      (op) => op.requestId === requestId
    );
    if (previous) {
      if (previous.actor !== actor) throw new Error('REQUEST_CONFLICT');
      return status(requestId);
    }
    if (
      accepting ||
      journal.operations.some((op) =>
        ['starting', 'uncertain'].includes(op.state)
      )
    )
      throw new Error('OPERATION_PENDING');
    // The durable journal is intentionally bounded; an operator must archive it before more starts.
    if (journal.operations.length >= 1000) throw new Error('JOURNAL_FULL');
    accepting = true;
    try {
      const state = await observe();
      if (state === 'unknown') throw new Error('STATE_UNKNOWN');
      const operation = {
        requestId,
        actor,
        state: state === 'running' ? 'succeeded' : 'starting',
        startedAt: new Date().toISOString(),
        finishedAt: state === 'running' ? new Date().toISOString() : null
      };
      journal.operations.push(operation);
      await save(); // No process is launched unless the audit receipt is durable.
      if (state !== 'running') {
        active = (async () => {
          try {
            await run(
              [
                ...args,
                'up',
                '-d',
                '--no-deps',
                '--no-build',
                '--pull',
                'never',
                '--no-recreate',
                '--wait',
                '--wait-timeout',
                '120',
                ...config.services
              ],
              config.root
            );
            operation.state =
              (await observe()) === 'running' ? 'succeeded' : 'uncertain';
          } catch {
            operation.state = 'uncertain';
          }
          operation.finishedAt = new Date().toISOString();
          try {
            await save();
          } catch {
            operation.state = 'uncertain';
          }
        })();
      }
      return status(requestId);
    } finally {
      accepting = false;
    }
  };
  return {
    status,
    start,
    drain: async () => {
      await active;
      await writing;
    }
  };
}
