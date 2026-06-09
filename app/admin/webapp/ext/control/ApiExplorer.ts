import Control from "sap/ui/core/Control";
import type RenderManager from "sap/ui/core/RenderManager";

/**
 * Fiori Elements extension — a UI5 custom control (TypeScript) that renders an
 * OpenAPI/Swagger document as an interactive API reference using the
 * **Stoplight Elements** web component (a non-React-toolchain web component
 * loaded from CDN — doctrine §3.5). Lets the detail page double as an API client.
 *
 * Degrades gracefully (message) when there is no spec or the CDN is unreachable.
 */

const ELEMENTS_JS = "https://unpkg.com/@stoplight/elements@8.1.0/web-components.min.js";
const ELEMENTS_CSS = "https://unpkg.com/@stoplight/elements@8.1.0/styles.min.css";

let loader: Promise<boolean> | undefined;

function ensureElements(): Promise<boolean> {
  if (loader) return loader;
  loader = new Promise<boolean>((resolve) => {
    if (!document.querySelector("link[data-imposter-elements]")) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = ELEMENTS_CSS;
      link.setAttribute("data-imposter-elements", "1");
      document.head.appendChild(link);
    }
    if (customElements.get("elements-api")) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = ELEMENTS_JS;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
  return loader;
}

/**
 * @namespace imposter.lab.admin.ext.control
 */
export default class ApiExplorer extends Control {
  static readonly metadata = {
    properties: {
      spec: { type: "string", defaultValue: "" },
      height: { type: "sap.ui.core.CSSSize", defaultValue: "640px" },
    },
  };

  static renderer = {
    apiVersion: 2,
    render(rm: RenderManager, control: ApiExplorer): void {
      rm.openStart("div", control);
      rm.style("width", "100%");
      rm.style("height", control.getHeight());
      rm.style("overflow", "auto");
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
    void ensureElements().then((ok) => {
      const el = this.getDomRef() as HTMLElement | null;
      if (!el) return;
      el.innerHTML = "";
      if (!ok) {
        el.innerHTML = '<p class="sapUiMediumMargin">The API reference could not be loaded (offline?).</p>';
        return;
      }
      const api = document.createElement("elements-api");
      api.setAttribute("apiDescriptionDocument", spec);
      api.setAttribute("router", "hash");
      api.setAttribute("layout", "stacked");
      (api as HTMLElement).style.display = "block";
      el.appendChild(api);
    });
  }

  getSpec(): string {
    return this.getProperty("spec") as string;
  }
  getHeight(): string {
    return this.getProperty("height") as string;
  }
}
