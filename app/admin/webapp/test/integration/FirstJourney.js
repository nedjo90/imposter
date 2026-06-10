sap.ui.define([
    "sap/ui/test/opaQunit",
    "./pages/JourneyRunner"
], function (opaTest, runner) {
    "use strict";

    function journey() {
        QUnit.module("Imposter Lab — control-plane journey");

        opaTest("The Projects List Report loads with the seeded projects", function (Given, When, Then) {
            Given.iStartMyApp();
            Then.onTheList.iSeeThisPage();
            When.onTheList.onFilterBar().iExecuteSearch();
            Then.onTheList.onTable().iCheckRows();
        });

        opaTest("Clicking a project opens its Object Page", function (Given, When, Then) {
            When.onTheList.onTable().iPressRow(0);
            Then.onTheObjectPage.iSeeThisPage();
        });

        opaTest("The project drills down into one of its Services", function (Given, When, Then) {
            // The Services table is a facet on the project Object Page.
            When.onTheObjectPage.onTable({ property: "services" }).iPressRow(0);
            Then.onTheServicesObjectPage.iSeeThisPage();
        });

        opaTest("The Service Object Page renders the editable OpenAPI source (code editor)", function (Given, When, Then) {
            Then.onTheServicesObjectPage.iSeeTheOpenApiSourceSection();
        });

        opaTest("The Service Object Page exposes the Generate config / Deploy actions", function (Given, When, Then) {
            Then.onTheServicesObjectPage.iSeeTheServiceActions();
        });

        opaTest("The Service Object Page shows the API reference section below the endpoints", function (Given, When, Then) {
            Then.onTheServicesObjectPage.iSeeTheApiReferenceSection();
        });

        opaTest("J7: the editor is protocol-aware (REST → json) with an Apply action", function (Given, When, Then) {
            Then.onTheServicesObjectPage.iSeeTheProtocolAwareEditor();
        });

        opaTest("Teardown", function (Given, When, Then) {
            Given.iTearDownMyApp();
        });
    }

    runner.run([journey]);
});
