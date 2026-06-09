import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { findRuntime, startImposter, type ImposterHandle } from './harness.js';

// Tests run from the project root (npm scripts), so resolve fixtures from cwd.
const CONFIG = path.join(process.cwd(), 'test', 'engine', 'fixtures', 'secured');
const API_KEY = 'engine-battery-key-001';
const runtime = findRuntime();

if (!runtime) {
  test('secured engine battery (skipped: set IMPOSTER_JAVA / IMPOSTER_JAR)', { skip: true }, () => {});
} else {
  let mock: ImposterHandle;
  let base: string;

  before(async () => {
    // /s/ping is gated, so use the engine status path for readiness instead.
    mock = await startImposter(CONFIG, { apiKey: API_KEY, readyPath: '/system/status' });
    base = mock.baseUrl;
  });
  after(() => mock?.stop());

  test('no API key → 401 (default-Deny)', async () => {
    const res = await fetch(`${base}/s/ping`);
    assert.equal(res.status, 401);
  });

  test('wrong API key → 401', async () => {
    const res = await fetch(`${base}/s/ping`, { headers: { 'X-Api-Key': 'nope' } });
    assert.equal(res.status, 401);
  });

  test('correct API key → 200 with content', async () => {
    const res = await fetch(`${base}/s/ping`, { headers: { 'X-Api-Key': API_KEY } });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { pong: boolean };
    assert.equal(body.pong, true);
  });
}
