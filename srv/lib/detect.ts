/**
 * Content sniffing for the "drop anything" entry point (design §7.1): decide
 * whether an uploaded document is an OData EDMX or an OpenAPI/Swagger spec,
 * without a full parse.
 */

export type SpecKind = 'openapi' | 'edmx' | 'wsdl' | 'unknown';

export function detectSpecKind(content: string): SpecKind {
  const head = content.trimStart().slice(0, 4000);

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

  // OpenAPI 3.x / Swagger 2.0 — a top-level `openapi`/`swagger` key (JSON or YAML).
  if (/["']?(openapi|swagger)["']?\s*:/i.test(head)) return 'openapi';

  return 'unknown';
}
