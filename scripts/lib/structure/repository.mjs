import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  writeFileSync
} from 'node:fs';
import { join } from 'node:path';
import { compareFiles, limits, measure } from './metrics.mjs';

const maxFile = 1024 * 1024;
const maxBuffer = 32 * maxFile;
const sources = /^(apps|packages|scripts|tests)\/.*\.(?:[mc]?[jt]s|[jt]sx)$/;

export function git(root, ...args) {
  return execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer
  }).trimEnd();
}

export function stateDirectory(root) {
  return join(git(root, 'rev-parse', '--absolute-git-dir'), 'openg7-structure');
}

export function save(path, data) {
  const temporary = path + '.' + process.pid + '.tmp';
  writeFileSync(temporary, JSON.stringify(data, null, 2) + '\n', {
    flag: 'wx',
    mode: 0o600
  });
  renameSync(temporary, path);
}

function tree(root, revision, selected) {
  const files = [];
  const listing = git(
    root,
    'ls-tree',
    '-rlz',
    revision,
    '--',
    'apps',
    'packages',
    'scripts',
    'tests'
  );
  for (const record of listing.split('\0')) {
    const match = /^100(?:644|755) blob ([\da-f]+) +(\d+)\t([\s\S]+)$/.exec(
      record
    );
    if (!match) continue;
    const [, oid, size, file] = match;
    if (!sources.test(file) || /\.d\.[cm]?ts$/.test(file)) continue;
    if (!selected || selected.has(file))
      files.push({ file, oid, size: Number(size) });
  }
  return files;
}

function readBatch(root, entries, files) {
  const data = execFileSync('git', ['cat-file', '--batch'], {
    cwd: root,
    input: entries.map(({ oid }) => oid + '\n').join(''),
    maxBuffer,
    stdio: ['pipe', 'pipe', 'pipe']
  });
  let cursor = 0;
  for (const { file, oid, size } of entries) {
    const end = data.indexOf(10, cursor);
    if (
      end < 0 ||
      data.toString('ascii', cursor, end) !== oid + ' blob ' + size
    )
      throw new Error('Objet Git incomplet.');
    const content = data.toString('utf8', end + 1, end + 1 + size);
    cursor = end + size + 2;
    files.set(file, measure(file, content));
  }
}

function snapshot(root, revision, selected, changes = []) {
  const entries = tree(root, revision, selected);
  const files = new Map();
  const skipped = [];
  let chunk = [],
    size = 0;
  for (const entry of entries) {
    if (entry.size > maxFile) {
      skipped.push(entry.file);
      continue;
    }
    if (size + entry.size > maxBuffer / 2 || chunk.length >= 1000) {
      readBatch(root, chunk, files);
      chunk = [];
      size = 0;
    }
    chunk.push(entry);
    size += entry.size;
  }
  if (chunk.length) readBatch(root, chunk, files);
  // The only worktree reads allowed here are the already verified proposal files.
  for (const file of changes) {
    const content = readFileSync(join(root, file));
    if (content.length > maxFile)
      throw new Error('Proposition trop volumineuse.');
    files.set(file, measure(file, content.toString('utf8')));
  }
  compareFiles(files);
  return { files, skipped };
}

export function proposalMetrics(root, sha, changes) {
  const { files, skipped } = snapshot(root, sha, null, changes);
  if (skipped.length) throw new Error('Graphe incomplet.');
  return new Map(changes.map((file) => [file, files.get(file).metrics]));
}

function baseline(root, mode, sha, reference) {
  if (mode === 'all') return null;
  if (mode === 'pr') {
    const base = git(
      root,
      'rev-parse',
      '--verify',
      '--end-of-options',
      reference + '^{commit}'
    );
    return git(root, 'merge-base', base, sha);
  }
  // The first parent is the previous state on this branch, including on merges.
  const parent = git(root, 'rev-list', '--parents', '-1', sha).split(' ')[1];
  if (!parent && git(root, 'rev-parse', '--is-shallow-repository') === 'true')
    throw new Error('Parent Git absent de la copie superficielle.');
  return parent ?? null;
}

export function analyze(root, mode, reference = 'main') {
  const sha = git(root, 'rev-parse', '--verify', 'HEAD');
  const base = baseline(root, mode, sha, reference);
  const changed = base
    ? new Set(
        git(
          root,
          'diff-tree',
          '-r',
          '--no-renames',
          '--name-only',
          '--diff-filter=AMT',
          '-z',
          base,
          sha,
          '--'
        ).split('\0')
      )
    : null;
  const selection = mode === 'commit' ? changed : null;
  const { files, skipped } = snapshot(root, sha, selection);
  const previous = base && files.size ? snapshot(root, base, selection) : null;
  const rows = [...files.values()]
    .map(({ metrics }) => metrics)
    .filter(({ file }) => !changed || changed.has(file));
  const counts = {};
  for (const row of rows) {
    const before = previous?.files.get(row.file)?.metrics;
    for (const signal of row.signals)
      counts[signal] = (counts[signal] ?? 0) + 1;
    if (changed) {
      row.worse = row.signals.filter(
        (key) =>
          !before?.signals.includes(key) ||
          (typeof row[key] === 'number' && row[key] > before[key])
      );
    }
  }
  const omitted = skipped.filter((file) => !changed || changed.has(file));
  return {
    mode,
    sha,
    base,
    date: new Date().toISOString(),
    limits,
    total: rows.length + omitted.length,
    processed: rows.length,
    graphSize: files.size,
    skipped,
    counts,
    regressions: rows.filter((row) => row.worse?.length).length,
    flagged: rows.filter(({ signals }) => signals.length).length,
    rows
  };
}

export function record(root, report) {
  const directory = join(stateDirectory(root), 'reports');
  mkdirSync(directory, { recursive: true });
  const id = [
    report.mode,
    report.sha,
    report.mode === 'pr' ? report.base : null
  ]
    .filter(Boolean)
    .join('-');
  save(join(directory, id + '.json'), report);
}

export function history(root) {
  const directory = join(stateDirectory(root), 'reports');
  let names;
  try {
    names = readdirSync(directory);
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
  return names
    .filter((name) => name.endsWith('.json'))
    .map((name) => {
      const {
        date,
        mode,
        sha,
        processed,
        total,
        flagged,
        regressions,
        counts
      } = JSON.parse(readFileSync(join(directory, name), 'utf8'));
      return {
        date,
        mode,
        sha,
        processed,
        total,
        flagged,
        regressions,
        counts
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}
