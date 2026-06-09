/**
 * Helper typing so a controller extension can reach its page-specific Fiori
 * Elements extension API via `this.base.getExtensionAPI()`.
 */
declare module 'sap/ui/core/mvc/ControllerExtension' {
    export default class ControllerExtension<API> {
        static overrides: unknown;
        base: {
            getExtensionAPI(): API;
            getView(): import('sap/ui/core/mvc/View').default;
        };
    }
}
