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

// U40 — applySpec/applyWsdl is destructive (it replaces the endpoints
// composition), so we confirm with the endpoint count before executing.
let confirmDialog: Dialog | undefined;
let pending: { context: Context; value: string; protocol: string } | undefined;

interface WithSetSpec {
  setSpec(spec: string): void;
}
interface WithSetLanguage {
  setLanguage(language: string): unknown;
}

function panes(anyControl: Control): { editor?: Control & WithValue & WithSetLanguage; explorer?: Control & WithSetSpec } {
  // Walk up to the VBox that hosts the Splitter, then read its content areas.
  let node: Control | undefined = anyControl;
  for (let i = 0; i < 6 && node; i += 1) {
    const items = (node as unknown as WithItems).getItems?.() ?? [];
    const splitter = items.find((c) => c.isA("sap.ui.layout.Splitter")) as unknown as WithContentAreas | undefined;
    if (splitter) {
      const areas = splitter.getContentAreas();
      return {
        editor: areas.find((c) => c.isA("imposter.lab.admin.ext.control.CodeEditor")) as unknown as
          | (Control & WithValue & WithSetLanguage)
          | undefined,
        explorer: areas.find((c) => c.isA("imposter.lab.admin.ext.control.ApiExplorer")) as unknown as
          | (Control & WithSetSpec)
          | undefined,
      };
    }
    // Defensive: the walk can reach a UIArea/root that has no getParent() →
    // calling it would throw. Stop cleanly instead of crashing wireProtocol.
    const parent = (node as { getParent?: () => Control | undefined }).getParent;
    node = typeof parent === "function" ? parent.call(node) : undefined;
  }
  return {};
}

const wired = new WeakSet<object>();
let convertTimer: ReturnType<typeof setTimeout> | undefined;

/** Convert the current WSDL → OpenAPI (debounced) and feed the Swagger viewer. */
function refreshSoapPreview(context: Context, wsdl: string, explorer: Control & WithSetSpec): void {
  if (convertTimer) clearTimeout(convertTimer);
  convertTimer = setTimeout(() => {
    const action = (context.getModel() as ODataModel).bindContext("/AdminService.convertWsdlToOpenApi(...)");
    action.setParameter("wsdl", wsdl);
    void action
      .execute()
      .then(() => {
        const openapi = (action.getBoundContext().getObject() as { value?: string })?.value ?? "{}";
        explorer.setSpec(openapi);
      })
      .catch(() => explorer.setSpec(JSON.stringify({ openapi: "3.0.0", info: { title: "Invalid WSDL", version: "1.0.0" }, paths: {} })));
  }, 400);
}

/**
 * Protocol-aware wiring (invoked as a formatter on a hidden Text, so it runs
 * once the binding context is available). REST keeps its static {spec}/{spec}
 * bindings; SOAP rebinds the editor to {wsdl} (XML) and feeds the Swagger
 * viewer from the live WSDL→OpenAPI conversion; OData edits {edmx} (XML).
 */
export function wireProtocol(this: Control, protocol: string): string {
  // When referenced via `core:require`, the formatter's `this` can be the module
  // namespace rather than the control (no getBindingContext) — guard so we never
  // throw. REST needs no rewiring (the fragment binds {spec} directly); SOAP/OData
  // rewiring only runs when `this` is a real control.
  const self = this as (Control & { getBindingContext?: () => Context | undefined }) | undefined;
  if (!protocol || !self || typeof self.getBindingContext !== "function" || wired.has(self)) return "";
  const { editor, explorer } = panes(self);
  const context = self.getBindingContext();
  if (!editor || !context) return "";
  wired.add(self);

  const bind = (name: string, info: object): void =>
    (editor as unknown as { bindProperty(n: string, i: object): void }).bindProperty(name, info);

  if (protocol === "soap") {
    editor.setLanguage("xml");
    bind("value", { path: "wsdl", mode: "TwoWay" });
    if (explorer) {
      const initial = (context.getObject() as { wsdl?: string })?.wsdl ?? "";
      if (initial) refreshSoapPreview(context, initial, explorer);
      editor.attachEvent("change", (e: UI5Event) => {
        const p = e as unknown as { getParameter(n: string): unknown };
        const val = (p.getParameter("value") as string) ?? (editor as WithValue).getValue();
        refreshSoapPreview(context, val, explorer);
      });
    }
  } else if (protocol === "odata") {
    editor.setLanguage("xml");
    bind("value", { path: "edmx", mode: "TwoWay" });
    explorer?.setSpec(""); // no Swagger for EDMX
  }
  return "";
}

export function onApplySpec(event: UI5Event): void {
  const button = event.getSource() as Control;
  const { editor } = panes(button);
  const context = button.getBindingContext() as Context | undefined;
  if (!editor || !context) return;

  const obj = context.getObject() as { endpointCount?: number; protocol?: string } | undefined;
  pending = { context, value: editor.getValue(), protocol: obj?.protocol ?? "rest" };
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

  const isSoap = job.protocol === "soap";
  const action = (job.context.getModel() as ODataModel).bindContext(
    isSoap ? "AdminService.applyWsdl(...)" : "AdminService.applySpec(...)",
    job.context,
  );
  action.setParameter(isSoap ? "wsdl" : "spec", job.value);
  void action
    .execute()
    .then(() => job.context.refresh())
    .then(() => MessageToast.show(isSoap ? "WSDL applied — endpoints re-derived" : "OpenAPI applied — endpoints re-derived"))
    .catch((err: unknown) => MessageToast.show(`Apply failed: ${(err as Error).message}`));
}
