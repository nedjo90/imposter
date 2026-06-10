/**
 * LIVE embedded-engine guard (run via `npm run test:engine`; auto-skips when the
 * Imposter jar/JRE aren't present). Covers the bug the stub data-plane could NOT:
 *
 *  - waitReady() must not return until routes are actually SERVED (HTTP 200) —
 *    the HTTP server answers 404 for every path during the load window, so a
 *    `< 500` readiness check returned a false positive and the deploy/boot verify
 *    probed into the gap, marking every service `error`.
 *  - a freshly written service config is served immediately after reload().
 *  - a mock that deliberately models a 5xx is still judged LIVE (expectedStatus).
 */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EngineController, findEngineRuntime } from '../../srv/lib/engine-controller.js';
import { writeServiceConfig } from '../../srv/lib/config-writer.js';
import { buildConfigFromModel } from '../../srv/lib/model-to-imposter.js';
import { verifyDataPlane } from '../../srv/lib/deploy-verify.js';

const rt = findEngineRuntime();

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

describe('embedded Imposter engine — live reload', { skip: !rt && 'no Imposter runtime (set IMPOSTER_JAVA/IMPOSTER_JAR)' }, () => {
  const ROOT = mkdtempSync(join(tmpdir(), 'engine-reload-'));
  let ctrl: EngineController;

  before(async () => {
    ctrl = new EngineController(rt!, ROOT, await freePort());
    const ok = await ctrl.start();
    assert.equal(ok, true, 'engine should reach ready');
  });

  after(() => ctrl?.stop());

  it('waitReady only returns once routes are SERVED (system route is 200, not 404)', async () => {
    const res = await fetch(`${ctrl.url}/m/__system/health`);
    assert.equal(res.status, 200, 'system route must be 200 once waitReady() returned (no 404 false-positive)');
  });

  it('a service is served immediately after writeServiceConfig + reload (the race fix)', async () => {
    const slug = 'live-svc';
    const { config, files } = buildConfigFromModel(`/m/${slug}`, [
      { operationId: 'getThings', method: 'GET', path: '/things', responses: [
        { statusCode: 200, contentType: 'application/json', body: '[{"id":1}]' },
      ] },
    ]);
    await writeServiceConfig(ROOT, { slug, config, files });
    const ok = await ctrl.reload();
    assert.equal(ok, true, 'reload should reach ready');

    // No extra wait: right after reload the route must already serve (this is
    // exactly what failed before — waitReady returned during the 404 window).
    const verdict = await verifyDataPlane(ctrl.url, `/m/${slug}/things`, { expectedStatus: 200 });
    assert.equal(verdict.ok, true, `service should be live, got: ${verdict.reason}`);
    const res = await fetch(`${ctrl.url}/m/${slug}/things`);
    assert.equal(res.status, 200);
    assert.equal(await res.text(), '[{"id":1}]');
  });

  it('a mock that deliberately models a 5xx is still LIVE (expectedStatus)', async () => {
    const slug = 'chaos-svc';
    const { config, files } = buildConfigFromModel(`/m/${slug}`, [
      { operationId: 'boom', method: 'GET', path: '/boom', responses: [
        { statusCode: 500, contentType: 'application/json', body: '{"error":"upstream unavailable"}' },
      ] },
    ]);
    await writeServiceConfig(ROOT, { slug, config, files });
    const ok = await ctrl.reload();
    assert.equal(ok, true);

    // The route serves the modelled 500 → live (NOT judged as engine error).
    const live = await verifyDataPlane(ctrl.url, `/m/${slug}/boom`, { expectedStatus: 500 });
    assert.equal(live.ok, true, `modelled-500 mock should be live, got: ${live.reason}`);
    // Without expectedStatus, a 500 is correctly treated as not-live (engine error).
    const naive = await verifyDataPlane(ctrl.url, `/m/${slug}/boom`, { retries: 1 });
    assert.equal(naive.ok, false, 'a 500 without expectedStatus stays not-live');
  });

  after(() => rmSync(ROOT, { recursive: true, force: true }));
});
