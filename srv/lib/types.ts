/**
 * Types shared by the spec → Imposter transform pipeline.
 *
 * These are intentionally self-contained (no heavyweight OpenAPI type package)
 * so the transform stays pure, deterministic and easy to golden-test.
 */

// ─── Minimal OpenAPI 3.x shape (only what the transform reads) ────────────────

export type HttpVerb = 'get' | 'post' | 'put' | 'delete' | 'patch' | 'head' | 'options';

export interface OpenApiSpec {
  openapi?: string;
  swagger?: string;
  info?: { title?: string; version?: string };
  /** Swagger 2.0 global default response content types. */
  produces?: string[];
  paths?: Record<string, PathItem>;
}

export type PathItem = Partial<Record<HttpVerb, Operation>>;

export interface Operation {
  operationId?: string;
  summary?: string;
  /** Swagger 2.0 per-operation response content types. */
  produces?: string[];
  responses?: Record<string, ResponseObject>;
}

export interface ResponseObject {
  description?: string;
  /** OpenAPI 3.x media types. */
  content?: Record<string, MediaTypeObject>;
  /** Swagger 2.0 response schema (no `content` wrapper). */
  schema?: SchemaObject;
}

export interface MediaTypeObject {
  example?: unknown;
  examples?: Record<string, { value?: unknown }>;
  schema?: SchemaObject;
}

export interface SchemaObject {
  type?: string;
  format?: string;
  example?: unknown;
  properties?: Record<string, SchemaObject>;
  items?: SchemaObject;
  enum?: unknown[];
}

// ─── Imposter canonical config (the subset we generate) ───────────────────────

export interface ImposterSecurity {
  default: 'Deny' | 'Permit';
  conditions: {
    effect: 'Permit' | 'Deny';
    // Simple form (`Header: value`). Imposter's extended form
    // (`Header: { value, operator }`) NPEs at request time in 4.9.2.
    requestHeaders: Record<string, string>;
  }[];
}

export interface ImposterConfig {
  plugin: 'rest';
  basePath: string;
  resources: ImposterResource[];
  /** Optional API-key gate (design §5 pt6). */
  security?: ImposterSecurity;
}

/**
 * Imposter request-matcher keys (Vague 2.1). A resource carrying any of these
 * only matches a request whose params/headers/body satisfy them; a resource
 * with none is the unconditional fallback for its method+path.
 */
export interface ImposterMatcher {
  queryParams?: Record<string, string>;
  requestHeaders?: Record<string, string>;
  pathParams?: Record<string, string>;
  formParams?: Record<string, string>;
  /** Body matcher, forwarded verbatim (`jsonPath`/`xPath`/`value`/operators). */
  requestBody?: Record<string, unknown>;
}

export interface ImposterResource extends ImposterMatcher {
  method: string;
  path: string;
  response: ImposterResponse;
}

export interface ImposterResponse {
  statusCode: number;
  headers?: Record<string, string>;
  /** Relative path to a response file under the config dir. */
  file?: string;
  /** Inline content (used when there is no file). */
  content?: string;
  /** When true, evaluate `${...}` template placeholders in the body (Vague 2.1). */
  template?: boolean;
  /** Chaos: fixed delay in milliseconds before responding (Imposter `delay.exact`). */
  delay?: { exact: number };
  /** Chaos: failure simulation (`EmptyResponse` | `CloseConnection`). */
  fail?: string;
}

/** A response payload to be written next to the config file. */
export interface ResponseFile {
  /** Path relative to the service config dir, e.g. `responses/getPet-200.json`. */
  path: string;
  content: string;
}

// ─── Transform result ─────────────────────────────────────────────────────────

export interface NormalizedEndpoint {
  method: string;
  path: string;
  operationId: string;
  summary: string;
  statusCode: number;
  contentType: string;
  body: string;
}

export interface SkippedOperation {
  method: string;
  path: string;
  reason: string;
}

export interface ImportReport {
  total: number;
  imported: number;
  skipped: SkippedOperation[];
}

export interface TransformResult {
  config: ImposterConfig;
  files: ResponseFile[];
  endpoints: NormalizedEndpoint[];
  report: ImportReport;
}

export interface TransformOptions {
  /** Public base path the mock is served under, e.g. `/m/my-slug`. */
  basePath: string;
}
