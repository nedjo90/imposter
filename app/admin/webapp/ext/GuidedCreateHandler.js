sap.ui.define(["sap/ui/model/json/JSONModel", "sap/m/MessageToast"], function (JSONModel, MessageToast) {
  "use strict";

  /** Read a translated text from the app's "i18n" ResourceModel. */
  function t(api, key, args) {
    const model = api.getModel("i18n");
    const bundle = model?.getResourceBundle();
    return bundle?.getText(key, args) ?? key;
  }

  /**
   * Guided project creation handler for the List Report page.
   * Presents a dialog with a Name input and creates a Project. The slug is NOT
   * computed on the client: the CAP service derives a unique slug from the name
   * in its `before('CREATE', Projects)` handler. After creation we await the V4
   * `created()` promise so the success toast reflects a real persisted row and
   * shows the server-assigned slug.
   *
   * @namespace imposter.lab.admin.ext
   */

  // ── Types ─────────────────────────────────────────────────────────────────────

  // ── Module-level state ────────────────────────────────────────────────────────

  let dialog;

  // ── Dialog lifecycle ──────────────────────────────────────────────────────────

  function buildInitialData() {
    return {
      name: ""
    };
  }
  function resetAndOpen(d) {
    d.getModel("guidedCreate").setData(buildInitialData());
    d.open();
  }

  // ── Exported handler ──────────────────────────────────────────────────────────

  /**
   * Opens the Guided Create Project dialog.
   * Called as a Fiori Elements custom action; `this` is the ListReport ExtensionAPI.
   */
  function onGuidedCreateProject() {
    const api = this;
    if (dialog) {
      resetAndOpen(dialog);
      return;
    }
    void api.loadFragment({
      id: "guidedCreateDialog",
      name: "imposter.lab.admin.ext.fragment.GuidedCreateDialog"
    }).then(control => {
      dialog = control;
      const gcModel = new JSONModel(buildInitialData());
      dialog.setModel(gcModel, "guidedCreate");

      // Confirm
      dialog.getBeginButton().attachPress(() => {
        void confirmCreate(api, dialog);
      });

      // Cancel
      dialog.getEndButton().attachPress(() => {
        dialog.close();
      });
      resetAndOpen(dialog);
    });
  }

  // ── Confirm / create ──────────────────────────────────────────────────────────

  async function confirmCreate(api, d) {
    const gcModel = d.getModel("guidedCreate");
    const data = gcModel.getData();
    if (!data.name) {
      MessageToast.show(t(api, "msgProjectNameRequired"));
      return;
    }
    try {
      const oDataModel = api.getModel();
      const binding = oDataModel.bindList("/Projects");
      // The server derives a unique slug from the name (before('CREATE', Projects)).
      const created = binding.create({
        name: data.name
      });
      // Await the V4 created() promise so the row is really persisted before we
      // confirm — then read back the slug the server assigned.
      await created.created();
      const slug = created.getProperty("slug") || "";
      MessageToast.show(t(api, "msgProjectCreated", [data.name, slug]));
      d.close();
      api.refresh();
    } catch (err) {
      MessageToast.show(t(api, "msgCreateFailed", [err.message]));
    }
  }
  var __exports = {
    __esModule: true
  };
  __exports.onGuidedCreateProject = onGuidedCreateProject;
  return __exports;
});