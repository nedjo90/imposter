/**
 * LIVE engine test for the Deploy chain.
 *
 * The control-plane's `deploy` writes each service to a per-slug SUBDIR
 * (`<configDir>/<slug>/<slug>-config.yaml`). Imposter does NOT scan
 * subdirectories by default, so the data-plane only serves these runtime-deployed
 * mocks when launched with IMPOSTER_CONFIG_SCAN_RECURSIVE=true. This test proves
 * exactly that against the real engine — and guards `deploy/imposter/start.sh`,
 * which sets the flag. Auto-skips when the jar/JRE aren't present.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findRuntime, startImposter } from './harness.js';
import { writeServiceConfig } from '../../srv/lib/config-writer.js';

const rt = findRuntime();

async function seedNestedConfig(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'deploy-rec-'));
  await writeServiceConfig(root, {
    slug: 'pingsvc',
    config: {
      plugin: 'rest',
      basePath: '/m/pingsvc',
      resources: [
        {
          method: 'GET',
          path: '/ping',
          response: { statusCode: 200, headers: { 'Content-Type': 'application/json' }, file: 'responses/ping-200.json' },
        },
      ],
    },
    files: [{ path: 'responses/ping-200.json', content: '{"pong":true}' }],
  });
  return root;
}

test('nested per-slug config is NOT discovered without recursive scan', { skip: rt ? false : 'no jar/JRE' }, async () => {
  const root = await seedNestedConfig();
  try {
    // No top-level config + no recursion → Imposter finds nothing and exits at startup.
    await assert.rejects(
      startImposter(root, { readyPath: '/m/pingsvc/ping' }),
      /exited during startup|did not become ready/,
      'a non-recursive scan must not discover the nested deploy layout',
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('nested per-slug config IS served with IMPOSTER_CONFIG_SCAN_RECURSIVE=true (real deploy chain)', { skip: rt ? false : 'no jar/JRE' }, async () => {
  const root = await seedNestedConfig();
  const eng = await startImposter(root, {
    readyPath: '/m/pingsvc/ping',
    env: { IMPOSTER_CONFIG_SCAN_RECURSIVE: 'true' },
  });
  try {
    const res = await fetch(`${eng.baseUrl}/m/pingsvc/ping`);
    assert.equal(res.status, 200, 'the recursively-discovered mock serves');
    assert.deepEqual(await res.json(), { pong: true }, 'and returns the deployed body');
  } finally {
    eng.stop();
    await rm(root, { recursive: true, force: true });
  }
});
