import Control from "sap/ui/core/Control";
import type RenderManager from "sap/ui/core/RenderManager";

/**
 * A visual editor for an Imposter `matchRule` JSON object.
 *
 * Users compose path/query/header/body matchers as table-style rows
 * (kind select + key input + value input + remove button) instead of
 * hand-writing JSON. An "Add matcher" button appends a new row. On every
 * edit the control rebuilds the JSON and fires a `change` event — making
 * it suitable for two-way binding with `{ path: 'matchRule' }`.
 *
 * Lazy loading (sap.ui.require) is used so that the sap.m library is not
 * pulled in at module-parse time. If sap.m is unavailable the control
 * degrades gracefully to a plain <textarea>.
 */

// ---------------------------------------------------------------------------
// Minimal typings for the lazily-required sap.m constructors
// ---------------------------------------------------------------------------

/** A UI5 ManagedObject / Control instance (duck-typed subset). */
interface IUI5Object {
  destroy(): void;
  placeAt(idOrElement: string | HTMLElement): IUI5Object;
}

/** Subset of sap.m.VBox we call. */
interface IVBox extends IUI5Object {
  addItem(item: IUI5Object): IVBox;
  destroyItems(): IVBox;
  getDomRef(): HTMLElement | null;
}

/** Subset of sap.m.HBox. */
interface IHBox extends IUI5Object {
  addItem(item: IUI5Object): IHBox;
}

/** Subset of sap.m.Select. */
interface ISelect extends IUI5Object {
  addItem(item: IUI5Object): ISelect;
  getSelectedKey(): string;
  setSelectedKey(key: string): ISelect;
  attachChange(fn: () => void): ISelect;
}

/** Subset of sap.ui.core.Item. */
interface ICoreItem extends IUI5Object {
  // constructor(settings: { key: string; text: string }): ICoreItem
}

/** Subset of sap.m.Input. */
interface IInput extends IUI5Object {
  getValue(): string;
  setValue(v: string): IInput;
  setPlaceholder(p: string): IInput;
  attachLiveChange(fn: () => void): IInput;
}

/** Subset of sap.m.Button. */
interface IButton extends IUI5Object {
  setText(t: string): IButton;
  setIcon(i: string): IButton;
  attachPress(fn: () => void): IButton;
}

// Constructor-function shapes (what sap.ui.require gives back).
interface VBoxConstructor {
  new (settings?: { width?: string; renderType?: string }): IVBox;
}
interface HBoxConstructor {
  new (settings?: { alignItems?: string; width?: string }): IHBox;
}
interface SelectConstructor {
  new (settings?: { width?: string; selectedKey?: string }): ISelect;
}
interface CoreItemConstructor {
  new (settings: { key: string; text: string }): ICoreItem;
}
interface InputConstructor {
  new (settings?: { width?: string; placeholder?: string }): IInput;
}
interface ButtonConstructor {
  new (settings?: { icon?: string; tooltip?: string; type?: string }): IButton;
}

// ---------------------------------------------------------------------------
// Internal row model
// ---------------------------------------------------------------------------

/** A matcher kind key as used in the editor rows. */
type MatcherKind = "queryParam" | "header" | "path" | "jsonPathBody";

interface MatcherRow {
  kind: MatcherKind;
  /** key name (query param name, header name, jsonPath expression, or "" for path). */
  key: string;
  /** The string value to match. */
  value: string;
}

// matchRule JSON shape produced / consumed by this control.
interface MatchRuleJson {
  queryParams?: Record<string, string>;
  requestHeaders?: Record<string, string>;
  path?: string;
  requestBody?: { jsonPath: string; value: string };
}

// ---------------------------------------------------------------------------
// Loaded modules cache
// ---------------------------------------------------------------------------
interface LoadedModules {
  VBox: VBoxConstructor;
  HBox: HBoxConstructor;
  Select: SelectConstructor;
  Item: CoreItemConstructor;
  Input: InputConstructor;
  Button: ButtonConstructor;
}

let modulesLoader: Promise<LoadedModules | null> | undefined;

