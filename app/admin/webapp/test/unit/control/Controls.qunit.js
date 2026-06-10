/* global QUnit */
sap.ui.define([
    "imposter/lab/admin/ext/control/ApiExplorer",
    "imposter/lab/admin/ext/control/EmptyState"
], function (ApiExplorer, EmptyState) {
    "use strict";

    // ApiExplorer and EmptyState are the surviving custom controls after the
    // Vague 3.1/3.2 cleanup (CodeEditor → native, MicroCharts/RuleBuilder purged).
    // These pin their public metadata so a property rename/regression fails the build.

    QUnit.module("ApiExplorer — properties", {
        beforeEach: function () { this.ctrl = new ApiExplorer(); },
        afterEach: function () { this.ctrl.destroy(); }
    });

    QUnit.test("defaults: empty spec, 700px height", function (assert) {
        assert.strictEqual(this.ctrl.getSpec(), "", "spec defaults to empty string");
        assert.strictEqual(this.ctrl.getHeight(), "700px", "height default");
    });

    QUnit.test("setSpec / getSpec round-trip", function (assert) {
        var doc = '{"openapi":"3.0.0","info":{"title":"t","version":"1"}}';
        this.ctrl.setSpec(doc);
        assert.strictEqual(this.ctrl.getSpec(), doc, "spec stored verbatim");
    });

    QUnit.test("setSpec with a hostile </script> payload is stored verbatim (escaping happens at render)", function (assert) {
        var hostile = '{"x":"</script><img src=x onerror=alert(1)>"}';
        this.ctrl.setSpec(hostile);
        assert.strictEqual(this.ctrl.getSpec(), hostile, "property holds the raw value; the iframe srcdoc escapes < at render time");
    });

    QUnit.module("EmptyState — properties", {
        beforeEach: function () { this.ctrl = new EmptyState(); },
        afterEach: function () { this.ctrl.destroy(); }
    });

    QUnit.test("defaults: empty title/description/actionText, NoData illustration", function (assert) {
        assert.strictEqual(this.ctrl.getTitle(), "", "title default");
        assert.strictEqual(this.ctrl.getDescription(), "", "description default");
        assert.strictEqual(this.ctrl.getActionText(), "", "actionText default");
        assert.strictEqual(this.ctrl.getIllustrationType(), "sapIllus-NoData", "illustration default");
    });

    QUnit.test("title / description setters round-trip", function (assert) {
        this.ctrl.setTitle("No services");
        this.ctrl.setDescription("Import a spec to begin");
        assert.strictEqual(this.ctrl.getTitle(), "No services");
        assert.strictEqual(this.ctrl.getDescription(), "Import a spec to begin");
    });
});
