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
            // The custom Object Page section that hosts the Monaco-based CodeEditor.
            iSeeTheDefinitionSection: function () {
                return this.waitFor({
                    controlType: 'sap.m.Label',
                    matchers: new Properties({ text: 'Service definition (read-only JSON preview)' }),
                    success: function () {
                        Opa5.assert.ok(true, 'The Monaco-based Definition section is rendered');
                    },
                    errorMessage: 'The Definition (Monaco) section was not found on the Service Object Page'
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
