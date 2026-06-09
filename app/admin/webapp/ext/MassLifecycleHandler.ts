import ExtensionAPI from "sap/fe/templates/ObjectPage/ExtensionAPI";
import type UI5Event from "sap/ui/base/Event";
import type Context from "sap/ui/model/odata/v4/Context";
import type ODataModel from "sap/ui/model/odata/v4/ODataModel";
import type Control from "sap/ui/core/Control";
import JSONModel from "sap/ui/model/json/JSONModel";
import MessageToast from "sap/m/MessageToast";
import Dialog from "sap/m/Dialog";

/**
 * Mass lifecycle actions for the Services table on the Project Object Page.
 * Exported functions are called as custom toolbar actions (requiresSelection: true).
 * `this` is the page ExtensionAPI (ObjectPage).
 *
 * @namespace imposter.lab.admin.ext
 */

// ── Minimal interfaces for duck-typed unknown narrowing ───────────────────────

/** Anything that exposes no-arg getSelectedContexts — matches table building-block APIs. */
interface WithSelectedContexts {
  getSelectedContexts(): Context[];
}

/** The Control parent-walk interface we need. */
interface WithParent {
  getParent(): WithParent | undefined | null;
}

// ── Module-level state ────────────────────────────────────────────────────────

let resultDialog: Dialog | undefined;

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Get selected contexts robustly:
 *  1. Try duck-typed no-arg getSelectedContexts on `this` (works on ListReport
 *     ExtensionAPI and some ObjectPage builds that expose it without a tableId).
 *  2. Walk the event source's parent chain looking for a control that exposes
 *     getSelectedContexts() (the sap.fe.macros.Table / MDC Table building block
 *     always has this).
 */
function resolveSelectedContexts(api: ExtensionAPI, event: UI5Event): Context[] {
  // Attempt 1: duck-typed no-arg on the ExtensionAPI
  const maybeApi = api as unknown as Partial<WithSelectedContexts>;
  if (typeof maybeApi.getSelectedContexts === "function") {
    const ctxs = maybeApi.getSelectedContexts();
    if (ctxs.length > 0) return ctxs;
  }

  // Attempt 2: walk the event source's parent chain
  let node: WithParent | undefined | null = event.getSource<Control>() as unknown as WithParent;
  for (let depth = 0; depth < 10 && node != null; depth += 1) {
    const candidate = node as unknown as Partial<WithSelectedContexts>;
    if (typeof candidate.getSelectedContexts === "function") {
      const ctxs = candidate.getSelectedContexts();
      if (ctxs.length > 0) return ctxs;
    }
    node = node.getParent();
  }

  return [];
}

// ── Per-row action runners ────────────────────────────────────────────────────

async function runGenerate(model: ODataModel, ctx: Context): Promise<void> {
  const binding = model.bindContext("AdminService.generateConfig(...)", ctx);
  await binding.execute();
}

async function runDeploy(model: ODataModel, ctx: Context): Promise<void> {
  const binding = model.bindContext("AdminService.deploy(...)", ctx);
  await binding.execute();
}

// ── Result types ──────────────────────────────────────────────────────────────

interface RowResult {
  service: string;
  ok: boolean;
  error: string;
  type: "Success" | "Error";
}

interface MassResultData {
  items: RowResult[];
  okCount: number;
  failCount: number;
}

// ── Result dialog ─────────────────────────────────────────────────────────────

async function showResultDialog(api: ExtensionAPI, data: MassResultData): Promise<void> {
  if (resultDialog) {
    (resultDialog.getModel("massResult") as JSONModel).setData(data);
    resultDialog.open();
    return;
  }

  const loaded = await api.loadFragment({
    id: "massResultDialog",
    name: "imposter.lab.admin.ext.fragment.MassResult",
  });

  resultDialog = (Array.isArray(loaded) ? loaded[0] : loaded) as Dialog;
  resultDialog.setModel(new JSONModel(data), "massResult");
  resultDialog.open();
}

// ── Core processor ────────────────────────────────────────────────────────────

type ActionMode = "generate" | "deploy" | "promote";

async function runMassAction(
  api: ExtensionAPI,
  event: UI5Event,
  mode: ActionMode,
): Promise<void> {
  const contexts = resolveSelectedContexts(api, event);
  if (contexts.length === 0) {
    MessageToast.show("No rows selected");
    return;
  }

  const model = api.getModel() as ODataModel;
  const items: RowResult[] = [];

  for (const ctx of contexts) {
    const obj = ctx.getObject() as { name?: string } | undefined;
    const service = obj?.name ?? ctx.getPath();

    try {
      if (mode === "generate") {
        await runGenerate(model, ctx);
      } else if (mode === "deploy") {
        await runDeploy(model, ctx);
      } else {
        // promote = generate then deploy on the same context
        await runGenerate(model, ctx);
        await runDeploy(model, ctx);
      }
      items.push({ service, ok: true, error: "", type: "Success" });
    } catch (err) {
      items.push({ service, ok: false, error: (err as Error).message ?? String(err), type: "Error" });
    }
  }

  const okCount = items.filter((r) => r.ok).length;
  const failCount = items.length - okCount;
  const data: MassResultData = { items, okCount, failCount };

  // Refresh the page so updated statuses are visible
  void api.refresh?.();

  // Summary toast
  MessageToast.show(`${okCount} succeeded, ${failCount} failed`);

  // Detailed popover
  await showResultDialog(api, data);
}

// ── Exported action handlers ──────────────────────────────────────────────────

/** Generate config for every selected Service row. */
export function onMassGenerate(this: ExtensionAPI, event: UI5Event): void {
  void runMassAction(this, event, "generate");
}

/** Deploy every selected Service row. */
export function onMassDeploy(this: ExtensionAPI, event: UI5Event): void {
  void runMassAction(this, event, "deploy");
}

/** Generate then deploy every selected Service row (promote). */
export function onMassPromote(this: ExtensionAPI, event: UI5Event): void {
  void runMassAction(this, event, "promote");
}

/** Close handler for the MassResult dialog — invoked from the fragment button. */
export function onCloseMassResult(): void {
  resultDialog?.close();
}
