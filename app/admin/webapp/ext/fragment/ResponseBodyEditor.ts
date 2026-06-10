import type UI5Event from "sap/ui/base/Event";
import type Control from "sap/ui/core/Control";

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

interface WithItems {
  getItems(): Control[];
}
interface WithValue {
  getValue(): string;
  setValue(value: string): unknown;
}

/** Find the sibling CodeEditor inside the section's VBox. */
function findEditor(button: Control): (Control & WithValue) | undefined {
  const toolbar = button.getParent() as Control | undefined;
  const vbox = toolbar?.getParent() as unknown as WithItems | undefined;
  const items = vbox?.getItems() ?? [];
  return items.find((c) => c.isA("sap.ui.codeeditor.CodeEditor")) as unknown as
    | (Control & WithValue)
    | undefined;
}

export function onFormat(event: UI5Event): void {
  const button = event.getSource() as Control;
  const editor = findEditor(button);
  if (!editor) return;
  let pretty: string;
  try {
    pretty = JSON.stringify(JSON.parse(editor.getValue()), null, 2);
  } catch {
    return;
  }
  editor.setValue(pretty);
}
