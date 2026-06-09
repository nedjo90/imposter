import Control from "sap/ui/core/Control";
import type RenderManager from "sap/ui/core/RenderManager";

/**
 * Fiori Elements extension — a UI5 custom control (TypeScript) that renders an
 * OpenAPI/Swagger document with the official **Swagger UI** library
 * (`swagger-ui-dist` from CDN), so the detail page doubles as an API client.
 *
 * Swagger UI ships as a UMD bundle: loaded directly into the UI5 page it would
 * register against UI5's AMD loader instead of the global, so we render it
 * inside an isolated <iframe>. The iframe also parses the spec as JSON *or*
 * YAML (js-yaml), covering every OpenAPI/Swagger serialisation.
 */

const SWAGGER_JS = "https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js";
const SWAGGER_CSS = "https://unpkg.com/swagger-ui-dist@5/swagger-ui.css";
const YAML_JS = "https://unpkg.com/js-yaml@4/dist/js-yaml.min.js";

function buildDocument(spec: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="stylesheet" href="${SWAGGER_CSS}">
  <style>
    html,body{margin:0;padding:0;background:#fff}
    .imp-msg{font-family:sans-serif;padding:1rem;color:#555}
    /* use the full iframe width instead of Swagger UI's centred max-width */
    .swagger-ui .wrapper{max-width:100%!important;padding:0 24px!important}
    .swagger-ui .information-container .info{margin:16px 0}
  </style>
</head>
<body>
  <div id="swagger-ui"><p class="imp-msg">Loading API reference…</p></div>
  <script src="${YAML_JS}"></script>
  <script src="${SWAGGER_JS}"></script>
  <script>
    (function () {
      var raw = ${JSON.stringify(spec)};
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
      rm.class("imposterApiExplorer");
      rm.openEnd();
      rm.close("div");
    },
  };

  onAfterRendering(): void {
    const dom = this.getDomRef() as HTMLElement | null;
    if (!dom) return;
    dom.innerHTML = "";
    const spec = this.getSpec();
    if (!spec) {
      dom.innerHTML =
        '<p class="sapUiMediumMargin">No OpenAPI document stored for this service.</p>';
      return;
    }
    const iframe = document.createElement("iframe");
    iframe.style.width = "100%";
    iframe.style.height = "100%";
    iframe.style.border = "0";
    iframe.title = "API reference";
    iframe.srcdoc = buildDocument(spec);
    dom.appendChild(iframe);
  }

  getSpec(): string {
    return this.getProperty("spec") as string;
  }
  getHeight(): string {
    return this.getProperty("height") as string;
  }
}
