import React, { useLayoutEffect, useRef, useState } from "react";
import { Box } from "@mui/material";
import { Capacitor } from "@capacitor/core";
import { useAdSensePush } from "../hooks/useAdSensePush";

// Fixed banner height (px). 250 fits the most common creatives: 300x250 on
// phones, 970x250 / 728x90 on wider screens. Keep in sync with
// .adsense-fixed-slot in src/css/global.css.
const AD_SLOT_HEIGHT = 250;

interface AdSenseBannerProps {
  show: boolean;
  minContentLength?: number;
  /** Element whose text is counted for minContentLength (default: body). */
  measureSelector?: string;
}

const AdSenseBanner: React.FC<AdSenseBannerProps> = ({
  show,
  minContentLength = 500,
  measureSelector,
}) => {
  // AdSense is for the website only. Inside the iOS/Android app the page is
  // served from a local origin AdSense can't serve to (and AdSense isn't
  // allowed in app web views - the app uses native AdMob instead), so the
  // slot only ever rendered as empty reserved space there.
  // Checked in useLayoutEffect below (not here) so the first render still
  // matches the prerendered HTML and hydration isn't disturbed; the slot is
  // removed before the first paint.
  const adsEnabled = process.env.REACT_APP_ENABLE_ADS === "true";

  const pathname =
    typeof window !== "undefined" ? window.location.pathname : "";

  const isBlockedUtilityRoute = [
    "/create-game",
  ].includes(pathname);

  // We can't know how much text THIS render has put on the page until
  // after it has actually committed to the DOM — reading
  // `document.body.innerText` synchronously during render only ever sees
  // the previous commit's content. That was causing a real bug: on a
  // content-rich page like Home, the first render would (incorrectly) come
  // up short, so the ad's reserved space was absent on first paint, then
  // popped in a moment later once some later render re-evaluated the check
  // against the now-current DOM — pushing everything below it (including
  // the footer) down.
  //
  // Instead, assume the page is content-rich by default (true for the
  // overwhelming majority of pages that render this component, and matches
  // what's already in the prerendered markup) and only correct DOWN to
  // hidden via useLayoutEffect — which runs before the browser paints — if
  // a page genuinely turns out to be too thin. The reserved space is either
  // there from the very first frame or never shown at all; it's never
  // added after the fact.
  //
  // Exception: banners that measure one element (`measureSelector`, the
  // page-bottom ad on short pages like login or a form) start hidden and
  // only appear once that element has enough text. Their prerendered HTML
  // has no ad box, so starting visible here made the browser's first render
  // add a box the HTML didn't have: hydration failed (React #418/#422) and
  // the whole page was re-drawn.
  const [isContentRich, setIsContentRich] = useState(!measureSelector);

  useLayoutEffect(() => {
    // The prerender snapshot must hold this component's FIRST render, which
    // is what the browser renders before hydrating. Correcting the state
    // here during prerender (the page can be short at snapshot time) put a
    // different box in the HTML than the browser's first render: #418.
    if (typeof navigator !== "undefined" && navigator.userAgent === "ReactSnap") {
      return undefined;
    }
    const isRich = () => {
      if (typeof document === "undefined" || !document.body) return false;
      const el = measureSelector
        ? document.querySelector<HTMLElement>(measureSelector)
        : document.body;
      return !!el && el.innerText.length > minContentLength;
    };
    if (Capacitor.isNativePlatform()) {
      setIsContentRich(false);
      return undefined;
    }
    if (isRich()) {
      setIsContentRich(true);
      return undefined;
    }
    setIsContentRich(false);
    // Pages that load their content from the API (a tournament, a player
    // profile, a live match) are still empty at this point. Check again for
    // a few seconds; the slot only appears once the page really has content,
    // so a thin or private page never gets an ad.
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      if (isRich()) {
        setIsContentRich(true);
        window.clearInterval(timer);
      } else if (tries >= 12) {
        window.clearInterval(timer);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [minContentLength, measureSelector, pathname]);

  const shouldRender =
    adsEnabled &&
    show &&
    isContentRich &&
    !isBlockedUtilityRoute;

  const insRef = useRef<HTMLModElement>(null);
  useAdSensePush(insRef, shouldRender);

  // Reserve a fixed-height box for the ad from the very first paint (it is
  // in the prerendered HTML too), so nothing below it moves when Google
  // fills it. This used to be `minHeight: 'auto'` with a full-width
  // "auto" format unit: the slot started at 0px and grew to whatever size
  // Google picked (often 300px+ on phones), pushing the rest of the page
  // down -- a big part of the site's poor CLS in Search Console.
  // The height lives in global.css (.adsense-fixed-slot). data-ad-format
  // and data-full-width-responsive are left off on purpose: that is
  // Google's documented way to make a responsive unit fill an exact size
  // instead of choosing its own height.
  const reservedHeight = shouldRender ? AD_SLOT_HEIGHT : 0;

  return (
    <Box
      sx={{
        width: "100%",
        maxWidth: 1100, // same width as the page content above it
        mx: "auto",
        px: { xs: 0, sm: 2 },
        boxSizing: "border-box",
        height: reservedHeight,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        overflow: "hidden",
        position: "relative",
      }}
    >
      {shouldRender && (
        <ins
          ref={insRef}
          className="adsbygoogle adsense-centered adsense-fixed-slot"
          style={{
            display: "block",
            width: "100%",
            height: AD_SLOT_HEIGHT,
            textAlign: "center",
            position: "relative",
            zIndex: 1,
          }}
          data-ad-client="ca-pub-6031242056409187"
          data-ad-slot="3168855636"
        />
      )}
    </Box>
  );
};

export default AdSenseBanner;
