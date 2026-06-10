/* global QUnit */
sap.ui.define([
    "imposter/lab/admin/ext/control/StatusMixMicroChart",
    "imposter/lab/admin/ext/control/ProtocolMixMicroChart"
], function (StatusMixMicroChart, ProtocolMixMicroChart) {
    "use strict";

    // Render a control into the fixture and resolve once UI5's async render is done.
    function rendered(control, assert) {
        var done = assert.async();
        control.placeAt("qunit-fixture");
        setTimeout(function () {
            assert.ok(control.getDomRef(), "control rendered a DOM node without throwing");
            done();
        }, 250);
    }

    QUnit.module("StatusMixMicroChart — properties", {
        beforeEach: function () { this.chart = new StatusMixMicroChart(); },
        afterEach: function () { this.chart.destroy(); }
    });

    QUnit.test("defaults are zero", function (assert) {
        assert.strictEqual(this.chart.getLive(), 0);
        assert.strictEqual(this.chart.getDraft(), 0);
        assert.strictEqual(this.chart.getError(), 0);
        assert.strictEqual(this.chart.getTotal(), 0);
    });

    QUnit.test("setters round-trip", function (assert) {
        this.chart.setLive(13).setDraft(9).setError(2).setTotal(24);
        assert.strictEqual(this.chart.getLive(), 13);
        assert.strictEqual(this.chart.getDraft(), 9);
        assert.strictEqual(this.chart.getError(), 2);
        assert.strictEqual(this.chart.getTotal(), 24);
    });

    QUnit.test("renders into the DOM without throwing (mix 13/9/2)", function (assert) {
        this.chart.setLive(13).setDraft(9).setError(2).setTotal(24);
        rendered(this.chart, assert);
    });

    QUnit.test("renders with an all-zero mix (no division by zero)", function (assert) {
        rendered(this.chart, assert);
    });

    QUnit.module("ProtocolMixMicroChart — properties", {
        beforeEach: function () { this.chart = new ProtocolMixMicroChart(); },
        afterEach: function () { this.chart.destroy(); }
    });

    QUnit.test("defaults are zero", function (assert) {
        assert.strictEqual(this.chart.getRest(), 0);
        assert.strictEqual(this.chart.getSoap(), 0);
        assert.strictEqual(this.chart.getOdata(), 0);
    });

    QUnit.test("setters round-trip", function (assert) {
        this.chart.setRest(5).setSoap(3).setOdata(2);
        assert.strictEqual(this.chart.getRest(), 5);
        assert.strictEqual(this.chart.getSoap(), 3);
        assert.strictEqual(this.chart.getOdata(), 2);
    });

    QUnit.test("renders a protocol mix without throwing", function (assert) {
        this.chart.setRest(5).setSoap(3).setOdata(2);
        rendered(this.chart, assert);
    });
});
