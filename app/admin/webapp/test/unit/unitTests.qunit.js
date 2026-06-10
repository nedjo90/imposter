/* global QUnit */
window.QUnit = Object.assign({}, window.QUnit, { config: { autostart: false } });

sap.ui.require(
    [
        "sap/ui/thirdparty/qunit-2"
    ],
    function (QUnit) {
        "use strict";
        QUnit.start();
    }
);
