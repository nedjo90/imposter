/**
 * In-house WSDL → OpenAPI converter (license-clean, MIT deps only).
 *
 * Why in-house: every turnkey Node WSDL→OpenAPI engine (soap-converter,
 * wsdl2swagger2openapi) routes through `apiconnect-wsdl`, which is IBM-licensed
 * (IPLA, proprietary) — not redistributable in a SaaS. The clean converters
 * (WSO2 soap-to-rest, Apache CXF, openapi-generator) are Java. So for a Node,
 * license-clean control-plane we parse the WSDL ourselves (fast-xml-parser, MIT)
 * and emit just enough OpenAPI 3.0 for the Swagger UI to render a readable view
 * of the SOAP contract (operations, endpoint, SOAP version). The SOAP↔REST
 * mapping is intentionally approximate — this drives the *visualiser*, not a
 * REST client (real testing stays SOAP, via the mock / SoapUI / Postman).
 */
import { XMLParser } from 'fast-xml-parser';

export interface WsdlOperation {
  name: string;
  soapAction?: string;
}

export interface WsdlInfo {
  serviceName: string;
  targetNamespace?: string;
  /** Path the SOAP service is served at (from <soap:address location>). */
  path: string;
  soapVersion: '1.1' | '1.2';
  operations: WsdlOperation[];
}

/** Coerce fast-xml-parser's single-or-array shape into an array. */
function arr<T>(v: T | T[] | undefined): T[] {
  if (v === undefined || v === null) return [];
  return Array.isArray(v) ? v : [v];
}

interface XmlObj {
  [k: string]: unknown;
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true, // wsdl:/soap:/xsd: prefixes dropped → simpler keys
});

/** Parse a WSDL document into a small, normalised description. */
export function parseWsdl(wsdl: string): WsdlInfo {
  const doc = parser.parse(wsdl) as XmlObj;
  const def = (doc.definitions ?? {}) as XmlObj;
  const targetNamespace = def['@_targetNamespace'] as string | undefined;

  // SOAP version: removeNSPrefix drops the soap12: prefix, so detect from the
  // raw document (the SOAP 1.2 WSDL/binding namespace or the 1.2 HTTP binding).
  const soapVersion: '1.1' | '1.2' =
    /wsdl\/soap12\/|2003\/05\/soap\//.test(wsdl) ? '1.2' : '1.1';

  // --- operations (from the SOAP binding) ---
  const operations: WsdlOperation[] = [];
  for (const binding of arr<XmlObj>(def.binding as XmlObj | XmlObj[])) {
    for (const op of arr<XmlObj>(binding.operation as XmlObj | XmlObj[])) {
      const name = op['@_name'] as string | undefined;
      if (!name) continue;
      const soapOp = op.operation as XmlObj | undefined; // <soap:operation>
      const soapAction = soapOp?.['@_soapAction'] as string | undefined;
      if (!operations.some((o) => o.name === name)) operations.push({ name, soapAction });
    }
  }

  // --- served path (from the first service port's <soap:address location>) ---
  let serviceName = (def['@_name'] as string | undefined) ?? 'SoapService';
  let path = '/';
  const service = arr<XmlObj>(def.service as XmlObj | XmlObj[])[0];
  if (service) {
    serviceName = (service['@_name'] as string | undefined) ?? serviceName;
    const port = arr<XmlObj>(service.port as XmlObj | XmlObj[])[0];
    const address = port?.address as XmlObj | undefined; // <soap:address>
    const location = address?.['@_location'] as string | undefined;
    if (location) {
      try {
        path = new URL(location).pathname;
      } catch {
        path = location.startsWith('/') ? location : `/${location}`;
      }
    }
  }

  return { serviceName, targetNamespace, path, soapVersion, operations };
}

/** Convert a WSDL into an OpenAPI 3.0 document for the Swagger UI viewer. */
export function wsdlToOpenApi(wsdl: string): Record<string, unknown> {
  const info = parseWsdl(wsdl);
  const contentType = info.soapVersion === '1.2' ? 'application/soap+xml' : 'text/xml';

  const paths: Record<string, unknown> = {};
  for (const op of info.operations) {
    // One pseudo-path per operation (paths must be unique); the real SOAP
    // endpoint (same for all operations) is documented in the description.
    paths[`/${op.name}`] = {
      post: {
        tags: [info.serviceName],
        summary: op.name,
        operationId: op.name,
        description:
          `SOAP operation \`${op.name}\`` +
          (op.soapAction ? ` (SOAPAction: \`${op.soapAction}\`)` : '') +
          `. Endpoint: \`${info.path}\` · SOAP ${info.soapVersion}.`,
        requestBody: {
          required: true,
          content: { [contentType]: { schema: { type: 'string', format: 'xml' } } },
        },
        responses: {
          '200': {
            description: 'SOAP response envelope',
            content: { [contentType]: { schema: { type: 'string', format: 'xml' } } },
          },
        },
      },
    };
  }

  return {
    openapi: '3.0.0',
    info: {
      title: info.serviceName,
      version: '1.0.0',
      description:
        `SOAP web service (WSDL) — ${info.operations.length} operation(s). ` +
        `All operations are served at \`${info.path}\` (dispatched by operation/SOAPAction). ` +
        `Namespace: \`${info.targetNamespace ?? '—'}\`.`,
    },
    paths,
  };
}
