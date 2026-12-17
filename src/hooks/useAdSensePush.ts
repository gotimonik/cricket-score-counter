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

// ---- Page-wide re-request of slots Google never picked up ----------------
// Requests queued before adsbygoogle.js loaded (it loads after hydration)
// were often dropped: on the home page only the first of four banners was
// ever requested, so the lower ones kept showing the scoring tip. A retry
// timer per component didn't help: React re-running the effect cleared it.
// So one page-level loop checks every requested slot and asks again for any
// that Google hasn't taken up, a few times per slot.
const SWEEP_EVERY_MS = 2500;
const SWEEP_FOR_MS = 30_000; // after the most recent new request
const MAX_ATTEMPTS = 3;
let sweepTimer: number | undefined;
let sweepUntil = 0;

const sweep = () => {
  const w = window as unknown as { adsbygoogle?: { loaded?: boolean } };
  // Only once Google's script is running; before that a push just queues.
  if (w.adsbygoogle?.loaded) {
    document.querySelectorAll<HTMLElement>("ins.adsbygoogle[data-ad-pushed]").forEach((ins) => {
      if (isProcessed(ins) || ins.offsetWidth <= 0) return;
      const attempts = Number(ins.dataset.adAttempts || "1");
      if (attempts >= MAX_ATTEMPTS) return;
      ins.dataset.adAttempts = String(attempts + 1);
      requestAd(ins);
    });
  }
  if (Date.now() < sweepUntil) {
    sweepTimer = window.setTimeout(sweep, SWEEP_EVERY_MS);
  } else {
    sweepTimer = undefined;
  }
};

const startSweep = () => {
  sweepUntil = Date.now() + SWEEP_FOR_MS;
  if (sweepTimer === undefined) sweepTimer = window.setTimeout(sweep, SWEEP_EVERY_MS);
};

export const useAdSensePush = (ref: RefObject<HTMLElement>, enabled: boolean) => {
  useEffect(() => {
    const ins = ref.current;
    if (!enabled || !ins) return undefined;

    let done = false;
    const tryPush = () => {
      if (done) return;
      if (ins.dataset.adPushed || isProcessed(ins)) {
        done = true;
        startSweep(); // a re-render: make sure a lost request is retried
        return;
      }
      if (ins.offsetWidth <= 0) return;
      done = true;
      ins.dataset.adPushed = "1";
      ins.dataset.adAttempts = "1";
      requestAd(ins);
      startSweep();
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
    return () => observer?.disconnect();
  }, [ref, enabled]);
};
