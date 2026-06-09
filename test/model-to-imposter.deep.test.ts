/**
 * Deep test battery for buildConfigFromModel and toImposterYaml (REST configs).
 * Tests assert actual behaviour – no mocks, no stubs.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildConfigFromModel } from '../srv/lib/model-to-imposter.js';
import { toImposterYaml } from '../srv/lib/imposter-yaml.js';

// ─── 1. basePath is forwarded verbatim ────────────────────────────────────────

test('basePath is stored verbatim on the config', () => {
  const { config } = buildConfigFromModel('/m/my-service', []);
  assert.equal(config.basePath, '/m/my-service');
});

test('basePath with trailing slash is preserved as-is', () => {
  const { config } = buildConfigFromModel('/api/v2/', []);
  assert.equal(config.basePath, '/api/v2/');
});

// ─── 2. Multiple endpoints / multiple methods ─────────────────────────────────

test('multiple endpoints each become their own resource', () => {
  const { config } = buildConfigFromModel('/m/pets', [
    { method: 'GET', path: '/pets', operationId: 'listPets', responses: [{ statusCode: 200, contentType: 'application/json', body: '[]' }] },
    { method: 'POST', path: '/pets', operationId: 'createPet', responses: [{ statusCode: 201, contentType: 'application/json', body: '{"id":1}' }] },
    { method: 'DELETE', path: '/pets/{id}', operationId: 'deletePet', responses: [{ statusCode: 204, contentType: 'application/json', body: '' }] },
  ]);
  assert.equal(config.resources.length, 3);
  const methods = config.resources.map((r) => r.method).sort();
  assert.deepEqual(methods, ['DELETE', 'GET', 'POST']);
});

test('resource paths are stored verbatim including path params', () => {
  const { config } = buildConfigFromModel('/m/x', [
    { method: 'GET', path: '/items/{itemId}/sub/{subId}', operationId: 'getSub' },
  ]);
  assert.equal(config.resources[0].path, '/items/{itemId}/sub/{subId}');
});

// ─── 3. Response file naming: responses/<opId>-<code>.<ext> ──────────────────

test('file name for JSON response is responses/<opId>-<code>.json', () => {
  const { config } = buildConfigFromModel('/m/x', [
    { method: 'GET', path: '/x', operationId: 'getX', responses: [{ statusCode: 200, contentType: 'application/json', body: '{}' }] },
  ]);
  assert.equal(config.resources[0].response.file, 'responses/getX-200.json');
});

test('file name for XML response uses .xml extension', () => {
  const { config, files } = buildConfigFromModel('/m/x', [
    { method: 'GET', path: '/x', operationId: 'getXml', responses: [{ statusCode: 200, contentType: 'application/xml', body: '<r/>' }] },
  ]);
  assert.equal(config.resources[0].response.file, 'responses/getXml-200.xml');
  assert.equal(files[0].path, 'responses/getXml-200.xml');
});

test('file name for plain-text response uses .txt extension', () => {
  const { config } = buildConfigFromModel('/m/x', [
    { method: 'GET', path: '/x', operationId: 'getTxt', responses: [{ statusCode: 200, contentType: 'text/plain', body: 'hello' }] },
  ]);
  assert.equal(config.resources[0].response.file, 'responses/getTxt-200.txt');
});

test('file name uses status code from the response row', () => {
  const { config } = buildConfigFromModel('/m/x', [
    { method: 'POST', path: '/x', operationId: 'createX', responses: [{ statusCode: 201, contentType: 'application/json', body: '{}' }] },
  ]);
  assert.equal(config.resources[0].response.file, 'responses/createX-201.json');
});

test('operationId with path separators is slugified in the file name', () => {
  // operationId falls back to `<method>-<slugifiedPath>` when not provided
  const { config } = buildConfigFromModel('/m/x', [
    { method: 'GET', path: '/foo/{bar}/baz' },
  ]);
  // path chars `{`, `}`, `/` must not appear in the file name
  const filePath = config.resources[0].response.file ?? '';
  assert.ok(!filePath.includes('{'), `file path must not contain '{': ${filePath}`);
  assert.ok(!filePath.includes('}'), `file path must not contain '}': ${filePath}`);
  assert.ok(filePath.startsWith('responses/'), `file path must start with responses/: ${filePath}`);
});

// ─── 4. Content-Type header ───────────────────────────────────────────────────

test('Content-Type header matches the contentType row value', () => {
  const { config } = buildConfigFromModel('/m/x', [
    { method: 'GET', path: '/x', operationId: 'x', responses: [{ statusCode: 200, contentType: 'application/vnd.api+json', body: '{}' }] },
  ]);
  assert.equal(config.resources[0].response.headers?.['Content-Type'], 'application/vnd.api+json');
});

test('Content-Type defaults to application/json when not provided', () => {
  const { config } = buildConfigFromModel('/m/x', [
    { method: 'GET', path: '/x', operationId: 'x', responses: [{ statusCode: 200 }] },
  ]);
  assert.equal(config.resources[0].response.headers?.['Content-Type'], 'application/json');
});

// ─── 5. Chaos: delay ─────────────────────────────────────────────────────────

test('chaos delay emits delay.exact (NOT exactDelayMs) when delayMs > 0', () => {
  const { config } = buildConfigFromModel('/m/c', [
    {
      method: 'GET', path: '/slow', operationId: 'slow',
      responses: [{ statusCode: 200, contentType: 'application/json', body: '{}', delayMs: 300 }],
    },
  ]);
  const resp = config.resources[0].response;
  // Must use the `delay: { exact: N }` shape
  assert.deepEqual(resp.delay, { exact: 300 });
  // Must NOT have a top-level exactDelayMs property
  assert.ok(!('exactDelayMs' in resp), 'response must not have exactDelayMs property');
});

test('chaos delay: large delayMs value is preserved exactly', () => {
  const { config } = buildConfigFromModel('/m/c', [
    {
      method: 'GET', path: '/very-slow', operationId: 'verySlow',
      responses: [{ statusCode: 200, contentType: 'application/json', body: '{}', delayMs: 5000 }],
    },
  ]);
  assert.deepEqual(config.resources[0].response.delay, { exact: 5000 });
});

test('chaos fail is forwarded to response.fail', () => {
  const { config } = buildConfigFromModel('/m/c', [
    {
      method: 'GET', path: '/fail', operationId: 'failOp',
      responses: [{ statusCode: 200, contentType: 'application/json', body: '{}', fail: 'CloseConnection' }],
    },
  ]);
  assert.equal(config.resources[0].response.fail, 'CloseConnection');
});

// ─── 6. Chaos omitted when delayMs is 0 or absent ────────────────────────────

test('chaos delay is omitted when delayMs is 0', () => {
  const { config } = buildConfigFromModel('/m/c', [
    {
      method: 'GET', path: '/x', operationId: 'x',
      responses: [{ statusCode: 200, contentType: 'application/json', body: '{}', delayMs: 0 }],
    },
  ]);
  assert.equal(config.resources[0].response.delay, undefined);
});

test('chaos delay is omitted when delayMs is null', () => {
  const { config } = buildConfigFromModel('/m/c', [
    {
      method: 'GET', path: '/x', operationId: 'x',
      responses: [{ statusCode: 200, contentType: 'application/json', body: '{}', delayMs: null }],
    },
  ]);
  assert.equal(config.resources[0].response.delay, undefined);
});

test('chaos delay is omitted when responses array is absent', () => {
  const { config } = buildConfigFromModel('/m/c', [
    { method: 'GET', path: '/x', operationId: 'x' },
  ]);
  assert.equal(config.resources[0].response.delay, undefined);
});

test('fail is omitted when not set', () => {
  const { config } = buildConfigFromModel('/m/c', [
    {
      method: 'GET', path: '/x', operationId: 'x',
      responses: [{ statusCode: 200, contentType: 'application/json', body: '{}' }],
    },
  ]);
  assert.equal(config.resources[0].response.fail, undefined);
});

// ─── 7. Security: simple header form `requestHeaders: { Header: value }` ──────

test('security uses simple requestHeaders form (not extended {value} form)', () => {
  const { config } = buildConfigFromModel('/m/s', [
    { method: 'GET', path: '/x', operationId: 'x' },
  ], { apiKey: 'tok-abc' });

  const cond = config.security?.conditions[0];
  assert.ok(cond, 'security condition must exist');
  // The value must be a plain string — NOT an object with a `value` property
  const headerVal = cond.requestHeaders['X-Api-Key'];
  assert.equal(typeof headerVal, 'string', 'header value must be a plain string');
  assert.equal(headerVal, 'tok-abc');
  // Confirm it is NOT the extended form
  assert.ok(typeof headerVal !== 'object', 'header value must not be an object (extended form)');
});

test('security uses custom header name when apiKeyHeader is specified', () => {
  const { config } = buildConfigFromModel('/m/s', [
    { method: 'GET', path: '/x', operationId: 'x' },
  ], { apiKey: 'my-token', apiKeyHeader: 'Authorization' });

  const cond = config.security?.conditions[0];
  assert.ok(cond, 'security condition must exist');
  assert.equal(cond.requestHeaders['Authorization'], 'my-token');
  // Default header should NOT be present when a custom one is specified
  assert.ok(!('X-Api-Key' in cond.requestHeaders), 'default header must not be present');
});

test('security default is Deny and condition effect is Permit', () => {
  const { config } = buildConfigFromModel('/m/s', [
    { method: 'GET', path: '/x', operationId: 'x' },
  ], { apiKey: 'k' });

  assert.equal(config.security?.default, 'Deny');
  assert.equal(config.security?.conditions[0].effect, 'Permit');
});

// ─── 8. No security block without apiKey ─────────────────────────────────────

test('no security block when apiKey is not provided', () => {
  const { config } = buildConfigFromModel('/m/s', [
    { method: 'GET', path: '/x', operationId: 'x' },
  ]);
  assert.equal(config.security, undefined);
});

test('no security block when apiKey is null', () => {
  const { config } = buildConfigFromModel('/m/s', [
    { method: 'GET', path: '/x', operationId: 'x' },
  ], { apiKey: null });
  assert.equal(config.security, undefined);
});

test('no security block when apiKey is empty string', () => {
  const { config } = buildConfigFromModel('/m/s', [
    { method: 'GET', path: '/x', operationId: 'x' },
  ], { apiKey: '' });
  // empty string is falsy – same guard as null/undefined
  assert.equal(config.security, undefined);
});

// ─── 9. Empty body handling ───────────────────────────────────────────────────

test('empty body is preserved in the response file content', () => {
  const { files } = buildConfigFromModel('/m/x', [
    { method: 'GET', path: '/x', operationId: 'x', responses: [{ statusCode: 204, contentType: 'application/json', body: '' }] },
  ]);
  assert.equal(files[0].content, '');
});

test('null body is stored as empty string in the response file', () => {
  const { files } = buildConfigFromModel('/m/x', [
    { method: 'GET', path: '/x', operationId: 'x', responses: [{ statusCode: 200, contentType: 'application/json', body: null }] },
  ]);
  assert.equal(files[0].content, '');
});

// ─── 10. Status code defaulting ──────────────────────────────────────────────

test('status code defaults to 200 when responses array is absent', () => {
  const { config } = buildConfigFromModel('/m/x', [
    { method: 'GET', path: '/x', operationId: 'x' },
  ]);
  assert.equal(config.resources[0].response.statusCode, 200);
});

test('status code defaults to 200 when statusCode is null', () => {
  const { config } = buildConfigFromModel('/m/x', [
    { method: 'GET', path: '/x', operationId: 'x', responses: [{ statusCode: null }] },
  ]);
  assert.equal(config.resources[0].response.statusCode, 200);
});

// ─── 11. Determinism ─────────────────────────────────────────────────────────

test('identical input produces identical config (deep equal)', () => {
  const makeEndpoints = () => [
    { method: 'GET', path: '/a', operationId: 'getA', responses: [{ statusCode: 200, contentType: 'application/json', body: '{"a":1}' }] },
    { method: 'POST', path: '/b', operationId: 'postB', responses: [{ statusCode: 201, contentType: 'application/json', body: '{"b":2}' }] },
  ];

  const run1 = buildConfigFromModel('/m/det', makeEndpoints());
  const run2 = buildConfigFromModel('/m/det', makeEndpoints());

  assert.deepEqual(run1.config, run2.config);
  assert.deepEqual(run1.files, run2.files);
});

// ─── 12. toImposterYaml round-trip ────────────────────────────────────────────

test('toImposterYaml round-trips a REST config and is stable (byte-identical on repeat)', () => {
  const { config } = buildConfigFromModel('/m/rt', [
    { method: 'GET', path: '/rt', operationId: 'getRt', responses: [{ statusCode: 200, contentType: 'application/json', body: '{"rt":true}' }] },
  ]);

  const yaml1 = toImposterYaml(config);
  const yaml2 = toImposterYaml(config);

  // Byte-identical on repeat
  assert.equal(yaml1, yaml2);

  // Contains key fields
  assert.match(yaml1, /plugin: rest/);
  assert.match(yaml1, /basePath: \/m\/rt/);
  assert.match(yaml1, /method: GET/);
  assert.match(yaml1, /statusCode: 200/);
});

test('toImposterYaml includes security block in YAML when apiKey is set', () => {
  const { config } = buildConfigFromModel('/m/s', [
    { method: 'GET', path: '/x', operationId: 'x' },
  ], { apiKey: 'yaml-key' });

  const yaml = toImposterYaml(config);
  assert.match(yaml, /default: Deny/);
  assert.match(yaml, /effect: Permit/);
  assert.match(yaml, /X-Api-Key: yaml-key/);
});
