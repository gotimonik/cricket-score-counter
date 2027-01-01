import { useSyncExternalStore } from "react";
import { subscribeAdFree } from "../utils/adFree";
import { adsAllowed, isAdFreePage } from "../utils/adRules";

const always = () => true;

/*
 * A saved page (scripts/prerender.js) is taken over by React in two steps:
 * first the frame, then the page inside it. Taking the ads away between the
 * two (premium accounts, "no ads for 24 hours") made React throw the saved
 * page away and draw it again. So that waits until the page is done; Google's
 * script isn't loaded before then either.
 */
let waits = false;
const waiting = new Set<() => void>();

/** index.tsx: this visit starts with a saved page. */
export const savedPageStarts = (): void => {
  waits = true;
};

/** App.tsx: the saved page is React's now. */
export const savedPageIsReady = (): void => {
  if (!waits) return;
  waits = false;
  Array.from(waiting).forEach((listener) => listener());
  waiting.clear();
};

const subscribe = (listener: () => void): (() => void) => {
  const stop = subscribeAdFree(listener);
  if (waits) waiting.add(listener);
  return () => {
    waiting.delete(listener);
    stop();
  };
};

const allowedNow = (): boolean => waits || adsAllowed();

/**
 * adsAllowed() for components: follows signing in and out. The saved pages of
 * the website were made with ads, so the first drawing has them too (else
 * React finds another page than it expects); right after it they are gone.
 */
export const useAdsAllowed = (): boolean => useSyncExternalStore(subscribe, allowedNow, always);

export const useHasAds = (pathname: string): boolean => {
  const allowed = useAdsAllowed();
  return allowed && !isAdFreePage(pathname);
};
