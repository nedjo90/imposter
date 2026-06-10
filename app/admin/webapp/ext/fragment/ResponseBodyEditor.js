sap.ui.define([], function () {
  "use strict";

  /**
   * Handler for the Response "Corps" custom section (U22). The native
   * sap.ui.codeeditor.CodeEditor value is two-way bound to {body}, so edits write
   * back to the draft natively; this module only adds the "Format body"
   * pretty-print action. The native control has no format() method, so we
   * pretty-print the JSON value here and write it back (silent no-op when the
   * body isn't valid JSON).
   *
   * @namespace imposter.lab.admin.ext.fragment
   */

  /** Find the sibling CodeEditor inside the section's VBox. */
  function findEditor(button) {
    const toolbar = button.getParent();
    const vbox = toolbar?.getParent();
    const items = vbox?.getItems() ?? [];
    return items.find(c => c.isA("sap.ui.codeeditor.CodeEditor"));
  }
  function onFormat(event) {
    const button = event.getSource();
    const editor = findEditor(button);
    if (!editor) return;
    let pretty;
    try {
      pretty = JSON.stringify(JSON.parse(editor.getValue()), null, 2);
    } catch {
      return;
    }
    editor.setValue(pretty);
  }
  var __exports = {
    __esModule: true
  };
  __exports.onFormat = onFormat;
  return __exports;
});