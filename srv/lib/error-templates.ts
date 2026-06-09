/**
 * Static error-body templates for the Responses `addErrorVariant` action (U28).
 * Pure constants — no AI, no network, no "smart" generation. REST/JSON gets an
 * RFC 7807 problem+json body; XML/SOAP gets a generic SOAP 1.1 Fault.
 */

/** Canonical reason phrases for the offered error codes. */
export const REASONS: Record<number, string> = {
  400: 'Bad Request',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Entity',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
};

/** The fixed list of error codes offered by the action parameter dropdown. */
export const ERROR_CODES: number[] = [400, 404, 409, 422, 500, 503];

function isXml(contentType: string | null | undefined): boolean {
  const ct = (contentType ?? '').toLowerCase();
  return ct.includes('xml') || ct.includes('soap');
}

/** The content type an error variant should carry, derived from the source. */
export function errorContentType(sourceContentType: string | null | undefined): string {
  return isXml(sourceContentType) ? 'application/soap+xml' : 'application/problem+json';
}

/** A protocol-conformant error body for the given status code + source type. */
export function errorBody(statusCode: number, sourceContentType: string | null | undefined): string {
  const reason = REASONS[statusCode] ?? 'Error';
  if (isXml(sourceContentType)) {
    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/">',
      '  <soapenv:Body>',
      '    <soapenv:Fault>',
      `      <faultcode>soapenv:Server</faultcode>`,
      `      <faultstring>${reason}</faultstring>`,
      '    </soapenv:Fault>',
      '  </soapenv:Body>',
      '</soapenv:Envelope>',
    ].join('\n');
  }
  return JSON.stringify(
    { type: 'about:blank', title: reason, status: statusCode, detail: '' },
    null,
    2,
  );
}

/** A non-empty matchRule skeleton so the variant is matched, not a blind override. */
export function errorMatchRule(statusCode: number): string {
  return JSON.stringify({ queryParams: { forceError: String(statusCode) } }, null, 2);
}
