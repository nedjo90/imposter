/* global QUnit */
window.QUnit = Object.assign({}, window.QUnit, { config: { autostart: false } });

sap.ui.require(
    [
        "sap/ui/thirdparty/qunit-2",
        "imposter/lab/admin/test/unit/control/CodeEditor.qunit",
        "imposter/lab/admin/test/unit/control/MicroCharts.qunit"
    ],
    function (QUnit) {
        "use strict";
        QUnit.start();
    }
);
