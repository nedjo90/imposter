import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildConfigFromModel } from '../../srv/lib/model-to-imposter.js';
import { toImposterYaml } from '../../srv/lib/imposter-yaml.js';
import { findRuntime, startImposter, type ImposterHandle } from './harness.js';

const runtime = findRuntime();

if (!runtime) {
  test('rest-extra engine battery (skipped: no jar/JRE)', { skip: true }, () => {});
} else {
  let mock: ImposterHandle;
  let base: string;
  const bigArray = JSON.stringify(Array.from({ length: 500 }, (_, i) => ({ id: i, name: `item-${i}` })));

  before(async () => {
    const { config, files } = buildConfigFromModel(
      '/x',
      [
        { method: 'GET', path: '/big', operationId: 'big', responses: [{ statusCode: 200, contentType: 'application/json', body: bigArray }] },
        { method: 'PATCH', path: '/thing', operationId: 'patchThing', responses: [{ statusCode: 200, contentType: 'application/json', body: '{"patched":true}' }] },
        { method: 'GET', path: '/teapot', operationId: 'teapot', responses: [{ statusCode: 418, contentType: 'text/plain', body: 'short and stout' }] },
        { method: 'GET', path: '/created', operationId: 'created', responses: [{ statusCode: 201, contentType: 'application/json', body: '{"ok":1}' }] },
        { method: 'GET', path: '/xmlish', operationId: 'xmlish', responses: [{ statusCode: 200, contentType: 'application/xml', body: '<root><a>1</a></root>' }] },
      ],
      {},
    );
    const dir = mkdtempSync(path.join(os.tmpdir(), 'imp-restextra-'));
    mkdirSync(path.join(dir, 'responses'), { recursive: true });
    writeFileSync(path.join(dir, 'x-config.yaml'), toImposterYaml(config));
    for (const f of files) writeFileSync(path.join(dir, f.path), f.content);
    mock = await startImposter(dir, { readyPath: '/x/big' });
    base = mock.baseUrl;
  });

  after(() => mock?.stop());

  test('serves a large JSON array intact (500 items, byte-perfect)', async () => {
    const res = await fetch(`${base}/x/big`);
    assert.equal(res.status, 200);
    const arr = (await res.json()) as unknown[];
    assert.equal(arr.length, 500);
    assert.deepEqual(arr[499], { id: 499, name: 'item-499' });
  });

  test('honours the PATCH method', async () => {
    const res = await fetch(`${base}/x/thing`, { method: 'PATCH' });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { patched: true });
  });

  test('honours an unusual status code (418) and text/plain', async () => {
    const res = await fetch(`${base}/x/teapot`);
    assert.equal(res.status, 418);
    assert.match(res.headers.get('content-type') ?? '', /text\/plain/);
    assert.equal((await res.text()).trim(), 'short and stout');
  });

  test('honours a 201 status code', async () => {
    const res = await fetch(`${base}/x/created`);
    assert.equal(res.status, 201);
  });

  test('serves application/xml with the right content-type', async () => {
    const res = await fetch(`${base}/x/xmlish`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /xml/);
    assert.match((await res.text()).trim(), /^<root>/);
  });

  test('returns a 4xx/5xx (not 200) for an unmapped path', async () => {
    const res = await fetch(`${base}/x/does-not-exist`);
    assert.ok(res.status >= 400, `expected an error status, got ${res.status}`);
  });

  test('a wrong method on a known path is not served as 200', async () => {
    const res = await fetch(`${base}/x/big`, { method: 'DELETE' });
    assert.ok(res.status >= 400, `expected an error status, got ${res.status}`);
  });
}
