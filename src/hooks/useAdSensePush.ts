import { useEffect, type RefObject } from "react";

/**
 * Requests an ad for one <ins class="adsbygoogle"> slot, exactly once, and
 * only once the slot actually has width.
 *
 * Why: calling adsbygoogle.push() blindly from an effect caused two
 * AdSense errors (shown as "Script error." in the dev overlay because
 * Google's script is cross-origin):
 *  - "All 'ins' elements ... already have ads in them": React StrictMode
 *    runs effects twice in development, so every slot pushed twice. We mark
 *    the element after pushing, so a re-run is a no-op.
 *  - "No slot size for availableWidth=0": the push happened before the slot
 *    was laid out (or while it was collapsed). We wait for a non-zero width
 *    with a ResizeObserver instead, which also avoids wasted ad requests in
 *    production.
 *  - push({}) fills whichever empty slot Google finds first, not this one;
 *    push({ element }) ties the request to this slot.
 */
// A slot Google hasn't taken up this long after its request is asked again.
const RETRY_AFTER_MS = 3000;
const MAX_ATTEMPTS = 3;

const isProcessed = (ins: HTMLElement) => Boolean(ins.getAttribute("data-adsbygoogle-status"));

/** Asks AdSense for an ad in this exact <ins> (not "the next empty slot"). */
const requestAd = (ins: HTMLElement) => {
  try {
    const w = window as unknown as { adsbygoogle?: unknown[] };
    (w.adsbygoogle = w.adsbygoogle || []).push({ element: ins });
  } catch {
    // AdSense errors must never break the page.
  }
};

export const useAdSensePush = (ref: RefObject<HTMLElement>, enabled: boolean) => {
  useEffect(() => {
    const ins = ref.current;
    if (!enabled || !ins) return undefined;

    let done = false;
    let retryTimer: number | undefined;

    // Requests pushed before adsbygoogle.js loaded (it loads after hydration)
    // were sometimes never picked up: on the home page only the first of
    // four banners was ever requested, so the lower ones kept showing the
    // scoring tip. If the slot still isn't taken up, ask again for it.
    const scheduleRetry = (attempt: number) => {
      retryTimer = window.setTimeout(() => {
        if (!ins.isConnected || isProcessed(ins) || ins.offsetWidth <= 0) return;
        requestAd(ins);
        if (attempt + 1 < MAX_ATTEMPTS) scheduleRetry(attempt + 1);
      }, RETRY_AFTER_MS * attempt);
    };

    const tryPush = () => {
      if (done) return;
      if (ins.dataset.adPushed || isProcessed(ins)) {
        done = true;
        return;
      }
      if (ins.offsetWidth <= 0) return;
      done = true;
      ins.dataset.adPushed = "1";
      requestAd(ins);
      scheduleRetry(1);
    };

    tryPush();
    let observer: ResizeObserver | undefined;
    if (!done && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => {
        tryPush();
        if (done) observer?.disconnect();
      });
      observer.observe(ins);
    }
    return () => {
      observer?.disconnect();
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
    };
  }, [ref, enabled]);
};
