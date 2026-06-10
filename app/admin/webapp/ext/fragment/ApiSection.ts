import MessageBox from "sap/m/MessageBox";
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
 * Vague 3.4 — the editor/viewer are now genuinely protocol-aware through the
 * computed `editorSource`/`editorLanguage`/`previewSpec` virtuals bound directly
 * in the fragment XML; the old `wireProtocol` formatter (called via `core:require`
 * on a hidden Text, where `this` was the module → a dead no-op for SOAP/OData) is
 * gone. This module now only hosts the toolbar handlers (mode switch + Apply).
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

/**
 * Walk up from a toolbar child (the SegmentedButton / Apply button) to the VBox
 * that hosts the Splitter, then return that Splitter. Both controls sit in the
 * OverflowToolbar, two levels under the section VBox.
 */
function findSplitter(toolbarChild: Control): (Control & WithContentAreas) | undefined {
  const toolbar = toolbarChild.getParent() as Control | null;
  const vbox = toolbar?.getParent() as unknown as WithItems | undefined;
  const items = vbox?.getItems() ?? [];
  return items.find((c) => c.isA("sap.ui.layout.Splitter")) as unknown as
    | (Control & WithContentAreas)
    | undefined;
}

/** Locate the CodeEditor inside the section's Splitter, starting from a toolbar child. */
function findEditor(toolbarChild: Control): (Control & WithValue) | undefined {
  const areas = findSplitter(toolbarChild)?.getContentAreas() ?? [];
  return areas.find((c) => c.isA("imposter.lab.admin.ext.control.CodeEditor")) as unknown as
    | (Control & WithValue)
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

/**
 * Apply the edited source. U40 — applySpec/applyWsdl is destructive (it replaces
 * the endpoints composition), so we confirm with the endpoint count first. The
 * confirmation uses sap.m.MessageBox.confirm (piece 03 §1.12 — no bespoke dialog).
 */
export function onApplySpec(event: UI5Event): void {
  const button = event.getSource() as Control;
  const editor = findEditor(button);
  const context = button.getBindingContext() as Context | null;
  if (!editor || !context) return;

  const obj = context.getObject() as { endpointCount?: number; protocol?: string } | undefined;
  const value = editor.getValue();
  const protocol = obj?.protocol ?? "rest";
  const count = obj?.endpointCount ?? 0;

  MessageBox.confirm(
    `Cette opération remplacera ${count} endpoint(s) et toutes leurs réponses éditées.\n` +
      `Les réponses personnalisées seront définitivement perdues.`,
    {
      title: "Appliquer la spec ?",
      actions: [MessageBox.Action.OK, MessageBox.Action.CANCEL],
      emphasizedAction: MessageBox.Action.CANCEL,
      onClose: (action: string | null) => {
        if (action === MessageBox.Action.OK) applySource(context, value, protocol);
      },
    },
  );
}

/** Execute the applySpec/applyWsdl action and refresh the row. */
function applySource(context: Context, value: string, protocol: string): void {
  const isSoap = protocol === "soap";
  const action = (context.getModel() as ODataModel).bindContext(
    isSoap ? "AdminService.applyWsdl(...)" : "AdminService.applySpec(...)",
    context,
  );
  action.setParameter(isSoap ? "wsdl" : "spec", value);
  void action
    .execute()
    .then(() => context.refresh())
    .then(() => MessageToast.show(isSoap ? "WSDL applied — endpoints re-derived" : "OpenAPI applied — endpoints re-derived"))
    .catch((err: unknown) => MessageToast.show(`Apply failed: ${(err as Error).message}`));
}
