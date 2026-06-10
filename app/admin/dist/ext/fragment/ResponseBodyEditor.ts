import type UI5Event from "sap/ui/base/Event";
import type Control from "sap/ui/core/Control";

/**
 * Handler for the Response "Corps" custom section (U22). The Monaco editor's
 * value is two-way bound to {body}, so edits write back to the draft natively;
 * this module only adds the "Format body" pretty-print action.
 *
 * @namespace imposter.lab.admin.ext.fragment
 */

interface WithItems {
  getItems(): Control[];
}
interface Formattable {
  format(): void;
}

/** Find the sibling CodeEditor inside the section's VBox. */
function findEditor(button: Control): (Control & Formattable) | undefined {
  const toolbar = button.getParent() as Control | undefined;
  const vbox = toolbar?.getParent() as unknown as WithItems | undefined;
  const items = vbox?.getItems() ?? [];
  return items.find((c) => c.isA("imposter.lab.admin.ext.control.CodeEditor")) as unknown as
    | (Control & Formattable)
    | undefined;
}

export function onFormat(event: UI5Event): void {
  const button = event.getSource() as Control;
  findEditor(button)?.format();
}