function loadModules(): Promise<LoadedModules | null> {
  if (modulesLoader) return modulesLoader;
  modulesLoader = new Promise<LoadedModules | null>((resolve) => {
    sap.ui.require(
      [
        "sap/m/VBox",
        "sap/m/HBox",
        "sap/m/Select",
        "sap/ui/core/Item",
        "sap/m/Input",
        "sap/m/Button",
      ],
      (
        VBox: VBoxConstructor,
        HBox: HBoxConstructor,
        Select: SelectConstructor,
        Item: CoreItemConstructor,
        Input: InputConstructor,
        Button: ButtonConstructor
      ) => {
        resolve({ VBox, HBox, Select, Item, Input, Button });
      },
      () => resolve(null)
    );
  });
  return modulesLoader;
}

// ---------------------------------------------------------------------------
// JSON ↔ rows helpers
// ---------------------------------------------------------------------------

function parseRows(json: string): MatcherRow[] {
  if (!json) return [];
  let rule: MatchRuleJson;
  try {
    rule = JSON.parse(json) as MatchRuleJson;
  } catch {
    return [];
  }
  const rows: MatcherRow[] = [];
  if (rule.queryParams) {
    for (const [k, v] of Object.entries(rule.queryParams)) {
      rows.push({ kind: "queryParam", key: k, value: v });
    }
  }
  if (rule.requestHeaders) {
    for (const [k, v] of Object.entries(rule.requestHeaders)) {
      rows.push({ kind: "header", key: k, value: v });
    }
  }
  if (rule.path !== undefined) {
    rows.push({ kind: "path", key: "", value: rule.path });
  }
  if (rule.requestBody) {
    rows.push({
      kind: "jsonPathBody",
      key: rule.requestBody.jsonPath,
      value: rule.requestBody.value,
    });
  }
  return rows;
}

function rowsToJson(rows: MatcherRow[]): string {
  const rule: MatchRuleJson = {};
  for (const r of rows) {
    if (r.kind === "queryParam") {
      rule.queryParams = rule.queryParams ?? {};
      rule.queryParams[r.key] = r.value;
    } else if (r.kind === "header") {
      rule.requestHeaders = rule.requestHeaders ?? {};
      rule.requestHeaders[r.key] = r.value;
    } else if (r.kind === "path") {
      rule.path = r.value;
    } else if (r.kind === "jsonPathBody") {
      rule.requestBody = { jsonPath: r.key, value: r.value };
    }
  }
  return JSON.stringify(rule);
}

// ---------------------------------------------------------------------------
// Matcher kind display labels
// ---------------------------------------------------------------------------

const KIND_LABELS: Record<MatcherKind, string> = {
  queryParam: "Query param",
  header: "Header",
  path: "Path",
  jsonPathBody: "Body (jsonPath)",
};
const ALL_KINDS: MatcherKind[] = ["queryParam", "header", "path", "jsonPathBody"];

// ---------------------------------------------------------------------------
// Control
// ---------------------------------------------------------------------------

/**
 * @namespace imposter.lab.admin.ext.control
 */
export default class RuleBuilder extends Control {
  static readonly metadata = {
    properties: {
      /** The matchRule JSON string; two-way-capable (setProperty with suppress-rerender). */
      value: { type: "string", defaultValue: "" },
    },
    events: {
      /** Fires after every edit with the new `value` (the rebuilt JSON). */
      change: { parameters: { value: { type: "string" } } },
    },
  };

  static renderer = {
    apiVersion: 2,
    render(rm: RenderManager, control: RuleBuilder): void {
      rm.openStart("div", control);
      rm.class("imposterRuleBuilder");
      rm.style("width", "100%");
      rm.openEnd();
      rm.close("div");
    },
  };

  // Internal mutable row state (not exposed as ManagedObject aggregation to
  // keep the control self-contained without XML aggregation boilerplate).
  private rows: MatcherRow[] = [];

