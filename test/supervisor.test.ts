import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import type { ChildProcess } from 'node:child_process';
import { ImposterSupervisor, type SupervisorState } from '../srv/lib/supervisor.js';

type FakeChild = EventEmitter & { kill: () => void; killed: boolean };

function fakeChild(): FakeChild {
  const ee = new EventEmitter() as FakeChild;
  ee.killed = false;
  ee.kill = () => {
    ee.killed = true;
  };
  return ee;
}

const tick = () => new Promise((r) => setTimeout(r, 0));

test('start spawns the child and reaches running', () => {
  const child = fakeChild();
  const sup = new ImposterSupervisor({
    command: 'imposter',
    spawn: () => child as unknown as ChildProcess,
    backoffMs: 0,
  });
  sup.start();
  assert.equal(sup.state, 'running');
});

test('restarts with back-off on crash, then fails past maxRestarts', async () => {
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
  assert.equal(sup.restarts, 1);
  assert.equal(sup.state, 'running');

  children[1].emit('exit', 1);
  await tick();
  assert.equal(sup.restarts, 2);

  children[2].emit('exit', 1);
  await tick();
  assert.equal(sup.state, 'failed');
});

test('stop sends SIGTERM and prevents further restarts', () => {
  const child = fakeChild();
  const sup = new ImposterSupervisor({
    command: 'imposter',
    spawn: () => child as unknown as ChildProcess,
    backoffMs: 0,
  });
  sup.start();
  sup.stop();
  assert.equal(child.killed, true);
  assert.equal(sup.state, 'stopped');

  // a late exit after stop must not trigger a restart
  child.emit('exit', 0);
  assert.equal(sup.restarts, 0);
  assert.equal(sup.state, 'stopped');
});

test('reports state transitions through the onState callback', () => {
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
  sup.stop();
  assert.equal(states.at(-1), 'stopped');
});
