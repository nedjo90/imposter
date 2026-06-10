import ExtensionAPI from "sap/fe/templates/ListReport/ExtensionAPI";
import Fragment from "sap/ui/core/Fragment";
import Dialog from "sap/m/Dialog";
import JSONModel from "sap/ui/model/json/JSONModel";
import MessageToast from "sap/m/MessageToast";
import type FileUploader from "sap/ui/unified/FileUploader";
import type { FileUploader$ChangeEvent } from "sap/ui/unified/FileUploader";
import type ODataModel from "sap/ui/model/odata/v4/ODataModel";
import type ResourceModel from "sap/ui/model/resource/ResourceModel";
import type ResourceBundle from "sap/base/i18n/ResourceBundle";

/** Read a translated text from the app's "i18n" ResourceModel. */
function t(api: ExtensionAPI, key: string, args?: (string | number)[]): string {
  const model = api.getModel("i18n") as ResourceModel | undefined;
  const bundle = model?.getResourceBundle() as ResourceBundle | undefined;
  return bundle?.getText(key, args) ?? key;
}

/**
 * Standalone event handler for the List Report "Import spec" custom action.
 * For a Fiori Elements custom action, `this` is the page ExtensionAPI.
 *
 * Supports both pasting a single document and uploading one or more files
 * (OpenAPI/Swagger or OData EDMX, auto-detected).
 *
 * @namespace imposter.lab.admin.ext
 */

let dialog: Dialog | undefined;

function readFileAsText(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsText(file);
  });
}

async function importOne(api: ExtensionAPI, name: string, content: string): Promise<number> {
  const model = api.getModel() as ODataModel;
  const action = model.bindContext("/importSpec(...)");
  action.setParameter("name", name);
  action.setParameter("content", content);
  await action.invoke();
  return (action.getBoundContext().getObject() as { imported?: number })?.imported ?? 0;
}

function resetAndOpen(d: Dialog): void {
  (d.getModel("import") as JSONModel).setData({ name: "", content: "" });
  d.open();
}

async function confirmPasted(api: ExtensionAPI, d: Dialog): Promise<void> {
  const data = (d.getModel("import") as JSONModel).getData() as { name: string; content: string };
  if (!data.name || !data.content) {
    MessageToast.show(t(api, "msgImportNameAndDoc"));
    return;
  }
  try {
    const imported = await importOne(api, data.name, data.content);
    MessageToast.show(t(api, "msgImportedOps", [imported]));
    d.close();
    api.refresh();
  } catch (err) {
    MessageToast.show(t(api, "msgImportFailed", [(err as Error).message]));
  }
}

async function importFiles(api: ExtensionAPI, d: Dialog, files: File[]): Promise<void> {
  let ok = 0;
  let failed = 0;
  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    try {
      const content = await readFileAsText(file);
      await importOne(api, file.name.replace(/\.[^.]+$/, ""), content);
      ok += 1;
    } catch {
      failed += 1;
    }
  }
  const failedSuffix = failed ? t(api, "msgImportedFilesFailedSuffix", [failed]) : "";
  MessageToast.show(t(api, "msgImportedFiles", [ok, failedSuffix]));
  d.close();
  api.refresh();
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
      dialog.getBeginButton().attachPress(() => void confirmPasted(api, dialog as Dialog));
      dialog.getEndButton().attachPress(() => (dialog as Dialog).close());

      const uploader = Fragment.byId("importSpecDialog", "specUploader") as FileUploader | undefined;
      uploader?.attachChange((event: FileUploader$ChangeEvent) => {
        const files = event.getParameter("files") as File[] | undefined;
        if (files && files.length > 0) void importFiles(api, dialog as Dialog, files);
      });

      resetAndOpen(dialog);
    });
}
