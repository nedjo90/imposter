import ControllerExtension from "sap/ui/core/mvc/ControllerExtension";
import ExtensionAPI from "sap/fe/templates/ListReport/ExtensionAPI";
import Dialog from "sap/m/Dialog";
import JSONModel from "sap/ui/model/json/JSONModel";
import MessageToast from "sap/m/MessageToast";
import type ODataModel from "sap/ui/model/odata/v4/ODataModel";

/**
 * List Report extension: the "Import spec" toolbar action. Opens a dialog where
 * the user names the mock and pastes an OpenAPI/Swagger spec or an OData EDMX,
 * then calls the unbound `importSpec` action (which auto-detects the kind).
 *
 * @namespace imposter.lab.admin.ext
 */
export default class ListExtension extends ControllerExtension<ExtensionAPI> {
    static overrides = {};

    private dialog?: Dialog;

    /** Toolbar action handler (referenced from the manifest). */
    async onImportSpec(): Promise<void> {
        const api = this.base.getExtensionAPI();
        if (!this.dialog) {
            this.dialog = (await api.loadFragment({
                id: "importSpecDialog",
                name: "imposter.lab.admin.ext.fragment.ImportDialog",
            })) as Dialog;
            this.dialog.setModel(new JSONModel({ name: "", content: "" }), "import");
        }
        (this.dialog.getModel("import") as JSONModel).setData({ name: "", content: "" });
        this.dialog.open();
    }

    onCancelImport(): void {
        this.dialog?.close();
    }

    async onConfirmImport(): Promise<void> {
        if (!this.dialog) return;
        const data = (this.dialog.getModel("import") as JSONModel).getData() as {
            name: string;
            content: string;
        };
        if (!data.name || !data.content) {
            MessageToast.show("Please provide a name and a spec/EDMX document");
            return;
        }

        const api = this.base.getExtensionAPI();
        const model = api.getModel() as ODataModel;
        const action = model.bindContext("/importSpec(...)");
        action.setParameter("name", data.name);
        action.setParameter("content", data.content);

        try {
            await action.execute();
            const result = action.getBoundContext().getObject() as { imported?: number };
            MessageToast.show(`Imported — ${result?.imported ?? 0} operation(s)`);
            this.dialog.close();
            api.refresh();
        } catch (err) {
            MessageToast.show(`Import failed: ${(err as Error).message}`);
        }
    }
}
