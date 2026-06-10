/**
 * Unit tests for EngineController's crash-restart supervision (pieces 01 §2,
 * 02 §2/§7b). Migrated from the deleted ImposterSupervisor tests: the restart +
 * back-off + crash-loop-breaker logic now lives in the REAL controller, so we
 * test it there with a FAKE spawn — no JVM is ever started.
 *
 * Fake-process injection: a plain EventEmitter with a stubbed kill() is cast to
 * ChildProcess and returned by the controller's `spawnImpl` seam. To avoid hitting
 * the real readiness probe (waitReady fetches http://127.0.0.1:<port>) we run with
 * an internal, already-bound port is irrelevant: waitReady simply times out fast
 * because nothing answers — so every test passes `start()`/`reload()` a tiny
 * timeout, OR drives the lifecycle through the exposed spawn seam directly. We
 * never await readiness where it would block; we only assert the supervision
 * behaviour (spawns, restarts, back-off, stop) which is synchronous + setTimeout.
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import type { ChildProcess } from 'node:child_process';
import {
  EngineController,
  type EngineRuntime,
  type SupervisionOptions,
} from '../srv/lib/engine-controller.js';

// A real Java/jar isn't needed: EngineController only calls findEngineRuntime()
// at the server layer; here we hand it a runtime directly. The constructor's
// isolateJar() copies the jar path, so point it at a file guaranteed to exist
// (the node binary) to keep the constructor happy without a real Imposter jar.
const RT: EngineRuntime = { java: '/usr/bin/true', jar: process.execPath };

// start() mutates the shared process.env.IMPOSTER_URL; snapshot + restore so we
// don't leak a dead-port URL into the rest of the (single-process) suite.
const SAVED_IMPOSTER_URL = process.env.IMPOSTER_URL;
after(() => {
  if (SAVED_IMPOSTER_URL === undefined) delete process.env.IMPOSTER_URL;
  else process.env.IMPOSTER_URL = SAVED_IMPOSTER_URL;
});

type FakeChild = EventEmitter & {
  kill: (sig?: string) => boolean;
  killed: boolean;
  lastSig?: string;
};

function fakeChild(): FakeChild {
  const ee = new EventEmitter() as FakeChild;
  ee.killed = false;
  ee.kill = (sig?: string) => {
    ee.killed = true;
    ee.lastSig = sig;
    return true;
  };
  return ee;
}

/** Resolve after the macrotask queue drains so back-off setTimeout(…, 0) fires. */
const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

/** Build a controller whose readiness probe never blocks the test: we never await
 * start()/reload(); supervision is exercised by emitting child events directly.
 * Every spawned child is pushed onto `children` (newest last). */
function makeController(
  children: FakeChild[],
  opts: SupervisionOptions = {},
): EngineController {
  // backoffBaseMs 0 → restart timer fires on the next tick; healthyMs huge so a
  // crash is always treated as part of the loop unless a test says otherwise.
  return new EngineController(RT, '/tmp/imposter-test-cfg', 0, {
    spawnImpl: () => {
      const c = fakeChild();
      children.push(c);
      return c as unknown as ChildProcess;
    },
    backoffBaseMs: 0,
    healthyMs: 60_000,
    ...opts,
  });
}

test('engine-controller: start() spawns the child and reaches running', () => {
  const children: FakeChild[] = [];
  const ctrl = makeController(children);
  // Don't await — waitReady would poll a dead port; we only care that the child
  // was spawned synchronously and the state is running.
  void ctrl.start();
  assert.equal(children.length, 1, 'one child spawned on start');
  assert.equal(ctrl.state, 'running');
});

test('engine-controller: crash → auto-restart (a new child is spawned)', async () => {
  const children: FakeChild[] = [];
  const ctrl = makeController(children, { maxRestarts: 5 });
  void ctrl.start();
  assert.equal(children.length, 1);
  assert.equal(ctrl.restarts, 0);

  // Simulate a crash: non-zero exit code, NOT an intentional stop.
  children[0].emit('exit', 1, null);
  await tick();

  assert.equal(ctrl.restarts, 1, 'restart counter incremented');
  assert.equal(children.length, 2, 'a replacement child was spawned');
  assert.equal(ctrl.state, 'running');
});

test('engine-controller: back-off delay increases across rapid crashes (exponential)', async () => {
  const delays: number[] = [];
  const originalSetTimeout = global.setTimeout;
  let intercepting = true;
  // waitReady() polls with sleep(300) in the background (start()/restart kick it
  // off); ignore that constant so we only capture the supervision back-off delays.
  const READINESS_POLL_MS = 300;
  const wrapped = ((fn: () => void, ms?: number) => {
    if (intercepting && ms !== undefined && ms > 0 && ms !== READINESS_POLL_MS) delays.push(ms);
    return originalSetTimeout(fn, 0) as unknown as ReturnType<typeof setTimeout>;
  }) as typeof global.setTimeout;
  global.setTimeout = wrapped;

  try {
    const children: FakeChild[] = [];
    const ctrl = makeController(children, { maxRestarts: 5, backoffBaseMs: 100 });
    void ctrl.start();

    // 1st crash → restart 1 → delay = 100 * 2^0 = 100
    children[0].emit('exit', 1, null);
    await tick();
    // 2nd crash → restart 2 → delay = 100 * 2^1 = 200
    children[1].emit('exit', 1, null);
    await tick();
    // 3rd crash → restart 3 → delay = 100 * 2^2 = 400
    children[2].emit('exit', 1, null);
    await tick();

    intercepting = false;
    assert.deepEqual(delays, [100, 200, 400], 'back-off doubles each consecutive restart');
  } finally {
    global.setTimeout = originalSetTimeout;
  }
});

