import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import {
  mkdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync
} from 'node:fs';
import { connect, createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

import { assertLocalDockerEndpoint } from './admin-acceptance.mjs';

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const projectPattern =
  /^og7-acceptance-[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw new Error(
      'Cannot read sandbox session state; no cleanup was requested.'
    );
  }
}

function running(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    if (error.code === 'ESRCH') return false;
    throw new Error('Cannot verify the sandbox launcher process.');
  }
}

// A crashed launcher loses its OS-owned listener even when its PID is reused.
function ownerAddress(sessionId) {
  if (process.platform === 'win32')
    return '\\\\.\\pipe\\og7-owner-' + sessionId;
  if (process.platform === 'linux') return '\0og7-owner-' + sessionId;
  return join('/tmp', 'og7-owner-' + sessionId);
}

// Legacy records have only a PID. A process born after the record cannot own it.
function legacyOwnerAlive(pid, recordedAt) {
  try {
    const started =
      process.platform === 'win32'
        ? Number(
            execFileSync(
              'powershell.exe',
              [
                '-NoProfile',
                '-NonInteractive',
                '-Command',
                `([DateTimeOffset](Get-Process -Id ${pid} -ErrorAction Stop).StartTime).ToUnixTimeMilliseconds()`
              ],
              { encoding: 'utf8', windowsHide: true, timeout: 5000 }
            )
          )
        : Date.parse(
            execFileSync('ps', ['-p', String(pid), '-o', 'lstart='], {
              encoding: 'utf8',
              env: { ...process.env, LC_ALL: 'C' },
              timeout: 5000
            }).trim()
          );
    return !(started > recordedAt);
  } catch {
    return running(pid);
  }
}

async function ownerAlive(record, isRunning, recordedAt) {
  if (!isRunning(record.pid)) return false;
  // Older launchers do not expose an ownership socket.
  if (record.version === 1) return legacyOwnerAlive(record.pid, recordedAt);
  return new Promise((done, fail) => {
    const socket = connect(ownerAddress(record.sessionId));
    socket.once('connect', () => {
      socket.destroy();
      done(true);
    });
    socket.once('error', (error) => {
      // Release can unlink the record and close its listener after it was read.
      if (['ENOENT', 'ECONNREFUSED', 'ECONNRESET'].includes(error.code))
        done(false);
      else fail(error);
    });
  });
}

function replacementAddress(key) {
  const name = 'openg7-sandbox-lock-' + key;
  if (process.platform === 'win32') return { path: '\\\\.\\pipe\\' + name };
  // Linux abstract sockets keep the full checkout/daemon key off ephemeral TCP ports.
  if (process.platform === 'linux') return { path: '\0' + name };
  const port = 49152 + (Number.parseInt(key.slice(0, 8), 16) % 16384);
  return { port, host: '127.0.0.1' };
}

/** The OS releases this listener even after forced process termination. */
async function replacementLock(key, deadline, intervalMs) {
  const address = replacementAddress(key);
  while (true) {
    const server = createServer((socket) => socket.destroy());
    try {
      await new Promise((done, fail) => {
        server.once('error', fail);
        server.listen({ ...address, exclusive: true }, done);
      });
      return () => new Promise((done) => server.close(done));
    } catch (error) {
      if (
        error.code !== 'EADDRINUSE' &&
        !(process.platform === 'win32' && error.code === 'EACCES')
      )
        throw error;
      if (Date.now() >= deadline)
        throw new Error('Timed out waiting for another sandbox replacement.');
      await delay(intervalMs);
    }
  }
}

