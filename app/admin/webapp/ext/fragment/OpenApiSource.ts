import MessageToast from "sap/m/MessageToast";
import type UI5Event from "sap/ui/base/Event";
import type Control from "sap/ui/core/Control";
import type Context from "sap/ui/model/odata/v4/Context";
import type ODataModel from "sap/ui/model/odata/v4/ODataModel";

/**
 * Handler for the editable "OpenAPI source" custom section. The Apply button
 * reads the CodeEditor content and calls the bound `applySpec` action, which
 * re-derives the service's endpoints/responses from the edited document.
 *
 * @namespace imposter.lab.admin.ext.fragment
 */

interface WithItems {
  getItems(): Control[];
}
interface WithValue {
  getValue(): string;
}

function findEditor(button: Control): WithValue | undefined {
  const toolbar = button.getParent() as Control | undefined;
  const vbox = toolbar?.getParent() as unknown as WithItems | undefined;
  const items = vbox?.getItems() ?? [];
  return items.find((c) => c.isA("imposter.lab.admin.ext.control.CodeEditor")) as unknown as
    | WithValue
    | undefined;
}

export function onApplySpec(event: UI5Event): void {
  const button = event.getSource() as Control;
  const editor = findEditor(button);
  const context = button.getBindingContext() as Context | undefined;
  if (!editor || !context) return;

  const spec = editor.getValue();
  const action = (context.getModel() as ODataModel).bindContext("AdminService.applySpec(...)", context);
  action.setParameter("spec", spec);

  void action
    .execute()
    .then(() => context.refresh())
    .then(() => MessageToast.show("OpenAPI applied — endpoints re-derived"))
    .catch((err: unknown) => MessageToast.show(`Apply failed: ${(err as Error).message}`));
}
