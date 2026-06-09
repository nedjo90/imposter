/**
 * Deep test battery for ImposterSupervisor (supervisor.ts) and
 * regenerateConfigDir (config-writer.ts).
 *
 * Fake-process injection pattern: same as test/supervisor.test.ts — a plain
 * EventEmitter with a stubbed kill() is cast to ChildProcess.  No real binary
 * is ever spawned.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ChildProcess } from 'node:child_process';

import { ImposterSupervisor, type SupervisorState } from '../srv/lib/supervisor.js';
import { regenerateConfigDir, type ServiceConfigInput } from '../srv/lib/config-writer.js';

// ──────────────────────────────────────────────────────────────────────────────
// Helpers (mirror of supervisor.test.ts)
// ──────────────────────────────────────────────────────────────────────────────

type FakeChild = EventEmitter & { kill: (sig?: string) => void; killed: boolean; lastSig?: string };

function fakeChild(): FakeChild {
  const ee = new EventEmitter() as FakeChild;
  ee.killed = false;
  ee.kill = (sig?: string) => {
    ee.killed = true;
    ee.lastSig = sig;
  };
  return ee;
}

/** Resolve after the current microtask queue drains (lets setTimeout(fn, 0) fire). */
const tick = () => new Promise<void>((r) => setTimeout(r, 0));

/** Build a minimal REST ServiceConfigInput for config-writer tests. */
function svc(slug: string, files: { path: string; content: string }[] = []): ServiceConfigInput {
  return {
    slug,
    config: { plugin: 'rest', basePath: `/m/${slug}`, resources: [] },
    files,
  };
}

// ──────────────────────────────────────────────────────────────────────────────
// SUPERVISOR TESTS
// ──────────────────────────────────────────────────────────────────────────────

test('supervisor: starts child with the configured command and args', () => {
  let capturedCmd = '';
  let capturedArgs: string[] = [];

  const child = fakeChild();
  const sup = new ImposterSupervisor({
    command: 'imposter',
    args: ['up', '--port', '8080'],
    spawn: (cmd, args) => {
      capturedCmd = cmd;
      capturedArgs = args;
      return child as unknown as ChildProcess;
    },
    backoffMs: 0,
  });

  sup.start();

  assert.equal(capturedCmd, 'imposter');
  assert.deepEqual(capturedArgs, ['up', '--port', '8080']);
});

test('supervisor: state transitions starting → running on start()', () => {
  const states: SupervisorState[] = [];
  const child = fakeChild();
  const sup = new ImposterSupervisor({
    command: 'imposter',
    spawn: () => child as unknown as ChildProcess,
    backoffMs: 0,
    onState: (s) => states.push(s),
  });

  sup.start();

  assert.deepEqual(states, ['starting', 'running']);
  assert.equal(sup.state, 'running');
});

test('supervisor: restarts once after a crash and increments restarts counter', async () => {
  const children: FakeChild[] = [];
  const sup = new ImposterSupervisor({
    command: 'imposter',
    spawn: () => {
      const c = fakeChild();
      children.push(c);
      return c as unknown as ChildProcess;
    },
    maxRestarts: 5,
    backoffMs: 0,
  });

  sup.start();
  assert.equal(sup.restarts, 0);

  children[0].emit('exit', 1);
  await tick();

  assert.equal(sup.restarts, 1);
  assert.equal(sup.state, 'running');
  assert.equal(children.length, 2);
});

test('supervisor: back-off delay grows between restarts', async () => {
  const delays: number[] = [];
  const originalSetTimeout = global.setTimeout;

  // Intercept setTimeout to capture delays, but still execute immediately.
  let intercepting = true;
  const wrapped = (fn: () => void, ms?: number) => {
    if (intercepting && ms !== undefined && ms > 0) delays.push(ms);
    return originalSetTimeout(fn, 0) as unknown as ReturnType<typeof setTimeout>;
  };
  global.setTimeout = wrapped as typeof global.setTimeout;

  try {
    const children: FakeChild[] = [];
    const sup = new ImposterSupervisor({
      command: 'imposter',
      spawn: () => {
        const c = fakeChild();
        children.push(c);
        return c as unknown as ChildProcess;
      },
      maxRestarts: 3,
      backoffMs: 100,
    });

    sup.start();

    // First crash → restart 1 → delay = 100 * 1 = 100
    children[0].emit('exit', 1);
    await tick();

    // Second crash → restart 2 → delay = 100 * 2 = 200
    children[1].emit('exit', 1);
    await tick();

    intercepting = false;

    assert.equal(delays.length, 2, 'two back-off delays should have been scheduled');
    assert.equal(delays[0], 100);
    assert.equal(delays[1], 200);
  } finally {
    global.setTimeout = originalSetTimeout;
  }
});

