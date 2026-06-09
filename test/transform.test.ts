import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openapiToImposter } from '../srv/lib/openapi-to-imposter.js';
import { loadSpec, toImposterYaml } from '../srv/lib/imposter-yaml.js';
import { buildConfigFromModel } from '../srv/lib/model-to-imposter.js';
import type { OpenApiSpec } from '../srv/lib/types.js';

test('imports a GET operation into a resource + response file', () => {
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/pets': {
        get: {
          operationId: 'listPets',
          responses: { '200': { content: { 'application/json': { example: [{ id: 1 }] } } } },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/demo' });

  assert.equal(r.report.total, 1);
  assert.equal(r.report.imported, 1);
  assert.equal(r.config.resources.length, 1);
  const res = r.config.resources[0];
  assert.equal(res.method, 'GET');
  assert.equal(res.path, '/pets');
  assert.equal(res.response.statusCode, 200);
  assert.equal(res.response.file, 'responses/listPets-200.json');
  assert.equal(r.files[0].content, JSON.stringify([{ id: 1 }], null, 2));
});

test('imports several paths and methods, preserving path parameters', () => {
  const ex = { content: { 'application/json': { example: { ok: true } } } };
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/pets': {
        get: { operationId: 'listPets', responses: { '200': ex } },
        post: { operationId: 'createPet', responses: { '201': ex } },
      },
      '/pets/{petId}': {
        get: { operationId: 'getPet', responses: { '200': ex } },
        delete: { operationId: 'deletePet', responses: { '204': { description: 'gone' } } },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/zoo' });
  assert.equal(r.report.imported, 4);
  const methods = r.config.resources.map((res) => `${res.method} ${res.path}`).sort();
  assert.deepEqual(methods, [
    'DELETE /pets/{petId}',
    'GET /pets',
    'GET /pets/{petId}',
    'POST /pets',
  ]);
  // path parameters are preserved verbatim for Imposter templating
  assert.ok(r.config.resources.some((res) => res.path === '/pets/{petId}'));
});

test('partial success: an operation without responses is skipped with a reason', () => {
  const spec: OpenApiSpec = { openapi: '3.0.0', paths: { '/x': { delete: { responses: {} } } } };
  const r = openapiToImposter(spec, { basePath: '/m/x' });

  assert.equal(r.report.imported, 0);
  assert.equal(r.report.skipped.length, 1);
  assert.equal(r.report.skipped[0].method, 'DELETE');
  assert.equal(r.report.skipped[0].reason, 'no responses defined');
});

test('synthesises a deterministic example body from a schema', () => {
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/p': {
        get: {
          responses: {
            '200': {
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: { id: { type: 'integer' }, name: { type: 'string' } },
                  },
                },
              },
            },
          },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/p' });
  assert.deepEqual(JSON.parse(r.files[0].content), { id: 0, name: 'string' });
});

