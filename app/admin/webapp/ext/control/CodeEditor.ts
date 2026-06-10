import Control from "sap/ui/core/Control";
import type RenderManager from "sap/ui/core/RenderManager";
import Theming from "sap/ui/core/Theming";

/**
 * Fiori Elements extension — a self-contained UI5 custom control (TypeScript)
 * that wraps the Monaco editor core (loaded from CDN, a non-React library).
 *
 * Doctrine (§3.5): rich editors are NOT a parallel React stack; each one is a
 * single isolated UI5 control. If Monaco cannot be loaded (offline/CSP), the
 * control degrades gracefully to a native <textarea> so the section always works.
 */

// Minimal typings for the slice of the Monaco API we use (avoids `any`).
interface IMonacoPosition {
  lineNumber: number;
  column: number;
}
interface IMonacoCursorPositionChangedEvent {
  position: IMonacoPosition;
}
interface IDisposable {
  dispose(): void;
}
interface IMonacoEditorInstance {
  getValue(): string;
  setValue(value: string): void;
  getModel(): unknown;
  onDidChangeModelContent(listener: () => void): IDisposable;
  onDidChangeCursorPosition(listener: (e: IMonacoCursorPositionChangedEvent) => void): IDisposable;
  addCommand(keybinding: number, handler: () => void): void;
  updateOptions(options: Record<string, unknown>): void;
  layout(): void;
  dispose(): void;
}
interface IMonacoKeyCode {
  KeyS: number;
  KeyF: number;
}
interface IMonacoKeyMod {
  CtrlCmd: number;
  Shift: number;
}
interface IMonaco {
  editor: {
    create(container: HTMLElement, options: Record<string, unknown>): IMonacoEditorInstance;
    setModelLanguage(model: unknown, language: string): void;
    setTheme(themeName: string): void;
  };
  KeyCode: IMonacoKeyCode;
  KeyMod: IMonacoKeyMod;
}
interface IAmdRequire {
  (modules: string[], onLoad: () => void): void;
  config(options: { paths: Record<string, string> }): void;
}

// TODO(Vague 3.2): replaced by native sap.ui.codeeditor.CodeEditor — Monaco CDN removed then.
// Until then the version is PINNED (no semver range) so the runtime fetch is reproducible.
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

/** Map a UI5 theme name to a Monaco theme identifier. */
function resolveMonacoTheme(ui5Theme: string): string {
  const t = ui5Theme.toLowerCase();
  if (t.includes("dark") || t.includes("hcb") || t.includes("hc_b")) return "vs-dark";
  return "vs";
}

