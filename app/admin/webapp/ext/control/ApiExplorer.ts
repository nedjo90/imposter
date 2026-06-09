import Control from "sap/ui/core/Control";
import type RenderManager from "sap/ui/core/RenderManager";

/**
 * Fiori Elements extension — a UI5 custom control (TypeScript) that renders an
 * OpenAPI/Swagger document with the official **Swagger UI** library
 * (`swagger-ui-dist`, loaded from CDN), so the detail page doubles as an API
 * client (interactive "Try it out"). Degrades gracefully when offline or when
 * there is no spec.
 */

const SWAGGER_JS = "https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui-bundle.js";
const SWAGGER_CSS = "https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui.css";
const YAML_JS = "https://unpkg.com/js-yaml@4.1.0/dist/js-yaml.min.js";

interface SwaggerUIBundleStatics {
  (options: Record<string, unknown>): void;
  presets: { apis: unknown };
}

interface BrowserGlobals {
  SwaggerUIBundle?: SwaggerUIBundleStatics;
  jsyaml?: { load: (input: string) => unknown };
}

function browser(): BrowserGlobals {
  return window as unknown as BrowserGlobals;
}

let loader: Promise<boolean> | undefined;

function loadScript(src: string): Promise<void> {
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => resolve();
    document.head.appendChild(script);
  });
}

function ensureSwagger(): Promise<boolean> {
  if (loader) return loader;
  loader = new Promise<boolean>((resolve) => {
    if (!document.querySelector("link[data-imposter-swagger]")) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = SWAGGER_CSS;
      link.setAttribute("data-imposter-swagger", "1");
      document.head.appendChild(link);
    }
    const pending: Promise<void>[] = [];
    if (!browser().SwaggerUIBundle) pending.push(loadScript(SWAGGER_JS));
    if (!browser().jsyaml) pending.push(loadScript(YAML_JS));
    void Promise.all(pending).then(() => resolve(Boolean(browser().SwaggerUIBundle)));
  });
  return loader;
}

function parseSpec(spec: string): unknown {
  try {
    return JSON.parse(spec);
  } catch {
    const yaml = browser().jsyaml;
    if (yaml) {
      try {
        return yaml.load(spec);
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * @namespace imposter.lab.admin.ext.control
 */
export default class ApiExplorer extends Control {
  static readonly metadata = {
    properties: {
      spec: { type: "string", defaultValue: "" },
      height: { type: "sap.ui.core.CSSSize", defaultValue: "700px" },
    },
  };

  static renderer = {
    apiVersion: 2,
    render(rm: RenderManager, control: ApiExplorer): void {
      rm.openStart("div", control);
      rm.style("width", "100%");
      rm.style("height", control.getHeight());
      rm.style("overflow", "auto");
      rm.style("background", "white");
      rm.class("imposterApiExplorer");
      rm.openEnd();
      rm.close("div");
    },
  };

  onAfterRendering(): void {
    const dom = this.getDomRef() as HTMLElement | null;
    if (!dom) return;
    const spec = this.getSpec();
    if (!spec) {
      dom.innerHTML = '<p class="sapUiMediumMargin">No OpenAPI document stored for this service.</p>';
      return;
    }
    void ensureSwagger().then((ok) => {
      const el = this.getDomRef() as HTMLElement | null;
      if (!el) return;
      el.innerHTML = "";
      if (!ok) {
        el.innerHTML = '<p class="sapUiMediumMargin">Swagger UI could not be loaded (offline?).</p>';
        return;
      }
      const parsed = parseSpec(spec);
      if (!parsed) {
        el.innerHTML = '<p class="sapUiMediumMargin">The stored document is not a valid OpenAPI spec.</p>';
        return;
      }
      const SwaggerUIBundle = browser().SwaggerUIBundle as SwaggerUIBundleStatics;
      SwaggerUIBundle({
        spec: parsed,
        domNode: el,
        deepLinking: false,
        tryItOutEnabled: true,
        presets: [SwaggerUIBundle.presets.apis],
      });
    });
  }

  getSpec(): string {
    return this.getProperty("spec") as string;
  }
  getHeight(): string {
    return this.getProperty("height") as string;
  }
}
