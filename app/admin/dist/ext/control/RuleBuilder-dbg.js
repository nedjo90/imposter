sap.ui.define(["sap/ui/core/Control"], function (Control) {
  "use strict";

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

  /** Subset of sap.m.VBox we call. */

  /** Subset of sap.m.HBox. */

  /** Subset of sap.m.Select. */

  /** Subset of sap.ui.core.Item. */

  /** Subset of sap.m.Input. */

  /** Subset of sap.m.Button. */

  // Constructor-function shapes (what sap.ui.require gives back).

  // ---------------------------------------------------------------------------
  // Internal row model
  // ---------------------------------------------------------------------------

  /** A matcher kind key as used in the editor rows. */

  // matchRule JSON shape produced / consumed by this control.

  // ---------------------------------------------------------------------------
  // Loaded modules cache
  // ---------------------------------------------------------------------------

  let modulesLoader;
  function loadModules() {
    if (modulesLoader) return modulesLoader;
    modulesLoader = new Promise(resolve => {
      sap.ui.require(["sap/m/VBox", "sap/m/HBox", "sap/m/Select", "sap/ui/core/Item", "sap/m/Input", "sap/m/Button"], (VBox, HBox, Select, Item, Input, Button) => {
        resolve({
          VBox,
          HBox,
          Select,
          Item,
          Input,
          Button
        });
      }, () => resolve(null));
    });
    return modulesLoader;
  }

  // ---------------------------------------------------------------------------
  // JSON ↔ rows helpers
  // ---------------------------------------------------------------------------

  function parseRows(json) {
    if (!json) return [];
    let rule;
    try {
      rule = JSON.parse(json);
    } catch {
      return [];
    }
    const rows = [];
    if (rule.queryParams) {
      for (const [k, v] of Object.entries(rule.queryParams)) {
        rows.push({
          kind: "queryParam",
          key: k,
          value: v
        });
      }
    }
    if (rule.requestHeaders) {
      for (const [k, v] of Object.entries(rule.requestHeaders)) {
        rows.push({
          kind: "header",
          key: k,
          value: v
        });
      }
    }
    if (rule.path !== undefined) {
      rows.push({
        kind: "path",
        key: "",
        value: rule.path
      });
    }
    if (rule.requestBody) {
      rows.push({
        kind: "jsonPathBody",
        key: rule.requestBody.jsonPath,
        value: rule.requestBody.value
      });
    }
    return rows;
  }
  function rowsToJson(rows) {
    const rule = {};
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
        rule.requestBody = {
          jsonPath: r.key,
          value: r.value
        };
      }
    }
    return JSON.stringify(rule);
  }

  // ---------------------------------------------------------------------------
  // Matcher kind display labels
  // ---------------------------------------------------------------------------

  const KIND_LABELS = {
    queryParam: "Query param",
    header: "Header",
    path: "Path",
    jsonPathBody: "Body (jsonPath)"
  };
  const ALL_KINDS = ["queryParam", "header", "path", "jsonPathBody"];

  // ---------------------------------------------------------------------------
  // Control
  // ---------------------------------------------------------------------------

  /**
   * @namespace imposter.lab.admin.ext.control
   */
  const RuleBuilder = Control.extend("imposter.lab.admin.ext.control.RuleBuilder", {
    constructor: function constructor() {
      Control.prototype.constructor.apply(this, arguments);
      // Internal mutable row state (not exposed as ManagedObject aggregation to
      // keep the control self-contained without XML aggregation boilerplate).
      this.rows = [];
    },
    renderer: {
      apiVersion: 2,
      render(rm, control) {
        rm.openStart("div", control);
        rm.class("imposterRuleBuilder");
        rm.style("width", "100%");
        rm.openEnd();
        rm.close("div");
      }
    },
    metadata: {
      properties: {
        /** The matchRule JSON string; two-way-capable (setProperty with suppress-rerender). */
        value: {
          type: "string",
          defaultValue: ""
        }
      },
      events: {
        /** Fires after every edit with the new `value` (the rebuilt JSON). */
        change: {
          parameters: {
            value: {
              type: "string"
            }
          }
        }
      }
    },
    onAfterRendering: function _onAfterRendering() {
      const dom = this.getDomRef();
      if (!dom) return;

      // Sync internal row model from the current property value.
      this.rows = parseRows(this.getValue());
      void loadModules().then(mods => {
        const container = this.getDomRef();
        if (!container) return;
        container.innerHTML = "";
        if (mods) {
          this.mountUI(mods, container);
        } else {
          this.mountFallback(container);
        }
      });
    },
    mountUI: function _mountUI(mods, container) {
      this.vbox?.destroy();
      const vbox = new mods.VBox({
        width: "100%"
      });

      // Render existing rows.
      for (let i = 0; i < this.rows.length; i++) {
        vbox.addItem(this.buildRowHBox(mods, i));
      }

      // "Add matcher" button.
      const addBtn = new mods.Button({
        icon: "sap-icon://add",
        type: "Transparent"
      });
      addBtn.setText("Add matcher");
      addBtn.attachPress(() => {
        this.rows.push({
          kind: "queryParam",
          key: "",
          value: ""
        });
        this.notifyChange();
        this.invalidate();
      });
      vbox.addItem(addBtn);
      vbox.placeAt(container);
      this.vbox = vbox;
    },
    buildRowHBox: function _buildRowHBox(mods, idx) {
      const row = this.rows[idx];
      const hbox = new mods.HBox({
        alignItems: "Center"
      });

      // Kind selector
      const sel = new mods.Select({
        width: "10rem",
        selectedKey: row.kind
      });
      for (const k of ALL_KINDS) {
        sel.addItem(new mods.Item({
          key: k,
          text: KIND_LABELS[k]
        }));
      }
      sel.attachChange(() => {
        const selected = sel.getSelectedKey();
        this.rows[idx] = {
          ...this.rows[idx],
          kind: selected
        };
        this.notifyChange();
      });
      hbox.addItem(sel);

      // Key input (hidden for "path" kind, but we keep it in DOM for simplicity)
      const keyInput = new mods.Input({
        width: "10rem"
      });
      keyInput.setPlaceholder(row.kind === "jsonPathBody" ? "$.field" : "name");
      keyInput.setValue(row.key);
      keyInput.attachLiveChange(() => {
        this.rows[idx] = {
          ...this.rows[idx],
          key: keyInput.getValue()
        };
        this.notifyChange();
      });
      hbox.addItem(keyInput);

      // Value input
      const valInput = new mods.Input({
        width: "12rem"
      });
      valInput.setPlaceholder("value");
      valInput.setValue(row.value);
      valInput.attachLiveChange(() => {
        this.rows[idx] = {
          ...this.rows[idx],
          value: valInput.getValue()
        };
        this.notifyChange();
      });
      hbox.addItem(valInput);

      // Remove button
      const removeBtn = new mods.Button({
        icon: "sap-icon://decline",
        type: "Transparent"
      });
      removeBtn.attachPress(() => {
        this.rows.splice(idx, 1);
        this.notifyChange();
        this.invalidate();
      });
      hbox.addItem(removeBtn);
      return hbox;
    },
    /** Rebuild JSON from current rows, update property (no-rerender), and fire `change`. */notifyChange: function _notifyChange() {
      const json = rowsToJson(this.rows);
      this.setProperty("value", json, true);
      this.fireEvent("change", {
        value: json
      });
    },
    mountFallback: function _mountFallback(container) {
      const textarea = document.createElement("textarea");
      textarea.value = this.getValue();
      textarea.style.width = "100%";
      textarea.style.minHeight = "6rem";
      textarea.style.boxSizing = "border-box";
      textarea.style.fontFamily = "monospace";
      textarea.addEventListener("input", () => {
        this.setProperty("value", textarea.value, true);
        this.fireEvent("change", {
          value: textarea.value
        });
      });
      container.appendChild(textarea);
      this.fallback = textarea;
    },
    exit: function _exit() {
      this.vbox?.destroy();
      this.vbox = undefined;
      this.fallback = undefined;
    },
    // Typed accessor (the UI5 runtime generates it, but the TS compiler needs it).
    getValue: function _getValue() {
      return this.getProperty("value");
    }
  });
  return RuleBuilder;
});
//# sourceMappingURL=RuleBuilder-dbg.js.map
