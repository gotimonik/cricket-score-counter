import { useSyncExternalStore } from "react";
import { subscribeAdFree } from "../utils/adFree";
import { adsAllowed, isAdFreePage } from "../utils/adRules";

const always = () => true;

/**
 * adsAllowed() for components: follows signing in and out. The saved pages of
 * the website were made with ads, so the first drawing has them too (else
 * React finds another page than it expects); right after it they are gone.
 */
export const useAdsAllowed = (): boolean => useSyncExternalStore(subscribeAdFree, adsAllowed, always);

export const useHasAds = (pathname: string): boolean => {
  const allowed = useAdsAllowed();
  return allowed && !isAdFreePage(pathname);
};
