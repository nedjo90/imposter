sap.ui.define(["sap/ui/model/json/JSONModel", "sap/m/MessageToast", "sap/ui/model/Filter", "sap/ui/model/FilterOperator"], function (JSONModel, MessageToast, Filter, FilterOperator) {
  "use strict";

  /**
   * Guided project creation handler for the List Report page.
   * Presents a dialog with a Name input, a live-derived slug preview,
   * and a live slug-uniqueness check against the OData Projects entity set.
   *
   * @namespace imposter.lab.admin.ext
   */

  // ── Types ─────────────────────────────────────────────────────────────────────

  // ── Module-level state ────────────────────────────────────────────────────────

  let dialog;

  // ── Slug helpers ──────────────────────────────────────────────────────────────

  /**
   * Derive a URL-friendly slug from a display name.
   * Converts to lowercase and replaces every run of non-alphanumeric characters
   * (excluding hyphens that were already there) with a single hyphen.
   * Leading/trailing hyphens are stripped.
   */
  function slugify(name) {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }

  // ── Uniqueness check ──────────────────────────────────────────────────────────

  /**
   * Asynchronously checks whether `slug` already exists in the Projects entity
   * set and updates the model's `slugState` accordingly.
   */
  async function checkSlugUniqueness(api, model, slug) {
    if (!slug) {
      return;
    }
    try {
      const oDataModel = api.getModel();
      const binding = oDataModel.bindList("/Projects", undefined, undefined, new Filter("slug", FilterOperator.EQ, slug));
      const contexts = await binding.requestContexts(0, 1);
      const state = contexts.length > 0 ? "Error" : "None";
      // Only apply if the slug hasn't changed while we were waiting
      const current = model.getData().slug;
      if (current === slug) {
        model.setProperty("/slugState", state);
      }
    } catch {
      // Network / binding errors: leave state as-is, don't block the user
    }
  }

  // ── Dialog lifecycle ──────────────────────────────────────────────────────────

  function buildInitialData() {
    return {
      name: "",
      slug: "",
      slugState: "None"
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

      // Wire liveChange on the name Input manually (the fragment uses
      // liveChange=".onNameLiveChange" which would require a controller;
      // instead we attach directly here to keep everything in this module).
      const nameInput = dialog.getContent()[0]?.getAggregation("items");
      void nameInput; // accessed via model binding; liveChange is handled below

      // Attach liveChange on the underlying JSONModel property change —
      // JSONModel fires "propertyChange" when a property bound with
      // valueLiveUpdate="true" changes via two-way binding.
      gcModel.attachPropertyChange(() => {
        const data = gcModel.getData();
        const newSlug = slugify(data.name);
        gcModel.setProperty("/slug", newSlug);
        gcModel.setProperty("/slugState", "None");
        if (newSlug) {
          void checkSlugUniqueness(api, gcModel, newSlug);
        }
      });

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
    if (!data.name || !data.slug) {
      MessageToast.show("Please enter a project name");
      return;
    }
    if (data.slugState === "Error") {
      MessageToast.show("A project with this slug already exists — please choose a different name");
      return;
    }
    try {
      const oDataModel = api.getModel();
      const binding = oDataModel.bindList("/Projects");
      binding.create({
        name: data.name,
        slug: data.slug
      });
      MessageToast.show(`Project "${data.name}" created`);
      d.close();
      api.refresh();
    } catch (err) {
      MessageToast.show(`Create failed: ${err.message}`);
    }
  }
  var __exports = {
    __esModule: true
  };
  __exports.onGuidedCreateProject = onGuidedCreateProject;
  return __exports;
});
//# sourceMappingURL=GuidedCreateHandler-dbg.js.map
