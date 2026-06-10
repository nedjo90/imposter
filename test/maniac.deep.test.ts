/**
 * "Maniac" adversarial battery — hostile inputs only. Each case targets a flaw
 * found by reading the converters with bad intent: path traversal, recursion
 * DoS, NaN status codes, operationId collisions, detector confusion. These are
 * permanent regression guards for the hardening in:
 *   openapi-to-imposter.ts · model-to-imposter.ts · wsdl-to-imposter.ts ·
 *   detect.ts · config-writer.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readdir, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { openapiToImposter } from '../srv/lib/openapi-to-imposter.js';
import { buildConfigFromModel } from '../srv/lib/model-to-imposter.js';
import { buildSoapConfig } from '../srv/lib/wsdl-to-imposter.js';
import { detectSpecKind } from '../srv/lib/detect.js';
import { parseWsdl } from '../srv/lib/wsdl-to-openapi.js';
import { writeServiceConfig } from '../srv/lib/config-writer.js';
import type { OpenApiSpec } from '../srv/lib/types.js';

const oa = (paths: Record<string, unknown>): OpenApiSpec => ({ paths } as unknown as OpenApiSpec);

// ─── A. Recursion DoS: self-referential schema must not blow the stack ───────
test('A1: circular schema is bounded, not a stack overflow', () => {
  const circ: Record<string, unknown> = { type: 'object', properties: {} };
  (circ.properties as Record<string, unknown>).self = circ;
  const r = openapiToImposter(
    oa({ '/c': { get: { responses: { '200': { content: { 'application/json': { schema: circ } } } } } } }),
    { basePath: '/m' },
  );
  assert.equal(r.config.resources.length, 1);
  JSON.parse(r.files[0].content); // body is valid, finite JSON
});

test('A2: pathologically deep nesting is bounded', () => {
  let s: Record<string, unknown> = { type: 'string' };
  for (let i = 0; i < 20000; i += 1) s = { type: 'array', items: s };
  assert.doesNotThrow(() =>
    openapiToImposter(
      oa({ '/d': { get: { responses: { '200': { content: { 'application/json': { schema: s } } } } } } }),
      { basePath: '/m' },
    ),
  );
});

// ─── B. NaN status codes never reach the config / file name ──────────────────
test('B1: OpenAPI range key "2XX" maps to a finite status code', () => {
  const r = openapiToImposter(oa({ '/x': { get: { responses: { '2XX': { description: 'ok' } } } } }), {
    basePath: '/m',
  });
  const code = r.config.resources[0].response.statusCode;
  assert.ok(Number.isFinite(code), `status must be finite, got ${code}`);
  assert.doesNotMatch(r.config.resources[0].response.file as string, /NaN/);
});

test('B2: persisted NaN status code falls back to 200', () => {
  const { config, files } = buildConfigFromModel('/m/x', [
    { path: '/a', method: 'get', responses: [{ statusCode: NaN }] },
  ]);
  assert.equal(config.resources[0].response.statusCode, 200);
  assert.doesNotMatch(files[0].path, /NaN/);
});

// ─── C. operationId collisions must not overwrite each other's files ─────────
test('C1: two paths deriving the same operationId get distinct response files', () => {
  const r = openapiToImposter(
    oa({
      '/users/{id}': { get: { responses: { '200': { content: { 'application/json': { example: { a: 1 } } } } } } },
      '/users-id': { get: { responses: { '200': { content: { 'application/json': { example: { b: 2 } } } } } } },
    }),
    { basePath: '/m' },
  );
  const paths = r.files.map((f) => f.path);
  assert.equal(new Set(paths).size, paths.length, `response files must be unique: ${paths.join(', ')}`);
  // both resources still present and pointing at their own file
  assert.equal(new Set(r.config.resources.map((x) => x.response.file)).size, 2);
});

// ─── D. WSDL operation-name path traversal in the generated file path ────────
test('D1: hostile WSDL operation name cannot escape the responses/ dir', () => {
  const evil = `<?xml version="1.0"?>
  <definitions xmlns="http://schemas.xmlsoap.org/wsdl/" name="Evil">
    <binding name="b"><operation name="../../../../../../tmp/PWNED"/></binding>
    <service name="Evil"><port><address location="http://x/svc"/></port></service>
  </definitions>`;
  const { files } = buildSoapConfig('safeslug', evil);
  for (const f of files) {
    assert.doesNotMatch(f.path, /\.\./, `generated path must not contain "..": ${f.path}`);
    assert.ok(!f.path.startsWith('/'), `generated path must be relative: ${f.path}`);
  }
});

// ─── E. config-writer sink rejects traversal (defence-in-depth) ──────────────
test('E1: writeServiceConfig refuses a slug that escapes the root', async () => {
  const root = await mkdtemp(join(tmpdir(), 'maniac-cw-'));
  try {
    await assert.rejects(
      writeServiceConfig(root, {
        slug: '../escape',
        config: { plugin: 'rest', basePath: '/m', resources: [] },
        files: [],
      }),
      /outside config dir/,
    );
    // nothing leaked next to the root
    const siblings = await readdir(join(root, '..'));
    assert.ok(!siblings.includes('escape'), 'no "escape" dir created beside root');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('E2: writeServiceConfig refuses a response file that escapes the service dir', async () => {
  const root = await mkdtemp(join(tmpdir(), 'maniac-cw-'));
  try {
    await assert.rejects(
      writeServiceConfig(root, {
        slug: 'svc',
        config: { plugin: 'rest', basePath: '/m', resources: [] },
        files: [{ path: '../../../../tmp/PWNED', content: 'x' }],
      }),
      /outside config dir/,
    );
    await assert.rejects(stat(join(tmpdir(), 'PWNED')));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('E3: writeServiceConfig still writes a normal service unharmed', async () => {
  const root = await mkdtemp(join(tmpdir(), 'maniac-cw-'));
  try {
    const dir = await writeServiceConfig(root, {
      slug: 'petstore',
      config: { plugin: 'rest', basePath: '/m/petstore', resources: [] },
      files: [{ path: 'responses/get-pets-200.json', content: '[]' }],
    });
    const inner = await readdir(join(dir, 'responses'));
    assert.deepEqual(inner, ['get-pets-200.json']);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

// ─── F. Detector confusion: an OpenAPI doc whose strings contain XML markers ──
test('F1: OpenAPI JSON containing "<Schema>"/"<EntityType" is still openapi', () => {
  const doc = JSON.stringify({
    openapi: '3.0.0',
    info: { title: 'x', description: 'returns <Schema> and <EntityType Name="Y"/> samples' },
    paths: {},
  });
  assert.equal(detectSpecKind(doc), 'openapi');
});

test('F2: OpenAPI JSON mentioning the WSDL namespace is still openapi', () => {
  const doc = JSON.stringify({
    swagger: '2.0',
    info: { description: 'see schemas.xmlsoap.org/wsdl for the legacy SOAP API' },
    paths: {},
  });
  assert.equal(detectSpecKind(doc), 'openapi');
});

test('F3: genuinely XML-rooted edmx/wsdl still classify correctly (no regression)', () => {
  assert.equal(detectSpecKind('<Schema Namespace="x"><EntityType Name="Y"/></Schema>'), 'edmx');
  assert.equal(
    detectSpecKind('<?xml version="1.0"?><definitions xmlns="http://schemas.xmlsoap.org/wsdl/"/>'),
    'wsdl',
  );
});

// ─── G. Billion-laughs WSDL must not expand (DoS) — guards the parser config ──
test('G1: DTD entity expansion does not blow up parseWsdl', () => {
  const lol = `<?xml version="1.0"?>
  <!DOCTYPE lolz [
   <!ENTITY lol "lol">
   <!ENTITY lol2 "&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;">
   <!ENTITY lol3 "&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;">
   <!ENTITY lol4 "&lol3;&lol3;&lol3;&lol3;&lol3;&lol3;&lol3;&lol3;&lol3;&lol3;">
   <!ENTITY lol5 "&lol4;&lol4;&lol4;&lol4;&lol4;&lol4;&lol4;&lol4;&lol4;&lol4;">
  ]>
  <definitions xmlns="http://schemas.xmlsoap.org/wsdl/" name="&lol5;">
    <service name="S"><port><address location="http://x/s"/></port></service>
  </definitions>`;
  const info = parseWsdl(lol);
  assert.ok(String(info.serviceName).length < 100000, 'service name must not be entity-expanded');
});
