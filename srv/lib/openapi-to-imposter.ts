/**
 * Pure, deterministic transform: OpenAPI 3.x / Swagger 2.0 spec → canonical
 * Imposter `rest` config + response files + a partial-success report.
 *
 * Determinism (stable key/verb ordering, no clocks, no randomness) is what lets
 * the whole thing be golden-tested.
 */

import type {
  HttpVerb,
  ImportReport,
  ImposterConfig,
  ImposterResource,
  NormalizedEndpoint,
  OpenApiSpec,
  Operation,
  ResponseFile,
  ResponseObject,
  SchemaObject,
  SkippedOperation,
  TransformOptions,
  TransformResult,
} from './types.js';

const VERBS: HttpVerb[] = ['get', 'post', 'put', 'delete', 'patch', 'head', 'options'];

/** Map a content type to a file extension for the generated response file. */
function extOf(contentType: string): string {
  if (contentType.includes('json')) return 'json';
  if (contentType.includes('xml')) return 'xml';
  if (contentType.includes('html')) return 'html';
  return 'txt';
}

/** Make an operationId safe to embed in a response-file path. A *derived* id is
 * already alphanumeric, but a spec-*declared* `operationId` is attacker-controlled
 * (e.g. `"../../etc"`) and otherwise flows raw into `responses/<id>-<code>.<ext>`.
 * Underscores/hyphens/dots are kept; only separators and `..` are neutralised. */
function fileSlug(value: string): string {
  const safe = value
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/\.\.+/g, '_')
    .replace(/^\.+/, '');
  return safe || 'op';
}

/** Build a stable operationId when the spec does not provide one. */
function deriveOperationId(method: string, path: string): string {
  const slug = path
    .replace(/[{}]/g, '')
    .split('/')
    .filter(Boolean)
    .join('-')
    .replace(/[^a-zA-Z0-9-]/g, '');
  return `${method.toLowerCase()}-${slug || 'root'}`;
}

/** Pick the response status code to mock: lowest 2xx, else `default`, else lowest. */
function pickStatus(responses: Record<string, ResponseObject>): string | undefined {
  const codes = Object.keys(responses);
  if (codes.length === 0) return undefined;
  const twoXx = codes
    .filter((c) => /^2\d\d$/.test(c))
    .sort((a, b) => Number(a) - Number(b));
  if (twoXx.length > 0) return twoXx[0];
  if (codes.includes('default')) return 'default';
  return codes.slice().sort()[0];
}

/** Prefer application/json, otherwise the first declared content type. */
function pickContentType(content: Record<string, unknown> | undefined): string | undefined {
  if (!content) return undefined;
  const types = Object.keys(content);
  if (types.length === 0) return undefined;
  const json = types.find((t) => t.includes('json'));
  return json ?? types[0];
}

/** Hard ceiling on schema recursion depth — guards against deeply nested
 * (adversarial) schemas blowing the stack. JSON examples deeper than this are
 * not meaningfully useful for a mock anyway. */
const MAX_SCHEMA_DEPTH = 64;

/** Deterministically synthesise an example value from a schema.
 *
 * Hardened against two adversarial inputs that are not representable as a finite
 * JSON value anyway: self-referential schemas (cycle via `seen`, path-scoped so
 * legitimate DAG reuse still expands) and pathologically deep nesting (depth cap).
 */
function exampleFromSchema(
  schema: SchemaObject | undefined,
  depth = 0,
  seen: Set<SchemaObject> = new Set(),
): unknown {
  if (!schema) return null;
  if (schema.example !== undefined) return schema.example;
  if (schema.enum && schema.enum.length > 0) return schema.enum[0];
  if (depth >= MAX_SCHEMA_DEPTH || seen.has(schema)) return null;

  switch (schema.type) {
    case 'object': {
      const out: Record<string, unknown> = {};
      seen.add(schema);
      for (const [key, prop] of Object.entries(schema.properties ?? {})) {
        out[key] = exampleFromSchema(prop, depth + 1, seen);
      }
      seen.delete(schema);
      return out;
    }
    case 'array': {
      seen.add(schema);
      const item = exampleFromSchema(schema.items, depth + 1, seen);
      seen.delete(schema);
      return [item];
    }
    case 'string':
      return schema.format === 'date-time' ? '1970-01-01T00:00:00Z' : 'string';
    case 'integer':
    case 'number':
      return 0;
    case 'boolean':
      return false;
    default:
      return null;
  }
}

