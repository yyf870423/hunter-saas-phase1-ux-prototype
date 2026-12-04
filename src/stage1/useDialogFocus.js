import { useEffect, useRef } from "react";

export function useDialogFocus(contentRef, open, onEscape) {
  const escapeRef = useRef(onEscape);
  escapeRef.current = onEscape;
  useEffect(() => {
    if (!open) return undefined;
    const dialog = contentRef.current?.closest('[role="dialog"]');
    if (!dialog) return undefined;
    const previousFocus = document.activeElement;
    const previousTabIndex = dialog.getAttribute("tabindex");
    dialog.setAttribute("tabindex", "-1");
    const controls = () => Array.from(dialog.querySelectorAll('button, a[href], input, select, textarea, [tabindex]'))
      .filter(element => element.tabIndex >= 0 && !element.matches(":disabled") && element.getClientRects().length);
    const focusFirst = () => (controls()[0] || dialog).focus({ preventScroll: true });
    const onKeyDown = event => {
      if (event.key === "Escape") {
        event.preventDefault(); event.stopImmediatePropagation();
        escapeRef.current();
      } else if (event.key === "Tab") {
        const items = controls(), first = items[0], last = items[items.length - 1];
        if (!items.length || !dialog.contains(document.activeElement) ||
          (event.shiftKey && document.activeElement === first) ||
          (!event.shiftKey && document.activeElement === last)) {
          event.preventDefault();
          (event.shiftKey ? last || dialog : first || dialog).focus({ preventScroll: true });
        }
      }
    };
    const onFocusIn = event => {
      if (!dialog.contains(event.target)) { event.stopImmediatePropagation(); focusFirst(); }
    };
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("focusin", onFocusIn, true);
    focusFirst();
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("focusin", onFocusIn, true);
      if (previousTabIndex === null) dialog.removeAttribute("tabindex");
      else dialog.setAttribute("tabindex", previousTabIndex);
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [contentRef, open]);
}
