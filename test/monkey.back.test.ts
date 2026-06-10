/**
 * MONKEY (back) — 60 seeded fuzz cases against the pure conversion engine.
 * Each case feeds chaotic input to a randomly-chosen converter and asserts
 * universal INVARIANTS (never throws on structured input · output well-formed ·
 * no path traversal · finite status codes · deterministic · YAML-serialisable).
 * Reproduce a failure with its seed (printed in every assertion message).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { openapiToImposter } from '../srv/lib/openapi-to-imposter.js';
import { buildConfigFromModel } from '../srv/lib/model-to-imposter.js';
import { buildSoapConfig } from '../srv/lib/wsdl-to-imposter.js';
import { parseWsdl } from '../srv/lib/wsdl-to-openapi.js';
import { detectSpecKind } from '../srv/lib/detect.js';
import { importEdmx, entitiesOf } from '../srv/lib/edmx.js';
import { toImposterYaml } from '../srv/lib/imposter-yaml.js';
import { errorBody, errorMatchRule, errorContentType, ERROR_CODES } from '../srv/lib/error-templates.js';
import {
  rng, int, pick, chance, nastyString,
  randomSpec, randomEndpoints, randomWsdl, randomEdmx, randomContent,
  safeFilePath, finiteStatus, type Rng,
} from './monkey-lib.js';
import type { OpenApiSpec } from '../srv/lib/types.js';
import type { EndpointRow } from '../srv/lib/model-to-imposter.js';

const OPS = ['openapi', 'openapi', 'openapi', 'model', 'model', 'soap', 'soap', 'detect', 'edmx', 'errtpl'] as const;

async function runOp(seed: number, r: Rng): Promise<void> {
  const where = (m: string): string => `[seed ${seed}] ${m}`;
  switch (pick(r, OPS)) {
    // ── OpenAPI → Imposter ────────────────────────────────────────────────
    case 'openapi': {
      const spec = randomSpec(r) as OpenApiSpec;
      const basePath = chance(r, 0.5) ? `/m/${nastyString(r, 10)}` : '/m/x';
      let res!: ReturnType<typeof openapiToImposter>;
      assert.doesNotThrow(() => {
        res = openapiToImposter(spec, { basePath });
      }, where('openapiToImposter threw'));
      const { config, files, endpoints, report } = res;
      assert.equal(config.plugin, 'rest', where('plugin'));
      assert.equal(report.imported, config.resources.length, where('imported≠resources'));
      assert.equal(report.total, report.imported + report.skipped.length, where('total≠imported+skipped'));
      assert.equal(files.length, endpoints.length, where('files≠endpoints'));
      const paths = files.map((f) => f.path);
      assert.equal(new Set(paths).size, paths.length, where(`dup file paths: ${paths.join()}`));
      for (const f of files) assert.ok(safeFilePath(f.path), where(`unsafe path ${f.path}`));
      for (const res2 of config.resources) {
        assert.ok(finiteStatus(res2.response.statusCode), where(`non-finite status ${res2.response.statusCode}`));
        assert.ok(safeFilePath(res2.response.file as string), where(`unsafe res file ${res2.response.file}`));
      }
      // determinism
      assert.deepEqual(openapiToImposter(spec, { basePath }), res, where('non-deterministic'));
      // serialisable
      assert.equal(typeof toImposterYaml(config), 'string', where('yaml'));
      break;
    }
    // ── model → Imposter ──────────────────────────────────────────────────
    case 'model': {
      const eps = randomEndpoints(r) as EndpointRow[];
      const apiKey = chance(r, 0.4) ? nastyString(r, 10) : null;
      let res!: ReturnType<typeof buildConfigFromModel>;
      assert.doesNotThrow(() => {
        res = buildConfigFromModel(`/m/${nastyString(r, 6)}`, eps, { apiKey });
      }, where('buildConfigFromModel threw'));
      // Vague 2.1: one Imposter resource (+ file) PER Response row; an endpoint
      // with no responses still emits one default resource.
      const expectedResources = eps.reduce((n, ep) => n + Math.max(1, ep.responses?.length ?? 0), 0);
      assert.equal(res.config.resources.length, expectedResources, where('resources≠responses'));
      assert.equal(res.files.length, expectedResources, where('files≠responses'));
      for (const f of res.files) assert.ok(safeFilePath(f.path), where(`unsafe path ${f.path}`));
      for (const rsc of res.config.resources) {
        assert.ok(finiteStatus(rsc.response.statusCode), where(`non-finite status ${rsc.response.statusCode}`));
        const delay = (rsc.response as { delay?: { exact: number } }).delay;
        if (delay) assert.ok(delay.exact > 0 && Number.isFinite(delay.exact), where(`bad delay ${delay.exact}`));
      }
      assert.equal(typeof toImposterYaml(res.config), 'string', where('yaml'));
      break;
    }
    // ── WSDL → SOAP config ────────────────────────────────────────────────
    case 'soap': {
      const wsdl = randomWsdl(r);
      assert.doesNotThrow(() => parseWsdl(wsdl), where('parseWsdl threw'));
      let res!: ReturnType<typeof buildSoapConfig>;
      assert.doesNotThrow(() => {
        res = buildSoapConfig(`slug${int(r, 0, 99)}`, wsdl);
      }, where('buildSoapConfig threw'));
      assert.equal(res.config.plugin, 'soap', where('plugin'));
      for (const f of res.files) assert.ok(safeFilePath(f.path), where(`unsafe path ${f.path}`));
      for (const rsc of res.config.resources) {
        if (rsc.response.file !== undefined) {
          assert.ok(safeFilePath(rsc.response.file), where(`unsafe res file ${rsc.response.file}`));
        }
      }
      assert.equal(typeof toImposterYaml(res.config), 'string', where('yaml'));
      break;
    }
    // ── content detector ──────────────────────────────────────────────────
    case 'detect': {
      const c = randomContent(r);
      let kind!: string;
      assert.doesNotThrow(() => {
        kind = detectSpecKind(c);
      }, where('detect threw'));
      assert.ok(['openapi', 'edmx', 'wsdl', 'unknown'].includes(kind), where(`bad kind ${kind}`));
      assert.equal(detectSpecKind(c), kind, where('detect not idempotent'));
      break;
    }
    // ── EDMX import (async; may reject cleanly, must not hang/throw sync) ──
    case 'edmx': {
      const edmx = randomEdmx(r);
      try {
        const csn = await importEdmx(edmx, 'mock');
        assert.ok(Array.isArray(entitiesOf(csn)), where('entitiesOf not array'));
      } catch (e) {
        assert.ok(e instanceof Error, where('edmx rejected with non-Error'));
      }
      break;
    }
    // ── error-template generators ─────────────────────────────────────────
    case 'errtpl': {
      const code = pick(r, [...ERROR_CODES, int(r, 100, 599)]);
      const ct = pick(r, ['application/json', 'application/xml', 'text/plain', '', null as unknown as string]);
      const body = errorBody(code, ct);
      assert.equal(typeof body, 'string', where('errorBody not string'));
      const ect = errorContentType(ct);
      assert.equal(typeof ect, 'string', where('errorContentType not string'));
      const rule = errorMatchRule(code);
      assert.doesNotThrow(() => JSON.parse(rule), where(`errorMatchRule not JSON: ${rule}`));
      if (ect.includes('json') && body.trim()) assert.doesNotThrow(() => JSON.parse(body), where(`json body invalid: ${body}`));
      break;
    }
  }
}

for (let i = 0; i < 60; i += 1) {
  test(`monkey-back #${i}`, async () => {
    await runOp(i, rng(i * 2654435761));
  });
}
