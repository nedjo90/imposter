/**
 * Converts a WSDL document to an Imposter `soap` plugin config.
 *
 * Produces a SoapConfig (plugin: 'soap') together with the WSDL file itself
 * and a minimal SOAP envelope stub per operation, ready to be written into
 * an Imposter config directory.
 */

import { parseWsdl } from './wsdl-to-openapi.js';
import type { ResponseFile, ImposterSecurity } from './types.js';

// Re-export so callers can use the same GeneratedFile alias as the rest of the
// transform pipeline.  (types.ts calls it ResponseFile; we surface both names.)
export type GeneratedFile = ResponseFile;

// ─── SOAP config shape ────────────────────────────────────────────────────────

export interface SoapResponse {
  /** Relative path to a response file under the config dir. */
  file?: string;
  /** Inline content (used when there is no file). */
  content?: string;
  /** HTTP status code (Imposter default 200; a 5xx + SOAP fault is generated from the WSDL). */
  statusCode?: number;
  /** Response headers (e.g. the SOAP `Content-Type`). */
  headers?: Record<string, string>;
}

export interface SoapResource {
  operation: string;
  /** Optional SOAPAction matcher (mirrors the WSDL `soap:operation/@soapAction`). */
  soapAction?: string;
  response: SoapResponse;
}

export interface SoapConfig {
  plugin: 'soap';
  wsdlFile: string;
  /**
   * Root path the SOAP service is served under. Imposter's SOAP plugin otherwise
   * binds at the WSDL `<soap:address location>` path (e.g. `/soap/bank`), which
   * the canonical `/m/<slug>` proxy can't reach — so we pin it here. (Vague 2.3)
   */
  path?: string;
  resources: SoapResource[];
  /** Optional API-key gate (default-Deny + Permit header), same shape as REST. */
  security?: ImposterSecurity;
}

// ─── Edited-response input ────────────────────────────────────────────────────

/** One edited Response row for a SOAP operation (subset of the persisted model). */
export interface SoapResponseRow {
  statusCode?: number | null;
  contentType?: string | null;
  body?: string | null;
  /** JSON rule; we read `operation`/`soapAction` to bind a row to an operation. */
  matchRule?: string | null;
  /** Matching order (lower = preferred when several rows target one operation). */
  priority?: number | null;
}

/** One persisted endpoint (a SOAP operation) with its edited Response rows. */
export interface SoapEndpointRow {
  operationId?: string | null;
  responses?: SoapResponseRow[];
}

// ─── Build options ────────────────────────────────────────────────────────────

export interface BuildSoapOptions {
  /** Override the WSDL filename stored in the config dir (default: `<slug>.wsdl`). */
  wsdlFileName?: string;
  /** Public root path the mock is served under, e.g. `/m/my-slug`. */
  path?: string;
  /** Persisted endpoints; an operation's edited Response row overrides its stub. */
  endpoints?: SoapEndpointRow[];
  /** When set, gate the mock behind an API key (default-Deny + Permit header). */
  apiKey?: string | null;
  apiKeyHeader?: string;
}

// ─── SOAP envelope templates ──────────────────────────────────────────────────

const NS_SOAP_11 = 'http://schemas.xmlsoap.org/soap/envelope/';
const NS_SOAP_12 = 'http://www.w3.org/2003/05/soap-envelope';

/** Make a WSDL operation name safe to embed in a response-file path. The SOAP
 * matcher still uses the raw `op.name`; only the on-disk file name is slugified.
 * Underscores/hyphens/dots are legitimate in operation names and preserved; only
 * path-dangerous sequences (separators, `..`) are neutralised, so a hostile
 * `<operation name="../../etc">` cannot escape the config dir. */
function fileSlug(value: string): string {
  const safe = value
    .replace(/[^a-zA-Z0-9._-]/g, '_') // drop separators, spaces, control chars
    .replace(/\.\.+/g, '_') // collapse any "../"-style traversal
    .replace(/^\.+/, ''); // no leading dots
  return safe || 'op';
}

