sap.ui.define(["sap/ui/core/Fragment", "sap/ui/model/json/JSONModel", "sap/m/MessageToast"], function (Fragment, JSONModel, MessageToast) {
  "use strict";

  /** Read a translated text from the app's "i18n" ResourceModel. */
  function t(api, key, args) {
    const model = api.getModel("i18n");
    const bundle = model?.getResourceBundle();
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

  let dialog;
  function readFileAsText(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Could not read file"));
      reader.readAsText(file);
    });
  }
  async function importOne(api, name, content) {
    const model = api.getModel();
    const action = model.bindContext("/importSpec(...)");
    action.setParameter("name", name);
    action.setParameter("content", content);
    await action.invoke();
    return action.getBoundContext().getObject()?.imported ?? 0;
  }
  function resetAndOpen(d) {
    d.getModel("import").setData({
      name: "",
      content: ""
    });
    d.open();
  }
  async function confirmPasted(api, d) {
    const data = d.getModel("import").getData();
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
      MessageToast.show(t(api, "msgImportFailed", [err.message]));
    }
  }
  async function importFiles(api, d, files) {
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
  function onImportSpec() {
    const api = this;
    if (dialog) {
      resetAndOpen(dialog);
      return;
    }
    void api.loadFragment({
      id: "importSpecDialog",
      name: "imposter.lab.admin.ext.fragment.ImportDialog"
    }).then(control => {
      dialog = control;
      dialog.setModel(new JSONModel({
        name: "",
        content: ""
      }), "import");
      dialog.getBeginButton().attachPress(() => void confirmPasted(api, dialog));
      dialog.getEndButton().attachPress(() => dialog.close());
      const uploader = Fragment.byId("importSpecDialog", "specUploader");
      uploader?.attachChange(event => {
        const files = event.getParameter("files");
        if (files && files.length > 0) void importFiles(api, dialog, files);
      });
      resetAndOpen(dialog);
    });
  }
  var __exports = {
    __esModule: true
  };
  __exports.onImportSpec = onImportSpec;
  return __exports;
});