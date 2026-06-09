import Control from "sap/ui/core/Control";
import type RenderManager from "sap/ui/core/RenderManager";

/**
 * Fiori Elements extension — a self-contained UI5 custom control (TypeScript)
 * that wraps the Monaco editor core (loaded from CDN, a non-React library).
 *
 * Doctrine (§3.5): rich editors are NOT a parallel React stack; each one is a
 * single isolated UI5 control. If Monaco cannot be loaded (offline/CSP), the
 * control degrades gracefully to a native <textarea> so the section always works.
 */

// Minimal typings for the slice of the Monaco API we use (avoids `any`).
interface IMonacoEditorInstance {
  getValue(): string;
  setValue(value: string): void;
  getModel(): unknown;
  onDidChangeModelContent(listener: () => void): void;
  updateOptions(options: Record<string, unknown>): void;
  layout(): void;
  dispose(): void;
}
interface IMonaco {
  editor: {
    create(container: HTMLElement, options: Record<string, unknown>): IMonacoEditorInstance;
    setModelLanguage(model: unknown, language: string): void;
  };
}
interface IAmdRequire {
  (modules: string[], onLoad: () => void): void;
  config(options: { paths: Record<string, string> }): void;
}

const MONACO_CDN = "https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min";
let monacoLoader: Promise<IMonaco | null> | undefined;

/** Load the Monaco AMD bundle once, isolating it from UI5's own loader. */
function loadMonaco(): Promise<IMonaco | null> {
  if (monacoLoader) return monacoLoader;
  monacoLoader = new Promise<IMonaco | null>((resolve) => {
    const win = window as unknown as { monaco?: IMonaco; require?: IAmdRequire };
    if (win.monaco) {
      resolve(win.monaco);
      return;
    }
    const script = document.createElement("script");
    script.src = `${MONACO_CDN}/vs/loader.js`;
    script.onload = () => {
      const amdRequire = win.require;
      if (!amdRequire) {
        resolve(null);
        return;
      }
      amdRequire.config({ paths: { vs: `${MONACO_CDN}/vs` } });
      amdRequire(["vs/editor/editor.main"], () => {
        resolve(win.monaco ?? null);
      });
    };
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });
  return monacoLoader;
}

/**
 * @namespace imposter.lab.admin.ext.control
 */
export default class CodeEditor extends Control {
  static readonly metadata = {
    properties: {
      value: { type: "string", defaultValue: "" },
      language: { type: "string", defaultValue: "json" },
      // Plain string (not sap.ui.core.CSSSize): CSSSize rejects viewport units
      // like "100vh", which the browser understands perfectly on the inline style.
      height: { type: "string", defaultValue: "320px" },
      editable: { type: "boolean", defaultValue: true },
    },
    events: {
      change: { parameters: { value: { type: "string" } } },
    },
  };

  static renderer = {
    apiVersion: 2,
    render(rm: RenderManager, control: CodeEditor): void {
      rm.openStart("div", control);
      rm.style("width", "100%");
      rm.style("height", control.getHeight());
      rm.class("imposterCodeEditor");
      rm.openEnd();
      rm.close("div");
    },
  };

  private editor?: IMonacoEditorInstance;
  private fallback?: HTMLTextAreaElement;
  private monaco?: IMonaco;

  onAfterRendering(): void {
    const dom = this.getDomRef();
    if (!dom) return;

    void loadMonaco().then((monaco) => {
      const stillThere = this.getDomRef() as HTMLElement | null;
      if (!stillThere) return;
      if (monaco) {
        this.mountMonaco(monaco, stillThere);
      } else {
        this.mountFallback(stillThere);
      }
    });
  }

  /**
   * Prepare the value for display: pretty-print JSON (the spec is stored
   * minified), and pick the matching syntax for the editor. Other formats
   * (YAML, …) are shown as-is. Editing/parsing downstream is unaffected.
   */
  private prepared(): { value: string; language: string } {
    const raw = this.getValue();
    try {
      return { value: JSON.stringify(JSON.parse(raw), null, 2), language: "json" };
    } catch {
      return { value: raw, language: this.getLanguage() === "json" ? "yaml" : this.getLanguage() };
    }
  }

  private mountMonaco(monaco: IMonaco, container: HTMLElement): void {
    this.editor?.dispose();
    this.monaco = monaco;
    const { value, language } = this.prepared();
    this.editor = monaco.editor.create(container, {
      value,
      language,
      readOnly: !this.getEditable(),
      automaticLayout: true,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      fontSize: 13,
    });
    this.editor.onDidChangeModelContent(() => {
      const next = this.editor?.getValue() ?? "";
      this.setProperty("value", next, true);
      this.fireEvent("change", { value: next });
    });
  }

  private mountFallback(container: HTMLElement): void {
    const textarea = document.createElement("textarea");
    textarea.value = this.prepared().value;
    textarea.readOnly = !this.getEditable();
    textarea.style.width = "100%";
    textarea.style.height = "100%";
    textarea.style.boxSizing = "border-box";
    textarea.style.fontFamily = "monospace";
    textarea.addEventListener("input", () => {
      this.setProperty("value", textarea.value, true);
      this.fireEvent("change", { value: textarea.value });
    });
    container.appendChild(textarea);
    this.fallback = textarea;
  }

  exit(): void {
    this.editor?.dispose();
    this.editor = undefined;
    this.fallback = undefined;
    this.monaco = undefined;
  }

  /** Switch the editor's syntax highlighting live (U22: contentType → language). */
  setLanguage(language: string): this {
    this.setProperty("language", language, true);
    if (this.monaco && this.editor) {
      this.monaco.editor.setModelLanguage(this.editor.getModel(), language);
    }
    return this;
  }

  /** Pretty-print a JSON body in place; silent no-op when the body isn't JSON. */
  format(): void {
    let pretty: string;
    try {
      pretty = JSON.stringify(JSON.parse(this.getValue()), null, 2);
    } catch {
      return;
    }
    this.setProperty("value", pretty, true);
    if (this.editor) this.editor.setValue(pretty);
    else if (this.fallback) this.fallback.value = pretty;
    this.fireEvent("change", { value: pretty });
  }

  // Typed accessors generated by UI5 at runtime; declared for the compiler.
  getValue(): string {
    return this.getProperty("value") as string;
  }
  getLanguage(): string {
    return this.getProperty("language") as string;
  }
  getHeight(): string {
    return this.getProperty("height") as string;
  }
  getEditable(): boolean {
    return this.getProperty("editable") as boolean;
  }
}
