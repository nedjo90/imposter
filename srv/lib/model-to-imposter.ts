/**
 * Maps the persisted control-plane model (Endpoints + Responses rows) to a
 * canonical Imposter `rest` config. Mirror of the spec transform, but the input
 * here is the DB model rather than an OpenAPI document.
 *
 * Vague 2.1 (IMPLEMENTED): an endpoint with several Response rows emits ONE
 * Imposter resource PER row, ordered by `priority` (ascending — lower is tried
 * first, matching `onMove`'s semantics). A Response's `matchRule` (a JSON string)
 * is translated into Imposter matcher keys (`queryParams`, `requestHeaders`,
 * `pathParams`, `requestBody`) on the resource; a Response with no usable
 * matchRule becomes the UNCONDITIONAL fallback for the endpoint and is always
 * ordered LAST so conditional matchers take precedence. `isTemplate` → the
 * response carries `template: true` so `${...}` placeholders are evaluated.
 */

import type {
  ImposterConfig,
  ImposterResource,
  ImposterResponse,
  ResponseFile,
  ImposterMatcher,
} from './types.js';

export interface ResponseRow {
  statusCode?: number | null;
  contentType?: string | null;
  body?: string | null;
  delayMs?: number | null;
  fail?: string | null;
  /** When true, the response body is an Imposter template (`${...}` placeholders). */
  isTemplate?: boolean | null;
  /** JSON rule describing the request conditions under which this response is served. */
  matchRule?: string | null;
  /** Matching order (lower = tried first). */
  priority?: number | null;
}

export interface EndpointRow {
  operationId?: string | null;
  method?: string | null;
  path: string;
  responses?: ResponseRow[];
}

function extOf(contentType: string): string {
  if (contentType.includes('json')) return 'json';
  if (contentType.includes('xml')) return 'xml';
  return 'txt';
}

function fileSlug(value: string): string {
  return value.replace(/[{}]/g, '').replace(/[^a-zA-Z0-9-]/g, '-').replace(/-+/g, '-');
}

/** Imposter matcher dimensions we know how to translate from a `matchRule`. */
const MATCHER_KEYS = ['queryParams', 'requestHeaders', 'pathParams', 'formParams'] as const;

/**
 * Translate a persisted `matchRule` (JSON string) into Imposter matcher keys.
 *
 * Recognised shapes (all optional, combine freely):
 *   { "queryParams":   { "error": "true" } }
 *   { "requestHeaders":{ "X-Tier": "gold" } }
 *   { "pathParams":    { "id": "42" } }
 *   { "formParams":    { "kind": "x" } }
 *   { "requestBody":   { "jsonPath": "$.kind", "value": "x" } }   // verbatim
 *
 * Keys we don't serve at the REST layer (e.g. SOAP's `operation`/`soapAction`)
 * are ignored. Returns `undefined` when the rule is empty/blank/invalid or
 * carries no usable matcher — that response then becomes the unconditional
 * fallback for the endpoint.
 */
function matchRuleToMatchers(matchRule: string | null | undefined): ImposterMatcher | undefined {
  if (!matchRule || !matchRule.trim()) return undefined;
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(matchRule) as Record<string, unknown>;
  } catch {
    return undefined;
  }
  if (!parsed || typeof parsed !== 'object') return undefined;

  const matcher: ImposterMatcher = {};
  for (const key of MATCHER_KEYS) {
    const value = parsed[key];
    if (value && typeof value === 'object' && Object.keys(value).length > 0) {
      // Coerce every value to a string — Imposter compares request params as text.
      const entries: Record<string, string> = {};
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        entries[k] = typeof v === 'string' ? v : String(v);
      }
      matcher[key] = entries;
    }
  }
  // Body matching is forwarded verbatim (`jsonPath`/`xPath`/`value`/operators).
  const requestBody = parsed.requestBody;
  if (requestBody && typeof requestBody === 'object') {
    matcher.requestBody = requestBody as Record<string, unknown>;
  }

  return Object.keys(matcher).length > 0 ? matcher : undefined;
}