test('prefers the lowest 2xx status code', () => {
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/m': {
        post: {
          responses: {
            '500': { description: 'err' },
            '201': { content: { 'application/json': { example: { ok: true } } } },
            '200': { content: { 'application/json': { example: { also: true } } } },
          },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/m' });
  assert.equal(r.config.resources[0].response.statusCode, 200);
});

test('is deterministic: identical input yields byte-identical YAML', () => {
  const raw =
    'openapi: 3.0.0\n' +
    'paths:\n' +
    '  /a:\n' +
    '    get:\n' +
    '      responses:\n' +
    '        "200":\n' +
    '          content:\n' +
    '            application/json:\n' +
    '              example: { ok: true }\n';
  const spec = loadSpec(raw);
  const a = toImposterYaml(openapiToImposter(spec, { basePath: '/m/a' }).config);
  const b = toImposterYaml(openapiToImposter(spec, { basePath: '/m/a' }).config);
  assert.equal(a, b);
  assert.match(a, /plugin: rest/);
});

test('maps persisted model rows to an Imposter config', () => {
  const { config, files } = buildConfigFromModel('/m/svc', [
    {
      operationId: 'getThing',
      method: 'GET',
      path: '/thing',
      responses: [{ statusCode: 200, contentType: 'application/json', body: '{"a":1}' }],
    },
  ]);
  assert.equal(config.resources.length, 1);
  assert.equal(config.resources[0].response.file, 'responses/getThing-200.json');
  assert.equal(files[0].content, '{"a":1}');
});

test('handles Swagger 2.0 responses (schema directly, content type from produces)', () => {
  const spec: OpenApiSpec = {
    swagger: '2.0',
    produces: ['application/json'],
    paths: {
      '/items': {
        get: {
          operationId: 'listItems',
          responses: {
            '200': {
              description: 'ok',
              schema: {
                type: 'array',
                items: { type: 'object', properties: { id: { type: 'integer' } } },
              },
            },
          },
        },
        post: {
          operationId: 'createItem',
          produces: ['application/xml'],
          responses: { '201': { description: 'created', schema: { type: 'string' } } },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/sw' });

  assert.equal(r.report.imported, 2);
  const get = r.config.resources.find((res) => res.method === 'GET');
  assert.equal(get?.response.headers?.['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(r.files.find((f) => f.path.includes('listItems'))!.content), [{ id: 0 }]);

  // per-operation produces wins
  const post = r.config.resources.find((res) => res.method === 'POST');
  assert.equal(post?.response.headers?.['Content-Type'], 'application/xml');
});

test('falls back to the default response when no 2xx is present', () => {
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/e': {
        get: {
          responses: {
            '500': { description: 'err' },
            default: { content: { 'application/json': { example: { fallback: true } } } },
          },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/e' });
  assert.equal(r.config.resources[0].response.statusCode, 200); // 'default' → 200
  assert.deepEqual(JSON.parse(r.files[0].content), { fallback: true });
});

test('model-to-imposter handles an endpoint with no responses', () => {
  const { config, files } = buildConfigFromModel('/m/x', [
    { method: 'GET', path: '/x', operationId: 'getX' },
  ]);
  assert.equal(config.resources[0].response.statusCode, 200);
  assert.equal(config.resources[0].response.headers?.['Content-Type'], 'application/json');
  assert.equal(files[0].content, '');
});

test('model-to-imposter emits chaos (delay + fail) when set', () => {
  const { config } = buildConfigFromModel('/m/c', [
    {
      method: 'GET',
      path: '/slow',
      operationId: 'slow',
      responses: [
        { statusCode: 200, contentType: 'application/json', body: '{}', delayMs: 500, fail: 'EmptyResponse' },
      ],
    },
  ]);
  const resp = config.resources[0].response;
  assert.deepEqual(resp.delay, { exact: 500 });
  assert.equal(resp.fail, 'EmptyResponse');
});

test('model-to-imposter omits chaos when not configured', () => {
  const { config } = buildConfigFromModel('/m/c', [
    {
      method: 'GET',
      path: '/x',
      operationId: 'x',
      responses: [{ statusCode: 200, contentType: 'application/json', body: '{}', delayMs: 0 }],
    },
  ]);
  assert.equal(config.resources[0].response.delay, undefined);
  assert.equal(config.resources[0].response.fail, undefined);
});

test('model-to-imposter gates the mock behind an API key when configured', () => {
  const { config } = buildConfigFromModel(
    '/m/s',
    [{ method: 'GET', path: '/x', operationId: 'x' }],
    { apiKey: 'secret-123' },
  );
  assert.equal(config.security?.default, 'Deny');
  assert.equal(config.security?.conditions[0].effect, 'Permit');
  assert.equal(config.security?.conditions[0].requestHeaders['X-Api-Key'], 'secret-123');
});

test('model-to-imposter has no security block without an API key', () => {
  const { config } = buildConfigFromModel('/m/s', [{ method: 'GET', path: '/x', operationId: 'x' }]);
  assert.equal(config.security, undefined);
});
