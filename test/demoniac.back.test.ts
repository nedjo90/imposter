/**
 * DEMONIAC (back) — ~140 seeded property/fuzz cases across EVERY back module,
 * including ones the maniac/monkey passes barely touched: the supervisor state
 * machine, YAML (round-trip + alias bomb), error-templates (exhaustive), CSN
 * row synthesis, detector stability, round-trip/idempotence, and a physical
 * "nothing escapes the config root" walk of the FS sink.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import YAML from 'yaml';

import { openapiToImposter } from '../srv/lib/openapi-to-imposter.js';
import { buildConfigFromModel, type EndpointRow } from '../srv/lib/model-to-imposter.js';
import { parseWsdl, wsdlToOpenApi } from '../srv/lib/wsdl-to-openapi.js';
import { detectSpecKind } from '../srv/lib/detect.js';
import { toImposterYaml, loadSpec } from '../srv/lib/imposter-yaml.js';
import { synthesizeRows } from '../srv/lib/odata-mock.js';
import { errorBody, errorContentType, errorMatchRule, REASONS } from '../srv/lib/error-templates.js';
import { ImposterSupervisor, type SupervisorState } from '../srv/lib/supervisor.js';
import { regenerateConfigDir, type ServiceConfigInput } from '../srv/lib/config-writer.js';
import {
  rng, int, pick, chance, nastyString, randomSpec, randomEndpoints, randomWsdl, randomContent,
  type Rng,
} from './monkey-lib.js';
import {
  randomElements, fakeSpawner, tick, walkFiles, isUnder, yamlBomb,
} from './demoniac-lib.js';
import type { OpenApiSpec } from '../srv/lib/types.js';

const VALID_STATES: SupervisorState[] = ['starting', 'running', 'restarting', 'stopped', 'failed'];
const OPS = ['sup', 'yaml', 'errtpl', 'synth', 'detect', 'rt', 'cw', 'cw', 'wsdl2oa'] as const;

async function runOp(seed: number, r: Rng): Promise<void> {
  const w = (m: string): string => `[seed ${seed}] ${m}`;
  switch (pick(r, OPS)) {
    // ── supervisor state machine ──────────────────────────────────────────
    case 'sup': {
      const maxRestarts = int(r, 0, 5);
      const { spawn, children } = fakeSpawner();
      const sup = new ImposterSupervisor({ command: 'imposter', args: [], spawn, maxRestarts, backoffMs: 0 });
      sup.start();
      assert.equal(sup.state, 'running', w('start→running'));
      assert.equal(children.length, 1, w('one child on start'));
      const crashes = int(r, 0, maxRestarts + 2);
      for (let k = 0; k < crashes; k += 1) {
        children[children.length - 1].emit('exit');
        await tick(3);
      }
      assert.ok(VALID_STATES.includes(sup.state), w(`bad state ${sup.state}`));
      assert.ok(sup.restarts <= maxRestarts, w(`restarts ${sup.restarts} > max ${maxRestarts}`));
      const expectChildren = crashes <= maxRestarts ? crashes + 1 : maxRestarts + 1;
      assert.equal(children.length, expectChildren, w(`children ${children.length}≠${expectChildren}`));
      assert.equal(sup.state, crashes > maxRestarts ? 'failed' : 'running', w('terminal state'));
      // stop is terminal & idempotent: a stray exit must never spawn again
      sup.stop();
      assert.equal(sup.state, 'stopped', w('stop→stopped'));
      const before = children.length;
      children[children.length - 1].emit('exit');
      await tick(3);
      assert.equal(children.length, before, w('stray exit after stop spawned a child'));
      // stop() must have actually SIGTERM'd the current (last) child — assert the
      // kill directly, not "killed OR already-stopped" (state is stopped by L59,
      // which made the disjunction trivially true and unable to catch a missed kill).
      assert.equal(children[children.length - 1].killed, true, w('stop did not kill the live child'));
      break;
    }
    // ── YAML: round-trip + determinism + alias bomb ───────────────────────
    case 'yaml': {
      const spec = randomSpec(r) as OpenApiSpec;
      const { config } = openapiToImposter(spec, { basePath: `/m/${nastyString(r, 6)}` });
      const y = toImposterYaml(config);
      assert.equal(typeof y, 'string', w('yaml not string'));
      assert.equal(toImposterYaml(config), y, w('yaml non-deterministic'));
      assert.deepEqual(YAML.parse(y), config, w('config not yaml round-trip stable'));
      // loadSpec round-trips a JSON spec
      assert.deepEqual(loadSpec(JSON.stringify(spec)), spec, w('loadSpec JSON round-trip'));
      // alias bomb must be rejected, not expanded into OOM/hang
      assert.throws(() => loadSpec(yamlBomb()), w('YAML alias bomb not rejected'));
      break;
    }
    // ── error-templates (exhaustive-ish) ──────────────────────────────────
    case 'errtpl': {
      const code = pick(r, [...Object.keys(REASONS).map(Number), int(r, 100, 599)]);
      const ct = pick(r, ['application/json', 'application/xml', 'text/xml', 'application/soap+xml', 'text/plain', '', null as unknown as string]);
      const ect = errorContentType(ct);
      assert.ok(ect === 'application/problem+json' || ect === 'application/soap+xml', w(`bad ect ${ect}`));
      const body = errorBody(code, ct);
      assert.equal(typeof body, 'string', w('body not string'));
      assert.ok(body.length > 0, w('empty error body'));
      if (ect.includes('json')) {
        const parsed = JSON.parse(body) as { status: number };
        assert.equal(parsed.status, code, w('problem+json status mismatch'));
      } else {
        assert.match(body, /<soapenv:Fault>/, w('soap fault missing'));
      }
      const rule = JSON.parse(errorMatchRule(code)) as { queryParams: { forceError: string } };
      assert.equal(rule.queryParams.forceError, String(code), w('matchRule code mismatch'));
      break;
    }
    // ── CSN row synthesis ─────────────────────────────────────────────────
    case 'synth': {
      const els = randomElements(r);
      const count = int(r, 0, 30);
      const rows = synthesizeRows(els, count);
      assert.equal(rows.length, count, w('row count'));
      const elKeys = Object.keys(els);
      for (const row of rows) assert.deepEqual(Object.keys(row).sort(), [...elKeys].sort(), w('row keys differ'));
      const keyName = elKeys.find((k) => els[k].key);
      if (keyName && count > 1) {
        const vals = rows.map((x) => x[keyName]);
        assert.equal(new Set(vals).size, vals.length, w(`key "${keyName}" not unique`));
      }
      break;
    }
    // ── detector stability ────────────────────────────────────────────────
    case 'detect': {
      const c = randomContent(r);
      const k = detectSpecKind(c);
      assert.ok(['openapi', 'edmx', 'wsdl', 'unknown'].includes(k), w(`bad kind ${k}`));
      assert.equal(detectSpecKind(c), k, w('not idempotent'));
      // leading whitespace is irrelevant (trimStart)
      assert.equal(detectSpecKind(`   \n\t${c}`), k, w('whitespace changed classification'));
      // huge input must not throw
      assert.doesNotThrow(() => detectSpecKind(c.repeat(50)), w('threw on large input'));
      break;
    }
    // ── round-trip / referential integrity / determinism ──────────────────
    case 'rt': {
      const eps = randomEndpoints(r) as EndpointRow[];
      const a = buildConfigFromModel('/m/x', eps);
      const b = buildConfigFromModel('/m/x', eps);
      assert.deepEqual(a, b, w('model not deterministic'));
      const spec = randomSpec(r) as OpenApiSpec;
      const o = openapiToImposter(spec, { basePath: '/m/x' });
      // every resource references an emitted file (no dangling reference)
      const oFiles = new Set(o.files.map((f) => f.path));
      for (const rsc of o.config.resources) assert.ok(oFiles.has(rsc.response.file as string), w(`dangling file ${rsc.response.file}`));
      const mFiles = new Set(a.files.map((f) => f.path));
      for (const rsc of a.config.resources) assert.ok(mFiles.has(rsc.response.file as string), w(`dangling model file ${rsc.response.file}`));
      // openapi → yaml → parse stable
      assert.deepEqual(YAML.parse(toImposterYaml(o.config)), o.config, w('openapi config yaml round-trip'));
      break;
    }
    // ── config-writer: nothing ever escapes the root, ever ────────────────
    case 'cw': {
      const root = await mkdtemp(join(tmpdir(), 'demon-cw-'));
      try {
        // A unique sentinel name that, if traversal succeeded, would materialise
        // as a sibling of `root` (i.e. OUTSIDE root). walkFiles(root) could never
        // observe it — so the escape is checked by a NEGATIVE stat on the absolute
        // target, the way maniac E2 does (../../../../tmp/PWNED).
        const sentinel = `demon-pwned-${seed}`;
        const escapeTarget = join(root, '..', sentinel); // resolves outside root

        // One deterministically-SAFE service so we can positively assert its dir.
        const safeSlug = `safe-${seed}`;
        const safeBuilt = buildConfigFromModel('/m/safe', randomEndpoints(r) as EndpointRow[]);
        const services: ServiceConfigInput[] = [
          { slug: safeSlug, config: safeBuilt.config, files: safeBuilt.files },
        ];
        // One service whose response file deterministically tries to traverse out
        // of root to the sentinel — writeServiceConfig MUST reject it (→ `failed`),
        // and the sentinel MUST NOT appear on disk.
        const evilBuilt = buildConfigFromModel('/m/evil', randomEndpoints(r) as EndpointRow[]);
        services.push({
          slug: `evil-${seed}`,
          config: evilBuilt.config,
          files: [...evilBuilt.files, { path: `../${sentinel}`, content: 'x' }],
        });
        // Plus the existing fuzzed mix of nasty slugs / files.
        const nS = int(r, 1, 4);
        for (let s = 0; s < nS; s += 1) {
          const slug = pick(r, ['../escape', `a/../../b`, nastyString(r, 8), `ok${s}`, '..']);
          const built = buildConfigFromModel(`/m/${s}`, randomEndpoints(r) as EndpointRow[]);
          const files = [...built.files];
          if (chance(r, 0.3)) files.push({ path: pick(r, ['../../evil', 'x/../../../y', '/abs/p']), content: 'x' });
          services.push({ slug, config: built.config, files });
        }
        const result = await regenerateConfigDir(root, services);

        // TRUE escape check: the traversal sentinel must NOT exist outside root.
        await assert.rejects(stat(escapeTarget), w(`FILE ESCAPED ROOT to ${escapeTarget}`));
        // Belt-and-braces: every listed file is still under root (kept, but it is
        // the negative stat above that actually pins the no-traversal invariant).
        const onDisk = await walkFiles(root);
        for (const f of onDisk) assert.ok(isUnder(root, f), w(`FILE ESCAPED ROOT: ${f}`));
        // The traversing "evil" service must have been rejected, not silently written.
        assert.ok(result.failed.some((f) => f.slug === `evil-${seed}`), w('traversal not rejected'));
        assert.equal(result.written.length + result.failed.length, services.length, w('written+failed≠total'));
        // The clearly-safe slug must have produced its dir.
        assert.ok(result.written.includes(safeSlug), w('safe slug not written'));
        await assert.doesNotReject(stat(join(root, safeSlug)), w('safe service dir missing'));
        break;
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    }
    // ── WSDL → OpenAPI viewer document shape ───────────────────────────────
    case 'wsdl2oa': {
      const wsdl = randomWsdl(r);
      const info = parseWsdl(wsdl);
      assert.ok(['1.1', '1.2'].includes(info.soapVersion), w(`bad soapVersion ${info.soapVersion}`));
      assert.equal(typeof info.path, 'string', w('info.path not string'));
      const doc = wsdlToOpenApi(wsdl) as { openapi: string; info: unknown; paths: Record<string, unknown> };
      assert.equal(doc.openapi, '3.0.0', w('openapi version'));
      assert.equal(typeof doc.info, 'object', w('info missing'));
      assert.ok(doc.paths && typeof doc.paths === 'object', w('paths missing'));
      for (const p of Object.keys(doc.paths)) assert.ok(p.startsWith('/'), w(`path not /-rooted: ${p}`));
      const uniqueOps = new Set(info.operations.map((o) => o.name));
      assert.equal(Object.keys(doc.paths).length, uniqueOps.size, w('path count ≠ unique op count'));
      break;
    }
  }
}

for (let i = 0; i < 140; i += 1) {
  test(`demoniac-back #${i}`, async () => {
    await runOp(i, rng(i * 2246822519 + 11));
  });
}