  // The VBox that owns all row HBoxes; kept to destroy on exit / re-render.
  private vbox?: IVBox;
  // Plain textarea fallback (when sap.m unavailable).
  private fallback?: HTMLTextAreaElement;

  onAfterRendering(): void {
    const dom = this.getDomRef() as HTMLElement | null;
    if (!dom) return;

    // Sync internal row model from the current property value.
    this.rows = parseRows(this.getValue());

    void loadModules().then((mods) => {
      const container = this.getDomRef() as HTMLElement | null;
      if (!container) return;
      container.innerHTML = "";
      if (mods) {
        this.mountUI(mods, container);
      } else {
        this.mountFallback(container);
      }
    });
  }

  private mountUI(mods: LoadedModules, container: HTMLElement): void {
    this.vbox?.destroy();

    const vbox = new mods.VBox({ width: "100%" });

    // Render existing rows.
    for (let i = 0; i < this.rows.length; i++) {
      vbox.addItem(this.buildRowHBox(mods, i));
    }

    // "Add matcher" button.
    const addBtn = new mods.Button({
      icon: "sap-icon://add",
      type: "Transparent",
    });
    addBtn.setText("Add matcher");
    addBtn.attachPress(() => {
      this.rows.push({ kind: "queryParam", key: "", value: "" });
      this.notifyChange();
      this.invalidate();
    });
    vbox.addItem(addBtn as unknown as IUI5Object);

    vbox.placeAt(container);
    this.vbox = vbox;
  }

  private buildRowHBox(mods: LoadedModules, idx: number): IHBox {
    const row = this.rows[idx];
    const hbox = new mods.HBox({ alignItems: "Center" });

    // Kind selector
    const sel = new mods.Select({ width: "10rem", selectedKey: row.kind });
    for (const k of ALL_KINDS) {
      sel.addItem(new mods.Item({ key: k, text: KIND_LABELS[k] }));
    }
    sel.attachChange(() => {
      const selected = sel.getSelectedKey() as MatcherKind;
      this.rows[idx] = { ...this.rows[idx], kind: selected };
      this.notifyChange();
    });
    hbox.addItem(sel as unknown as IUI5Object);

    // Key input (hidden for "path" kind, but we keep it in DOM for simplicity)
    const keyInput = new mods.Input({ width: "10rem" });
    keyInput.setPlaceholder(row.kind === "jsonPathBody" ? "$.field" : "name");
    keyInput.setValue(row.key);
    keyInput.attachLiveChange(() => {
      this.rows[idx] = { ...this.rows[idx], key: keyInput.getValue() };
      this.notifyChange();
    });
    hbox.addItem(keyInput as unknown as IUI5Object);

    // Value input
    const valInput = new mods.Input({ width: "12rem" });
    valInput.setPlaceholder("value");
    valInput.setValue(row.value);
    valInput.attachLiveChange(() => {
      this.rows[idx] = { ...this.rows[idx], value: valInput.getValue() };
      this.notifyChange();
    });
    hbox.addItem(valInput as unknown as IUI5Object);

    // Remove button
    const removeBtn = new mods.Button({
      icon: "sap-icon://decline",
      type: "Transparent",
    });
    removeBtn.attachPress(() => {
      this.rows.splice(idx, 1);
      this.notifyChange();
      this.invalidate();
    });
    hbox.addItem(removeBtn as unknown as IUI5Object);

    return hbox;
  }

  /** Rebuild JSON from current rows, update property (no-rerender), and fire `change`. */
  private notifyChange(): void {
    const json = rowsToJson(this.rows);
    this.setProperty("value", json, true);
    this.fireEvent("change", { value: json });
  }

  private mountFallback(container: HTMLElement): void {
    const textarea = document.createElement("textarea");
    textarea.value = this.getValue();
    textarea.style.width = "100%";
    textarea.style.minHeight = "6rem";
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
    this.vbox?.destroy();
    this.vbox = undefined;
    this.fallback = undefined;
  }

  // Typed accessor (the UI5 runtime generates it, but the TS compiler needs it).
  getValue(): string {
    return this.getProperty("value") as string;
  }
}
