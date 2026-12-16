import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";

/**
 * Removes AdSense "ad intents" links that Google drops inside our buttons
 * and links.
 *
 * Auto ads' intent-driven formats add underlined search links (for example
 * "Stream Cricket") next to words on the page. They come as
 * `.google-anno-sc` elements with `display: inline !important` set inline,
 * so CSS can't hide them. When one lands inside a button or tab (it was
 * appearing inside the "Grounds & fielding" tab), it breaks the button's
 * layout and a tap there opens a Google search instead of doing what the
 * button says. Ones in normal paragraph text are left alone.
 *
 * The cleaner fix is in AdSense: Ads -> By site -> Edit -> Auto ads ->
 * turn off "Intent-driven formats" (or add excluded areas); this covers it
 * either way.
 */
const CONTROL_SELECTOR = "a, button, [role='button'], [role='tab'], select, label";
const INTENT_SELECTOR = ".google-anno-sc";

const removeIntentsInControls = (root: ParentNode) => {
  root.querySelectorAll<HTMLElement>(INTENT_SELECTOR).forEach((el) => {
    // closest() on the parent: the intent element itself has role="link".
    if (el.parentElement?.closest(CONTROL_SELECTOR)) el.remove();
  });
};

export function useKeepAdIntentsOutOfControls() {
  useEffect(() => {
    if (
      typeof document === "undefined" ||
      typeof MutationObserver === "undefined" ||
      Capacitor.isNativePlatform()
    ) {
      return undefined;
    }
    removeIntentsInControls(document.body);
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        m.addedNodes.forEach((node) => {
          if (!(node instanceof HTMLElement)) return;
          if (node.matches(INTENT_SELECTOR)) {
            if (node.parentElement?.closest(CONTROL_SELECTOR)) node.remove();
          } else if (node.querySelector(INTENT_SELECTOR)) {
            removeIntentsInControls(node);
          }
        });
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
}
