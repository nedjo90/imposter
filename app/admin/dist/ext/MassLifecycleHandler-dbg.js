sap.ui.define(["sap/ui/model/json/JSONModel", "sap/m/MessageToast"], function (JSONModel, MessageToast) {
  "use strict";

  /**
   * Mass lifecycle actions for the Services table on the Project Object Page.
   * Exported functions are called as custom toolbar actions (requiresSelection: true).
   * `this` is the page ExtensionAPI (ObjectPage).
   *
   * @namespace imposter.lab.admin.ext
   */

  // ── Minimal interfaces for duck-typed unknown narrowing ───────────────────────

  /** Anything that exposes no-arg getSelectedContexts — matches table building-block APIs. */

  /** The Control parent-walk interface we need. */

  // ── Module-level state ────────────────────────────────────────────────────────

  let resultDialog;

  // ── Helpers ───────────────────────────────────────────────────────────────────

  /**
   * Get selected contexts robustly:
   *  1. Try duck-typed no-arg getSelectedContexts on `this` (works on ListReport
   *     ExtensionAPI and some ObjectPage builds that expose it without a tableId).
   *  2. Walk the event source's parent chain looking for a control that exposes
   *     getSelectedContexts() (the sap.fe.macros.Table / MDC Table building block
   *     always has this).
   */
  function resolveSelectedContexts(api, event) {
    // Attempt 1: duck-typed no-arg on the ExtensionAPI
    const maybeApi = api;
    if (typeof maybeApi.getSelectedContexts === "function") {
      const ctxs = maybeApi.getSelectedContexts();
      if (ctxs.length > 0) return ctxs;
    }

    // Attempt 2: walk the event source's parent chain
    let node = event.getSource();
    for (let depth = 0; depth < 10 && node != null; depth += 1) {
      const candidate = node;
      if (typeof candidate.getSelectedContexts === "function") {
        const ctxs = candidate.getSelectedContexts();
        if (ctxs.length > 0) return ctxs;
      }
      node = node.getParent();
    }
    return [];
  }

  // ── Per-row action runners ────────────────────────────────────────────────────

  async function runGenerate(model, ctx) {
    const binding = model.bindContext("AdminService.generateConfig(...)", ctx);
    await binding.execute();
  }
  async function runDeploy(model, ctx) {
    const binding = model.bindContext("AdminService.deploy(...)", ctx);
    await binding.execute();
  }

  // ── Result types ──────────────────────────────────────────────────────────────

  // ── Result dialog ─────────────────────────────────────────────────────────────

  async function showResultDialog(api, data) {
    if (resultDialog) {
      resultDialog.getModel("massResult").setData(data);
      resultDialog.open();
      return;
    }
    const loaded = await api.loadFragment({
      id: "massResultDialog",
      name: "imposter.lab.admin.ext.fragment.MassResult"
    });
    resultDialog = Array.isArray(loaded) ? loaded[0] : loaded;
    resultDialog.setModel(new JSONModel(data), "massResult");
    resultDialog.open();
  }

  // ── Core processor ────────────────────────────────────────────────────────────

  async function runMassAction(api, event, mode) {
    const contexts = resolveSelectedContexts(api, event);
    if (contexts.length === 0) {
      MessageToast.show("No rows selected");
      return;
    }
    const model = api.getModel();
    const items = [];
    for (const ctx of contexts) {
      const obj = ctx.getObject();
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
        items.push({
          service,
          ok: true,
          error: "",
          type: "Success"
        });
      } catch (err) {
        items.push({
          service,
          ok: false,
          error: err.message ?? String(err),
          type: "Error"
        });
      }
    }
    const okCount = items.filter(r => r.ok).length;
    const failCount = items.length - okCount;
    const data = {
      items,
      okCount,
      failCount
    };

    // Refresh the page so updated statuses are visible
    void api.refresh?.();

    // Summary toast
    MessageToast.show(`${okCount} succeeded, ${failCount} failed`);

    // Detailed popover
    await showResultDialog(api, data);
  }

  // ── Exported action handlers ──────────────────────────────────────────────────

  /** Generate config for every selected Service row. */
  function onMassGenerate(event) {
    void runMassAction(this, event, "generate");
  }

  /** Deploy every selected Service row. */
  function onMassDeploy(event) {
    void runMassAction(this, event, "deploy");
  }

  /** Generate then deploy every selected Service row (promote). */
  function onMassPromote(event) {
    void runMassAction(this, event, "promote");
  }

  /** Close handler for the MassResult dialog — invoked from the fragment button. */
  function onCloseMassResult() {
    resultDialog?.close();
  }
  var __exports = {
    __esModule: true
  };
  __exports.onMassGenerate = onMassGenerate;
  __exports.onMassDeploy = onMassDeploy;
  __exports.onMassPromote = onMassPromote;
  __exports.onCloseMassResult = onCloseMassResult;
  return __exports;
});
//# sourceMappingURL=MassLifecycleHandler-dbg.js.map
