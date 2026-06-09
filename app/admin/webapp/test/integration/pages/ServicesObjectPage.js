sap.ui.define([
    'sap/fe/test/ObjectPage',
    'sap/ui/test/actions/Press',
    'sap/ui/test/Opa5',
    'sap/ui/test/matchers/Properties'
], function(ObjectPage, Press, Opa5, Properties) {
    'use strict';

    var CustomPageDefinitions = {
        actions: {
            iPressSectionIconTabFilterButton: function (section) {
                return this.waitFor({
                    id: new RegExp(`.*--fe::FacetSection::${section}-anchor$`),
                    actions: new Press()
                });
            }
        },
        assertions: {
            // The editable "OpenAPI source" section hosting the Monaco CodeEditor.
            iSeeTheOpenApiSourceSection: function () {
                return this.waitFor({
                    controlType: 'imposter.lab.admin.ext.control.CodeEditor',
                    success: function () {
                        Opa5.assert.ok(true, 'The editable OpenAPI source (Monaco) section is rendered');
                    },
                    errorMessage: 'The OpenAPI source section was not found'
                });
            },
            // The bound actions surfaced as header buttons via @UI.Identification.
            iSeeTheServiceActions: function () {
                return this.waitFor({
                    controlType: 'sap.m.Button',
                    matchers: new Properties({ text: 'Generate config' }),
                    success: function () {
                        Opa5.assert.ok(true, 'The "Generate config" action is available on the Service Object Page');
                    },
                    errorMessage: 'The "Generate config" action button was not found'
                });
            },
            // The API reference (Swagger / Stoplight Elements) custom section.
            iSeeTheApiReferenceSection: function () {
                return this.waitFor({
                    controlType: 'imposter.lab.admin.ext.control.ApiExplorer',
                    success: function () {
                        Opa5.assert.ok(true, 'The API reference (Swagger) section is rendered');
                    },
                    errorMessage: 'The API reference section was not found'
                });
            }
        }
    };

    return new ObjectPage(
        {
            appId: 'imposter.lab.admin',
            componentId: 'ServicesObjectPage',
            entitySet: 'Services'
        },
        CustomPageDefinitions
    );
});