test('supervisor: gives up (state=failed) after maxRestarts exhausted', async () => {
  const children: FakeChild[] = [];
  const sup = new ImposterSupervisor({
    command: 'imposter',
    spawn: () => {
      const c = fakeChild();
      children.push(c);
      return c as unknown as ChildProcess;
    },
    maxRestarts: 2,
    backoffMs: 0,
  });

  sup.start();

  children[0].emit('exit', 1);
  await tick();
  children[1].emit('exit', 1);
  await tick();
  children[2].emit('exit', 1);
  await tick();

  assert.equal(sup.state, 'failed');
  assert.equal(sup.restarts, 2);
});

test('supervisor: no restart spawned beyond maxRestarts', async () => {
  const children: FakeChild[] = [];
  const sup = new ImposterSupervisor({
    command: 'imposter',
    spawn: () => {
      const c = fakeChild();
      children.push(c);
      return c as unknown as ChildProcess;
    },
    maxRestarts: 1,
    backoffMs: 0,
  });

  sup.start();
  children[0].emit('exit', 1);
  await tick();                // restart 1 — child[1] spawned
  children[1].emit('exit', 1);
  await tick();                // hits maxRestarts → failed, no child[2]

  assert.equal(children.length, 2, 'no third child should be spawned after maxRestarts');
  assert.equal(sup.state, 'failed');
});

test('supervisor: stop() kills the child with SIGTERM', () => {
  const child = fakeChild();
  const sup = new ImposterSupervisor({
    command: 'imposter',
    spawn: () => child as unknown as ChildProcess,
    backoffMs: 0,
  });

  sup.start();
  sup.stop();

  assert.equal(child.killed, true);
  assert.equal(child.lastSig, 'SIGTERM');
});

test('supervisor: stop() sets state to stopped', () => {
  const child = fakeChild();
  const sup = new ImposterSupervisor({
    command: 'imposter',
    spawn: () => child as unknown as ChildProcess,
    backoffMs: 0,
  });

  sup.start();
  sup.stop();

  assert.equal(sup.state, 'stopped');
});

test('supervisor: exit after stop() does not trigger a restart', async () => {
  const children: FakeChild[] = [];
  const sup = new ImposterSupervisor({
    command: 'imposter',
    spawn: () => {
      const c = fakeChild();
      children.push(c);
      return c as unknown as ChildProcess;
    },
    maxRestarts: 5,
    backoffMs: 0,
  });

  sup.start();
  sup.stop();

  // Simulate a late exit event arriving after stop()
  children[0].emit('exit', 0);
  await tick();

  assert.equal(children.length, 1, 'no second child should be spawned after stop()');
  assert.equal(sup.state, 'stopped');
  assert.equal(sup.restarts, 0);
});

test('supervisor: second start() resets restarts counter and spawns fresh child', async () => {
  const children: FakeChild[] = [];
  const sup = new ImposterSupervisor({
    command: 'imposter',
    spawn: () => {
      const c = fakeChild();
      children.push(c);
      return c as unknown as ChildProcess;
    },
    maxRestarts: 1,
    backoffMs: 0,
  });

  // First run: crash to exhaustion
  sup.start();
  children[0].emit('exit', 1);
  await tick();
  children[1].emit('exit', 1);
  await tick();
  assert.equal(sup.state, 'failed');

  // Re-start should reset state and counter
  sup.start();
  assert.equal(sup.restarts, 0);
  assert.equal(sup.state, 'running');
  assert.equal(children.length, 3, 'a fresh child should have been spawned');
});

test('supervisor: onState callback receives restarting then running on crash+restart', async () => {
  const states: SupervisorState[] = [];
  const children: FakeChild[] = [];
  const sup = new ImposterSupervisor({
    command: 'imposter',
    spawn: () => {
      const c = fakeChild();
      children.push(c);
      return c as unknown as ChildProcess;
    },
    maxRestarts: 3,
    backoffMs: 0,
    onState: (s) => states.push(s),
  });

  sup.start();                     // → starting, running
  children[0].emit('exit', 1);
  await tick();                    // → restarting, (restarting again on spawn), running

  // After a crash the sequence must contain 'restarting' before the next 'running'
  const restartingIdx = states.lastIndexOf('restarting');
  const runningIdx = states.lastIndexOf('running');
  assert.ok(restartingIdx !== -1, 'restarting state expected');
  assert.ok(runningIdx > restartingIdx, 'running must follow restarting');
});

// ──────────────────────────────────────────────────────────────────────────────
// CONFIG-WRITER / regenerateConfigDir TESTS
// ──────────────────────────────────────────────────────────────────────────────

