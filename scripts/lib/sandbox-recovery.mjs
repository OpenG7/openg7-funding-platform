import { assertLocalDockerEndpoint } from './admin-acceptance.mjs';
import { assertSandboxCleanupLabels, sandboxLabel } from './admin-sandbox.mjs';

const projectPattern =
  /^og7-acceptance-[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const retentionMs = 7 * 24 * 60 * 60 * 1000;
const batchLimit = 3;
const formats = {
  container:
    '{"id":{{json .Id}},"created":{{json .Created}},"labels":{{json .Config.Labels}},"status":{{json .State.Status}},"finished":{{json .State.FinishedAt}}}',
  network:
    '{"id":{{json .Id}},"created":{{json .Created}},"labels":{{json .Labels}},"connected":{{len .Containers}}}'
};

function inspect(readDocker, kind, filter) {
  const list = kind === 'container' ? ['ps', '--all'] : ['network', 'ls'];
  const ids = readDocker([...list, '--quiet', '--filter', filter])
    .split(/\s+/)
    .filter(Boolean);
  if (
    ids.some((id) => !/^[a-f0-9]{12,64}$/.test(id)) ||
    new Set(ids).size !== ids.length
  )
    throw new Error('Invalid sandbox recovery resource identifiers.');
  if (!ids.length) return [];
  const raw = readDocker([
    'inspect',
    '--type',
    kind,
    '--format',
    formats[kind],
    ...ids
  ]);
  let records;
  try {
    records = raw
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  } catch {
    throw new Error('Invalid sandbox recovery inspection.');
  }
  if (
    records.length !== ids.length ||
    ids.some(
      (id) =>
        records.filter(
          (record) =>
            typeof record?.id === 'string' &&
            /^[a-f0-9]{12,64}$/.test(record.id) &&
            record.id.startsWith(id)
        ).length !== 1
    )
  )
    throw new Error('Incomplete sandbox recovery inspection.');
  return records.sort((a, b) => a.id.localeCompare(b.id));
}

function snapshot(readDocker, project, cutoff) {
  const filter = `label=com.docker.compose.project=${project}`;
  const containers = inspect(readDocker, 'container', filter);
  const networks = inspect(readDocker, 'network', filter);
  const resources = [...containers, ...networks];
  try {
    assertSandboxCleanupLabels(
      project,
      resources.map((item) => item.labels)
    );
  } catch {
    return null;
  }
  if (!resources.length) return null;
  const old = (value) =>
    Number.isFinite(Date.parse(value)) &&
    Date.parse(value) > 0 &&
    Date.parse(value) < cutoff;
  if (
    resources.some((item) => !old(item.created)) ||
    containers.some(
      (item) =>
        !['created', 'exited', 'dead'].includes(item.status) ||
        (item.status !== 'created' && !old(item.finished))
    ) ||
    networks.some((item) => item.connected !== 0)
  )
    return null;
  return { containers, networks };
}

/** Opt-in, bounded recovery of abandoned local sandboxes; never removes volumes or images. */
export async function recoverStoppedSandboxes({
  readDocker,
  run,
  endpoint,
  excludeProject,
  apply = false,
  now = Date.now(),
  report = console.log
}) {
  assertLocalDockerEndpoint(endpoint);
  if (!Number.isFinite(now) || now < retentionMs || typeof apply !== 'boolean')
    throw new Error('Invalid sandbox recovery policy.');
  const cutoff = now - retentionMs;
  const discovered = ['container', 'network'].flatMap((kind) =>
    inspect(readDocker, kind, `label=${sandboxLabel}=true`)
  );
  const projects = [
    ...new Set(
      discovered.map((item) => item.labels?.['com.docker.compose.project'])
    )
  ]
    .filter(
      (project) =>
        typeof project === 'string' &&
        projectPattern.test(project) &&
        project !== excludeProject
    )
    .sort();
  const candidates = [];
  for (const project of projects) {
    const observed = snapshot(readDocker, project, cutoff);
    if (observed) candidates.push({ project, observed });
  }
  const selected = candidates.slice(0, batchLimit);
  report(
    `Sandbox recovery ${apply ? 'APPLY' : 'PREVIEW'} at ${new Date(now).toISOString()}: ${candidates.length} eligible project(s), older than 7 days; maximum ${batchLimit} per run. Volumes and images are preserved.`
  );
  for (const { project, observed } of selected)
    report(
      `${project}: ${observed.containers.length} stopped container(s), ${observed.networks.length} unused network(s).`
    );
  if (!apply) {
    if (selected.length)
      report(
        'Use --cleanup-stopped to remove these disposable resources, or --cleanup-only for a preview without starting a sandbox.'
      );
    return { eligible: candidates.length, removed: [] };
  }
  const removed = [];
  for (const { project, observed } of selected) {
    const current = snapshot(readDocker, project, cutoff);
    if (!current || JSON.stringify(current) !== JSON.stringify(observed)) {
      report(`${project}: skipped because its resources changed.`);
      continue;
    }
    try {
      if (current.containers.length)
        await run('docker', [
          'container',
          'rm',
          ...current.containers.map((item) => item.id)
        ]);
      // A new container or changed network stops recovery after a partial removal.
      // Docker's non-forced rm also refuses a container restarted after inspection.
      const remaining = snapshot(readDocker, project, cutoff);
      if (current.networks.length) {
        if (
          !remaining ||
          remaining.containers.length ||
          JSON.stringify(remaining.networks) !==
            JSON.stringify(current.networks)
        )
          throw new Error('Resources changed before network removal.');
        await run('docker', [
          'network',
          'rm',
          ...current.networks.map((item) => item.id)
        ]);
      } else if (remaining)
        throw new Error('New resources appeared during removal.');
      if (
        inspect(
          readDocker,
          'container',
          `label=com.docker.compose.project=${project}`
        ).length ||
        inspect(
          readDocker,
          'network',
          `label=com.docker.compose.project=${project}`
        ).length
      )
        throw new Error('Project resources remain after removal.');
      removed.push(project);
      report(`${project}: removed.`);
    } catch {
      throw new Error(
        `Sandbox recovery incomplete for ${project}. Inspect --cleanup-only before retrying; no automatic retry was made.`
      );
    }
  }
  return { eligible: candidates.length, removed };
}
