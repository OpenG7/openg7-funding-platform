import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { configure, installed } from '../scripts/lib/structure/hooks.mjs';
import { compareFiles, measure } from '../scripts/lib/structure/metrics.mjs';
import {
  candidate,
  proposals,
  propose,
  recordCommitEvent,
  sessionEnd,
  verifyProposal
} from '../scripts/lib/structure/proposal.mjs';
import {
  analyze,
  history,
  record,
  stateDirectory
} from '../scripts/lib/structure/repository.mjs';
import { validated } from '../scripts/lib/structure/validation.mjs';

const funding = 'apps/funding-web/src/app/features/funding/';
const ui = funding + 'components/language-toggle/language-toggle.component.ts';
const helper = ui.replace('.component.ts', '-helpers.ts');
const large =
  'export function render(n: number) {\n' +
  'if(n) n--;\n'.repeat(105) +
  'return n;\n}\n';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'openg7-structure-'));
  const git = (...args) =>
    execFileSync('git', args, {
      cwd: root,
      env: {
        ...process.env,
        NODE_PATH: fileURLToPath(new URL('../node_modules', import.meta.url))
      },
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe']
    }).trim();
  const put = (file, content) => {
    const full = join(root, file);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  };
  git('init', '-b', 'main');
  git('config', 'user.name', 'Fixture');
  git('config', 'user.email', 'fixture@example.invalid');
  git('config', 'commit.gpgsign', 'false');
  git('config', 'core.hooksPath', join(root, '.git', 'hooks'));
  t.after(() => {
    for (const job of proposals(root)) {
      if (!job.worktree) continue;
      assert.equal(dirname(job.worktree), resolve(tmpdir()));
      assert.ok(
        basename(job.worktree).startsWith('openg7-' + job.sha.slice(0, 8) + '-')
      );
      git('worktree', 'remove', '--force', job.worktree);
    }
    assert.equal(dirname(root), resolve(tmpdir()));
    assert.match(basename(root), /^openg7-structure-/);
    rmSync(root, { recursive: true, force: true });
  });
  const commit = () => {
    git('add', '.');
    git('commit', '-qm', 'fixture');
    return git('rev-parse', 'HEAD');
  };
  return { root, git, put, commit };
}

test('AST counts decisions per function and detects imports, clones, cycles and fragmentation', () => {
  const files = new Map();
  const add = (path, source) => files.set(path, measure(path, source));
  add(
    'packages/funding-core/src/a.ts',
    [
      "import './b.js';",
      "import '../../../apps/funding-api/src/handler.js';",
      "import type { C } from './c.js';",
      'function f(n: number){ if(n && n>3) return () => n ? 2 : 1; }',
      "// if(a || b) import './ignored.js'"
    ].join('\n')
  );
  add('packages/funding-core/src/b.ts', "export * from './a.js';");
  add('packages/funding-core/src/c.ts', "import './a.js';");
  add(ui, "import 'pg';\n" + large);
  add('scripts/twin.ts', large);
  add(
    'scripts/parts.mjs',
    Array.from({ length: 5 }, (_, i) => {
      add('scripts/part' + i + '.mjs', 'export const i=1;');
      return "import './part" + i + ".mjs';";
    }).join('\n')
  );
  compareFiles(files);
  const a = files.get('packages/funding-core/src/a.ts').metrics;
  assert.equal(a.complexity, 3);
  assert.equal(a.dependencies, 2);
  assert.deepEqual(a.signals, ['boundary', 'cycle']);
  assert.deepEqual(
    files.get('packages/funding-core/src/c.ts').metrics.signals,
    []
  );
  assert.deepEqual(files.get(ui).metrics.signals, [
    'functionLines',
    'complexity',
    'boundary',
    'duplicate'
  ]);
  assert.equal(files.get(ui).metrics.duplicateOf, 'scripts/twin.ts');
  assert.deepEqual(files.get('scripts/parts.mjs').metrics.signals, [
    'fragmentation'
  ]);
});

