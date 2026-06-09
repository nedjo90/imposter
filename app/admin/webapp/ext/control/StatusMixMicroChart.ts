import Control from "sap/ui/core/Control";
import type RenderManager from "sap/ui/core/RenderManager";
import type HarveyBallMicroChart from "sap/suite/ui/microchart/HarveyBallMicroChart";
import type HarveyBallMicroChartItem from "sap/suite/ui/microchart/HarveyBallMicroChartItem";

/**
 * Fiori Elements extension — a reusable UI5 custom control (TypeScript) that
 * renders a Harvey-Ball micro-chart showing the live/draft/error status mix of
 * a project.  When the optional `sap.suite.ui.microchart` library is present at
 * runtime the control renders a proper HarveyBallMicroChart; otherwise it
 * degrades gracefully to a plain-text fraction label.
 *
 * @namespace imposter.lab.admin.ext.control
 */
export default class StatusMixMicroChart extends Control {
  static readonly metadata = {
    properties: {
      live:  { type: "int", defaultValue: 0 },
      draft: { type: "int", defaultValue: 0 },
      error: { type: "int", defaultValue: 0 },
      total: { type: "int", defaultValue: 0 },
    },
  };

  static renderer = {
    apiVersion: 2,
    render(rm: RenderManager, control: StatusMixMicroChart): void {
      rm.openStart("div", control);
      rm.class("imposterStatusMixMicroChart");
      rm.openEnd();
      rm.close("div");
    },
  };

  /** Child chart instance managed imperatively after the first render. */
  private _chart?: HarveyBallMicroChart;

  onAfterRendering(): void {
    const dom = this.getDomRef() as HTMLElement | null;
    if (!dom) return;

    const live  = this.getLive();
    const draft = this.getDraft();
    const error = this.getError();
    const total = this.getTotal();
    const tooltip = `live ${live} · draft ${draft} · error ${error}`;

    sap.ui.require(
      [
        "sap/suite/ui/microchart/HarveyBallMicroChart",
        "sap/suite/ui/microchart/HarveyBallMicroChartItem",
      ],
      (
        HarveyBallMicroChartCtor: typeof HarveyBallMicroChart,
        HarveyBallMicroChartItemCtor: typeof HarveyBallMicroChartItem
      ) => {
        // Guard: control may have been destroyed while the require was in flight.
        const container = this.getDomRef() as HTMLElement | null;
        if (!container) return;

        // Dispose previous instance to avoid leaks on re-render.
        this._chart?.destroy();

        const item = new HarveyBallMicroChartItemCtor({
          fraction: live,
          color: "Good",
        });

        this._chart = new HarveyBallMicroChartCtor({
          total,
          tooltip,
          items: [item],
          isResponsive: true,
        });

        // Empty the slot, then let UI5 render the chart in-place.
        container.innerHTML = "";
        this._chart.placeAt(container, "only");
      },
      (_err: Error) => {
        // Microchart library unavailable — render plain-text fallback.
        const container = this.getDomRef() as HTMLElement | null;
        if (!container) return;
        container.textContent = `${live}/${total} live`;
      }
    );
  }

  exit(): void {
    this._chart?.destroy();
    this._chart = undefined;
  }

  // Typed accessors — UI5 generates these at runtime; we declare them for tsc.
  getLive(): number {
    return this.getProperty("live") as number;
  }
  getDraft(): number {
    return this.getProperty("draft") as number;
  }
  getError(): number {
    return this.getProperty("error") as number;
  }
  getTotal(): number {
    return this.getProperty("total") as number;
  }
}
