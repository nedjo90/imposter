import Control from "sap/ui/core/Control";
import type RenderManager from "sap/ui/core/RenderManager";
import type InteractiveDonutChart from "sap/suite/ui/microchart/InteractiveDonutChart";
import type InteractiveDonutChartSegment from "sap/suite/ui/microchart/InteractiveDonutChartSegment";
import type { ValueColor } from "sap/m/library";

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
export default class ProtocolMixMicroChart extends Control {
  static readonly metadata = {
    properties: {
      rest:  { type: "int", defaultValue: 0 },
      soap:  { type: "int", defaultValue: 0 },
      odata: { type: "int", defaultValue: 0 },
    },
  };

  static renderer = {
    apiVersion: 2,
    render(rm: RenderManager, control: ProtocolMixMicroChart): void {
      rm.openStart("div", control);
      rm.class("imposterProtocolMixMicroChart");
      rm.openEnd();
      rm.close("div");
    },
  };

  /** Child chart instance managed imperatively after the first render. */
  private _chart?: InteractiveDonutChart;

  onAfterRendering(): void {
    const dom = this.getDomRef() as HTMLElement | null;
    if (!dom) return;

    const rest  = this.getRest();
    const soap  = this.getSoap();
    const odata = this.getOdata();
    const tooltip = `rest ${rest} · soap ${soap} · odata ${odata}`;

    sap.ui.require(
      [
        "sap/suite/ui/microchart/InteractiveDonutChart",
        "sap/suite/ui/microchart/InteractiveDonutChartSegment",
      ],
      (
        InteractiveDonutChartCtor: typeof InteractiveDonutChart,
        InteractiveDonutChartSegmentCtor: typeof InteractiveDonutChartSegment
      ) => {
        // Guard: control may have been destroyed while the require was in flight.
        const container = this.getDomRef() as HTMLElement | null;
        if (!container) return;

        // Dispose previous instance to avoid leaks on re-render.
        this._chart?.destroy();

        // Helper: color names as string literals matching the ValueColor enum.
        type SegmentColor = ValueColor | keyof typeof ValueColor;

        interface SegmentSpec {
          label: string;
          value: number;
          color: SegmentColor;
        }

        const specs: SegmentSpec[] = [];
        if (rest  > 0) specs.push({ label: "REST",  value: rest,  color: "Neutral"  });
        if (soap  > 0) specs.push({ label: "SOAP",  value: soap,  color: "Critical" });
        if (odata > 0) specs.push({ label: "OData", value: odata, color: "Good"     });

        this._chart = new InteractiveDonutChartCtor({
          tooltip,
          selectionEnabled: false,
        });

        for (const spec of specs) {
          const seg = new InteractiveDonutChartSegmentCtor({
            label:          spec.label,
            value:          spec.value,
            displayedValue: String(spec.value),
            color:          spec.color,
          });
          this._chart.addSegment(seg);
        }

        // Empty the slot, then let UI5 render the chart in-place.
        container.innerHTML = "";
        this._chart.placeAt(container, "only");
      },
      (_err: Error) => {
        // Microchart library unavailable — render plain-text fallback.
        const container = this.getDomRef() as HTMLElement | null;
        if (!container) return;
        container.textContent = tooltip;
      }
    );
  }

  exit(): void {
    this._chart?.destroy();
    this._chart = undefined;
  }

  // Typed accessors — UI5 generates these at runtime; we declare them for tsc.
  getRest(): number {
    return this.getProperty("rest") as number;
  }
  getSoap(): number {
    return this.getProperty("soap") as number;
  }
  getOdata(): number {
    return this.getProperty("odata") as number;
  }
}