/** Serialise a body value to text for the chosen content type. */
function serialiseBody(value: unknown, contentType: string): string {
  if (typeof value === 'string') return value;
  if (value === null || value === undefined) return '';
  if (contentType.includes('json')) return JSON.stringify(value, null, 2);
  return String(value);
}

/** Resolve the best example body for a media type object. */
function resolveBody(media: {
  example?: unknown;
  examples?: Record<string, { value?: unknown }>;
  schema?: SchemaObject;
}): unknown {
  if (media.example !== undefined) return media.example;
  if (media.examples) {
    const first = Object.values(media.examples)[0];
    if (first && first.value !== undefined) return first.value;
  }
  return exampleFromSchema(media.schema);
}

function buildOperation(
  method: HttpVerb,
  path: string,
  op: Operation,
  defaultProduces: string[],
  usedIds: Set<string>,
): { endpoint: NormalizedEndpoint; resource: ImposterResource; file: ResponseFile } | { skip: SkippedOperation } {
  const responses = op.responses ?? {};
  const status = pickStatus(responses);
  if (!status) {
    return { skip: { method: method.toUpperCase(), path, reason: 'no responses defined' } };
  }

  const response = responses[status];
  // `default` → 200; a non-numeric key (e.g. the OpenAPI range '2XX') yields NaN —
  // fall back to 200 rather than emit `statusCode: NaN` into the config.
  const parsedStatus = status === 'default' ? 200 : Number(status);
  const statusCode = Number.isFinite(parsedStatus) ? parsedStatus : 200;

  let contentType: string;
  let body: string;
  if (response.content) {
    // OpenAPI 3.x — media types under `content`.
    contentType = pickContentType(response.content) ?? 'application/json';
    const media = response.content[contentType];
    body = serialiseBody(media ? resolveBody(media) : '', contentType);
  } else if (response.schema) {
    // Swagger 2.0 — `schema` directly on the response, content type from `produces`.
    contentType = (op.produces ?? defaultProduces)[0] ?? 'application/json';
    body = serialiseBody(exampleFromSchema(response.schema), contentType);
  } else {
    contentType = (op.produces ?? defaultProduces)[0] ?? 'application/json';
    body = '';
  }

  // De-duplicate: two distinct paths can derive (or declare) the same operationId
  // (e.g. `/users/{id}` and `/users-id`). Without this they'd map to the SAME
  // response file and silently overwrite each other. Suffix collisions -2, -3, …
  let operationId = fileSlug(op.operationId ?? deriveOperationId(method, path));
  if (usedIds.has(operationId)) {
    let n = 2;
    while (usedIds.has(`${operationId}-${n}`)) n += 1;
    operationId = `${operationId}-${n}`;
  }
  usedIds.add(operationId);
  const summary = op.summary ?? '';
  const fileName = `responses/${operationId}-${statusCode}.${extOf(contentType)}`;

  const endpoint: NormalizedEndpoint = {
    method: method.toUpperCase(),
    path,
    operationId,
    summary,
    statusCode,
    contentType,
    body,
  };

  const resource: ImposterResource = {
    method: method.toUpperCase(),
    path,
    response: {
      statusCode,
      headers: { 'Content-Type': contentType },
      file: fileName,
    },
  };

  return { endpoint, resource, file: { path: fileName, content: body } };
}

/**
 * Transform an OpenAPI spec into a canonical Imposter REST config.
 */
export function openapiToImposter(spec: OpenApiSpec, opts: TransformOptions): TransformResult {
  const resources: ImposterResource[] = [];
  const files: ResponseFile[] = [];
  const endpoints: NormalizedEndpoint[] = [];
  const skipped: SkippedOperation[] = [];
  let total = 0;
  const defaultProduces = spec.produces ?? ['application/json'];
  const usedIds = new Set<string>();

  for (const [path, item] of Object.entries(spec.paths ?? {})) {
    for (const verb of VERBS) {
      const op = item[verb];
      if (!op) continue;
      total += 1;
      const built = buildOperation(verb, path, op, defaultProduces, usedIds);
      if ('skip' in built) {
        skipped.push(built.skip);
        continue;
      }
      endpoints.push(built.endpoint);
      resources.push(built.resource);
      files.push(built.file);
    }
  }

  const config: ImposterConfig = {
    plugin: 'rest',
    basePath: opts.basePath,
    resources,
  };

  const report: ImportReport = {
    total,
    imported: resources.length,
    skipped,
  };

  return { config, files, endpoints, report };
}
