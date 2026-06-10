import ExtensionAPI from "sap/fe/templates/ListReport/ExtensionAPI";
import Dialog from "sap/m/Dialog";
import JSONModel from "sap/ui/model/json/JSONModel";
import MessageToast from "sap/m/MessageToast";
import type ODataModel from "sap/ui/model/odata/v4/ODataModel";
import type ODataListBinding from "sap/ui/model/odata/v4/ODataListBinding";
import type Context from "sap/ui/model/odata/v4/Context";
import type ResourceModel from "sap/ui/model/resource/ResourceModel";
import type ResourceBundle from "sap/base/i18n/ResourceBundle";

/** Read a translated text from the app's "i18n" ResourceModel. */
function t(api: ExtensionAPI, key: string, args?: (string | number)[]): string {
  const model = api.getModel("i18n") as ResourceModel | undefined;
  const bundle = model?.getResourceBundle() as ResourceBundle | undefined;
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

interface GuidedCreateData {
  name: string;
}

// ── Module-level state ────────────────────────────────────────────────────────

let dialog: Dialog | undefined;

// ── Dialog lifecycle ──────────────────────────────────────────────────────────

function buildInitialData(): GuidedCreateData {
  return { name: "" };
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

  if (!data.name) {
    MessageToast.show(t(api, "msgProjectNameRequired"));
    return;
  }

  try {
    const oDataModel = api.getModel() as ODataModel;
    const binding = oDataModel.bindList("/Projects") as ODataListBinding;
    // The server derives a unique slug from the name (before('CREATE', Projects)).
    const created = binding.create({ name: data.name }) as Context;
    // Await the V4 created() promise so the row is really persisted before we
    // confirm — then read back the slug the server assigned.
    await created.created();
    const slug = (created.getProperty("slug") as string) || "";
    MessageToast.show(t(api, "msgProjectCreated", [data.name, slug]));
    d.close();
    api.refresh();
  } catch (err) {
    MessageToast.show(t(api, "msgCreateFailed", [(err as Error).message]));
  }
}
