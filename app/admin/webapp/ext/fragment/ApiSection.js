sap.ui.define(["sap/m/MessageBox", "sap/m/MessageToast"], function (MessageBox, MessageToast) {
  "use strict";

  /** Read a translated text from the "i18n" ResourceModel reachable from a control. */
  function t(source, key, args) {
    const model = source.getModel("i18n");
    const bundle = model?.getResourceBundle();
    return bundle?.getText(key, args) ?? key;
  }

  /**
   * Handler for the merged "API" custom section: an OpenAPI source editor and the
   * Swagger view side by side in a sap.ui.layout.Splitter. The SegmentedButton
   * lets the user maximise either pane (or split 50/50); the Apply button
   * re-derives the endpoints from the edited document.
   *
   * Vague 3.4 — the editor/viewer are now genuinely protocol-aware through the
   * computed `editorSource`/`editorLanguage`/`previewSpec` virtuals bound directly
   * in the fragment XML; the old `wireProtocol` formatter (called via `core:require`
   * on a hidden Text, where `this` was the module → a dead no-op for SOAP/OData) is
   * gone. This module now only hosts the toolbar handlers (mode switch + Apply).
   *
   * @namespace imposter.lab.admin.ext.fragment
   */

  /**
   * Walk up from a toolbar child (the SegmentedButton / Apply button) to the VBox
   * that hosts the Splitter, then return that Splitter. Both controls sit in the
   * OverflowToolbar, two levels under the section VBox.
   */
  function findSplitter(toolbarChild) {
    const toolbar = toolbarChild.getParent();
    const vbox = toolbar?.getParent();
    const items = vbox?.getItems() ?? [];
    return items.find(c => c.isA("sap.ui.layout.Splitter"));
  }

  /** Locate the CodeEditor inside the section's Splitter, starting from a toolbar child. */
  function findEditor(toolbarChild) {
    const areas = findSplitter(toolbarChild)?.getContentAreas() ?? [];
    return areas.find(c => c.isA("sap.ui.codeeditor.CodeEditor"));
  }
  function onModeChange(event) {
    const seg = event.getSource();
    const key = seg.getSelectedKey();
    const splitter = findSplitter(seg);
    if (!splitter) {
      MessageToast.show(t(seg, "msgSplitterNotFound", [key]));
      return;
    }
    const areas = splitter.getContentAreas();
    if (areas.length < 2) return;
    const [sourceSize, swaggerSize] = key === "source" ? ["100%", "0%"] : key === "swagger" ? ["0%", "100%"] : ["55%", "45%"];
    areas[0].getLayoutData()?.setSize(sourceSize);
    areas[1].getLayoutData()?.setSize(swaggerSize);
    splitter.triggerResize?.(true);
  }

  /**
   * Apply the edited source. U40 — applySpec/applyWsdl is destructive (it replaces
   * the endpoints composition), so we confirm with the endpoint count first. The
   * confirmation uses sap.m.MessageBox.confirm (piece 03 §1.12 — no bespoke dialog).
   */
  function onApplySpec(event) {
    const button = event.getSource();
    const editor = findEditor(button);
    const context = button.getBindingContext();
    if (!editor || !context) return;
    const obj = context.getObject();
    const value = editor.getValue();
    const protocol = obj?.protocol ?? "rest";
    const count = obj?.endpointCount ?? 0;
    MessageBox.confirm(t(button, "msgApplyConfirm", [count]), {
      title: t(button, "msgApplyConfirmTitle"),
      actions: [MessageBox.Action.OK, MessageBox.Action.CANCEL],
      emphasizedAction: MessageBox.Action.CANCEL,
      onClose: action => {
        if (action === MessageBox.Action.OK) applySource(button, context, value, protocol);
      }
    });
  }

  /** Execute the applySpec/applyWsdl action and refresh the row. */
  function applySource(source, context, value, protocol) {
    const isSoap = protocol === "soap";
    const action = context.getModel().bindContext(isSoap ? "AdminService.applyWsdl(...)" : "AdminService.applySpec(...)", context);
    action.setParameter(isSoap ? "wsdl" : "spec", value);
    void action.invoke().then(() => context.refresh()).then(() => MessageToast.show(t(source, isSoap ? "msgWsdlApplied" : "msgSpecApplied"))).catch(err => MessageToast.show(t(source, "msgApplyFailed", [err.message])));
  }
  var __exports = {
    __esModule: true
  };
  __exports.onModeChange = onModeChange;
  __exports.onApplySpec = onApplySpec;
  return __exports;
});