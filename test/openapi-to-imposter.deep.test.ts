/**
 * Deep edge-case battery for openapiToImposter.
 * Each test covers a distinct behaviour; descriptions explain the expected
 * result so failures are self-explanatory.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openapiToImposter } from '../srv/lib/openapi-to-imposter.js';
import type { OpenApiSpec } from '../srv/lib/types.js';

// ─── 1. Nested object/array schema → example synthesis ───────────────────────

test('nested object with array property synthesises a one-element array of objects', () => {
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/nested': {
        get: {
          operationId: 'getNested',
          responses: {
            '200': {
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      id: { type: 'integer' },
                      tags: {
                        type: 'array',
                        items: {
                          type: 'object',
                          properties: {
                            label: { type: 'string' },
                            active: { type: 'boolean' },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/nested' });
  assert.equal(r.report.imported, 1);
  const body = JSON.parse(r.files[0].content);
  assert.deepEqual(body, {
    id: 0,
    tags: [{ label: 'string', active: false }],
  });
});

// ─── 2. Array at root level ───────────────────────────────────────────────────

test('top-level array schema synthesises a one-element array', () => {
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/list': {
        get: {
          operationId: 'getList',
          responses: {
            '200': {
              content: {
                'application/json': {
                  schema: { type: 'array', items: { type: 'string' } },
                },
              },
            },
          },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/list' });
  const body = JSON.parse(r.files[0].content);
  assert.deepEqual(body, ['string']);
});

// ─── 3. $ref resolution: transformer does NOT expand $refs (test real behaviour) ─

test('$ref in schema is not expanded — example falls back to null', () => {
  // The transform has no $ref resolver; schemas that are purely a $ref pointer
  // (no `type`) hit the `default` switch → null.
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/ref': {
        get: {
          operationId: 'getRef',
          responses: {
            '200': {
              content: {
                'application/json': {
                  // A $ref object has no `type` field; the transform receives
                  // whatever the caller passes. We pass the raw $ref object.
                  schema: { $ref: '#/components/schemas/Pet' } as never,
                },
              },
            },
          },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/ref' });
  // The operation is not skipped – it becomes a resource with an empty/null body
  assert.equal(r.report.imported, 1);
  const body = r.files[0].content;
  // null serialises to empty string (serialiseBody returns '' for null)
  assert.equal(body, '');
});

// ─── 4. Multiple HTTP methods on one path ─────────────────────────────────────

test('multiple HTTP methods on one path all produce separate resources', () => {
  const ok = { content: { 'application/json': { example: { ok: true } } } };
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/resource': {
        get: { operationId: 'getResource', responses: { '200': ok } },
        post: { operationId: 'createResource', responses: { '201': ok } },
        put: { operationId: 'replaceResource', responses: { '200': ok } },
        delete: { operationId: 'deleteResource', responses: { '204': { description: 'gone' } } },
        patch: { operationId: 'patchResource', responses: { '200': ok } },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/resource' });
  assert.equal(r.report.total, 5);
  assert.equal(r.report.imported, 5);
  const methods = r.config.resources.map((res) => res.method).sort();
  assert.deepEqual(methods, ['DELETE', 'GET', 'PATCH', 'POST', 'PUT']);
  // All resources share the same path
  assert.ok(r.config.resources.every((res) => res.path === '/resource'));
});

// ─── 5. Path parameters preserved verbatim ───────────────────────────────────

test('path parameters are preserved verbatim in curly-brace notation', () => {
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/users/{userId}/orders/{orderId}': {
        get: {
          operationId: 'getOrder',
          responses: { '200': { content: { 'application/json': { example: {} } } } },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/orders' });
  assert.equal(r.config.resources[0].path, '/users/{userId}/orders/{orderId}');
});

// ─── 6. Multiple 2xx codes — lowest chosen ────────────────────────────────────

test('when 201 and 202 both present, 201 (lowest 2xx) is chosen', () => {
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/create': {
        post: {
          operationId: 'create',
          responses: {
            '202': { content: { 'application/json': { example: { accepted: true } } } },
            '201': { content: { 'application/json': { example: { created: true } } } },
          },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/create' });
  assert.equal(r.config.resources[0].response.statusCode, 201);
  assert.deepEqual(JSON.parse(r.files[0].content), { created: true });
});

// ─── 7. Swagger 2.0 global produces fallback ─────────────────────────────────

test('Swagger 2.0: global produces used when operation has none', () => {
  const spec: OpenApiSpec = {
    swagger: '2.0',
    produces: ['application/xml'],
    paths: {
      '/sw': {
        get: {
          operationId: 'getSw',
          responses: { '200': { description: 'ok', schema: { type: 'string' } } },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/sw' });
  assert.equal(r.config.resources[0].response.headers?.['Content-Type'], 'application/xml');
  assert.equal(r.config.resources[0].response.file, 'responses/getSw-200.xml');
});

// ─── 8. Swagger 2.0 per-operation produces overrides global ──────────────────

test('Swagger 2.0: per-operation produces overrides global produces', () => {
  const spec: OpenApiSpec = {
    swagger: '2.0',
    produces: ['application/json'],
    paths: {
      '/sw2': {
        post: {
          operationId: 'postSw2',
          produces: ['text/html'],
          responses: { '200': { description: 'ok', schema: { type: 'string' } } },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/sw2' });
  assert.equal(r.config.resources[0].response.headers?.['Content-Type'], 'text/html');
  assert.equal(r.config.resources[0].response.file, 'responses/postSw2-200.html');
});

// ─── 9. Default response fallback when no 2xx ─────────────────────────────────

test('default response used only when no 2xx exists; statusCode maps to 200', () => {
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/default-only': {
        get: {
          operationId: 'getDefault',
          responses: {
            '400': { description: 'bad request' },
            default: { content: { 'application/json': { example: { msg: 'ok' } } } },
          },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/def' });
  assert.equal(r.config.resources[0].response.statusCode, 200);
  assert.deepEqual(JSON.parse(r.files[0].content), { msg: 'ok' });
  assert.equal(r.config.resources[0].response.file, 'responses/getDefault-200.json');
});

// ─── 10. Operations without operationId: path-derived id ─────────────────────

test('missing operationId is derived from method+path (slugified, no curly braces)', () => {
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/foo/{id}/bar': {
        get: {
          responses: { '200': { content: { 'application/json': { example: null } } } },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/x' });
  const ep = r.endpoints[0];
  // deriveOperationId strips '{}', splits on '/', joins with '-'
  assert.equal(ep.operationId, 'get-foo-id-bar');
  assert.equal(r.config.resources[0].response.file, 'responses/get-foo-id-bar-200.json');
});

test('operationId derived for root path is "get-root" (not "get-")', () => {
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/': {
        get: {
          responses: { '200': { content: { 'application/json': { example: null } } } },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/root' });
  assert.equal(r.endpoints[0].operationId, 'get-root');
});

// ─── 11. Empty paths object ────────────────────────────────────────────────────

test('spec with empty paths produces zero resources and zero skips', () => {
  const spec: OpenApiSpec = { openapi: '3.0.0', paths: {} };
  const r = openapiToImposter(spec, { basePath: '/m/empty' });
  assert.equal(r.report.total, 0);
  assert.equal(r.report.imported, 0);
  assert.equal(r.report.skipped.length, 0);
  assert.equal(r.config.resources.length, 0);
  assert.equal(r.files.length, 0);
});

test('spec with no paths field at all produces zero resources', () => {
  const spec: OpenApiSpec = { openapi: '3.0.0' };
  const r = openapiToImposter(spec, { basePath: '/m/nopaths' });
  assert.equal(r.report.total, 0);
  assert.equal(r.config.resources.length, 0);
});

// ─── 12. Scalar type synthesis: integer, number, boolean, string, date-time ───

test('integer type synthesises to 0', () => {
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/int': {
        get: {
          operationId: 'getInt',
          responses: {
            '200': { content: { 'application/json': { schema: { type: 'integer' } } } },
          },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/int' });
  assert.deepEqual(JSON.parse(r.files[0].content), 0);
});

test('number type synthesises to 0', () => {
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/num': {
        get: {
          operationId: 'getNum',
          responses: {
            '200': { content: { 'application/json': { schema: { type: 'number' } } } },
          },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/num' });
  assert.deepEqual(JSON.parse(r.files[0].content), 0);
});

test('boolean type synthesises to false', () => {
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/bool': {
        get: {
          operationId: 'getBool',
          responses: {
            '200': { content: { 'application/json': { schema: { type: 'boolean' } } } },
          },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/bool' });
  assert.deepEqual(JSON.parse(r.files[0].content), false);
});

test('string type synthesises to "string"', () => {
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/str': {
        get: {
          operationId: 'getStr',
          responses: {
            '200': { content: { 'application/json': { schema: { type: 'string' } } } },
          },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/str' });
  // serialiseBody returns strings verbatim (no JSON-quoting), so file content is the raw string
  assert.equal(r.files[0].content, 'string');
});

test('string with format date-time synthesises to ISO epoch string', () => {
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/dt': {
        get: {
          operationId: 'getDt',
          responses: {
            '200': {
              content: {
                'application/json': {
                  schema: { type: 'string', format: 'date-time' },
                },
              },
            },
          },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/dt' });
  // serialiseBody returns strings verbatim (no JSON-quoting)
  assert.equal(r.files[0].content, '1970-01-01T00:00:00Z');
});

// ─── 13. report.imported / report.skipped counts ─────────────────────────────

test('report counts track imported and skipped operations independently', () => {
  const ok = { content: { 'application/json': { example: { ok: true } } } };
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/a': {
        get: { operationId: 'getA', responses: { '200': ok } },
        post: { operationId: 'postA', responses: {} }, // will be skipped
      },
      '/b': {
        delete: { operationId: 'deleteB', responses: { '204': { description: 'gone' } } },
        patch: { responses: {} }, // will be skipped
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/counts' });
  assert.equal(r.report.total, 4);
  assert.equal(r.report.imported, 2);
  assert.equal(r.report.skipped.length, 2);
  const skippedMethods = r.report.skipped.map((s) => s.method).sort();
  assert.deepEqual(skippedMethods, ['PATCH', 'POST']);
  assert.ok(r.report.skipped.every((s) => s.reason === 'no responses defined'));
});

// ─── 14. Content-type precedence: application/json preferred over others ──────

test('application/json is preferred over application/xml when both present', () => {
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/ct': {
        get: {
          operationId: 'getCt',
          responses: {
            '200': {
              content: {
                'application/xml': { example: '<root/>' },
                'application/json': { example: { chosen: true } },
              },
            },
          },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/ct' });
  assert.equal(r.config.resources[0].response.headers?.['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(r.files[0].content), { chosen: true });
});

// ─── 15. schema.example takes precedence over type-based synthesis ────────────

test('schema.example takes precedence over synthesised value', () => {
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/ex': {
        get: {
          operationId: 'getEx',
          responses: {
            '200': {
              content: {
                'application/json': {
                  schema: { type: 'integer', example: 42 },
                },
              },
            },
          },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/ex' });
  assert.deepEqual(JSON.parse(r.files[0].content), 42);
});

// ─── 16. enum: first enum value used as example ──────────────────────────────

test('enum schema uses the first enum value as example', () => {
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/enum': {
        get: {
          operationId: 'getEnum',
          responses: {
            '200': {
              content: {
                'application/json': {
                  schema: { type: 'string', enum: ['active', 'inactive', 'pending'] },
                },
              },
            },
          },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/enum' });
  // serialiseBody returns strings verbatim (no JSON-quoting)
  assert.equal(r.files[0].content, 'active');
});

// ─── 17. media-level example overrides schema ─────────────────────────────────

test('media-level example overrides the schema-level example', () => {
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: {
      '/media-ex': {
        get: {
          operationId: 'getMediaEx',
          responses: {
            '200': {
              content: {
                'application/json': {
                  example: { fromMedia: true },
                  schema: { type: 'object', example: { fromSchema: true } },
                },
              },
            },
          },
        },
      },
    },
  };
  const r = openapiToImposter(spec, { basePath: '/m/media-ex' });
  assert.deepEqual(JSON.parse(r.files[0].content), { fromMedia: true });
});

// ─── 18. basePath propagated to config ────────────────────────────────────────

test('basePath option is propagated verbatim to config.basePath', () => {
  const spec: OpenApiSpec = {
    openapi: '3.0.0',
    paths: { '/p': { get: { operationId: 'getP', responses: { '200': { description: 'ok' } } } } },
  };
  const r = openapiToImposter(spec, { basePath: '/m/my-custom-slug' });
  assert.equal(r.config.basePath, '/m/my-custom-slug');
  assert.equal(r.config.plugin, 'rest');
});
