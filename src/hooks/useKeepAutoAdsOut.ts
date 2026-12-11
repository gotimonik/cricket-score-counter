import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";

/**
 * Keeps AdSense Auto ads out of one area of a page (used for the Home top
 * section: live score bar, hero, main buttons and feature cards).
 *
 * Auto ads choose their own in-page spots, and on mobile Google was putting
 * an ad / "Discover more" related-search block between the live score bar
 * and the hero. Nothing in this area renders an ad slot of ours, so any ad
 * that appears inside it was inserted by Auto ads. We take it out as soon
 * as it is inserted, before it is filled, so the first screen people see
 * stays ad-free.
 *
 * The cleaner long-term fix is AdSense -> Ads -> By site -> Edit ->
 * "Excluded areas" for the Home page, which stops Google placing them there
 * at all; this hook covers it either way.
 */
const isAutoAdNode = (node: Node): node is HTMLElement =>
  node instanceof HTMLElement &&
  (node.classList.contains("google-auto-placed") ||
    node.matches("ins.adsbygoogle") ||
    !!node.querySelector(".google-auto-placed, ins.adsbygoogle"));

export function useKeepAutoAdsOut(selector: string) {
  useEffect(() => {
    if (typeof document === "undefined" || Capacitor.isNativePlatform()) {
      return undefined;
    }
    const area = document.querySelector<HTMLElement>(selector);
    if (!area || typeof MutationObserver === "undefined") return undefined;

    const removeAds = (root: ParentNode) => {
      root
        .querySelectorAll<HTMLElement>(".google-auto-placed, ins.adsbygoogle")
        .forEach((el) => {
          const wrapper = el.closest<HTMLElement>(".google-auto-placed") ?? el;
          if (area.contains(wrapper) && wrapper !== area) wrapper.remove();
        });
    };

    // Anything already placed before this ran.
    removeAds(area);

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        m.addedNodes.forEach((node) => {
          if (!isAutoAdNode(node)) return;
          if (node.isConnected && area.contains(node)) {
            if (
              node.classList.contains("google-auto-placed") ||
              node.matches("ins.adsbygoogle")
            ) {
              node.remove();
            } else {
              removeAds(node);
            }
          }
        });
      }
    });
    observer.observe(area, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [selector]);
}
