import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  writeServiceConfig,
  regenerateConfigDir,
  removeServiceConfig,
  debounce,
  type ServiceConfigInput,
} from '../srv/lib/config-writer.js';

function svc(slug: string): ServiceConfigInput {
  return {
    slug,
    config: { plugin: 'rest', basePath: `/m/${slug}`, resources: [] },
    files: [{ path: 'responses/a.json', content: '{}' }],
  };
}

test('writeServiceConfig writes the config file and response files', async () => {
  const root = await mkdtemp(join(tmpdir(), 'imp-'));
  await writeServiceConfig(root, svc('alpha'));

  const cfg = await readFile(join(root, 'alpha', 'alpha-config.yaml'), 'utf8');
  assert.match(cfg, /plugin: rest/);
  assert.match(cfg, /basePath: \/m\/alpha/);

  const rf = await readFile(join(root, 'alpha', 'responses', 'a.json'), 'utf8');
  assert.equal(rf, '{}');
});

test('regenerateConfigDir wipes then rewrites every active service', async () => {
  const root = await mkdtemp(join(tmpdir(), 'imp-'));
  await writeServiceConfig(root, svc('stale'));

  const res = await regenerateConfigDir(root, [svc('a'), svc('b')]);
  assert.deepEqual(res.written.sort(), ['a', 'b']);
  assert.equal(res.failed.length, 0);

  // the stale service from before must be gone
  await assert.rejects(readFile(join(root, 'stale', 'stale-config.yaml'), 'utf8'));
  // the new ones must exist
  await readFile(join(root, 'a', 'a-config.yaml'), 'utf8');
  await readFile(join(root, 'b', 'b-config.yaml'), 'utf8');
});

test('removeServiceConfig deletes a single service dir', async () => {
  const root = await mkdtemp(join(tmpdir(), 'imp-'));
  await writeServiceConfig(root, svc('gone'));
  await removeServiceConfig(root, 'gone');
  await assert.rejects(readFile(join(root, 'gone', 'gone-config.yaml'), 'utf8'));
});

test('debounce collapses a burst into a single trailing call', async () => {
  let calls = 0;
  const fn = debounce(() => {
    calls += 1;
  }, 20);
  fn();
  fn();
  fn();
  assert.equal(calls, 0);
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(calls, 1);
});

test('regenerateConfigDir isolates a failing service and writes the rest', async () => {
  const root = await mkdtemp(join(tmpdir(), 'imp-'));
  // A NUL byte in the slug makes the directory write fail for just this service.
  const badSlug = `bad${String.fromCharCode(0)}slug`;
  const bad: ServiceConfigInput = {
    slug: badSlug,
    config: { plugin: 'rest', basePath: '/m/bad', resources: [] },
    files: [],
  };

  const res = await regenerateConfigDir(root, [svc('good-a'), bad, svc('good-b')]);
  assert.deepEqual(res.written.sort(), ['good-a', 'good-b']);
  assert.equal(res.failed.length, 1);
  assert.equal(res.failed[0].slug, badSlug);

  // the two good services are still written
  await readFile(join(root, 'good-a', 'good-a-config.yaml'), 'utf8');
  await readFile(join(root, 'good-b', 'good-b-config.yaml'), 'utf8');
});
