import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Box, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Capacitor } from "@capacitor/core";
import { useAdSensePush } from "../hooks/useAdSensePush";

// Fixed banner height (px). 250 fits the most common creatives: 300x250 on
// phones, 970x250 / 728x90 on wider screens. Keep in sync with
// .adsense-fixed-slot in src/css/global.css.
const AD_SLOT_HEIGHT = 250;

// Shown in the reserved box until an ad fills it, and kept when AdSense has
// no ad for the slot, so the space never reads as a blank gap. It is plain
// site content (a scoring tip), not styled like an ad, and it is hidden
// once an ad fills so nothing of ours sits under the creative.
const SCORING_TIPS = [
  "Wides and no-balls add a run and don't count as a legal ball, so the over carries on.",
  "Tap where a shot went to build each batter's wagon wheel as you score.",
  "Share the live link and anyone can follow ball-by-ball commentary without signing in.",
  "Run rate is runs per over: CRR is the current rate, RRR is what the chase needs.",
  "Byes and leg-byes count as legal balls but go to extras, not to the batter.",
  "Undo fixes the last ball instantly if you tap the wrong run or wicket.",
  "Create a tournament to get fixtures, a points table and player stats worked out for you.",
  "Sign in to save your matches and open them again on any device.",
  "Use Show on stream to put a live scorecard over your match video.",
  "Change the bowler at the start of each over so bowling figures stay accurate.",
] as const;

// Same tip on the server and in the browser (no hydration mismatch).
// `slot` is the banner's position on the page, so banners on one page
// show different tips (up to SCORING_TIPS.length of them).
const tipFor = (path: string, slot = 0) => {
  let h = 0;
  for (let i = 0; i < path.length; i += 1) h = (h * 31 + path.charCodeAt(i)) >>> 0;
  return SCORING_TIPS[(h + slot) % SCORING_TIPS.length];
};

type AdStatus = "pending" | "filled" | "unfilled";

interface AdSenseBannerProps {
  show: boolean;
  minContentLength?: number;
  /** Position of this banner on the page (0, 1, 2...): picks a different tip. */
  tipSlot?: number;
  /** Element whose text is counted for minContentLength (default: body). */
  measureSelector?: string;
}

const AdSenseBanner: React.FC<AdSenseBannerProps> = ({
  show,
  minContentLength = 500,
  tipSlot = 0,
  measureSelector,
}) => {
  const { t } = useTranslation();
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

  // AdSense sets data-ad-status="filled" | "unfilled" on the <ins> once it
  // decides. Hide the placeholder only when an ad actually filled.
  const [adStatus, setAdStatus] = useState<AdStatus>("pending");
  useEffect(() => {
    const ins = insRef.current;
    if (!shouldRender || !ins) return undefined;
    const read = () => {
      const v = ins.getAttribute("data-ad-status");
      // "unfill-optimized": Google chose not to show an ad here (same as unfilled).
      setAdStatus(v === "filled" ? "filled" : v?.startsWith("unfill") ? "unfilled" : "pending");
    };
    read();
    if (typeof MutationObserver === "undefined") return undefined;
    const observer = new MutationObserver(read);
    observer.observe(ins, { attributes: true, attributeFilter: ["data-ad-status"] });
    return () => observer.disconnect();
  }, [shouldRender]);
  const showPlaceholder = shouldRender && adStatus !== "filled";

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
      {showPlaceholder && (
        <Box
          aria-hidden={adStatus === "pending" ? true : undefined}
          sx={{
            position: "absolute",
            inset: { xs: "12px 8px", sm: "12px 16px" },
            zIndex: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            gap: 1,
            px: 3,
            textAlign: "center",
            borderRadius: 3,
            // Its own surface and colours (not inherited), so it reads the
            // same on the dark home page and on lighter pages.
            border: "1.5px solid rgba(255,255,255,0.22)",
            background: "linear-gradient(135deg, #1f4d3f 0%, #0f2e25 100%)",
            boxShadow: "0 8px 20px rgba(0, 0, 0, 0.12)",
            color: "#e9fff1",
          }}
        >
          <Typography
            sx={{
              fontSize: "calc(11.5px * var(--app-font-scale, 1))",
              fontWeight: 800,
              letterSpacing: 1.2,
              textTransform: "uppercase",
              color: "#D9B45A",
            }}
          >
            {t("Scoring tip")}
          </Typography>
          <Typography
            sx={{
              maxWidth: 560,
              fontSize: "calc(16px * var(--app-font-scale, 1))",
              fontWeight: 600,
              lineHeight: 1.45,
              color: "#e9fff1",
            }}
          >
            {t(tipFor(pathname, tipSlot))}
          </Typography>
        </Box>
      )}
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