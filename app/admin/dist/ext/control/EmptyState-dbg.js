sap.ui.define(["sap/ui/core/Control"], function (Control) {
  "use strict";

  /**
   * Reusable empty-state control that renders a sap.m.IllustratedMessage with an
   * optional action button.  Intended for use as a custom section / no-data content
   * in Fiori Elements List Reports (proposals U11/U39: actionable empty states).
   *
   * @namespace imposter.lab.admin.ext.control
   */
  const EmptyState = Control.extend("imposter.lab.admin.ext.control.EmptyState", {
    /** apiVersion 2 renderer: emits a single root <div> placeholder. */renderer: {
      apiVersion: 2,
      render(rm, control) {
        rm.openStart("div", control);
        rm.class("imposterEmptyState");
        rm.openEnd();
        rm.close("div");
      }
    },
    metadata: {
      properties: {
        /** Title shown inside the IllustratedMessage. */
        title: {
          type: "string",
          defaultValue: ""
        },
        /** Descriptive text shown below the title. */
        description: {
          type: "string",
          defaultValue: ""
        },
        /**
         * Illustration type string accepted by sap.m.IllustratedMessage
         * (e.g. "sapIllus-NoData", "sapIllus-NoEntries", "sapIllus-SearchEarth").
         */
        illustrationType: {
          type: "string",
          defaultValue: "sapIllus-NoData"
        },
        /**
         * Label for the action button.  When empty (the default) no button is rendered.
         */
        actionText: {
          type: "string",
          defaultValue: ""
        }
      },
      events: {
        /** Fired when the user presses the action button. */
        action: {}
      }
    },
    onAfterRendering: function _onAfterRendering() {
      const dom = this.getDomRef();
      if (!dom) return;

      // Destroy any previously mounted instance first (re-render / invalidate).
      this._illustratedMessage?.destroy();
      this._illustratedMessage = undefined;
      dom.innerHTML = "";

      // Load sap.m.IllustratedMessage and sap.m.Button via UI5's AMD require.
      sap.ui.require(["sap/m/IllustratedMessage", "sap/m/Button"], (IllustratedMessageClass, ButtonClass) => {
        // Guard: the control may have been destroyed between the require call
        // and this callback.
        const container = this.getDomRef();
        if (!container) return;
        const im = new IllustratedMessageClass({
          title: this.getTitle(),
          description: this.getDescription(),
          illustrationType: this.getIllustrationType()
        });
        const label = this.getActionText();
        if (label) {
          const btn = new ButtonClass({
            text: label,
            type: "Emphasized",
            press: () => {
              this.fireAction();
            }
          });
          im.addAdditionalContent(btn);
        }

        // Place the control into the already-rendered DOM node.
        im.placeAt(container);
        this._illustratedMessage = im;
      });
    },
    exit: function _exit() {
      this._illustratedMessage?.destroy();
      this._illustratedMessage = undefined;
    },
    // ── Typed property getters ────────────────────────────────────────────────
    getTitle: function _getTitle() {
      return this.getProperty("title");
    },
    getDescription: function _getDescription() {
      return this.getProperty("description");
    },
    getIllustrationType: function _getIllustrationType() {
      return this.getProperty("illustrationType");
    },
    getActionText: function _getActionText() {
      return this.getProperty("actionText");
    },
    // ── Typed event helper ───────────────────────────────────────────────────
    /** Fire the "action" event (convenience wrapper for external callers). */
    fireAction: function _fireAction() {
      return this.fireEvent("action");
    }
  });
  return EmptyState;
});
//# sourceMappingURL=EmptyState-dbg.js.map
