import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync
} from 'node:fs';
import { dirname, join } from 'node:path';
import { git, save } from './repository.mjs';

const checks = [
  'yarn install --immutable --mode=skip-build',
  'yarn lint',
  'yarn test',
  'yarn workspace @openg7/funding-web build --configuration production'
];

function stamp(root, files) {
  const hash = createHash('sha256').update(git(root, 'rev-parse', 'HEAD'));
  for (const file of files) {
    const path = join(root, file);
    if (!lstatSync(path).isFile()) throw new Error('Fichier irrégulier.');
    hash.update(file).update('\0').update(readFileSync(path)).update('\0');
  }
  return hash.digest('hex');
}

const receipt = (root) => join(root, '.local', 'structure-validation.json');

// Only run by Codex inside the isolated sandbox. Do not execute project tests in the host hook.
export function validate(root, readChanges, execute = execSync) {
  if (
    git(root, 'rev-parse', '--abbrev-ref', 'HEAD') !== 'HEAD' ||
    git(root, 'rev-parse', '--absolute-git-dir') ===
      git(root, 'rev-parse', '--path-format=absolute', '--git-common-dir')
  )
    throw new Error('Worktree détaché requis.');
  const path = receipt(root);
  const lock = path + '.lock';
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(lock, '', { flag: 'wx', mode: 0o600 });
  try {
    // Invalidate any earlier success before even inspecting the new diff.
    save(path, { status: 'running' });
    const files = readChanges();
    if (!files.length) throw new Error('Diff vide.');
    const revision = stamp(root, files);
    for (const command of checks)
      execute(command, {
        cwd: root,
        stdio: 'ignore',
        windowsHide: true,
        env: { ...process.env, YARN_ENABLE_NETWORK: '0' }
      });
    if (stamp(root, readChanges()) !== revision)
      throw new Error('Proposition modifiée.');
    save(path, { status: 'passed', revision, checks });
  } catch (error) {
    save(path, { status: 'failed' });
    throw error;
  } finally {
    unlinkSync(lock);
  }
}

export function validated(root, files) {
  if (existsSync(receipt(root) + '.lock') || !existsSync(receipt(root)))
    return false;
  const proof = JSON.parse(readFileSync(receipt(root), 'utf8'));
  return (
    proof.status === 'passed' &&
    proof.revision === stamp(root, files) &&
    JSON.stringify(proof.checks) === JSON.stringify(checks)
  );
}
