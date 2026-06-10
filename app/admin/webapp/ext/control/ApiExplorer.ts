import Control from "sap/ui/core/Control";
import type RenderManager from "sap/ui/core/RenderManager";
import type EmptyState from "./EmptyState";
import type ResourceModel from "sap/ui/model/resource/ResourceModel";
import type ResourceBundle from "sap/base/i18n/ResourceBundle";

/**
 * Fiori Elements extension — a UI5 custom control (TypeScript) that renders an
 * OpenAPI/Swagger document with the official **Swagger UI** library
 * (`swagger-ui-dist`), so the detail page doubles as an API client.
 *
 * Supply-chain note (piece 03 §1.5/1.6): Swagger UI and js-yaml are VENDORED
 * under `ext/vendor/**` and served same-origin by the app — there is NO runtime
 * fetch from a public CDN (unpkg/jsdelivr). The asset URLs are resolved at
 * runtime from the app's own UI5 namespace via `sap.ui.require.toUrl(...)` and
 * made absolute (the sandboxed srcdoc iframe is an opaque origin, so relative
 * paths would not resolve — see `vendorUrl()`).
 *
 * Swagger UI ships as a UMD bundle: loaded directly into the UI5 page it would
 * register against UI5's AMD loader instead of the global, so we render it
 * inside an isolated <iframe>. The iframe also parses the spec as JSON *or*
 * YAML (js-yaml), covering every OpenAPI/Swagger serialisation.
 *
 * Proposal U51 enhancements:
 *  - Busy/loading overlay while the iframe loads (removed on iframe "load").
 *  - Actionable empty state (EmptyState control) when spec is blank.
 *  - Horizon-aligned CSS injected into the iframe document.
 *  - "Execute" button de-emphasised to reduce accidental destructive calls.
 */

/**
 * Resolve a vendored asset (under `webapp/ext/vendor/**`) to an ABSOLUTE,
 * same-origin URL.
 *
 * `sap.ui.require.toUrl` maps the app namespace to the served resource path,
 * but returns a path that may be relative to `document.baseURI`. The Swagger UI
 * document is injected via `<iframe sandbox="allow-scripts" srcdoc=...>`, which
 * is an OPAQUE origin with no base URL of its own — so any non-absolute `src`/
 * `href` inside it would fail to resolve. We therefore resolve the path against
 * `document.baseURI` to produce a fully-qualified absolute URL the iframe can
 * fetch from the (same) app origin.
 */
function vendorUrl(resourcePath: string): string {
  const path = sap.ui.require.toUrl(resourcePath);
  return new URL(path, document.baseURI).href;
}

const SWAGGER_JS = vendorUrl("imposter/lab/admin/ext/vendor/swagger-ui/swagger-ui-bundle.js");
const SWAGGER_CSS = vendorUrl("imposter/lab/admin/ext/vendor/swagger-ui/swagger-ui.css");
const YAML_JS = vendorUrl("imposter/lab/admin/ext/vendor/js-yaml/js-yaml.min.js");

/**
 * SAP Horizon design-token approximations injected into the iframe so that
 * the Swagger UI chrome feels less foreign inside a Fiori shell.
 *
 *  - Font: 72 → system-ui stack (closest freely-available Horizon equivalent).
 *  - Topbar: hidden (adds no value inside Fiori; spec already shown via UI5).
 *  - Accent colours: replaced with Horizon blue (#0070f2) / slate neutrals.
 *  - "Execute" button: same blue but outlined, not bright green, so it reads
 *    as a secondary action — reducing the chance of accidental live calls.
 */
