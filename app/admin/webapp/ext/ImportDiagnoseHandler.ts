/**
 * Pure diagnostic utility for imported API specification content.
 * Detects the kind of spec, counts operations/entity sets, and derives a
 * suggested project name — all without side effects or UI dependencies.
 *
 * Exported as a named export so it can be consumed both from the UI layer
 * and from unit tests without any DOM / SAPUI5 bootstrap.
 *
 * @namespace imposter.lab.admin.ext
 */

// ── Result type ───────────────────────────────────────────────────────────────

export interface DiagnoseResult {
  /** Detected specification kind. */
  kind: "openapi" | "wsdl" | "edmx" | "unknown";
  /** Number of operations (paths×methods for OpenAPI, <operation> for WSDL, <EntitySet> for EDMX). */
  operationCount: number;
  /** Best-effort suggested project name derived from the spec content. */
  suggestedName: string;
}

// ── Detection helpers ─────────────────────────────────────────────────────────

const RE_OPENAPI = /["']?(openapi|swagger)["']?\s*:/i;
const RE_WSDL = /schemas\.xmlsoap\.org\/wsdl|<wsdl:|<definitions/i;
const RE_EDMX = /edmx:Edmx|<Schema|<EntityType/;

type SpecKind = DiagnoseResult["kind"];

function detectKind(content: string): SpecKind {
  if (RE_OPENAPI.test(content)) return "openapi";
  if (RE_WSDL.test(content)) return "wsdl";
  if (RE_EDMX.test(content)) return "edmx";
  return "unknown";
}

// ── Operation counters ────────────────────────────────────────────────────────

const HTTP_METHODS = ["get", "post", "put", "delete", "patch"];

function countOpenApiOperations(content: string): number {
  // Try JSON parse first for accuracy; fall back to regex scan.
  try {
    const parsed = JSON.parse(content) as Record<string, unknown>;
    const paths = parsed["paths"] as Record<string, Record<string, unknown>> | undefined;
    if (paths && typeof paths === "object") {
      let count = 0;
      for (const pathItem of Object.values(paths)) {
        if (pathItem && typeof pathItem === "object") {
          for (const method of HTTP_METHODS) {
            if (method in pathItem) count += 1;
          }
        }
      }
      return count;
    }
  } catch {
    // Not valid JSON (YAML) — fall through to regex
  }

  // Regex fallback for YAML: count lines like "  get:", "  post:", etc. under a paths block.
  // Matches method keys at any indentation level that are standalone words.
  const methodPattern = new RegExp(`^\\s+(${HTTP_METHODS.join("|")})\\s*:`, "gmi");
  return (content.match(methodPattern) ?? []).length;
}

function countWsdlOperations(content: string): number {
  // Count <operation name= occurrences, tolerating a namespace prefix (wsdl:).
  const matches = content.match(/<(?:\w+:)?operation\s+name=/gi);
  return matches ? matches.length : 0;
}

function countEdmxEntitySets(content: string): number {
  const matches = content.match(/<EntitySet[\s>]/g);
  return matches ? matches.length : 0;
}

function countOperations(kind: SpecKind, content: string): number {
  switch (kind) {
    case "openapi": return countOpenApiOperations(content);
    case "wsdl":    return countWsdlOperations(content);
    case "edmx":    return countEdmxEntitySets(content);
    default:        return 0;
  }
}

// ── Name extraction ───────────────────────────────────────────────────────────

/** Trim surrounding whitespace and quotes from a captured value. */
function stripQuotes(s: string): string {
  return s.replace(/^["'\s]+|["'\s]+$/g, "");
}

function extractOpenApiTitle(content: string): string {
  // JSON: "title": "Some Name"
  const jsonTitle = /"title"\s*:\s*"([^"]+)"/i.exec(content);
  if (jsonTitle) return stripQuotes(jsonTitle[1]);
  // YAML: title: Some Name
  const yamlTitle = /^title\s*:\s*(.+)$/im.exec(content);
  if (yamlTitle) return stripQuotes(yamlTitle[1]);
  return "";
}

function extractWsdlName(content: string): string {
  // <definitions name="ServiceName" …> or <wsdl:definitions name="…">
  const m = /(?:<wsdl:definitions|<definitions)[^>]+name\s*=\s*["']([^"']+)["']/i.exec(content);
  return m ? m[1] : "";
}

function extractEdmxName(content: string): string {
  // <Schema Namespace="My.Service" …> — last segment of the namespace
  const ns = /<Schema[^>]+Namespace\s*=\s*["']([^"']+)["']/i.exec(content);
  if (ns) {
    const parts = ns[1].split(".");
    return parts[parts.length - 1];
  }
  // Fallback: first EntitySet Name
  const es = /<EntitySet[^>]+Name\s*=\s*["']([^"']+)["']/i.exec(content);
  return es ? es[1] : "";
}

function deriveSuggestedName(kind: SpecKind, content: string): string {
  switch (kind) {
    case "openapi": return extractOpenApiTitle(content);
    case "wsdl":    return extractWsdlName(content);
    case "edmx":    return extractEdmxName(content);
    default:        return "";
  }
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Analyse raw spec content and return a diagnostic summary.
 *
 * This is a **pure function**: no network calls, no UI5 dependencies,
 * no side effects. Safe to call from unit tests.
 *
 * @param content - Raw text of the specification (JSON, YAML, or XML).
 * @returns Diagnostic result with kind, operationCount, and suggestedName.
 */
export function diagnose(content: string): DiagnoseResult {
  const kind = detectKind(content);
  const operationCount = countOperations(kind, content);
  const suggestedName = deriveSuggestedName(kind, content);
  return { kind, operationCount, suggestedName };
}
