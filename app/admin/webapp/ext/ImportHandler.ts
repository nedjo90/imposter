import ExtensionAPI from "sap/fe/templates/ListReport/ExtensionAPI";
import Dialog from "sap/m/Dialog";
import JSONModel from "sap/ui/model/json/JSONModel";
import MessageToast from "sap/m/MessageToast";
import type ODataModel from "sap/ui/model/odata/v4/ODataModel";

/**
 * Standalone event handler for the List Report "Import spec" custom action.
 * For a Fiori Elements custom action, `this` is the page ExtensionAPI.
 *
 * @namespace imposter.lab.admin.ext
 */

let dialog: Dialog | undefined;

function resetAndOpen(d: Dialog): void {
  (d.getModel("import") as JSONModel).setData({ name: "", content: "" });
  d.open();
}

async function confirmImport(api: ExtensionAPI, d: Dialog): Promise<void> {
  const data = (d.getModel("import") as JSONModel).getData() as { name: string; content: string };
  if (!data.name || !data.content) {
    MessageToast.show("Please provide a name and a spec/EDMX document");
    return;
  }
  const model = api.getModel() as ODataModel;
  const action = model.bindContext("/importSpec(...)");
  action.setParameter("name", data.name);
  action.setParameter("content", data.content);
  try {
    await action.execute();
    const result = action.getBoundContext().getObject() as { imported?: number };
    MessageToast.show(`Imported — ${result?.imported ?? 0} operation(s)`);
    d.close();
    api.refresh();
  } catch (err) {
    MessageToast.show(`Import failed: ${(err as Error).message}`);
  }
}

export function onImportSpec(this: ExtensionAPI): void {
  const api = this;
  if (dialog) {
    resetAndOpen(dialog);
    return;
  }
  void api
    .loadFragment({ id: "importSpecDialog", name: "imposter.lab.admin.ext.fragment.ImportDialog" })
    .then((control) => {
      dialog = control as Dialog;
      dialog.setModel(new JSONModel({ name: "", content: "" }), "import");
      dialog.getBeginButton().attachPress(() => void confirmImport(api, dialog as Dialog));
      dialog.getEndButton().attachPress(() => (dialog as Dialog).close());
      resetAndOpen(dialog);
    });
}
