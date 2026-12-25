import React from "react";
import { useLocation } from "react-router-dom";
import { setBannerWanted, useAdMob } from "../hooks/useAdMob";
import { subscribeAdFree } from "../utils/adFree";
import { hasAds, isBreakAfterWatching, watchedMatch } from "../utils/adRules";

// The full-screen pages (TV view...) have their own copy of this component,
// so what must survive the change of page lives out here.
let here = { pathname: "", since: 0 };

/** The apps' banner: on every page that may have ads. The website has its own (AdSense). */
function AdBannerController() {
  const { pathname } = useLocation();
  const { showInterstitial } = useAdMob();
  const interstitial = React.useRef(showInterstitial);
  interstitial.current = showInterstitial;

  React.useEffect(() => {
    setBannerWanted(hasAds(pathname));
    const last = here;
    const match = watchedMatch(pathname);
    // From the live page to TV view and back is still the same match.
    const same = Boolean(match) && match === watchedMatch(last.pathname);
    here = { pathname, since: same ? last.since : Date.now() };
    if (isBreakAfterWatching(last.pathname, pathname, Date.now() - last.since)) void interstitial.current();
  }, [pathname]);

  // "No ads for 24 hours" starts or is over while the page stays the same.
  React.useEffect(() => subscribeAdFree(() => setBannerWanted(hasAds(pathname))), [pathname]);

  return null;
}

export default AdBannerController;
