sap.ui.define([], function () {
  "use strict";

  /**
   * Handler for the Response "Corps" custom section (U22). The Monaco editor's
   * value is two-way bound to {body}, so edits write back to the draft natively;
   * this module only adds the "Format body" pretty-print action.
   *
   * @namespace imposter.lab.admin.ext.fragment
   */

  /** Find the sibling CodeEditor inside the section's VBox. */
  function findEditor(button) {
    const toolbar = button.getParent();
    const vbox = toolbar?.getParent();
    const items = vbox?.getItems() ?? [];
    return items.find(c => c.isA("imposter.lab.admin.ext.control.CodeEditor"));
  }
  function onFormat(event) {
    const button = event.getSource();
    findEditor(button)?.format();
  }
  var __exports = {
    __esModule: true
  };
  __exports.onFormat = onFormat;
  return __exports;
});
//# sourceMappingURL=ResponseBodyEditor-dbg.js.map