export interface BuildOptions {
  /** When set, gate the mock behind an API key (default-Deny + Permit header). */
  apiKey?: string | null;
  apiKeyHeader?: string;
}

/** Build one Imposter resource (+ its response file) from a single Response row. */
function resourceForResponse(
  endpoint: EndpointRow,
  method: string,
  resp: ResponseRow | undefined,
  index: number,
): { resource: ImposterResource; file: ResponseFile } {
  const rawStatus = resp?.statusCode ?? 200;
  // Guard against a NaN/non-finite persisted code leaking into the file name
  // (`…-NaN.json`) and the emitted config.
  const statusCode = Number.isFinite(rawStatus) ? rawStatus : 200;
  const contentType = resp?.contentType ?? 'application/json';
  const opId = endpoint.operationId ?? `${method.toLowerCase()}-${fileSlug(endpoint.path)}`;
  // Several responses for one endpoint share the same (opId, status) — disambiguate
  // the file name with the row index so candidate variants never collide on disk.
  const suffix = index > 0 ? `-${index}` : '';
  const fileName = `responses/${fileSlug(opId)}-${statusCode}${suffix}.${extOf(contentType)}`;

  const response: ImposterResponse = {
    statusCode,
    headers: { 'Content-Type': contentType },
    file: fileName,
  };
  // Templating: evaluate `${...}` placeholders in the body.
  if (resp?.isTemplate) response.template = true;
  // Chaos: per-response delay / failure simulation.
  if (resp?.delayMs && resp.delayMs > 0) response.delay = { exact: resp.delayMs };
  if (resp?.fail) response.fail = resp.fail;

  const resource: ImposterResource = { method, path: endpoint.path, response };
  const matchers = matchRuleToMatchers(resp?.matchRule);
  if (matchers) Object.assign(resource, matchers);

  return { resource, file: { path: fileName, content: resp?.body ?? '' } };
}

/**
 * Order an endpoint's responses for Imposter evaluation:
 *  - by `priority` ascending (lower = tried first; ties keep insertion order);
 *  - then push every UNCONDITIONAL response (no usable matchRule) to the end so
 *    a conditional matcher is always evaluated before the catch-all fallback.
 */
function orderedResponses(responses: ResponseRow[]): ResponseRow[] {
  const withIndex = responses.map((resp, i) => ({ resp, i }));
  withIndex.sort((a, b) => {
    const pa = a.resp.priority ?? 0;
    const pb = b.resp.priority ?? 0;
    if (pa !== pb) return pa - pb;
    return a.i - b.i; // stable: preserve insertion order on ties
  });
  const conditional = withIndex.filter((w) => matchRuleToMatchers(w.resp.matchRule));
  const unconditional = withIndex.filter((w) => !matchRuleToMatchers(w.resp.matchRule));
  return [...conditional, ...unconditional].map((w) => w.resp);
}

/** Build an Imposter config + response files from persisted endpoints. */
export function buildConfigFromModel(
  basePath: string,
  endpoints: EndpointRow[],
  opts: BuildOptions = {},
): { config: ImposterConfig; files: ResponseFile[] } {
  const resources: ImposterResource[] = [];
  const files: ResponseFile[] = [];

  for (const endpoint of endpoints) {
    const method = (endpoint.method ?? 'GET').toUpperCase();
    // An endpoint with no responses still emits a single default resource, so a
    // freshly-imported endpoint stays serveable (one response → one resource).
    const rows = endpoint.responses && endpoint.responses.length > 0
      ? orderedResponses(endpoint.responses)
      : [undefined];

    rows.forEach((resp, index) => {
      const { resource, file } = resourceForResponse(endpoint, method, resp, index);
      resources.push(resource);
      files.push(file);
    });
  }

  const config: ImposterConfig = { plugin: 'rest', basePath, resources };
  if (opts.apiKey) {
    const header = opts.apiKeyHeader ?? 'X-Api-Key';
    config.security = {
      default: 'Deny',
      conditions: [{ effect: 'Permit', requestHeaders: { [header]: opts.apiKey } }],
    };
  }
  return { config, files };
}
