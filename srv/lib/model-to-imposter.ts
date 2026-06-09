/**
 * Maps the persisted control-plane model (Endpoints + Responses rows) to a
 * canonical Imposter `rest` config. Mirror of the spec transform, but the input
 * here is the DB model rather than an OpenAPI document.
 */

import type { ImposterConfig, ImposterResource, ResponseFile } from './types.js';

export interface ResponseRow {
  statusCode?: number | null;
  contentType?: string | null;
  body?: string | null;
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

/** Build an Imposter config + response files from persisted endpoints. */
export function buildConfigFromModel(
  basePath: string,
  endpoints: EndpointRow[],
): { config: ImposterConfig; files: ResponseFile[] } {
  const resources: ImposterResource[] = [];
  const files: ResponseFile[] = [];

  for (const endpoint of endpoints) {
    const method = (endpoint.method ?? 'GET').toUpperCase();
    const resp = endpoint.responses?.[0];
    const statusCode = resp?.statusCode ?? 200;
    const contentType = resp?.contentType ?? 'application/json';
    const opId = endpoint.operationId ?? `${method.toLowerCase()}-${fileSlug(endpoint.path)}`;
    const fileName = `responses/${fileSlug(opId)}-${statusCode}.${extOf(contentType)}`;

    resources.push({
      method,
      path: endpoint.path,
      response: {
        statusCode,
        headers: { 'Content-Type': contentType },
        file: fileName,
      },
    });
    files.push({ path: fileName, content: resp?.body ?? '' });
  }

  return { config: { plugin: 'rest', basePath, resources }, files };
}