const HORIZON_STYLE = `
  /* ── Horizon font stack ─────────────────────────────────────── */
  html,body{
    margin:0;padding:0;background:#fafafa;
    font-family:"72","72full",Arial,Helvetica,sans-serif;
    font-size:14px;color:#32363a;
  }

  /* ── Hide the Swagger topbar (logo + URL input bar) ─────────── */
  .swagger-ui .topbar{display:none!important}

  /* ── Full-width layout (no centred max-width) ───────────────── */
  .swagger-ui .wrapper{max-width:100%!important;padding:0 24px!important}
  .swagger-ui .information-container .info{margin:16px 0}

  /* ── Neutralise primary colour (Swagger green → Horizon blue) ── */
  .swagger-ui .btn.authorize,
  .swagger-ui .opblock-summary-method{
    background:#0070f2!important;
    border-color:#0070f2!important;
  }
  .swagger-ui .opblock.opblock-get    .opblock-summary-method{background:#0070f2!important;border-color:#0070f2!important}
  .swagger-ui .opblock.opblock-post   .opblock-summary-method{background:#256f3a!important;border-color:#256f3a!important}
  .swagger-ui .opblock.opblock-put    .opblock-summary-method{background:#e96500!important;border-color:#e96500!important}
  .swagger-ui .opblock.opblock-delete .opblock-summary-method{background:#bb0000!important;border-color:#bb0000!important}
  .swagger-ui .opblock.opblock-patch  .opblock-summary-method{background:#6a2382!important;border-color:#6a2382!important}

  /* ── De-emphasise "Execute" — outlined instead of filled green ─ */
  .swagger-ui .btn.execute{
    background:#fff!important;
    color:#0070f2!important;
    border:1px solid #0070f2!important;
    border-radius:4px!important;
  }
  .swagger-ui .btn.execute:hover{
    background:#e8f3ff!important;
  }

  /* ── Section / model borders: use Horizon separator token ──── */
  .swagger-ui .opblock,
  .swagger-ui .model-box{
    border-color:#d9d9d9!important;
    border-radius:8px!important;
  }

  /* ── Loading placeholder ─────────────────────────────────────── */
  .imp-msg{
    font-family:"72","72full",Arial,Helvetica,sans-serif;
    padding:1rem;color:#6a6d70;
  }
`;

