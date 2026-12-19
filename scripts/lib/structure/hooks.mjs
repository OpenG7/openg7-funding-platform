import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync
} from 'node:fs';
import { dirname, join } from 'node:path';
import { git } from './repository.mjs';

const legacyHook = [
  '#!/bin/sh',
  '# OpenG7 structural analysis',
  'cli="$(git rev-parse --git-common-dir)/openg7-structure/runtime/structure.mjs"',
  'node "$cli" commit || echo "OpenG7 - diagnostic incomplet, commit conserve." >&2',
  'exit 0',
  ''
].join('\n');
const hook = legacyHook.replace('"$cli" commit ', '"$cli" post-commit ');

function hookPath(root) {
  return git(
    root,
    'rev-parse',
    '--path-format=absolute',
    '--git-path',
    'hooks/post-commit'
  );
}

export function installed(root) {
  const file = hookPath(root);
  return existsSync(file) && readFileSync(file, 'utf8') === hook;
}

export function configure(root, enable) {
  const file = hookPath(root);
  const common = git(
    root,
    'rev-parse',
    '--path-format=absolute',
    '--git-common-dir'
  );
  if (file !== common + '/hooks/post-commit')
    throw new Error('core.hooksPath personnalisé. Installation refusée.');
  const present = existsSync(file) ? readFileSync(file, 'utf8') : null;
  if (present !== null && present !== hook && present !== legacyHook)
    throw new Error('Hook post-commit existant préservé.');
  // Switching branches must not silently replace the code executed by Git.
  if (enable) {
    const runtime = join(common, 'openg7-structure', 'runtime');
    const lib = join(runtime, 'lib', 'structure');
    mkdirSync(lib, { recursive: true });
    for (const name of [
      'hooks',
      'metrics',
      'proposal',
      'repository',
      'validation'
    ]) {
      copyFileSync(
        new URL('./' + name + '.mjs', import.meta.url),
        join(lib, name + '.mjs')
      );
    }
    copyFileSync(
      new URL('../../structure.mjs', import.meta.url),
      join(runtime, 'structure.mjs')
    );
  }
  if (enable && present !== hook) {
    mkdirSync(dirname(file), { recursive: true });
    // Only upgrade the exact previous OpenG7 hook. Preserve custom hooks.
    writeFileSync(file, hook, {
      flag: present === legacyHook ? 'w' : 'wx',
      mode: 0o755
    });
  }
  if (!enable && present) unlinkSync(file);
}
