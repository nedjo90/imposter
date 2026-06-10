sap.ui.define(["sap/ui/core/Control"], function (Control) {
  "use strict";

  /**
   * Fiori Elements extension — a reusable UI5 custom control (TypeScript) that
   * renders an InteractiveDonutChart micro-chart showing the protocol mix
   * (REST / SOAP / OData) for a project.  When the optional
   * `sap.suite.ui.microchart` library is present at runtime the control renders
   * a proper donut chart with one segment per non-zero protocol count.
   * Otherwise it degrades gracefully to a plain-text summary.
   *
   * @namespace imposter.lab.admin.ext.control
   */
  const ProtocolMixMicroChart = Control.extend("imposter.lab.admin.ext.control.ProtocolMixMicroChart", {
    renderer: {
      apiVersion: 2,
      render(rm, control) {
        rm.openStart("div", control);
        rm.class("imposterProtocolMixMicroChart");
        rm.openEnd();
        rm.close("div");
      }
    },
    metadata: {
      properties: {
        rest: {
          type: "int",
          defaultValue: 0
        },
        soap: {
          type: "int",
          defaultValue: 0
        },
        odata: {
          type: "int",
          defaultValue: 0
        }
      }
    },
    onAfterRendering: function _onAfterRendering() {
      const dom = this.getDomRef();
      if (!dom) return;
      const rest = this.getRest();
      const soap = this.getSoap();
      const odata = this.getOdata();
      const tooltip = `rest ${rest} · soap ${soap} · odata ${odata}`;
      sap.ui.require(["sap/suite/ui/microchart/InteractiveDonutChart", "sap/suite/ui/microchart/InteractiveDonutChartSegment"], (InteractiveDonutChartCtor, InteractiveDonutChartSegmentCtor) => {
        // Guard: control may have been destroyed while the require was in flight.
        const container = this.getDomRef();
        if (!container) return;

        // Dispose previous instance to avoid leaks on re-render.
        this._chart?.destroy();

        // Helper: color names as string literals matching the ValueColor enum.

        const specs = [];
        if (rest > 0) specs.push({
          label: "REST",
          value: rest,
          color: "Neutral"
        });
        if (soap > 0) specs.push({
          label: "SOAP",
          value: soap,
          color: "Critical"
        });
        if (odata > 0) specs.push({
          label: "OData",
          value: odata,
          color: "Good"
        });
        this._chart = new InteractiveDonutChartCtor({
          tooltip,
          selectionEnabled: false
        });
        for (const spec of specs) {
          const seg = new InteractiveDonutChartSegmentCtor({
            label: spec.label,
            value: spec.value,
            displayedValue: String(spec.value),
            color: spec.color
          });
          this._chart.addSegment(seg);
        }

        // Empty the slot, then let UI5 render the chart in-place.
        container.innerHTML = "";
        this._chart.placeAt(container, "only");
      }, _err => {
        // Microchart library unavailable — render plain-text fallback.
        const container = this.getDomRef();
        if (!container) return;
        container.textContent = tooltip;
      });
    },
    exit: function _exit() {
      this._chart?.destroy();
      this._chart = undefined;
    },
    // Typed accessors — UI5 generates these at runtime; we declare them for tsc.
    getRest: function _getRest() {
      return this.getProperty("rest");
    },
    getSoap: function _getSoap() {
      return this.getProperty("soap");
    },
    getOdata: function _getOdata() {
      return this.getProperty("odata");
    }
  });
  return ProtocolMixMicroChart;
});
//# sourceMappingURL=ProtocolMixMicroChart-dbg.js.map