function buildDocument(spec: string): string {
  // Serialise the spec for safe inlining inside a <script> block. JSON.stringify
  // alone does NOT neutralise a literal "</script>" inside the spec, which would
  // terminate the inline script and allow arbitrary HTML/JS to execute in the
  // (same-origin) iframe. Escaping "<" as the JS unicode escape "<" keeps
  // the value a valid JS string literal while making "</script>" impossible to
  // form. We also escape ">" and "&" defensively.
  const safeSpec = JSON.stringify(spec)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="stylesheet" href="${SWAGGER_CSS}">
  <style>${HORIZON_STYLE}</style>
</head>
<body>
  <div id="swagger-ui"><p class="imp-msg">Loading API reference…</p></div>
  <script src="${YAML_JS}"></script>
  <script src="${SWAGGER_JS}"></script>
  <script>
    (function () {
      var raw = ${safeSpec};
      var doc;
      try {
        doc = JSON.parse(raw);
      } catch (jsonErr) {
        try {
          doc = window.jsyaml.load(raw);
        } catch (yamlErr) {
          document.getElementById("swagger-ui").innerHTML =
            '<p class="imp-msg">The stored document is not valid JSON or YAML.</p>';
          return;
        }
      }
      if (!window.SwaggerUIBundle) {
        document.getElementById("swagger-ui").innerHTML =
          '<p class="imp-msg">Swagger UI could not be loaded (offline?).</p>';
        return;
      }
      window.ui = window.SwaggerUIBundle({
        spec: doc,
        dom_id: "#swagger-ui",
        deepLinking: false,
        tryItOutEnabled: true,
        presets: [window.SwaggerUIBundle.presets.apis]
      });
    })();
  </script>
</body>
</html>`;
}

/** Inline styles for the busy overlay shown while the iframe is loading. */
const OVERLAY_STYLE =
  "position:absolute;inset:0;display:flex;align-items:center;" +
  "justify-content:center;background:rgba(250,250,250,0.85);z-index:1;" +
  "font-family:\"72\",Arial,sans-serif;font-size:14px;color:#6a6d70;gap:10px";

/** Keyframe animation injected once into the host document for the spinner. */
const SPINNER_KEYFRAMES = `
@keyframes imposterSpin{to{transform:rotate(360deg)}}
`;

/** Inline styles for the spinner circle element. */
const SPINNER_STYLE =
  "width:20px;height:20px;border:2px solid #d9d9d9;" +
  "border-top-color:#0070f2;border-radius:50%;" +
  "animation:imposterSpin 0.8s linear infinite";

/** Ensure the keyframe rule is injected into the host document at most once. */
function ensureSpinnerKeyframes(): void {
  if (document.getElementById("imposterSpinnerKF")) return;
  const style = document.createElement("style");
  style.id = "imposterSpinnerKF";
  style.textContent = SPINNER_KEYFRAMES;
  document.head.appendChild(style);
}

/**
 * @namespace imposter.lab.admin.ext.control
 */
export default class ApiExplorer extends Control {
  static readonly metadata = {
    properties: {
      spec: { type: "string", defaultValue: "" },
      // Plain string (not sap.ui.core.CSSSize): CSSSize rejects viewport units
      // like "100vh", which the browser understands perfectly on the inline style.
      height: { type: "string", defaultValue: "700px" },
    },
  };

  static renderer = {
    apiVersion: 2,
    render(rm: RenderManager, control: ApiExplorer): void {
      rm.openStart("div", control);
      rm.style("width", "100%");
      rm.style("height", control.getHeight());
      rm.style("position", "relative"); // needed for overlay positioning
      rm.class("imposterApiExplorer");
      rm.openEnd();
      rm.close("div");
    },
  };

  /** Holds the EmptyState instance so we can destroy it on re-render. */
  private _emptyState?: EmptyState;

  /** Read a translated text from the app's "i18n" ResourceModel. */
  private t(key: string): string {
    const model = this.getModel("i18n") as ResourceModel | undefined;
    const bundle = model?.getResourceBundle() as ResourceBundle | undefined;
    return bundle?.getText(key) ?? key;
  }

  onAfterRendering(): void {
    const dom = this.getDomRef() as HTMLElement | null;
    if (!dom) return;

    // Tear down any previous empty-state control.
    this._emptyState?.destroy();
    this._emptyState = undefined;
    dom.innerHTML = "";

    const spec = this.getSpec();

    if (!spec) {
      // ── Empty state: use the project-level EmptyState control ──────────────
      sap.ui.require(
        ["imposter/lab/admin/ext/control/EmptyState"],
        (EmptyStateClass: typeof EmptyState) => {
          const container = this.getDomRef() as HTMLElement | null;
          if (!container) return;
          const es = new EmptyStateClass();
          es.setProperty("illustrationType", "sapIllus-NoData");
          es.setProperty("title", this.t("apiExplorerEmptyTitle"));
          es.setProperty("description", this.t("apiExplorerEmptyDescription"));
          es.placeAt(container);
          this._emptyState = es;
        },
      );
      return;
    }

    // ── Busy overlay while iframe loads ────────────────────────────────────
    ensureSpinnerKeyframes();

    const overlay = document.createElement("div");
    overlay.setAttribute("style", OVERLAY_STYLE);
    overlay.setAttribute("role", "status");
    overlay.setAttribute("aria-label", this.t("apiExplorerLoadingAria"));

    const spinner = document.createElement("span");
    spinner.setAttribute("style", SPINNER_STYLE);
    spinner.setAttribute("aria-hidden", "true");

    const label = document.createElement("span");
    label.textContent = this.t("apiExplorerLoading");

    overlay.appendChild(spinner);
    overlay.appendChild(label);
    dom.appendChild(overlay);

    // ── iframe ──────────────────────────────────────────────────────────────
    const iframe = document.createElement("iframe");
    // Sandbox the iframe: allow scripts (Swagger UI needs them) but NOT
    // allow-same-origin, so even if hostile markup were to execute inside the
    // srcdoc it is treated as an opaque origin and cannot reach the parent
    // page's DOM, cookies, or storage. allow-scripts alone is sufficient for
    // Swagger UI to render.
    iframe.sandbox.add("allow-scripts");
    iframe.style.width = "100%";
    iframe.style.height = "100%";
    iframe.style.border = "0";
    iframe.title = this.t("apiExplorerFrameTitle");
    // Hide iframe until loaded to avoid a flash of unstyled content.
    iframe.style.opacity = "0";
    iframe.style.transition = "opacity 0.2s ease";

    iframe.addEventListener("load", () => {
      overlay.remove();
      iframe.style.opacity = "1";
    });

    iframe.srcdoc = buildDocument(spec);
    dom.appendChild(iframe);
  }

  exit(): void {
    this._emptyState?.destroy();
    this._emptyState = undefined;
  }

  getSpec(): string {
    return this.getProperty("spec") as string;
  }
  getHeight(): string {
    return this.getProperty("height") as string;
  }
}
