import { cp, mkdir, chown, symlink, readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createHmac } from 'node:crypto';

// This file belongs to the immutable test image, never to the patched snapshot.
// Only the trusted parent retains the proof key. Test processes run as UID 1000.
const catalog = {
  configuration: [
    'tests/preflight-consumer.test.mjs',
    'tests/preflight-connector-control.test.mjs',
    'tests/preflight-inbox.test.mjs'
  ],
  connection: [
    'tests/preflight-consumer.test.mjs',
    'tests/preflight-inbox.test.mjs'
  ],
  relay: [
    'tests/preflight-connector-control.test.mjs',
    'tests/preflight-producer.test.mjs'
  ],
  database: [
    'tests/preflight-producer.test.mjs',
    'tests/preflight-connector-control.test.mjs'
  ]
};
const module = process.argv[2];
if (!Object.hasOwn(catalog, module)) throw new Error('repair_test_set_invalid');
let key = '';
for await (const chunk of process.stdin) {
  key += chunk;
  if (key.length > 64) throw new Error('repair_proof_invalid');
}
if (!/^[a-f0-9]{64}$/.test(key)) throw new Error('repair_proof_invalid');
await cp('/source', '/work', { recursive: true, dereference: false });
await symlink('/opt/deps/node_modules', '/work/node_modules');
await mkdir('/work/dist', { recursive: true });
await chown('/work/dist', 1000, 1000);
function run(args) {
  return new Promise((resolve, reject) => {
    const child = spawn('node', ['--max-old-space-size=1400', ...args], {
      cwd: '/work',
      uid: 1000,
      gid: 1000,
      env: {
        PATH: '/usr/local/bin:/usr/bin:/bin',
        HOME: '/tmp',
        NODE_ENV: 'test'
      },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let bytes = 0;
    const log = (chunk) => {
      bytes += chunk.length;
      if (bytes < 20000) process.stdout.write(chunk);
    };
    child.stdout.on('data', log);
    child.stderr.on('data', log);
    child.on('error', reject);
    child.on('close', (code) => resolve(code === 0));
  });
}
const result = { compile: false, baseline: false, generated: false };
try {
  result.compile = await run([
    '/opt/deps/node_modules/typescript/bin/tsc',
    '-p',
    'tsconfig.build.json'
  ]);
  if (result.compile)
    result.baseline = await run(['--test', ...catalog[module]]);
  const generated = `tests/preflight-repair-${module}.test.mjs`;
  if (result.baseline && (await readFile('/work/' + generated, 'utf8')).trim())
    result.generated = await run(['--test', generated]);
} catch {
  /* A missing generated test is incomplete evidence. */
}
const payload = JSON.stringify(result);
process.stdout.write(
  '\nOG7_REPAIR_RESULT=' +
    JSON.stringify({
      result: payload,
      signature: createHmac('sha256', key).update(payload).digest('hex')
    }) +
    '\n'
);
process.exitCode = Object.values(result).every(Boolean) ? 0 : 1;
