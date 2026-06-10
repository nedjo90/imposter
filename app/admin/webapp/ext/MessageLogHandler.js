sap.ui.define(["sap/m/MessageItem", "sap/m/MessagePopover", "sap/m/MessageToast", "sap/ui/core/Messaging", "sap/ui/core/message/Message", "sap/ui/core/message/MessageType"], function (MessageItem, MessagePopover, MessageToast, Messaging, Message, MessageType) {
  "use strict";

  /** Read a translated text from the app's "i18n" ResourceModel. */
  function t(api, key, args) {
    const model = api.getModel("i18n");
    const bundle = model?.getResourceBundle();
    return bundle?.getText(key, args) ?? key;
  }

  /**
   * Standalone module for message log / import-report feedback.
   *
   * Exports:
   *  - onShowMessages        — custom action handler (this = ExtensionAPI); opens global MessagePopover (U43)
   *  - reportImportResult    — pushes Success + Warning messages then opens the popover (U41)
   *  - runWithFeedback       — wraps an async action with busy/disable guard + MessageToast (U44)
   *
   * @namespace imposter.lab.admin.ext
   */

  // ── Module-level singleton ────────────────────────────────────────────────────

  let popover;

  // ── Internal helpers ──────────────────────────────────────────────────────────

  /**
   * Lazily create and return the singleton MessagePopover.
   * The popover is bound to sap/ui/core/Messaging's message model ("message>/").
   */
  function getOrCreatePopover() {
    if (popover) return popover;
    popover = new MessagePopover({
      items: {
        path: "message>/",
        template: new MessageItem({
          title: "{message>message}",
          type: "{message>type}",
          description: "{message>description}",
          subtitle: "{message>additionalText}"
        })
      }
    });
    popover.setModel(Messaging.getMessageModel(), "message");
    return popover;
  }

  // ── Exported action handler ───────────────────────────────────────────────────

  /**
   * Custom action handler: opens the global MessagePopover anchored to the
   * event source button.  `this` is the page ExtensionAPI (ListReport).
   *
   * Registered in the manifest as a custom action:
   *   "handler": "imposter.lab.admin.ext.MessageLogHandler.onShowMessages"
   */
  function onShowMessages() {
    // The ExtensionAPI exposes getView() inherited from ControllerExtension; use
    // the page root element as the popover anchor when no button is at hand.
    const view = this.getView();
    const domRef = view?.getDomRef();
    if (!domRef) {
      MessageToast.show(t(this, "msgNoMessages"));
      return;
    }
    // Build a transient sap.m.Button-compatible anchor from the DOM element.
    // MessagePopover.openBy requires a Control; we use a dummy ManagedObject
    // wrapper only if we cannot resolve a proper Button.  In practice, Fiori
    // custom actions always pass the event through which we can reach the source
    // Control.  Here we expose a direct overload that callers with a Control can
    // use instead.
    const p = getOrCreatePopover();
    p.toggle(domRef);
  }

  /**
   * Open the MessagePopover anchored to a given Control (e.g. a toolbar Button).
   * Intended to be called programmatically from other handlers after messages are added.
   */
  function openPopover(anchor) {
    getOrCreatePopover().openBy(anchor);
  }

  // ── U41: reportImportResult ───────────────────────────────────────────────────

  /**
   * Push a structured import summary into the global Messaging model and open
   * the MessagePopover so the user can inspect each entry.
   *
   * - One `Success` message for the number of successfully imported records.
   * - One `Warning` message per skipped reason (or a single generic warning when
   *   there are skipped records but no reasons are provided).
   *
   * @param api    The page ExtensionAPI — used to anchor the popover.
   * @param result Import statistics returned by the server action.
   * @param anchor Optional Control to anchor the popover to; falls back to a
   *               view-root lookup via the ExtensionAPI when omitted.
   */
  function reportImportResult(api, result, anchor) {
    const messages = [];
    messages.push(new Message({
      message: t(api, "msgImportComplete", [result.imported]),
      type: MessageType.Success,
      persistent: true
    }));
    if (result.skipped > 0) {
      const reasons = result.reasons ?? [];
      if (reasons.length > 0) {
        reasons.forEach(reason => {
          messages.push(new Message({
            message: t(api, "msgSkippedReason", [reason]),
            type: MessageType.Warning,
            persistent: true
          }));
        });
      } else {
        messages.push(new Message({
          message: t(api, "msgSkippedCount", [result.skipped]),
          type: MessageType.Warning,
          persistent: true
        }));
      }
    }
    Messaging.addMessages(messages);

    // Open the popover anchored to the supplied Control, or fall back to the
    // view's root DOM element (same approach as onShowMessages).
    if (anchor) {
      openPopover(anchor);
      return;
    }
    const view = api.getView();
    const domRef = view?.getDomRef();
    if (domRef) {
      getOrCreatePopover().toggle(domRef);
    }
  }

  // ── U44: runWithFeedback ──────────────────────────────────────────────────────

  /**
   * Wrap an async operation with deterministic UX feedback:
   *  1. Disables `button` immediately (prevents double-click).
   *  2. Sets `button` busy while work() is in progress.
   *  3. On success: shows the returned string via MessageToast.
   *  4. On failure: shows the error message via MessageToast.
   *  5. Always re-enables and un-busies `button` when done.
   *
   * @param button The UI5 Control (typically a Button) triggering the action.
   * @param work   Async factory; resolves with a user-visible success message.
   */
  async function runWithFeedback(button, work) {
    button.setProperty("enabled", false, true);
    button.setBusy(true);
    try {
      const message = await work();
      MessageToast.show(message);
    } catch (err) {
      MessageToast.show(err.message ?? String(err));
    } finally {
      button.setBusy(false);
      button.setProperty("enabled", true, true);
    }
  }
  var __exports = {
    __esModule: true
  };
  __exports.onShowMessages = onShowMessages;
  __exports.reportImportResult = reportImportResult;
  __exports.runWithFeedback = runWithFeedback;
  return __exports;
});