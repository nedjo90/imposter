sap.ui.define(["sap/ui/core/Control"], function (Control) {
  "use strict";

  /**
   * Fiori Elements extension — a reusable UI5 custom control (TypeScript) that
   * renders a Harvey-Ball micro-chart showing the live/draft/error status mix of
   * a project.  When the optional `sap.suite.ui.microchart` library is present at
   * runtime the control renders a proper HarveyBallMicroChart; otherwise it
   * degrades gracefully to a plain-text fraction label.
   *
   * @namespace imposter.lab.admin.ext.control
   */
  const StatusMixMicroChart = Control.extend("imposter.lab.admin.ext.control.StatusMixMicroChart", {
    renderer: {
      apiVersion: 2,
      render(rm, control) {
        rm.openStart("div", control);
        rm.class("imposterStatusMixMicroChart");
        rm.openEnd();
        rm.close("div");
      }
    },
    metadata: {
      properties: {
        live: {
          type: "int",
          defaultValue: 0
        },
        draft: {
          type: "int",
          defaultValue: 0
        },
        error: {
          type: "int",
          defaultValue: 0
        },
        total: {
          type: "int",
          defaultValue: 0
        }
      }
    },
    onAfterRendering: function _onAfterRendering() {
      const dom = this.getDomRef();
      if (!dom) return;
      const live = this.getLive();
      const draft = this.getDraft();
      const error = this.getError();
      const total = this.getTotal();
      const tooltip = `live ${live} · draft ${draft} · error ${error}`;
      sap.ui.require(["sap/suite/ui/microchart/HarveyBallMicroChart", "sap/suite/ui/microchart/HarveyBallMicroChartItem"], (HarveyBallMicroChartCtor, HarveyBallMicroChartItemCtor) => {
        // Guard: control may have been destroyed while the require was in flight.
        const container = this.getDomRef();
        if (!container) return;

        // Dispose previous instance to avoid leaks on re-render.
        this._chart?.destroy();
        const item = new HarveyBallMicroChartItemCtor({
          fraction: live,
          color: "Good"
        });
        this._chart = new HarveyBallMicroChartCtor({
          total,
          tooltip,
          items: [item],
          isResponsive: true
        });

        // Empty the slot, then let UI5 render the chart in-place.
        container.innerHTML = "";
        this._chart.placeAt(container, "only");
      }, _err => {
        // Microchart library unavailable — render plain-text fallback.
        const container = this.getDomRef();
        if (!container) return;
        container.textContent = `${live}/${total} live`;
      });
    },
    exit: function _exit() {
      this._chart?.destroy();
      this._chart = undefined;
    },
    // Typed accessors — UI5 generates these at runtime; we declare them for tsc.
    getLive: function _getLive() {
      return this.getProperty("live");
    },
    getDraft: function _getDraft() {
      return this.getProperty("draft");
    },
    getError: function _getError() {
      return this.getProperty("error");
    },
    getTotal: function _getTotal() {
      return this.getProperty("total");
    }
  });
  return StatusMixMicroChart;
});
//# sourceMappingURL=StatusMixMicroChart-dbg.js.map
