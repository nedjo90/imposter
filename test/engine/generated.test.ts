import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildConfigFromModel } from '../../srv/lib/model-to-imposter.js';
import { toImposterYaml } from '../../srv/lib/imposter-yaml.js';
import { findRuntime, startImposter, type ImposterHandle } from './harness.js';

const runtime = findRuntime();
const API_KEY = 'gen-key-xyz';

if (!runtime) {
  test('generated-config engine battery (skipped: no jar/JRE)', { skip: true }, () => {});
} else {
  let mock: ImposterHandle;
  let base: string;

  before(async () => {
    // Generate a config exactly as the control-plane would, then run the REAL
    // engine against it — proves the product's output is valid Imposter config.
    const { config, files } = buildConfigFromModel(
      '/g',
      [
        {
          method: 'GET',
          path: '/items',
          operationId: 'listItems',
          responses: [
            { statusCode: 200, contentType: 'application/json', body: '[{"id":1},{"id":2}]' },
          ],
        },
        {
          method: 'GET',
          path: '/slow',
          operationId: 'slow',
          responses: [
            { statusCode: 200, contentType: 'application/json', body: '{"slow":true}', delayMs: 400 },
          ],
        },
      ],
      { apiKey: API_KEY },
    );

    const dir = mkdtempSync(path.join(os.tmpdir(), 'gen-cfg-'));
    writeFileSync(path.join(dir, 'service-config.yaml'), toImposterYaml(config), 'utf8');
    for (const f of files) {
      const dest = path.join(dir, f.path);
      mkdirSync(path.dirname(dest), { recursive: true });
      writeFileSync(dest, f.content, 'utf8');
    }
    mock = await startImposter(dir, { apiKey: API_KEY, readyPath: '/system/status' });
    base = mock.baseUrl;
  });
  after(() => mock?.stop());

  test('generated config loads and serves the response file (with API key)', async () => {
    const res = await fetch(`${base}/g/items`, { headers: { 'X-Api-Key': API_KEY } });
    assert.equal(res.status, 200);
    const body = (await res.json()) as unknown[];
    assert.equal(body.length, 2);
  });

  test('generated security block actually gates the mock', async () => {
    const res = await fetch(`${base}/g/items`);
    assert.equal(res.status, 401);
  });

  test('generated chaos delay (delay.exact) is honoured by the engine', async () => {
    const t0 = Date.now();
    const res = await fetch(`${base}/g/slow`, { headers: { 'X-Api-Key': API_KEY } });
    const elapsed = Date.now() - t0;
    assert.equal(res.status, 200);
    assert.ok(elapsed >= 350, `expected >=350ms delay, got ${elapsed}ms`);
  });
}