test('regenerateConfigDir: writes all services and returns their slugs', async () => {
  const root = await mkdtemp(join(tmpdir(), 'imp-deep-'));
  const res = await regenerateConfigDir(root, [svc('alpha'), svc('beta'), svc('gamma')]);

  assert.deepEqual(res.written.sort(), ['alpha', 'beta', 'gamma']);
  assert.equal(res.failed.length, 0);
});

test('regenerateConfigDir: config YAML contains expected content for each service', async () => {
  const root = await mkdtemp(join(tmpdir(), 'imp-deep-'));
  await regenerateConfigDir(root, [svc('pets'), svc('orders')]);

  const petsCfg = await readFile(join(root, 'pets', 'pets-config.yaml'), 'utf8');
  assert.match(petsCfg, /plugin: rest/);
  assert.match(petsCfg, /basePath: \/m\/pets/);

  const ordersCfg = await readFile(join(root, 'orders', 'orders-config.yaml'), 'utf8');
  assert.match(ordersCfg, /basePath: \/m\/orders/);
});

test('regenerateConfigDir: also writes ResponseFiles next to the config', async () => {
  const root = await mkdtemp(join(tmpdir(), 'imp-deep-'));
  const service = svc('files-svc', [
    { path: 'responses/get-200.json', content: '{"ok":true}' },
    { path: 'responses/post-201.json', content: '{"created":true}' },
  ]);

  await regenerateConfigDir(root, [service]);

  const get200 = await readFile(join(root, 'files-svc', 'responses', 'get-200.json'), 'utf8');
  assert.equal(get200, '{"ok":true}');

  const post201 = await readFile(join(root, 'files-svc', 'responses', 'post-201.json'), 'utf8');
  assert.equal(post201, '{"created":true}');
});

test('regenerateConfigDir: cleans up stale services before rewriting', async () => {
  const root = await mkdtemp(join(tmpdir(), 'imp-deep-'));

  // Write a "stale" service directly first
  await regenerateConfigDir(root, [svc('stale')]);

  // Regenerate with a different set — stale must be gone
  await regenerateConfigDir(root, [svc('fresh')]);

  await assert.rejects(
    readFile(join(root, 'stale', 'stale-config.yaml'), 'utf8'),
    'stale service should have been removed',
  );
  await readFile(join(root, 'fresh', 'fresh-config.yaml'), 'utf8'); // must not throw
});

test('regenerateConfigDir: isolates a failing service, good ones still written', async () => {
  const root = await mkdtemp(join(tmpdir(), 'imp-deep-'));
  // NUL byte in path makes mkdir fail on Linux
  const badSlug = `bad${String.fromCharCode(0)}slug`;
  const bad: ServiceConfigInput = {
    slug: badSlug,
    config: { plugin: 'rest', basePath: '/m/bad', resources: [] },
    files: [],
  };

  const res = await regenerateConfigDir(root, [svc('good-x'), bad, svc('good-y')]);

  assert.deepEqual(res.written.sort(), ['good-x', 'good-y']);
  assert.equal(res.failed.length, 1);
  assert.equal(res.failed[0].slug, badSlug);
  assert.ok(typeof res.failed[0].error === 'string' && res.failed[0].error.length > 0);

  // Good services must be present
  await readFile(join(root, 'good-x', 'good-x-config.yaml'), 'utf8');
  await readFile(join(root, 'good-y', 'good-y-config.yaml'), 'utf8');
});

test('regenerateConfigDir: empty services list wipes the dir and returns empty arrays', async () => {
  const root = await mkdtemp(join(tmpdir(), 'imp-deep-'));
  await regenerateConfigDir(root, [svc('existing')]);

  const res = await regenerateConfigDir(root, []);

  assert.deepEqual(res.written, []);
  assert.deepEqual(res.failed, []);

  await assert.rejects(
    readFile(join(root, 'existing', 'existing-config.yaml'), 'utf8'),
    'existing service dir should have been wiped',
  );
});

test('regenerateConfigDir: is idempotent — two identical runs produce the same result', async () => {
  const root = await mkdtemp(join(tmpdir(), 'imp-deep-'));
  const services = [svc('idem-a'), svc('idem-b')];

  const res1 = await regenerateConfigDir(root, services);
  const res2 = await regenerateConfigDir(root, services);

  assert.deepEqual(res1.written.sort(), res2.written.sort());
  assert.deepEqual(res1.failed, res2.failed);

  const cfg1 = await readFile(join(root, 'idem-a', 'idem-a-config.yaml'), 'utf8');
  const cfg2 = await readFile(join(root, 'idem-a', 'idem-a-config.yaml'), 'utf8');
  assert.equal(cfg1, cfg2);
});
