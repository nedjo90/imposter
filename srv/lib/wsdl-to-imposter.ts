/**
 * Converts a WSDL document to an Imposter `soap` plugin config.
 *
 * Produces a SoapConfig (plugin: 'soap') together with the WSDL file itself
 * and a minimal SOAP envelope stub per operation, ready to be written into
 * an Imposter config directory.
 */

import { parseWsdl } from './wsdl-to-openapi.js';
import type { ResponseFile } from './types.js';

// Re-export so callers can use the same GeneratedFile alias as the rest of the
// transform pipeline.  (types.ts calls it ResponseFile; we surface both names.)
export type GeneratedFile = ResponseFile;

// ─── SOAP config shape ────────────────────────────────────────────────────────

export interface SoapResource {
  operation: string;
  response: { file: string };
}

export interface SoapConfig {
  plugin: 'soap';
  wsdlFile: string;
  resources: SoapResource[];
}

// ─── Build options ────────────────────────────────────────────────────────────

export interface BuildSoapOptions {
  /** Override the WSDL filename stored in the config dir (default: `<slug>.wsdl`). */
  wsdlFileName?: string;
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

  const resources: SoapResource[] = [];
  const files: GeneratedFile[] = [];

  // Always include the WSDL itself.
  files.push({ path: wsdlFileName, content: wsdl });

  for (const op of info.operations) {
    const responseFile = `responses/${fileSlug(op.name)}-response.xml`;
    resources.push({ operation: op.name, response: { file: responseFile } });
    files.push({ path: responseFile, content: buildEnvelope(op.name, info.soapVersion) });
  }

  const config: SoapConfig = {
    plugin: 'soap',
    wsdlFile: wsdlFileName,
    resources,
  };

  return { config, files };
}
