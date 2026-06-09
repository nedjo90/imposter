/**
 * Deep-coverage battery for detect, imposter-proxy, error-templates and
 * config-writer.  All tests are NEW — they do not duplicate existing suites.
 *
 * Run:
 *   CDS_TYPESCRIPT=true node --import tsx --test --test-force-exit "test/lib-extra.deep.test.ts"
 */

import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, readFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';

import { detectSpecKind } from '../srv/lib/detect.js';
import { proxyToImposter } from '../srv/lib/imposter-proxy.js';
import {
  REASONS,
  ERROR_CODES,
  errorBody,
  errorContentType,
  errorMatchRule,
} from '../srv/lib/error-templates.js';
import { writeServiceConfig } from '../srv/lib/config-writer.js';
import type { ServiceConfigInput } from '../srv/lib/config-writer.js';

// ─── helpers ─────────────────────────────────────────────────────────────────

function restSvc(slug: string, extraFiles: { path: string; content: string }[] = []): ServiceConfigInput {
  return {
    slug,
    config: { plugin: 'rest', basePath: `/m/${slug}`, resources: [] },
    files: extraFiles,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// §1  detectSpecKind — additional inputs not covered by detect.test.ts
// ─────────────────────────────────────────────────────────────────────────────

describe('detectSpecKind — extended inputs', () => {

  // 1. OpenAPI JSON with double-quoted key
  test('OpenAPI 3.0 JSON with double-quoted key', () => {
    assert.equal(detectSpecKind('{"openapi":"3.0.3","info":{"title":"X","version":"1"},"paths":{}}'), 'openapi');
  });

  // 2. Swagger 2.0 YAML (single-quoted value)
  test("Swagger 2.0 YAML value quoted with single quotes", () => {
    assert.equal(detectSpecKind("swagger: '2.0'\ninfo:\n  title: foo"), 'openapi');
  });

  // 3. EDMX via plain <Schema> element (no Edmx wrapper)
  test('EDMX detected via bare <Schema> element', () => {
    assert.equal(detectSpecKind('<Schema Namespace="My.NS" xmlns="http://docs.oasis-open.org/odata/ns/edm">'), 'edmx');
  });

  // 4. EDMX via <EntityType> without <Schema>
  test('EDMX detected via bare <EntityType> element', () => {
    assert.equal(detectSpecKind('<EntityType Name="Product"><Key><PropertyRef Name="ID"/></Key></EntityType>'), 'edmx');
  });

  // 5. WSDL 1.1 — namespace URI in definitions element
  test('WSDL 1.1 via xmlns on definitions', () => {
    const wsdl = '<definitions xmlns="http://schemas.xmlsoap.org/wsdl/" name="svc"><types/></definitions>';
    assert.equal(detectSpecKind(wsdl), 'wsdl');
  });

  // 6. WSDL 2.0 — www.w3.org/ns/wsdl namespace
  test('WSDL 2.0 via W3C namespace URI', () => {
    const wsdl2 = '<description xmlns="http://www.w3.org/ns/wsdl" targetNamespace="urn:x"><types/></description>';
    assert.equal(detectSpecKind(wsdl2), 'wsdl');
  });

  // 7. Mixed XML that has EDMX markers — must prefer wsdl if wsdl marker comes first
  // (the implementation checks WSDL before EDMX)
  test('Mixed XML with WSDL marker before EDMX marker resolves to wsdl', () => {
    const mixed =
      '<definitions xmlns:wsdl="http://schemas.xmlsoap.org/wsdl/">' +
      '<edmx:Edmx xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx"/>' +
      '</definitions>';
    // WSDL regex matches first because the regex test order is WSDL → EDMX
    assert.equal(detectSpecKind(mixed), 'wsdl');
  });

  // 8. Ambiguous XML with no recognisable marker → unknown
  test('Generic XML without recognisable markers returns unknown', () => {
    assert.equal(detectSpecKind('<?xml version="1.0"?><root><child/></root>'), 'unknown');
  });

  // 9. Empty string
  test('Empty string returns unknown', () => {
    assert.equal(detectSpecKind(''), 'unknown');
  });

  // 10. Whitespace-only
  test('Whitespace-only input returns unknown', () => {
    assert.equal(detectSpecKind('   \t\n\r  '), 'unknown');
  });

  // 11. Leading UTF-8 BOM (U+FEFF) before OpenAPI YAML
  test('Leading UTF-8 BOM before OpenAPI YAML is handled (trimStart strips it if it is a space char; BOM is not trimmed but regex still matches)', () => {
    // trimStart() only strips whitespace, not BOM — but the regex is not anchored,
    // so the openapi key anywhere in the first 4000 chars still matches.
    const withBOM = '﻿openapi: 3.0.0\npaths: {}';
    assert.equal(detectSpecKind(withBOM), 'openapi');
  });

  // 12. Large content — the marker must be found in the first 4000 chars of trimmed content
  test('detectSpecKind truncates to 4000 chars and still finds the marker in the head', () => {
    const prefix = 'x'.repeat(3990); // 3990 chars before the key — still within 4000
    // trimStart() leaves the prefix unchanged; slice(0,4000) will include the marker
    const content = prefix + 'openapi: 3.0.0';
    assert.equal(detectSpecKind(content), 'openapi');
  });

  // 13. Large content — marker placed AFTER the 4000-char window → unknown
  test('detectSpecKind returns unknown when the marker is beyond the 4000-char window', () => {
    const filler = 'y'.repeat(4001);
    const content = filler + '\nopenapi: 3.0.0';
    assert.equal(detectSpecKind(content), 'unknown');
  });

  // 14. WSDL with wsdl:definitions prefix (colon-prefixed root)
  test('WSDL with <wsdl:definitions> root element', () => {
    const wsdl = '<?xml version="1.0"?><wsdl:definitions xmlns:wsdl="http://schemas.xmlsoap.org/wsdl/"/>';
    assert.equal(detectSpecKind(wsdl), 'wsdl');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// §2  proxyToImposter — additional proxy behaviours
// ─────────────────────────────────────────────────────────────────────────────

describe('proxyToImposter — extended proxy behaviours', () => {
  let upstream: http.Server;
  let upstreamUrl: string;

  // A fake upstream that records and echoes everything useful for assertions.
  before(async () => {
    upstream = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf8');
        const status = req.method === 'PUT' ? 204 : 200;
        res.writeHead(status, {
          'content-type': 'application/json',
          'x-echo-upstream': 'deep-test',
        });
        res.end(
          JSON.stringify({
            method: req.method,
            url: req.url,
            body,
            headers: req.headers,
          }),
        );
      });
    });
    await new Promise<void>((r) => upstream.listen(0, () => r()));
    upstreamUrl = `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`;
  });

  after(async () => {
    await new Promise<void>((r) => upstream.close(() => r()));
  });

  // 15. GET path forwarding — path components preserved verbatim
  test('GET path forwarding — path + query string reach the upstream intact', async () => {
    const proxy = http.createServer((req, res) => proxyToImposter(req, res, upstreamUrl));
    await new Promise<void>((r) => proxy.listen(0, () => r()));
    const base = `http://127.0.0.1:${(proxy.address() as AddressInfo).port}`;
    try {
      const res = await fetch(`${base}/api/v1/orders?filter=open`);
      assert.equal(res.status, 200);
      const json = (await res.json()) as { method: string; url: string };
      assert.equal(json.method, 'GET');
      assert.equal(json.url, '/api/v1/orders?filter=open');
    } finally {
      await new Promise<void>((r) => proxy.close(() => r()));
    }
  });

  // 16. POST body intact — binary-safe round-trip for JSON body
  test('POST body forwarded intact — JSON payload round-trips correctly', async () => {
    const proxy = http.createServer((req, res) => proxyToImposter(req, res, upstreamUrl));
    await new Promise<void>((r) => proxy.listen(0, () => r()));
    const base = `http://127.0.0.1:${(proxy.address() as AddressInfo).port}`;
    const payload = JSON.stringify({ orderId: 42, lines: [{ sku: 'ABC', qty: 3 }] });
    try {
      const res = await fetch(`${base}/orders`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: payload,
      });
      const json = (await res.json()) as { body: string; method: string };
      assert.equal(json.method, 'POST');
      assert.equal(json.body, payload);
    } finally {
      await new Promise<void>((r) => proxy.close(() => r()));
    }
  });

  // 17. Header relay — a custom request header must arrive at the upstream
  test('Arbitrary client headers are relayed to the upstream', async () => {
    const proxy = http.createServer((req, res) => proxyToImposter(req, res, upstreamUrl));
    await new Promise<void>((r) => proxy.listen(0, () => r()));
    const base = `http://127.0.0.1:${(proxy.address() as AddressInfo).port}`;
    try {
      const res = await fetch(`${base}/check`, {
        headers: { 'x-custom-trace': 'trace-abc-123' },
      });
      const json = (await res.json()) as { headers: Record<string, string> };
      assert.equal(json.headers['x-custom-trace'], 'trace-abc-123');
    } finally {
      await new Promise<void>((r) => proxy.close(() => r()));
    }
  });

  // 18. X-Api-Key injection — key reaches upstream, absent when not configured
  test('X-Api-Key injected when apiKey option is set', async () => {
    const proxy = http.createServer((req, res) =>
      proxyToImposter(req, res, upstreamUrl, { apiKey: 'my-secret-42' }),
    );
    await new Promise<void>((r) => proxy.listen(0, () => r()));
    const base = `http://127.0.0.1:${(proxy.address() as AddressInfo).port}`;
    try {
      const res = await fetch(`${base}/any`);
      const json = (await res.json()) as { headers: Record<string, string> };
      assert.equal(json.headers['x-api-key'], 'my-secret-42');
    } finally {
      await new Promise<void>((r) => proxy.close(() => r()));
    }
  });

  // 19. X-Api-Key absent when no apiKey configured
  test('X-Api-Key header not sent when apiKey option is absent', async () => {
    const proxy = http.createServer((req, res) => proxyToImposter(req, res, upstreamUrl));
    await new Promise<void>((r) => proxy.listen(0, () => r()));
    const base = `http://127.0.0.1:${(proxy.address() as AddressInfo).port}`;
    try {
      const res = await fetch(`${base}/any`);
      const json = (await res.json()) as { headers: Record<string, string | undefined> };
      assert.equal(json.headers['x-api-key'], undefined);
    } finally {
      await new Promise<void>((r) => proxy.close(() => r()));
    }
  });

  // 20. 502 on unreachable upstream — error body contains expected fields
  test('Returns 502 with bad_gateway error when upstream is unreachable', async () => {
    const proxy = http.createServer((req, res) =>
      proxyToImposter(req, res, 'http://127.0.0.1:1'),
    );
    await new Promise<void>((r) => proxy.listen(0, () => r()));
    const base = `http://127.0.0.1:${(proxy.address() as AddressInfo).port}`;
    try {
      const res = await fetch(`${base}/boom`);
      assert.equal(res.status, 502);
      const json = (await res.json()) as { error: string; detail: string };
      assert.equal(json.error, 'bad_gateway');
      assert.equal(typeof json.detail, 'string');
      assert.ok(json.detail.length > 0);
    } finally {
      await new Promise<void>((r) => proxy.close(() => r()));
    }
  });

  // 21. http target → uses http module (no TLS error on plain HTTP target)
  test('http:// target resolves correctly without TLS errors', async () => {
    const proxy = http.createServer((req, res) => proxyToImposter(req, res, upstreamUrl));
    await new Promise<void>((r) => proxy.listen(0, () => r()));
    const base = `http://127.0.0.1:${(proxy.address() as AddressInfo).port}`;
    try {
      const res = await fetch(`${base}/ping`);
      // upstream echoes 200 for non-PUT
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('x-echo-upstream'), 'deep-test');
    } finally {
      await new Promise<void>((r) => proxy.close(() => r()));
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// §3  error-templates — full coverage across all ERROR_CODES
// ─────────────────────────────────────────────────────────────────────────────

describe('error-templates — full ERROR_CODES coverage', () => {

  // 22. Every code has a non-empty REASONS entry
  test('Every ERROR_CODE has a non-empty reason phrase in REASONS', () => {
    for (const code of ERROR_CODES) {
      assert.ok(typeof REASONS[code] === 'string' && REASONS[code].length > 0,
        `REASONS[${code}] must be a non-empty string`);
    }
  });

  // 23. errorContentType — JSON variants
  test('errorContentType returns application/problem+json for JSON-family content types', () => {
    for (const ct of ['application/json', 'application/vnd.api+json', 'text/json', null, undefined, '']) {
      assert.equal(errorContentType(ct), 'application/problem+json',
        `expected problem+json for ct="${String(ct)}"`);
    }
  });

  // 24. errorContentType — XML/SOAP variants
  test('errorContentType returns application/soap+xml for XML/SOAP content types', () => {
    for (const ct of ['text/xml', 'application/xml', 'application/soap+xml', 'application/soap+xml; charset=utf-8']) {
      assert.equal(errorContentType(ct), 'application/soap+xml',
        `expected soap+xml for ct="${ct}"`);
    }
  });

  // 25. errorBody JSON — every code produces valid RFC 7807 JSON
  test('errorBody produces valid RFC 7807 JSON for every ERROR_CODE (JSON source)', () => {
    for (const code of ERROR_CODES) {
      const raw = errorBody(code, 'application/json');
      const parsed = JSON.parse(raw) as { type: string; title: string; status: number; detail: string };
      assert.equal(parsed.type, 'about:blank', `code ${code}: type must be about:blank`);
      assert.equal(parsed.status, code, `code ${code}: status field mismatch`);
      assert.equal(parsed.title, REASONS[code], `code ${code}: title must match REASONS`);
      assert.equal(typeof parsed.detail, 'string', `code ${code}: detail must be a string`);
    }
  });

  // 26. errorBody XML — every code produces a SOAP Fault with correct faultstring
  test('errorBody produces a SOAP Fault with correct faultstring for every ERROR_CODE (XML source)', () => {
    for (const code of ERROR_CODES) {
      const raw = errorBody(code, 'text/xml');
      assert.match(raw, /\?xml/, `code ${code}: should have XML declaration`);
      assert.match(raw, /<soapenv:Fault>/, `code ${code}: missing Fault element`);
      const reason = REASONS[code];
      assert.ok(raw.includes(`<faultstring>${reason}</faultstring>`),
        `code ${code}: faultstring "${reason}" not found`);
    }
  });

  // 27. errorMatchRule — every code embeds the correct forceError value
  test('errorMatchRule for every ERROR_CODE embeds the code as a string', () => {
    for (const code of ERROR_CODES) {
      const rule = JSON.parse(errorMatchRule(code)) as { queryParams: { forceError: string } };
      assert.equal(rule.queryParams.forceError, String(code),
        `code ${code}: forceError field should be the code as a string`);
    }
  });

  // 28. errorBody with an unknown code falls back to 'Error' as reason
  test('errorBody uses "Error" as fallback reason for unrecognised status code', () => {
    const raw = errorBody(418, 'application/json');
    const parsed = JSON.parse(raw) as { title: string; status: number };
    assert.equal(parsed.title, 'Error');
    assert.equal(parsed.status, 418);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// §4  config-writer writeServiceConfig — file content + directory structure
// ─────────────────────────────────────────────────────────────────────────────

describe('writeServiceConfig — directory structure and file contents', () => {

  // 29. Returns the service dir path
  test('writeServiceConfig returns the path of the written service dir', async () => {
    const root = await mkdtemp(join(tmpdir(), 'cwtest-'));
    const dir = await writeServiceConfig(root, restSvc('mysvc'));
    assert.equal(dir, join(root, 'mysvc'));
  });

  // 30. Config file name follows <slug>-config.yaml convention
  test('<slug>-config.yaml is created inside <root>/<slug>/', async () => {
    const root = await mkdtemp(join(tmpdir(), 'cwtest-'));
    await writeServiceConfig(root, restSvc('petsvc'));
    const info = await stat(join(root, 'petsvc', 'petsvc-config.yaml'));
    assert.ok(info.isFile(), 'petsvc-config.yaml must be a regular file');
  });

  // 31. Config file content contains basePath and plugin
  test('Config YAML content reflects the supplied basePath and plugin', async () => {
    const root = await mkdtemp(join(tmpdir(), 'cwtest-'));
    await writeServiceConfig(root, restSvc('ordersvc'));
    const content = await readFile(join(root, 'ordersvc', 'ordersvc-config.yaml'), 'utf8');
    assert.match(content, /plugin: rest/, 'YAML must contain plugin: rest');
    assert.match(content, /basePath:.*\/m\/ordersvc/, 'YAML must contain the basePath');
  });

  // 32. Nested responses/ path is created for response files
  test('Nested responses/ directory is created for response files', async () => {
    const root = await mkdtemp(join(tmpdir(), 'cwtest-'));
    await writeServiceConfig(root, restSvc('ressvc', [
      { path: 'responses/get-200.json', content: '{"ok":true}' },
    ]));
    const info = await stat(join(root, 'ressvc', 'responses'));
    assert.ok(info.isDirectory(), 'responses/ must be a directory');
  });

  // 33. Response file content is written verbatim
  test('Response file content is written verbatim', async () => {
    const root = await mkdtemp(join(tmpdir(), 'cwtest-'));
    const content = JSON.stringify({ id: 7, name: 'widget' });
    await writeServiceConfig(root, restSvc('wsvc', [
      { path: 'responses/widget-200.json', content },
    ]));
    const written = await readFile(join(root, 'wsvc', 'responses', 'widget-200.json'), 'utf8');
    assert.equal(written, content);
  });

  // 34. Multiple response files written side-by-side
  test('Multiple response files are all written into the correct paths', async () => {
    const root = await mkdtemp(join(tmpdir(), 'cwtest-'));
    const files = [
      { path: 'responses/a.json', content: '{"a":1}' },
      { path: 'responses/b.json', content: '{"b":2}' },
      { path: 'responses/c.json', content: '{"c":3}' },
    ];
    await writeServiceConfig(root, restSvc('multisvc', files));
    for (const f of files) {
      const written = await readFile(join(root, 'multisvc', f.path), 'utf8');
      assert.equal(written, f.content, `content mismatch for ${f.path}`);
    }
  });

  // 35. No response files — only the config yaml is written (no spurious dirs)
  test('No response files → only <slug>-config.yaml is written, no responses/ dir', async () => {
    const root = await mkdtemp(join(tmpdir(), 'cwtest-'));
    await writeServiceConfig(root, restSvc('emptyfiles'));
    // config file must exist
    await stat(join(root, 'emptyfiles', 'emptyfiles-config.yaml'));
    // responses/ must NOT exist
    await assert.rejects(
      stat(join(root, 'emptyfiles', 'responses')),
      'responses/ should not be created when there are no response files',
    );
  });

  // 36. Idempotent: second write overwrites without error
  test('Calling writeServiceConfig twice with the same slug overwrites atomically', async () => {
    const root = await mkdtemp(join(tmpdir(), 'cwtest-'));
    const svc1 = restSvc('idem', [{ path: 'responses/r.json', content: '"first"' }]);
    const svc2 = restSvc('idem', [{ path: 'responses/r.json', content: '"second"' }]);
    await writeServiceConfig(root, svc1);
    await writeServiceConfig(root, svc2);
    const content = await readFile(join(root, 'idem', 'responses', 'r.json'), 'utf8');
    assert.equal(content, '"second"');
  });
});
