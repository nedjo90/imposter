import Control from "sap/ui/core/Control";
import type RenderManager from "sap/ui/core/RenderManager";
import type IllustratedMessage from "sap/m/IllustratedMessage";
import type Button from "sap/m/Button";

/**
 * Reusable empty-state control that renders a sap.m.IllustratedMessage with an
 * optional action button.  Intended for use as a custom section / no-data content
 * in Fiori Elements List Reports (proposals U11/U39: actionable empty states).
 *
 * @namespace imposter.lab.admin.ext.control
 */
export default class EmptyState extends Control {
  static readonly metadata = {
    properties: {
      /** Title shown inside the IllustratedMessage. */
      title: { type: "string", defaultValue: "" },
      /** Descriptive text shown below the title. */
      description: { type: "string", defaultValue: "" },
      /**
       * Illustration type string accepted by sap.m.IllustratedMessage
       * (e.g. "sapIllus-NoData", "sapIllus-NoEntries", "sapIllus-SearchEarth").
       */
      illustrationType: { type: "string", defaultValue: "sapIllus-NoData" },
      /**
       * Label for the action button.  When empty (the default) no button is rendered.
       */
      actionText: { type: "string", defaultValue: "" },
    },
    events: {
      /** Fired when the user presses the action button. */
      action: {},
    },
  };

  /** apiVersion 2 renderer: emits a single root <div> placeholder. */
  static renderer = {
    apiVersion: 2,
    render(rm: RenderManager, control: EmptyState): void {
      rm.openStart("div", control);
      rm.class("imposterEmptyState");
      rm.openEnd();
      rm.close("div");
    },
  };

  /** Holds the IllustratedMessage instance so we can destroy it with the control. */
  private _illustratedMessage?: IllustratedMessage;

  onAfterRendering(): void {
    const dom = this.getDomRef() as HTMLElement | null;
    if (!dom) return;

    // Destroy any previously mounted instance first (re-render / invalidate).
    this._illustratedMessage?.destroy();
    this._illustratedMessage = undefined;
    dom.innerHTML = "";

    // Load sap.m.IllustratedMessage and sap.m.Button via UI5's AMD require.
    sap.ui.require(
      ["sap/m/IllustratedMessage", "sap/m/Button"],
      (
        IllustratedMessageClass: typeof IllustratedMessage,
        ButtonClass: typeof Button,
      ) => {
        // Guard: the control may have been destroyed between the require call
        // and this callback.
        const container = this.getDomRef() as HTMLElement | null;
        if (!container) return;

        const im = new IllustratedMessageClass({
          title: this.getTitle(),
          description: this.getDescription(),
          illustrationType: this.getIllustrationType(),
        });

        const label = this.getActionText();
        if (label) {
          const btn = new ButtonClass({
            text: label,
            type: "Emphasized",
            press: () => {
              this.fireAction();
            },
          });
          im.addAdditionalContent(btn);
        }

        // Place the control into the already-rendered DOM node.
        im.placeAt(container);
        this._illustratedMessage = im;
      },
    );
  }

  exit(): void {
    this._illustratedMessage?.destroy();
    this._illustratedMessage = undefined;
  }

  // ── Typed property getters ────────────────────────────────────────────────

  getTitle(): string {
    return this.getProperty("title") as string;
  }

  getDescription(): string {
    return this.getProperty("description") as string;
  }

  getIllustrationType(): string {
    return this.getProperty("illustrationType") as string;
  }

  getActionText(): string {
    return this.getProperty("actionText") as string;
  }

  // ── Typed event helper ───────────────────────────────────────────────────

  /** Fire the "action" event (convenience wrapper for external callers). */
  fireAction(): this {
    return this.fireEvent("action") as this;
  }
}