test('engine-controller: crash-loop breaker gives up (state=fatal) after maxRestarts', async () => {
  const children: FakeChild[] = [];
  const ctrl = makeController(children, { maxRestarts: 2 });
  void ctrl.start();

  children[0].emit('exit', 1, null); // restart 1 → child[1]
  await tick();
  children[1].emit('exit', 1, null); // restart 2 → child[2]
  await tick();
  children[2].emit('exit', 1, null); // would be restart 3 > max → give up
  await tick();

  assert.equal(ctrl.state, 'fatal', 'crash-loop breaker tripped → fatal');
  assert.equal(ctrl.restarts, 2, 'never exceeded maxRestarts');
  assert.equal(children.length, 3, 'no fourth child spawned after giving up');
});

test('engine-controller: a child killed by a signal (not code 0) also restarts', async () => {
  const children: FakeChild[] = [];
  const ctrl = makeController(children, { maxRestarts: 5 });
  void ctrl.start();

  // OOM-killer / CF kill: exit by SIGKILL with a null code.
  children[0].emit('exit', null, 'SIGKILL');
  await tick();

  assert.equal(ctrl.restarts, 1);
  assert.equal(children.length, 2, 'killed child is restarted');
});

test('engine-controller: intentional stop() does NOT restart', async () => {
  const children: FakeChild[] = [];
  const ctrl = makeController(children, { maxRestarts: 5 });
  void ctrl.start();

  ctrl.stop();
  assert.equal(children[0].killed, true, 'live child SIGTERM-killed');
  assert.equal(children[0].lastSig, 'SIGTERM');
  assert.equal(ctrl.state, 'stopped');

  // A late exit arriving after stop() must NOT spawn a replacement.
  children[0].emit('exit', 0, null);
  await tick();

  assert.equal(children.length, 1, 'no restart after an intentional stop');
  assert.equal(ctrl.restarts, 0);
  assert.equal(ctrl.state, 'stopped');
});

test('engine-controller: stop() cancels a pending back-off restart', async () => {
  const children: FakeChild[] = [];
  // Non-zero back-off so the restart is scheduled but not yet fired when we stop.
  const ctrl = makeController(children, { maxRestarts: 5, backoffBaseMs: 10_000 });
  void ctrl.start();

  children[0].emit('exit', 1, null); // schedules a restart in 10s
  assert.equal(ctrl.state, 'restarting');

  ctrl.stop(); // must cancel the scheduled restart
  await tick();

  assert.equal(children.length, 1, 'scheduled restart was cancelled by stop()');
  assert.equal(ctrl.state, 'stopped');
});

test('engine-controller: superviseRestart:false → crash does not restart', async () => {
  const children: FakeChild[] = [];
  const ctrl = makeController(children, { superviseRestart: false });
  void ctrl.start();

  children[0].emit('exit', 1, null);
  await tick();

  assert.equal(children.length, 1, 'no restart when supervision disabled');
  assert.equal(ctrl.state, 'stopped');
});

test('engine-controller: spawn error event is restarted, not thrown', async () => {
  const children: FakeChild[] = [];
  const ctrl = makeController(children, { maxRestarts: 5 });
  void ctrl.start();

  // A failed spawn emits 'error'; with our listener it must not throw and should
  // be treated like a crash (restart attempt).
  assert.doesNotThrow(() => children[0].emit('error', new Error('EACCES')));
  await tick();

  assert.equal(children.length, 2, 'error event triggered a restart');
});

// ── seeded property fuzz (migrated from demoniac.back.test.ts op 'sup') ────────
// For any maxRestarts and any number of crashes, the invariants must hold:
//   • restarts never exceeds maxRestarts (crash-loop breaker),
//   • child count = min(crashes, maxRestarts) + 1,
//   • terminal state is 'fatal' iff crashes > maxRestarts, else 'running',
//   • after stop() a stray exit never spawns another child, and stop() SIGTERMs
//     the live child.
for (let seed = 0; seed < 24; seed += 1) {
  test(`engine-controller: supervision invariants (seed ${seed})`, async () => {
    const maxRestarts = seed % 6; // 0..5
    const crashes = seed % 8; // 0..7 — straddles the maxRestarts boundary
    const w = (m: string): string => `[seed ${seed}] ${m}`;
    const children: FakeChild[] = [];
    const ctrl = makeController(children, { maxRestarts });

    void ctrl.start();
    assert.equal(ctrl.state, 'running', w('start→running'));
    assert.equal(children.length, 1, w('one child on start'));

    for (let k = 0; k < crashes; k += 1) {
      children[children.length - 1].emit('exit', 1, null);
      await tick();
    }

    assert.ok(ctrl.restarts <= maxRestarts, w(`restarts ${ctrl.restarts} > max ${maxRestarts}`));
    const expectChildren = (crashes <= maxRestarts ? crashes : maxRestarts) + 1;
    assert.equal(children.length, expectChildren, w(`children ${children.length}≠${expectChildren}`));
    assert.equal(ctrl.state, crashes > maxRestarts ? 'fatal' : 'running', w('terminal state'));

    // stop() is terminal & idempotent: kills the live child, a stray exit never respawns.
    const live = children[children.length - 1];
    ctrl.stop();
    assert.equal(ctrl.state, 'stopped', w('stop→stopped'));
    if (ctrl.state === 'stopped' && crashes <= maxRestarts) {
      assert.equal(live.killed, true, w('stop did not kill the live child'));
    }
    const before = children.length;
    children[children.length - 1].emit('exit', 1, null);
    await tick();
    assert.equal(children.length, before, w('stray exit after stop spawned a child'));
  });
}