test('type-only links enforce package boundaries without runtime dependencies or cycles', () => {
  const file = 'packages/funding-core/src/a.ts';
  const api = '../../../apps/funding-api/src/handler.js';
  for (const source of [
    "import type { T } from '" + api + "';",
    "import { type T } from '" + api + "';",
    "export type { T } from '" + api + "';",
    "export { type T } from '" + api + "';",
    "type T = import('" + api + "').T;",
    "import type H = require('" + api + "');"
  ]) {
    const onlyTypes = measure(file, source);
    const files = new Map([
      [file, onlyTypes],
      [
        'apps/funding-api/src/handler.ts',
        measure(
          'apps/funding-api/src/handler.ts',
          "import '@openg7/funding-core/src/a.js';"
        )
      ]
    ]);
    compareFiles(files);
    assert.deepEqual(onlyTypes.metrics.signals, ['boundary'], source);
    assert.equal(onlyTypes.metrics.dependencies, 0);
  }
  const mixed = measure(file, "import { type T, run } from '" + api + "';");
  assert.equal(mixed.metrics.dependencies, 1);
  assert.deepEqual(mixed.metrics.signals, ['boundary']);
  assert.deepEqual(
    measure(file, "import type { T } from './ok.js';").metrics.signals,
    []
  );
});

test('snapshots ignore unstaged, staged, deleted, ignored, declaration and oversize content', (t) => {
  const { root, put, git, commit } = fixture(t);
  put('scripts/avec espace.mjs', large);
  put('tests/exemple.d.mts', 'export type N = number;');
  put('.gitignore', '.env\n');
  put('.env', 'SYNTHETIC=fixture');
  put('tests/large.ts', 'x'.repeat(1024 * 1024 + 1));
  const base = commit();
  const initial = analyze(root, 'commit');
  assert.equal(initial.total, 2);
  assert.equal(initial.processed, 1);
  assert.equal(initial.base, null);
  assert.deepEqual(initial.skipped, ['tests/large.ts']);
  assert.doesNotMatch(JSON.stringify(initial), /SYNTHETIC|render/);
  git('rm', 'tests/large.ts');
  put('scripts/avec espace.mjs', large + '// comment');
  put(ui, 'export const ok = true;');
  commit();
  put(ui, large);
  git('add', ui);
  put(ui, 'uncommitted');
  const state = git('status', '--porcelain');
  const report = analyze(root, 'commit');
  assert.equal(report.base, base);
  assert.equal(report.processed, 2);
  assert.equal(report.flagged, 1);
  assert.equal(report.regressions, 0);
  assert.equal(report.rows.find((row) => row.file === ui).lines, 1);
  record(root, report);
  record(root, report);
  assert.equal(history(root).length, 1);
  assert.equal(git('status', '--porcelain'), state);
  assert.throws(() => analyze(root, 'pr', '--help'));
});

test('PR analysis uses the merge base, including unchanged dependencies and ignoring unrelated commits', (t) => {
  const { root, put, git, commit } = fixture(t);
  put('scripts/b.mjs', "import './a.mjs';");
  const base = commit();
  git('checkout', '-qb', 'feature');
  put('scripts/a.mjs', "import './b.mjs';");
  commit();
  put('notes.md', 'text');
  commit();
  assert.equal(analyze(root, 'commit').total, 0);
  git('checkout', '-q', 'main');
  put('scripts/main.mjs', large);
  commit();
  git('checkout', '-q', 'feature');
  const report = analyze(root, 'pr', 'main');
  assert.equal(report.base, base);
  assert.equal(report.graphSize, 2);
  assert.equal(report.processed, 1);
  assert.deepEqual(report.rows[0].worse, ['cycle']);
  git('checkout', '-q', 'main');
  git('merge', '-q', '--no-ff', 'feature', '-m', 'merge');
  assert.equal(analyze(root, 'commit').total, 1);
  assert.deepEqual(analyze(root, 'pr', 'HEAD^1').counts, { cycle: 1 });
});

test('installer preserves existing and custom hooks, installs once and analyzes a real commit', (t) => {
  const { root, put, git, commit } = fixture(t);
  git('config', 'core.hooksPath', 'custom');
  assert.throws(() => configure(root, true), /personnalisé/);
  git('config', '--unset', 'core.hooksPath');
  const legacy = [
    '#!/bin/sh',
    '# OpenG7 structural analysis',
    'cli="$(git rev-parse --git-common-dir)/openg7-structure/runtime/structure.mjs"',
    'node "$cli" commit || echo "OpenG7 - diagnostic incomplet, commit conserve." >&2',
    'exit 0',
    ''
  ].join('\n');
  writeFileSync(join(root, '.git/hooks/post-commit'), legacy, { mode: 0o755 });
  configure(root, true);
  configure(root, true);
  assert.equal(installed(root), true);
  put(
    'scripts/structure.mjs',
    "throw new Error('must not execute code from checkout');"
  );
  put(ui, large);
  const sha = commit();
  assert.equal(history(root)[0].sha, sha);
  assert.equal(history(root)[0].total, 2);
  assert.equal(git('status', '--porcelain'), '');
  put('.git/openg7-structure/runtime/structure.mjs', 'process.exit(1);');
  put('docs.md', 'test');
  commit();
  assert.equal(history(root).length, 1);
  configure(root, false);
  configure(root, false);
  assert.equal(installed(root), false);
  put('.git/hooks/post-commit', '# local');
  for (const enabled of [true, false])
    assert.throws(() => configure(root, enabled), /préservé/);
  assert.equal(
    readFileSync(join(root, '.git/hooks/post-commit'), 'utf8'),
    '# local'
  );
});

