/* global QUnit */
sap.ui.define(["imposter/lab/admin/ext/control/CodeEditor"], function (CodeEditor) {
    "use strict";

    QUnit.module("CodeEditor — properties & value", {
        beforeEach: function () { this.editor = new CodeEditor(); },
        afterEach: function () { this.editor.destroy(); }
    });

    QUnit.test("defaults: empty value, json language, editable, 320px height, auto theme", function (assert) {
        assert.strictEqual(this.editor.getValue(), "", "value defaults to empty string");
        assert.strictEqual(this.editor.getLanguage(), "json", "language defaults to json");
        assert.strictEqual(this.editor.getEditable(), true, "editable defaults to true");
        assert.strictEqual(this.editor.getHeight(), "320px", "height default");
        assert.strictEqual(this.editor.getTheme(), "auto", "theme defaults to auto");
    });

    QUnit.test("setValue / getValue round-trip", function (assert) {
        this.editor.setValue('{"a":1}');
        assert.strictEqual(this.editor.getValue(), '{"a":1}', "value stored verbatim");
    });

    QUnit.test("setValue with the same value is a no-op (no throw)", function (assert) {
        this.editor.setValue("x");
        this.editor.setValue("x");
        assert.strictEqual(this.editor.getValue(), "x", "idempotent");
    });

    QUnit.test("setLanguage updates getLanguage", function (assert) {
        this.editor.setLanguage("xml");
        assert.strictEqual(this.editor.getLanguage(), "xml");
        this.editor.setLanguage("yaml");
        assert.strictEqual(this.editor.getLanguage(), "yaml");
    });

    QUnit.test("setEditable toggles the property", function (assert) {
        this.editor.setEditable(false);
        assert.strictEqual(this.editor.getEditable(), false);
        this.editor.setEditable(true);
        assert.strictEqual(this.editor.getEditable(), true);
    });

    QUnit.test("setTheme stores the theme", function (assert) {
        this.editor.setTheme("vs-dark");
        assert.strictEqual(this.editor.getTheme(), "vs-dark");
    });

    QUnit.module("CodeEditor — format()", {
        beforeEach: function () { this.editor = new CodeEditor(); },
        afterEach: function () { this.editor.destroy(); }
    });

    QUnit.test("pretty-prints minified JSON object", function (assert) {
        this.editor.setValue('{"a":1,"b":[2,3]}');
        this.editor.format();
        assert.strictEqual(this.editor.getValue(), JSON.stringify({ a: 1, b: [2, 3] }, null, 2), "2-space pretty");
    });

    QUnit.test("format is idempotent on already-pretty JSON", function (assert) {
        var pretty = JSON.stringify({ x: { y: 1 } }, null, 2);
        this.editor.setValue(pretty);
        this.editor.format();
        assert.strictEqual(this.editor.getValue(), pretty, "no change");
    });

    QUnit.test("format pretty-prints a JSON array", function (assert) {
        this.editor.setValue("[1,2,{\"k\":\"v\"}]");
        this.editor.format();
        assert.strictEqual(this.editor.getValue(), JSON.stringify([1, 2, { k: "v" }], null, 2));
    });

    QUnit.test("format on invalid JSON is a silent no-op", function (assert) {
        this.editor.setValue("not json {");
        this.editor.format();
        assert.strictEqual(this.editor.getValue(), "not json {", "value unchanged");
    });

    QUnit.test("format on empty string is a no-op", function (assert) {
        this.editor.setValue("");
        this.editor.format();
        assert.strictEqual(this.editor.getValue(), "", "empty stays empty");
    });

    QUnit.test("format on a bare JSON scalar", function (assert) {
        this.editor.setValue("42");
        this.editor.format();
        assert.strictEqual(this.editor.getValue(), "42");
    });

    QUnit.test("format normalises whitespace in valid JSON", function (assert) {
        this.editor.setValue('{ "a" :   1 }');
        this.editor.format();
        assert.strictEqual(this.editor.getValue(), JSON.stringify({ a: 1 }, null, 2));
    });

    QUnit.test("format fires a change event with the formatted value", function (assert) {
        var captured = null;
        this.editor.attachEvent("change", function (e) { captured = e.getParameter("value"); });
        this.editor.setValue('{"a":1}');
        this.editor.format();
        assert.strictEqual(captured, JSON.stringify({ a: 1 }, null, 2), "change carries pretty value");
    });

    QUnit.module("CodeEditor — change event on value edits", {
        beforeEach: function () { this.editor = new CodeEditor(); },
        afterEach: function () { this.editor.destroy(); }
    });

    QUnit.test("setValue does NOT fire change (binding update, not a user edit)", function (assert) {
        var fired = 0;
        this.editor.attachEvent("change", function () { fired += 1; });
        this.editor.setValue('{"a":1}');
        assert.strictEqual(fired, 0, "setValue is silent; only user edits / format fire change");
    });
});
