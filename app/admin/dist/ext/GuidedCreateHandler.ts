import ExtensionAPI from "sap/fe/templates/ListReport/ExtensionAPI";
import Dialog from "sap/m/Dialog";
import JSONModel from "sap/ui/model/json/JSONModel";
import MessageToast from "sap/m/MessageToast";
import Filter from "sap/ui/model/Filter";
import FilterOperator from "sap/ui/model/FilterOperator";
import type ODataModel from "sap/ui/model/odata/v4/ODataModel";
import type ODataListBinding from "sap/ui/model/odata/v4/ODataListBinding";

/**
 * Guided project creation handler for the List Report page.
 * Presents a dialog with a Name input, a live-derived slug preview,
 * and a live slug-uniqueness check against the OData Projects entity set.
 *
 * @namespace imposter.lab.admin.ext
 */

// ── Types ─────────────────────────────────────────────────────────────────────

interface GuidedCreateData {
  name: string;
  slug: string;
  /** ValueState string: "None" | "Error" */
  slugState: "None" | "Error";
}

// ── Module-level state ────────────────────────────────────────────────────────

let dialog: Dialog | undefined;

// ── Slug helpers ──────────────────────────────────────────────────────────────

/**
 * Derive a URL-friendly slug from a display name.
 * Converts to lowercase and replaces every run of non-alphanumeric characters
 * (excluding hyphens that were already there) with a single hyphen.
 * Leading/trailing hyphens are stripped.
 */
function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// ── Uniqueness check ──────────────────────────────────────────────────────────

/**
 * Asynchronously checks whether `slug` already exists in the Projects entity
 * set and updates the model's `slugState` accordingly.
 */
async function checkSlugUniqueness(api: ExtensionAPI, model: JSONModel, slug: string): Promise<void> {
  if (!slug) {
    return;
  }
  try {
    const oDataModel = api.getModel() as ODataModel;
    const binding = oDataModel.bindList(
      "/Projects",
      undefined,
      undefined,
      new Filter("slug", FilterOperator.EQ, slug),
    ) as ODataListBinding;
    const contexts = await binding.requestContexts(0, 1);
    const state: GuidedCreateData["slugState"] = contexts.length > 0 ? "Error" : "None";
    // Only apply if the slug hasn't changed while we were waiting
    const current = (model.getData() as GuidedCreateData).slug;
    if (current === slug) {
      model.setProperty("/slugState", state);
    }
  } catch {
    // Network / binding errors: leave state as-is, don't block the user
  }
}

// ── Dialog lifecycle ──────────────────────────────────────────────────────────

function buildInitialData(): GuidedCreateData {
  return { name: "", slug: "", slugState: "None" };
}

function resetAndOpen(d: Dialog): void {
  (d.getModel("guidedCreate") as JSONModel).setData(buildInitialData());
  d.open();
}

// ── Exported handler ──────────────────────────────────────────────────────────

/**
 * Opens the Guided Create Project dialog.
 * Called as a Fiori Elements custom action; `this` is the ListReport ExtensionAPI.
 */
export function onGuidedCreateProject(this: ExtensionAPI): void {
  const api = this;

  if (dialog) {
    resetAndOpen(dialog);
    return;
  }

  void api
    .loadFragment({
      id: "guidedCreateDialog",
      name: "imposter.lab.admin.ext.fragment.GuidedCreateDialog",
    })
    .then((control) => {
      dialog = control as Dialog;

      const gcModel = new JSONModel(buildInitialData());
      dialog.setModel(gcModel, "guidedCreate");

      // Wire liveChange on the name Input manually (the fragment uses
      // liveChange=".onNameLiveChange" which would require a controller;
      // instead we attach directly here to keep everything in this module).
      const nameInput = dialog.getContent()[0]?.getAggregation("items") as unknown[];
      void nameInput; // accessed via model binding; liveChange is handled below

      // Attach liveChange on the underlying JSONModel property change —
      // JSONModel fires "propertyChange" when a property bound with
      // valueLiveUpdate="true" changes via two-way binding.
      gcModel.attachPropertyChange(() => {
        const data = gcModel.getData() as GuidedCreateData;
        const newSlug = slugify(data.name);
        gcModel.setProperty("/slug", newSlug);
        gcModel.setProperty("/slugState", "None");
        if (newSlug) {
          void checkSlugUniqueness(api, gcModel, newSlug);
        }
      });

      // Confirm
      dialog.getBeginButton().attachPress(() => {
        void confirmCreate(api, dialog as Dialog);
      });

      // Cancel
      dialog.getEndButton().attachPress(() => {
        (dialog as Dialog).close();
      });

      resetAndOpen(dialog);
    });
}

// ── Confirm / create ──────────────────────────────────────────────────────────

async function confirmCreate(api: ExtensionAPI, d: Dialog): Promise<void> {
  const gcModel = d.getModel("guidedCreate") as JSONModel;
  const data = gcModel.getData() as GuidedCreateData;

  if (!data.name || !data.slug) {
    MessageToast.show("Please enter a project name");
    return;
  }
  if (data.slugState === "Error") {
    MessageToast.show("A project with this slug already exists — please choose a different name");
    return;
  }

  try {
    const oDataModel = api.getModel() as ODataModel;
    const binding = oDataModel.bindList("/Projects") as ODataListBinding;
    binding.create({ name: data.name, slug: data.slug });
    MessageToast.show(`Project "${data.name}" created`);
    d.close();
    api.refresh();
  } catch (err) {
    MessageToast.show(`Create failed: ${(err as Error).message}`);
  }
}
