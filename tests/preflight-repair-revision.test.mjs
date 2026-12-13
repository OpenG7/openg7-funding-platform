import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  existsSync,
  rmSync,
  utimesSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, basename } from 'node:path';
import test from 'node:test';
import { preparePreflightRepair } from '../scripts/prepare-preflight-repair.mjs';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'funding-repair-revision-'));
  t.after(() => {
    assert.equal(dirname(resolve(root)), resolve(tmpdir()));
    assert.ok(basename(root).startsWith('funding-repair-revision-'));
    rmSync(root, { recursive: true, force: true });
  });
  const git = (...args) =>
    execFileSync(
      'git',
      [
        '-c',
        'core.hooksPath=/dev/null',
        '-c',
        'commit.gpgsign=false',
        '-c',
        'user.name=Fixture',
        '-c',
        'user.email=fixture@example.invalid',
        '-C',
        root,
        ...args
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
    ).trim();
  git('init');
  writeFileSync(join(root, '.gitignore'), '.env.*\n');
  writeFileSync(join(root, 'source.txt'), 'initial\n');
  git('add', '.');
  git('commit', '-m', 'Synthetic fixture');
  return { root, git, output: join(root, '.env.preflight-repair.local') };
}

test('repair revision comes from clean HEAD, ignores private files and updates its generated file', (t) => {
  const { root, git, output } = fixture(t);
  writeFileSync(join(root, '.env.private'), 'SYNTHETIC=not-a-secret\n');
  assert.equal(
    preparePreflightRepair(root, { check: true }).revision,
    git('rev-parse', 'HEAD')
  );
  assert.equal(existsSync(output), false);
  const first = preparePreflightRepair(root);
  assert.match(
    readFileSync(output, 'utf8'),
    new RegExp(`PREFLIGHT_REPAIR_SOURCE_REVISION=${first.revision}\\n$`)
  );
  assert.equal(preparePreflightRepair(root).revision, first.revision);
  writeFileSync(join(root, 'source.txt'), 'reviewed change\n');
  git('add', '.');
  git('commit', '-m', 'Reviewed synthetic change');
  assert.throws(() => preparePreflightRepair(root, { check: true }), /périmée/);
  const next = preparePreflightRepair(root);
  assert.notEqual(next.revision, first.revision);
  assert.equal(
    preparePreflightRepair(root, { check: true }).revision,
    next.revision
  );
  assert.equal(git('status', '--porcelain'), '');
  assert.equal(
    readFileSync(join(root, '.env.private'), 'utf8'),
    'SYNTHETIC=not-a-secret\n'
  );
});

test('modified, staged and untracked source refuse preparation without changing the previous revision', (t) => {
  const { root, git, output } = fixture(t);
  preparePreflightRepair(root);
  const before = readFileSync(output, 'utf8');
  writeFileSync(join(root, 'source.txt'), 'unreviewed\n');
  assert.throws(() => preparePreflightRepair(root), /changements locaux/);
  git('add', '.');
  assert.throws(() => preparePreflightRepair(root), /changements locaux/);
  git('commit', '-m', 'Synthetic reviewed change');
  writeFileSync(join(root, 'new-source.txt'), 'untracked\n');
  assert.throws(() => preparePreflightRepair(root), /changements locaux/);
  assert.equal(readFileSync(output, 'utf8'), before);
});

test('manual configuration is never overwritten by revision preparation', (t) => {
  const { root, output } = fixture(t);
  writeFileSync(output, 'PREFLIGHT_REPAIR_ENABLED=true\n');
  assert.throws(() => preparePreflightRepair(root), /réglages manuels/);
  assert.equal(readFileSync(output, 'utf8'), 'PREFLIGHT_REPAIR_ENABLED=true\n');
});

test('inherited autocrlf keeps a clean CRLF checkout clean without hiding real edits', (t) => {
  const { root, git } = fixture(t);
  let autocrlf;
  try {
    autocrlf = git('config', '--get', 'core.autocrlf');
  } catch {
    /* No inherited newline conversion on this host. */
  }
  if (autocrlf !== 'true') {
    t.skip('Requires inherited core.autocrlf=true (Windows Git default).');
    return;
  }
  const source = join(root, 'source.txt');
  writeFileSync(source, 'initial\r\n');
  git('add', 'source.txt');
  git('commit', '--allow-empty', '-m', 'Clean synthetic CRLF checkout');
  assert.equal(git('status', '--porcelain'), '');
  const touch = () => {
    const time = new Date(Date.now() + 5000);
    utimesSync(source, time, time);
  };
  touch();
  assert.equal(preparePreflightRepair(root).revision, git('rev-parse', 'HEAD'));
  writeFileSync(source, 'changed\r\n');
  touch();
  assert.throws(() => preparePreflightRepair(root), /changements locaux/);
});