test('only worsened presentation functions may start a proposal', () => {
  const report = {
    mode: 'commit',
    base: 'base',
    skipped: [],
    rows: [{ file: ui, signals: ['complexity'], worse: ['complexity'] }]
  };
  assert.equal(candidate(report), ui);
  const music = funding + 'components/site-music/site-music.component.ts';
  assert.equal(
    candidate({ ...report, rows: [{ ...report.rows[0], file: music }] }),
    music
  );
  for (const file of [
    funding + 'components/admin/card.component.ts',
    funding + 'components/payment/card.component.ts',
    funding +
      'components/media-review/media-review-approve-all-panel.component.ts',
    funding + 'pages/api-keys-page/api-key-rotation.component.ts',
    funding + 'pages/webhooks-page/webhooks-page.component.ts',
    funding + 'components/language-toggle/unknown.component.ts',
    'packages/funding-ui/src/unknown.component.ts',
    'scripts/task.mjs',
    'apps/funding-api/src/handler.ts'
  ]) {
    assert.equal(
      candidate({ ...report, rows: [{ ...report.rows[0], file }] }),
      undefined
    );
  }
  assert.equal(
    candidate({ ...report, rows: [{ ...report.rows[0], worse: [] }] }),
    undefined
  );
  assert.equal(candidate({ ...report, mode: 'pr' }), undefined);
});

test('only a recent post-commit event can trigger SessionEnd, even after a manual refresh', (t) => {
  const { root, put, commit } = fixture(t);
  put(ui, 'export const ok = true;');
  commit();
  put(ui, large);
  const sha = commit();
  configure(root, true);
  const report = analyze(root, 'commit');
  assert.equal(candidate(report), ui);
  record(root, report);
  const rejectLaunch = () => assert.fail('unexpected model launch');
  sessionEnd(root, rejectLaunch);
  assert.equal(propose(root, sha, rejectLaunch, true), undefined);
  recordCommitEvent(root, {
    ...report,
    date: new Date(Date.now() - 9 * 3600000).toISOString()
  });
  record(root, analyze(root, 'commit'));
  sessionEnd(root, rejectLaunch);
  assert.equal(propose(root, sha, rejectLaunch, true), undefined);
  assert.deepEqual(proposals(root), []);
});

test('one isolated proposal per revision, with no staging, integration or retries on failure', (t) => {
  const { root, put, git, commit } = fixture(t);
  put('.gitignore', '/.local/\n');
  put(ui, 'export const ok = true;');
  commit();
  configure(root, true);
  put(ui, large);
  const sha = commit();
  record(root, analyze(root, 'commit'));
  put(ui, 'locally modified');
  const launches = [];
  sessionEnd(root, (program, args, options) => {
    assert.equal(program, process.execPath);
    assert.ok(options.detached && options.windowsHide);
    return { unref: () => launches.push(args.slice(-2)) };
  });
  assert.deepEqual(launches, [['propose-event', sha]]);
  const job = propose(
    root,
    sha,
    (cwd, file) => {
      assert.equal(file, ui);
      assert.equal(
        readFileSync(join(cwd, file), 'utf8').replaceAll('\r\n', '\n'),
        large
      );
      writeFileSync(
        join(cwd, file),
        "import { compute } from './language-toggle-helpers.js';\nexport function render(n:number){return compute(n);}\n"
      );
      writeFileSync(
        join(cwd, helper),
        'export function compute(n:number){for(let i=0;i<105;i++) if(n)n--;return n;}\n'
      );
      const commands = [];
      verifyProposal(cwd, file, (cmd, options) => {
        assert.equal(options.env.YARN_ENABLE_NETWORK, '0');
        commands.push(cmd);
      });
      assert.deepEqual(commands, [
        'yarn install --immutable --mode=skip-build',
        'yarn lint',
        'yarn test',
        'yarn workspace @openg7/funding-web build --configuration production'
      ]);
      return 'REVUE';
    },
    true
  );
  assert.equal(job.status, 'review');
  sessionEnd(root, () => assert.fail());
  assert.equal(git('rev-parse', 'HEAD'), sha);
  assert.equal(readFileSync(join(root, ui), 'utf8'), 'locally modified');
  assert.equal(
    propose(root, sha, () => assert.fail()),
    undefined
  );
  assert.equal(proposals(root).length, 1);
  configure(root, false);
  put(ui, large.replace('return n;', 'if(n) n--;\nreturn n;'));
  const next = commit();
  configure(root, true);
  record(root, analyze(root, 'commit'));
  assert.equal(
    propose(root, sha, () => assert.fail()),
    undefined
  );
  const failure = propose(root, next, (cwd) => {
    writeFileSync(join(cwd, 'unexpected.txt'), 'test');
    return 'REVUE';
  });
  assert.equal(failure.status, 'failed');
  assert.equal(
    propose(root, next, () => assert.fail()),
    undefined
  );
  assert.ok(existsSync(stateDirectory(root)));
  assert.equal(git('status', '--porcelain'), '');
});

