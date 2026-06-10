/**
 * Maps the persisted control-plane model (Endpoints + Responses rows) to a
 * canonical Imposter `rest` config. Mirror of the spec transform, but the input
 * here is the DB model rather than an OpenAPI document.
 */

import type { ImposterConfig, ImposterResource, ImposterResponse, ResponseFile } from './types.js';

export interface ResponseRow {
  statusCode?: number | null;
  contentType?: string | null;
  body?: string | null;
  delayMs?: number | null;
  fail?: string | null;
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

export interface BuildOptions {
  /** When set, gate the mock behind an API key (default-Deny + Permit header). */
  apiKey?: string | null;
  apiKeyHeader?: string;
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
    const resp = endpoint.responses?.[0];
    const rawStatus = resp?.statusCode ?? 200;
    // Guard against a NaN/non-finite persisted code leaking into the file name
    // (`…-NaN.json`) and the emitted config.
    const statusCode = Number.isFinite(rawStatus) ? rawStatus : 200;
    const contentType = resp?.contentType ?? 'application/json';
    const opId = endpoint.operationId ?? `${method.toLowerCase()}-${fileSlug(endpoint.path)}`;
    const fileName = `responses/${fileSlug(opId)}-${statusCode}.${extOf(contentType)}`;

    const response: ImposterResponse = {
      statusCode,
      headers: { 'Content-Type': contentType },
      file: fileName,
    };
    // Chaos: per-response delay / failure simulation.
    if (resp?.delayMs && resp.delayMs > 0) response.delay = { exact: resp.delayMs };
    if (resp?.fail) response.fail = resp.fail;

    resources.push({ method, path: endpoint.path, response });
    files.push({ path: fileName, content: resp?.body ?? '' });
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
