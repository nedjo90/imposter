sap.ui.define(["sap/m/MessageToast", "sap/ui/core/Fragment", "sap/ui/model/json/JSONModel"], function (MessageToast, Fragment, JSONModel) {
  "use strict";

  /**
   * Handler for the merged "API" custom section: an OpenAPI source editor and the
   * Swagger view side by side in a sap.ui.layout.Splitter. The SegmentedButton
   * lets the user maximise either pane (or split 50/50); the Apply button
   * re-derives the endpoints from the edited document.
   *
   * @namespace imposter.lab.admin.ext.fragment
   */

  function findSplitter(toolbarChild) {
    const toolbar = toolbarChild.getParent();
    const vbox = toolbar?.getParent();
    const items = vbox?.getItems() ?? [];
    return items.find(c => c.isA("sap.ui.layout.Splitter"));
  }
  function onModeChange(event) {
    const seg = event.getSource();
    const key = seg.getSelectedKey();
    const splitter = findSplitter(seg);
    if (!splitter) {
      MessageToast.show(`mode ${key}: splitter not found`);
      return;
    }
    const areas = splitter.getContentAreas();
    if (areas.length < 2) return;
    const [sourceSize, swaggerSize] = key === "source" ? ["100%", "0%"] : key === "swagger" ? ["0%", "100%"] : ["55%", "45%"];
    areas[0].getLayoutData()?.setSize(sourceSize);
    areas[1].getLayoutData()?.setSize(swaggerSize);
    splitter.triggerResize?.(true);
  }

  // U40 — applySpec/applyWsdl is destructive (it replaces the endpoints
  // composition), so we confirm with the endpoint count before executing.
  let confirmDialog;
  let pending;
  function panes(anyControl) {
    // Walk up to the VBox that hosts the Splitter, then read its content areas.
    let node = anyControl;
    for (let i = 0; i < 6 && node; i += 1) {
      const items = node.getItems?.() ?? [];
      const splitter = items.find(c => c.isA("sap.ui.layout.Splitter"));
      if (splitter) {
        const areas = splitter.getContentAreas();
        return {
          editor: areas.find(c => c.isA("imposter.lab.admin.ext.control.CodeEditor")),
          explorer: areas.find(c => c.isA("imposter.lab.admin.ext.control.ApiExplorer"))
        };
      }
      node = node.getParent();
    }
    return {};
  }
  const wired = new WeakSet();
  let convertTimer;

  /** Convert the current WSDL → OpenAPI (debounced) and feed the Swagger viewer. */
  function refreshSoapPreview(context, wsdl, explorer) {
    if (convertTimer) clearTimeout(convertTimer);
    convertTimer = setTimeout(() => {
      const action = context.getModel().bindContext("/AdminService.convertWsdlToOpenApi(...)");
      action.setParameter("wsdl", wsdl);
      void action.execute().then(() => {
        const openapi = action.getBoundContext().getObject()?.value ?? "{}";
        explorer.setSpec(openapi);
      }).catch(() => explorer.setSpec(JSON.stringify({
        openapi: "3.0.0",
        info: {
          title: "Invalid WSDL",
          version: "1.0.0"
        },
        paths: {}
      })));
    }, 400);
  }

  /**
   * Protocol-aware wiring (invoked as a formatter on a hidden Text, so it runs
   * once the binding context is available). REST keeps its static {spec}/{spec}
   * bindings; SOAP rebinds the editor to {wsdl} (XML) and feeds the Swagger
   * viewer from the live WSDL→OpenAPI conversion; OData edits {edmx} (XML).
   */
  function wireProtocol(protocol) {
    if (!protocol || wired.has(this)) return "";
    const {
      editor,
      explorer
    } = panes(this);
    const context = this.getBindingContext();
    if (!editor || !context) return "";
    wired.add(this);
    const bind = (name, info) => editor.bindProperty(name, info);
    if (protocol === "soap") {
      editor.setLanguage("xml");
      bind("value", {
        path: "wsdl",
        mode: "TwoWay"
      });
      if (explorer) {
        const initial = context.getObject()?.wsdl ?? "";
        if (initial) refreshSoapPreview(context, initial, explorer);
        editor.attachEvent("change", e => {
          const p = e;
          const val = p.getParameter("value") ?? editor.getValue();
          refreshSoapPreview(context, val, explorer);
        });
      }
    } else if (protocol === "odata") {
      editor.setLanguage("xml");
      bind("value", {
        path: "edmx",
        mode: "TwoWay"
      });
      explorer?.setSpec(""); // no Swagger for EDMX
    }
    return "";
  }
  function onApplySpec(event) {
    const button = event.getSource();
    const {
      editor
    } = panes(button);
    const context = button.getBindingContext();
    if (!editor || !context) return;
    const obj = context.getObject();
    pending = {
      context,
      value: editor.getValue(),
      protocol: obj?.protocol ?? "rest"
    };
    const count = obj?.endpointCount ?? 0;
    void Fragment.load({
      name: "imposter.lab.admin.ext.fragment.ConfirmApply",
      type: "XML"
    }).then(content => {
      confirmDialog = Array.isArray(content) ? content[0] : content;
      confirmDialog.setModel(new JSONModel({
        count
      }), "impact");
      confirmDialog.open();
    });
  }
  function onConfirmApplyCancel() {
    confirmDialog?.close();
    confirmDialog?.destroy();
    confirmDialog = undefined;
    pending = undefined;
  }
  function onConfirmApplyOk() {
    confirmDialog?.close();
    confirmDialog?.destroy();
    confirmDialog = undefined;
    const job = pending;
    pending = undefined;
    if (!job) return;
    const isSoap = job.protocol === "soap";
    const action = job.context.getModel().bindContext(isSoap ? "AdminService.applyWsdl(...)" : "AdminService.applySpec(...)", job.context);
    action.setParameter(isSoap ? "wsdl" : "spec", job.value);
    void action.execute().then(() => job.context.refresh()).then(() => MessageToast.show(isSoap ? "WSDL applied — endpoints re-derived" : "OpenAPI applied — endpoints re-derived")).catch(err => MessageToast.show(`Apply failed: ${err.message}`));
  }
  var __exports = {
    __esModule: true
  };
  __exports.onModeChange = onModeChange;
  __exports.wireProtocol = wireProtocol;
  __exports.onApplySpec = onApplySpec;
  __exports.onConfirmApplyCancel = onConfirmApplyCancel;
  __exports.onConfirmApplyOk = onConfirmApplyOk;
  return __exports;
});
//# sourceMappingURL=ApiSection-dbg.js.map