function proposalFixture(t, peers = {}) {
  const { root, put, commit } = fixture(t);
  put('.gitignore', '/.local/\n');
  put(ui, 'export const render = () => 1;');
  for (const [file, source] of Object.entries(peers)) put(file, source);
  commit();
  put(ui, large);
  const sha = commit();
  configure(root, true);
  record(root, analyze(root, 'commit'));
  return { root, sha };
}

test('validation stops on failure and changing the diff invalidates an earlier receipt', (t) => {
  const { root, sha } = proposalFixture(t);
  const executed = [];
  const job = propose(root, sha, (cwd, file) => {
    writeFileSync(join(cwd, file), 'export const ok=true;\n');
    assert.throws(
      () =>
        verifyProposal(cwd, file, (cmd) => {
          executed.push(cmd);
          if (cmd === 'yarn lint') throw new Error('invalid');
        }),
      /invalid/
    );
    assert.equal(validated(cwd, [file]), false);
    verifyProposal(cwd, file, () => {});
    writeFileSync(join(cwd, file), 'export const ok=false;\n');
    return 'REVUE';
  });
  assert.equal(executed.length, 2);
  assert.equal(job.status, 'failed');
});

test('a validated edit must improve the measured regression', (t) => {
  const { root, sha } = proposalFixture(t);
  const job = propose(root, sha, (cwd, file) => {
    writeFileSync(join(cwd, file), '// unchanged complexity\n' + large);
    verifyProposal(cwd, file, () => {});
    return 'REVUE';
  });
  assert.equal(job.status, 'failed');
});

test('a second failed validation invalidates the earlier success even on an identical diff', (t) => {
  const { root, sha } = proposalFixture(t);
  const results = [];
  const job = propose(root, sha, (cwd, file) => {
    writeFileSync(join(cwd, file), 'export const demo=1;\n');
    verifyProposal(cwd, file, () => {});
    results.push(validated(cwd, [file]));
    assert.throws(
      () =>
        verifyProposal(cwd, file, () => {
          results.push(validated(cwd, [file]));
          throw new Error('failure on retry');
        }),
      /failure on retry/
    );
    results.push(validated(cwd, [file]));
    return 'REVUE';
  });
  assert.deepEqual(results, [true, false, false]);
  assert.equal(job.status, 'failed');
});

test('a proposal introducing a cycle via an unchanged file is rejected after successful checks', (t) => {
  const { root, sha } = proposalFixture(t, {
    [ui.replace('language-toggle.component.ts', 'peer.ts')]:
      "import { render } from './language-toggle.component.js';\nexport function peer(){return typeof render;}\n"
  });
  let checked = false;
  const job = propose(root, sha, (cwd, file) => {
    writeFileSync(
      join(cwd, file),
      "import { compute } from './language-toggle-helpers.js';\nexport function render(){return compute();}\n"
    );
    writeFileSync(
      join(cwd, helper),
      "import { peer } from './peer.js';\nexport function compute(){return peer();}\n"
    );
    verifyProposal(cwd, file, () => {});
    checked = true;
    return 'REVUE';
  });
  assert.ok(checked);
  assert.equal(job.status, 'failed');
});
