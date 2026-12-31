import React from "react";
import { useLocation } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import { useHasAds } from "../hooks/useHasAds";
import { hasAds } from "../utils/adRules";
import AppLoader from "./AppLoader";

/** Google's ad script is on this page. Once it is, only a real page load gets rid of it. */
const googleAdsLoaded = () =>
  typeof document !== "undefined" && document.querySelector('script[src*="adsbygoogle.js"]') !== null;

/**
 * Website: keeps Google's automatic ads (side rails, bar at the bottom,
 * full-screen) off the pages in utils/adRules.ts that never have ads, and off
 * every page for an account without ads.
 *
 * Going Home -> New match doesn't load a new page, so the ads and the script
 * from Home came along. Such a page is loaded for real instead, before any of
 * it is drawn, and there the script is never loaded. The address and the
 * router's state survive that. It can't go round in circles: the page the
 * browser opened with isn't loaded again until they have been elsewhere.
 *
 * Without a connection it isn't loaded again (scoring must go on); then, and
 * whatever else Google adds, the ads are hidden (data-no-ads in global.css).
 */
const AdFreePageGate: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { pathname } = useLocation();
  const openedWith = React.useRef<string | null>(pathname);
  const adFree = !useHasAds(pathname);

  // Decided once per page, so a script that arrives later can't interrupt a match, and
  // signing in with an account without ads waits for the next page.
  const loadAgain = React.useMemo(
    () => !hasAds(pathname) && pathname !== openedWith.current && !Capacitor.isNativePlatform() && navigator.onLine !== false && googleAdsLoaded(),
    [pathname],
  );

  React.useLayoutEffect(() => {
    // Once they have left it, coming back counts as going to a new page.
    if (pathname !== openedWith.current) openedWith.current = null;
    document.documentElement.toggleAttribute("data-no-ads", adFree);
    if (loadAgain) window.location.reload();
  }, [pathname, adFree, loadAgain]);

  return loadAgain ? <AppLoader variant="page" /> : children;
};

export default AdFreePageGate;