function buildEnvelope(operation: string, soapVersion: '1.1' | '1.2'): string {
  const ns = soapVersion === '1.2' ? NS_SOAP_12 : NS_SOAP_11;
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<soapenv:Envelope xmlns:soapenv="${ns}">`,
    `  <soapenv:Header/>`,
    `  <soapenv:Body>`,
    `    <${operation}Response/>`,
    `  </soapenv:Body>`,
    `</soapenv:Envelope>`,
  ].join('\n');
}

/**
 * Pick the edited Response row that should drive an operation's mock.
 *
 * Imposter's SOAP plugin dispatches by the request's operation/SOAPAction (not
 * arbitrary matchers), so an operation maps to exactly ONE response file. When
 * several rows target one operation we deterministically pick the lowest
 * `priority` (ties: first row), mirroring the REST 2.1 "lower = tried first"
 * order; a row whose body is blank is ignored so it falls back to the stub.
 */
function pickEditedResponse(
  rows: SoapResponseRow[] | undefined,
): SoapResponseRow | undefined {
  if (!rows || rows.length === 0) return undefined;
  const usable = rows
    .map((resp, i) => ({ resp, i }))
    .filter(({ resp }) => (resp.body != null && resp.body.trim() !== '') || (resp.statusCode != null && resp.statusCode >= 400));
  if (usable.length === 0) return undefined;
  usable.sort((a, b) => {
    const pa = a.resp.priority ?? 0;
    const pb = b.resp.priority ?? 0;
    if (pa !== pb) return pa - pb;
    return a.i - b.i;
  });
  return usable[0].resp;
}

/** Index edited endpoints by operationId so each WSDL operation finds its rows. */
function indexEndpoints(
  endpoints: SoapEndpointRow[] | undefined,
): Map<string, SoapResponseRow[]> {
  const byOp = new Map<string, SoapResponseRow[]>();
  for (const ep of endpoints ?? []) {
    if (ep.operationId) byOp.set(ep.operationId, ep.responses ?? []);
  }
  return byOp;
}

// ─── Main export ──────────────────────────────────────────────────────────────

/**
 * Build an Imposter SOAP plugin config from a WSDL document.
 *
 * @param slug          Short identifier for the service (used for default filenames).
 * @param wsdl          Raw WSDL XML string.
 * @param opts          Optional overrides.
 * @returns             The Imposter SoapConfig and all files to write alongside it.
 */
export function buildSoapConfig(
  slug: string,
  wsdl: string,
  opts: BuildSoapOptions = {},
): { config: SoapConfig; files: GeneratedFile[] } {
  const info = parseWsdl(wsdl);
  const wsdlFileName = opts.wsdlFileName ?? `${slug}.wsdl`;
  const byOp = indexEndpoints(opts.endpoints);

  const resources: SoapResource[] = [];
  const files: GeneratedFile[] = [];

  // Always include the WSDL itself.
  files.push({ path: wsdlFileName, content: wsdl });

  for (const op of info.operations) {
    const responseFile = `responses/${fileSlug(op.name)}-response.xml`;
    const resource: SoapResource = { operation: op.name, response: { file: responseFile } };
    if (op.soapAction) resource.soapAction = op.soapAction;

    // Honour the EDITED Response row for this operation when present; otherwise
    // emit the WSDL-derived stub envelope (preserving the 1.1/1.2 namespace).
    const edited = pickEditedResponse(byOp.get(op.name));
    if (edited) {
      if (edited.statusCode != null && Number.isFinite(edited.statusCode)) {
        resource.response.statusCode = edited.statusCode;
      }
      if (edited.contentType) {
        resource.response.headers = { 'Content-Type': edited.contentType };
      }
      const body = edited.body != null && edited.body.trim() !== ''
        ? edited.body
        : buildEnvelope(op.name, info.soapVersion);
      files.push({ path: responseFile, content: body });
    } else {
      files.push({ path: responseFile, content: buildEnvelope(op.name, info.soapVersion) });
    }
    resources.push(resource);
  }

  const config: SoapConfig = {
    plugin: 'soap',
    wsdlFile: wsdlFileName,
    resources,
  };

  // Serve the SOAP mock under the canonical `/m/<slug>` path so the proxy can
  // reach it (the WSDL's own binding path otherwise wins). (Vague 2.3)
  if (opts.path) config.path = opts.path;

  // API-key gate, identical to the REST config's security block.
  if (opts.apiKey) {
    const header = opts.apiKeyHeader ?? 'X-Api-Key';
    config.security = {
      default: 'Deny',
      conditions: [{ effect: 'Permit', requestHeaders: { [header]: opts.apiKey } }],
    };
  }

  return { config, files };
}