/** Detect the current UI5 theme and return the appropriate Monaco theme name. */
function detectMonacoTheme(): string {
  try {
    return resolveMonacoTheme(Theming.getTheme());
  } catch {
    // Fallback: read from the HTML element class
    const cls = document.documentElement.className;
    if (/dark|hcb|hc_b/i.test(cls)) return "vs-dark";
    return "vs";
  }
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
      // U45: "auto" | a Monaco theme name ("vs" | "vs-dark" | "hc-black" …)
      theme: { type: "string", defaultValue: "auto" },
    },
    events: {
      change: { parameters: { value: { type: "string" } } },
      // U47: fired when the user presses Ctrl+S inside the editor
      save: {},
    },
  };

  static renderer = {
    apiVersion: 2,
    render(rm: RenderManager, control: CodeEditor): void {
      // The OUTER div must carry the height (e.g. "100%" of the Splitter area),
      // otherwise the inner editor-area's height:100% resolves against an
      // auto-height parent → collapses to 0 and Monaco renders invisible (only the
      // status bar shows). Flex column lets the editor fill the space above it.
      rm.openStart("div", control);
      rm.style("width", "100%");
      rm.style("height", control.getHeight());
      rm.style("display", "flex");
      rm.style("flex-direction", "column");
      rm.class("imposterCodeEditor");
      rm.openEnd();

      // Editor area — flexes to fill the height left above the status bar.
      rm.openStart("div");
      rm.attr("data-role", "editor-area");
      rm.style("width", "100%");
      rm.style("flex", "1 1 auto");
      rm.style("min-height", "0"); // allow the flex child to shrink → real box for Monaco
      rm.style("position", "relative");
      rm.openEnd();
      rm.close("div");

      // U47: status bar
      rm.openStart("div");
      rm.attr("data-role", "status-bar");
      rm.style("display", "flex");
      rm.style("align-items", "center");
      rm.style("gap", "12px");
      rm.style("padding", "2px 8px");
      rm.style("font-size", "11px");
      rm.style("color", "var(--sapContent_LabelColor, #6a6d70)");
      rm.style("background", "var(--sapObjectHeader_Background, #f7f7f7)");
      rm.style("border-top", "1px solid var(--sapTile_SeparatorColor, #e5e5e5)");
      rm.style("user-select", "none");
      rm.openEnd();
      rm.close("div");

      rm.close("div");
    },
  };

  private editor?: IMonacoEditorInstance;
  private fallback?: HTMLTextAreaElement;
  private monaco?: IMonaco;

  // U47: status bar state
  private statusBar?: HTMLElement;
  private statusLn = 1;
  private statusCol = 1;
  private statusDirty = false;

  private getEditorArea(): HTMLElement | null {
    const dom = this.getDomRef();
    if (!dom) return null;
    return dom.querySelector<HTMLElement>("[data-role='editor-area']");
  }

  private getStatusBarEl(): HTMLElement | null {
    const dom = this.getDomRef();
    if (!dom) return null;
    return dom.querySelector<HTMLElement>("[data-role='status-bar']");
  }

  onAfterRendering(): void {
    const dom = this.getDomRef();
    if (!dom) return;

    this.statusBar = this.getStatusBarEl() ?? undefined;
    this.updateStatusBar();

    const editorArea = this.getEditorArea();
    if (!editorArea) return;

    void loadMonaco().then((monaco) => {
      const stillEditorArea = this.getEditorArea();
      if (!stillEditorArea) return;
      if (monaco) {
        this.mountMonaco(monaco, stillEditorArea);
      } else {
        this.mountFallback(stillEditorArea);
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

  /** Resolve the effective Monaco theme (honoring "auto"). */
  private effectiveMonacoTheme(): string {
    const t = this.getTheme();
    return t === "auto" ? detectMonacoTheme() : t;
  }

  private mountMonaco(monaco: IMonaco, container: HTMLElement): void {
    this.editor?.dispose();
    this.monaco = monaco;
    const { value, language } = this.prepared();

    // U45: apply resolved theme globally before creating the editor
    monaco.editor.setTheme(this.effectiveMonacoTheme());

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
      this.statusDirty = true;
      this.updateStatusBar();
      this.fireEvent("change", { value: next });
    });

    // U47: cursor position tracking
    this.editor.onDidChangeCursorPosition((e: IMonacoCursorPositionChangedEvent) => {
      this.statusLn = e.position.lineNumber;
      this.statusCol = e.position.column;
      this.updateStatusBar();
    });

    // U47: Ctrl+S → fire save event; Ctrl+Shift+F → format()
    this.editor.addCommand(
      monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS,
      () => { this.fireEvent("save", {}); }
    );
    this.editor.addCommand(
      monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyF,
      () => { this.format(); }
    );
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
      this.statusDirty = true;
      this.updateStatusBar();
      this.fireEvent("change", { value: textarea.value });
    });
    container.appendChild(textarea);
    this.fallback = textarea;
  }

  /** Update the status bar text to reflect current state. */
  private updateStatusBar(): void {
    const bar = this.statusBar ?? this.getStatusBarEl();
    if (!bar) return;
    const lang = this.getLanguage();
    const dirty = this.statusDirty ? "Modified" : "Saved";
    bar.textContent = `Ln ${this.statusLn}, Col ${this.statusCol} · ${lang} · ${dirty}`;
  }

  exit(): void {
    this.editor?.dispose();
    this.editor = undefined;
    this.fallback = undefined;
    this.monaco = undefined;
    this.statusBar = undefined;
  }

  /**
   * React to value changes from the data binding. The Object Page resolves the
   * `{spec}` (or `{wsdl}`/`{edmx}`) binding ASYNCHRONOUSLY — often AFTER the editor
   * has mounted — so without this the editor stays stuck on its mount-time value
   * (empty). Push the new value straight into the live Monaco/textarea instead of
   * relying on a re-render (which would wipe + re-create the editor). Suppress
   * invalidation; we update imperatively here.
   */
  setValue(value: string): this {
    const prev = this.getProperty("value") as string;
    this.setProperty("value", value, true);
    if (prev === value) return this;
    const prepared = this.prepared().value;
    if (this.editor) {
      if (this.editor.getValue() !== prepared) this.editor.setValue(prepared);
    } else if (this.fallback) {
      if (this.fallback.value !== prepared) this.fallback.value = prepared;
    }
    this.updateStatusBar();
    return this;
  }

  /** Switch the editor's syntax highlighting live (U22: contentType → language). */
  setLanguage(language: string): this {
    this.setProperty("language", language, true);
    if (this.monaco && this.editor) {
      this.monaco.editor.setModelLanguage(this.editor.getModel(), language);
    }
    this.updateStatusBar();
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

  // ── U45: theme ────────────────────────────────────────────────────────────

  /** Set the Monaco theme: "auto" (detect from UI5), "vs", "vs-dark", "hc-black", etc. */
  setTheme(theme: string): this {
    this.setProperty("theme", theme, true);
    if (this.monaco) {
      this.monaco.editor.setTheme(this.effectiveMonacoTheme());
    }
    return this;
  }

  getTheme(): string {
    return this.getProperty("theme") as string;
  }

  // ── U52: live editable ────────────────────────────────────────────────────

  /** Toggle read-only live; updates Monaco's options if the editor already exists. */
  setEditable(editable: boolean): this {
    this.setProperty("editable", editable, true);
    if (this.editor) {
      this.editor.updateOptions({ readOnly: !editable });
    } else if (this.fallback) {
      this.fallback.readOnly = !editable;
    }
    return this;
  }

  // ── U50: copy / download ──────────────────────────────────────────────────

  /** Copy the current editor value to the system clipboard. */
  copyToClipboard(): Promise<void> {
    return navigator.clipboard.writeText(this.getValue());
  }

  /** Trigger a browser download of the current value as a text file. */
  download(filename: string): void {
    const blob = new Blob([this.getValue()], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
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
