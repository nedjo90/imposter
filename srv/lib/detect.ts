/**
 * Content sniffing for the "drop anything" entry point (design §7.1): decide
 * whether an uploaded document is an OData EDMX or an OpenAPI/Swagger spec,
 * without a full parse.
 */

export type SpecKind = 'openapi' | 'edmx' | 'unknown';

export function detectSpecKind(content: string): SpecKind {
  const head = content.trimStart().slice(0, 4000);

  // EDMX / OData metadata is XML with these markers.
  if (/<edmx:Edmx\b|edmx:Edmx|<Schema\b|<EntityType\b/i.test(head)) return 'edmx';

  // OpenAPI 3.x / Swagger 2.0 — a top-level `openapi`/`swagger` key (JSON or YAML).
  if (/["']?(openapi|swagger)["']?\s*:/i.test(head)) return 'openapi';

  return 'unknown';
}
