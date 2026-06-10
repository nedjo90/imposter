/**
 * Content sniffing for the "drop anything" entry point (design §7.1): decide
 * whether an uploaded document is an OData EDMX or an OpenAPI/Swagger spec,
 * without a full parse.
 */

export type SpecKind = 'openapi' | 'edmx' | 'wsdl' | 'unknown';

export function detectSpecKind(content: string): SpecKind {
  const head = content.trimStart().slice(0, 4000);

  // A JSON document that declares a top-level openapi/swagger key is
  // unambiguously a spec — decide it BEFORE sniffing XML markers, so a spec
  // whose strings merely contain `<Schema>` / `schemas.xmlsoap.org/wsdl` isn't
  // misclassified as edmx/wsdl.
  const looksJson = head.startsWith('{') || head.startsWith('[');
  const hasApiKey = /["']?(openapi|swagger)["']?\s*:/i.test(head);
  if (looksJson && hasApiKey) return 'openapi';

  // WSDL (SOAP) — WSDL 1.1/2.0 namespaces or the <definitions>/<description> root.
  if (
    /schemas\.xmlsoap\.org\/wsdl|www\.w3\.org\/ns\/wsdl|<wsdl:definitions\b|<definitions\b[^>]*wsdl/i.test(
      head,
    )
  ) {
    return 'wsdl';
  }

  // EDMX / OData metadata is XML with these markers.
  if (/<edmx:Edmx\b|edmx:Edmx|<Schema\b|<EntityType\b/i.test(head)) return 'edmx';

  // OpenAPI 3.x / Swagger 2.0 — a top-level `openapi`/`swagger` key (YAML, or
  // JSON that also tripped an XML marker above falls through to here).
  if (hasApiKey) return 'openapi';

  return 'unknown';
}