/** One interactive launcher per checkout and local daemon; no PID is terminated. */
export async function claimSandboxSession({
  root,
  endpoint,
  project,
  onStop,
  recover,
  fingerprint,
  reuse,
  report = console.log,
  timeoutMs = 120000,
  intervalMs = 100,
  isRunning = running
}) {
  assertLocalDockerEndpoint(endpoint);
  if (
    !projectPattern.test(project) ||
    typeof onStop !== 'function' ||
    typeof recover !== 'function' ||
    !Number.isFinite(timeoutMs) ||
    timeoutMs <= 0 ||
    !Number.isFinite(intervalMs) ||
    intervalMs < 1
  )
    throw new Error('Invalid sandbox session scope.');
  root = resolve(root);
  const key = createHash('sha256').update(`${root}\0${endpoint}`).digest('hex');
  const directory = join(
    root,
    fingerprint ? '.local' : 'test-results',
    'admin-sandbox',
    'sessions'
  );
  const statePath = join(directory, `${key}.json`);
  const requestPath = join(directory, `${key}.stop`);
  const deadline = Date.now() + timeoutMs;
  const unlock = await replacementLock(key, deadline, intervalMs);
  try {
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    let previous = readJson(statePath);
    const recordedAt =
      previous?.version === 1
        ? statSync(statePath, { throwIfNoEntry: false })?.mtimeMs
        : undefined;
    if (previous) {
      if (
        ![1, 2].includes(previous.version) ||
        previous.root !== root ||
        previous.endpoint !== endpoint ||
        !projectPattern.test(previous.project) ||
        !uuid.test(previous.sessionId) ||
        !Number.isSafeInteger(previous.pid) ||
        previous.pid <= 0 ||
        previous.pid > 2147483647
      )
        throw new Error(
          'Invalid previous sandbox session; no cleanup was requested.'
        );
      if (
        reuse &&
        previous.project === project &&
        previous.fingerprint === fingerprint
      ) {
        const id = previous.sessionId;
        while (
          previous &&
          (await ownerAlive(previous, isRunning, recordedAt))
        ) {
          if (previous.sessionId !== id)
            throw new Error('Sandbox owner changed during startup.');
          if (previous.port) {
            if (
              (await reuse(previous.port)) &&
              readJson(statePath)?.sessionId === id &&
              (await ownerAlive(previous, isRunning, recordedAt))
            )
              return { reused: true, port: previous.port };
            break;
          }
          if (Date.now() >= deadline)
            throw new Error(
              'The sandbox is still starting. Its launcher remains active.'
            );
          await delay(intervalMs);
          previous = readJson(statePath);
        }
      }
    }
    if (previous) {
      report(`Replacing sandbox ${previous.project}.`);
      if (await ownerAlive(previous, isRunning, recordedAt)) {
        writeFileSync(
          requestPath,
          JSON.stringify({ sessionId: previous.sessionId }),
          { mode: 0o600 }
        );
      }
      while (true) {
        const current = readJson(statePath);
        if (!current) break;
        if (current.sessionId !== previous.sessionId)
          throw new Error('Sandbox session changed during replacement.');
        if (!(await ownerAlive(previous, isRunning, recordedAt))) {
          if (!readJson(statePath)) break;
          // Only this saved session on this daemon can be recovered, without age guessing.
          await recover(previous.project);
          if (readJson(statePath)?.sessionId !== previous.sessionId)
            throw new Error('Sandbox session changed during recovery.');
          unlinkSync(statePath);
          break;
        }
        if (Date.now() >= deadline)
          throw new Error(
            'The previous sandbox did not finish cleanup; no new sandbox was started.'
          );
        await delay(intervalMs);
      }
    }
    // A request from an older session must never stop its replacement.
    try {
      unlinkSync(requestPath);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    const sessionId = randomUUID();
    const owner = createServer((socket) => socket.end());
    await new Promise((done, fail) => {
      owner.once('error', fail);
      owner.listen(ownerAddress(sessionId), done);
    });
    owner.unref();
    const record = {
      version: 2,
      root,
      endpoint,
      project,
      sessionId,
      pid: process.pid,
      ...(fingerprint ? { fingerprint } : {})
    };
    try {
      writeFileSync(statePath, JSON.stringify(record), {
        flag: 'wx',
        mode: 0o600
      });
    } catch (error) {
      owner.close();
      throw error;
    }
    let stopped = false;
    let released = false;
    const timer = setInterval(() => {
      if (stopped) return;
      let request;
      try {
        request = readJson(requestPath);
      } catch {
        return;
      }
      if (request?.sessionId !== sessionId) return;
      stopped = true;
      onStop();
    }, intervalMs);
    timer.unref();
    return {
      ready(port) {
        if (!Number.isInteger(port) || port < 1024 || port > 65535 || released)
          throw new Error('Invalid sandbox readiness record.');
        const next = statePath + '.' + sessionId;
        writeFileSync(next, JSON.stringify({ ...record, port }), {
          mode: 0o600
        });
        renameSync(next, statePath);
      },
      release({ preserve = false } = {}) {
        if (released) return;
        released = true;
        stopped = true;
        clearInterval(timer);
        try {
          if (readJson(statePath)?.sessionId !== sessionId)
            throw new Error('Sandbox session changed before release.');
          if (!preserve) unlinkSync(statePath);
          if (readJson(requestPath)?.sessionId === sessionId)
            unlinkSync(requestPath);
        } finally {
          owner.close();
        }
      }
    };
  } finally {
    await unlock();
  }
}
