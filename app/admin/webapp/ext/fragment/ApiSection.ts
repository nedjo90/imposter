import MessageToast from "sap/m/MessageToast";
import type UI5Event from "sap/ui/base/Event";
import type Control from "sap/ui/core/Control";
import type Context from "sap/ui/model/odata/v4/Context";
import type ODataModel from "sap/ui/model/odata/v4/ODataModel";

/**
 * Handler for the merged "API" custom section: an OpenAPI source editor and the
 * Swagger view side by side in a sap.ui.layout.Splitter. The SegmentedButton
 * lets the user maximise either pane (or split 50/50); the Apply button
 * re-derives the endpoints from the edited document.
 *
 * @namespace imposter.lab.admin.ext.fragment
 */

interface WithItems {
  getItems(): Control[];
}
interface WithContentAreas {
  getContentAreas(): Control[];
  triggerResize?(force: boolean): void;
}
interface WithValue {
  getValue(): string;
}
interface WithSize {
  getLayoutData(): { setSize(size: string): void } | null;
}

function findSplitter(toolbarChild: Control): (Control & WithContentAreas) | undefined {
  const toolbar = toolbarChild.getParent() as Control | undefined;
  const vbox = toolbar?.getParent() as unknown as WithItems | undefined;
  const items = vbox?.getItems() ?? [];
  return items.find((c) => c.isA("sap.ui.layout.Splitter")) as unknown as
    | (Control & WithContentAreas)
    | undefined;
}

export function onModeChange(event: UI5Event): void {
  const seg = event.getSource() as Control & { getSelectedKey(): string };
  const key = seg.getSelectedKey();
  MessageToast.show(`mode → ${key}`); // diagnostic: confirms the handler fires
  const splitter = findSplitter(seg);
  if (!splitter) {
    MessageToast.show(`mode ${key}: splitter not found`);
    return;
  }
  const areas = splitter.getContentAreas();
  if (areas.length < 2) return;

  const [sourceSize, swaggerSize] =
    key === "source" ? ["100%", "0%"] : key === "swagger" ? ["0%", "100%"] : ["55%", "45%"];

  (areas[0] as unknown as WithSize).getLayoutData()?.setSize(sourceSize);
  (areas[1] as unknown as WithSize).getLayoutData()?.setSize(swaggerSize);
  splitter.triggerResize?.(true);
}

export function onApplySpec(event: UI5Event): void {
  const button = event.getSource() as Control;
  const splitter = findSplitter(button);
  const editor = splitter
    ?.getContentAreas()
    .find((c) => c.isA("imposter.lab.admin.ext.control.CodeEditor")) as unknown as
    | WithValue
    | undefined;
  const context = button.getBindingContext() as Context | undefined;
  if (!editor || !context) return;

  const action = (context.getModel() as ODataModel).bindContext("AdminService.applySpec(...)", context);
  action.setParameter("spec", editor.getValue());
  void action
    .execute()
    .then(() => context.refresh())
    .then(() => MessageToast.show("OpenAPI applied — endpoints re-derived"))
    .catch((err: unknown) => MessageToast.show(`Apply failed: ${(err as Error).message}`));
}
