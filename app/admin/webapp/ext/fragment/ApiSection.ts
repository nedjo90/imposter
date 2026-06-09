import MessageToast from "sap/m/MessageToast";
import Fragment from "sap/ui/core/Fragment";
import JSONModel from "sap/ui/model/json/JSONModel";
import type UI5Event from "sap/ui/base/Event";
import type Control from "sap/ui/core/Control";
import type Dialog from "sap/m/Dialog";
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

// U40 — applySpec is destructive (it replaces the endpoints composition), so we
// confirm with the endpoint count before executing. Module-level state because
// the section handlers are plain module functions (like the rest of this file).
let confirmDialog: Dialog | undefined;
let pending: { context: Context; spec: string } | undefined;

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

  pending = { context, spec: editor.getValue() };
  const obj = context.getObject() as { endpointCount?: number } | undefined;
  const count = obj?.endpointCount ?? 0;

  void Fragment.load({
    name: "imposter.lab.admin.ext.fragment.ConfirmApply",
    type: "XML",
  }).then((content) => {
    confirmDialog = (Array.isArray(content) ? content[0] : content) as Dialog;
    confirmDialog.setModel(new JSONModel({ count }), "impact");
    confirmDialog.open();
  });
}

export function onConfirmApplyCancel(): void {
  confirmDialog?.close();
  confirmDialog?.destroy();
  confirmDialog = undefined;
  pending = undefined;
}

export function onConfirmApplyOk(): void {
  confirmDialog?.close();
  confirmDialog?.destroy();
  confirmDialog = undefined;
  const job = pending;
  pending = undefined;
  if (!job) return;

  const action = (job.context.getModel() as ODataModel).bindContext(
    "AdminService.applySpec(...)",
    job.context,
  );
  action.setParameter("spec", job.spec);
  void action
    .execute()
    .then(() => job.context.refresh())
    .then(() => MessageToast.show("OpenAPI applied — endpoints re-derived"))
    .catch((err: unknown) => MessageToast.show(`Apply failed: ${(err as Error).message}`));
}
