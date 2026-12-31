import React, { useEffect, useRef, useState } from "react";
import { Box, Typography } from "@mui/material";
import { Capacitor } from "@capacitor/core";
import { useHasAds } from "../hooks/useHasAds";
import { useAdSensePush } from "../hooks/useAdSensePush";
import { useTranslation } from "react-i18next";

// Fixed banner height (px). 250 fits the most common creatives: 300x250 on
// phones, 970x250 / 728x90 on wider screens. Keep in sync with
// .adsense-fixed-slot in src/css/global.css.
const AD_SLOT_HEIGHT = 250;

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

const tipFor = (path: string) => {
  let hash = 0;
  for (let i = 0; i < path.length; i += 1) hash = (hash * 31 + path.charCodeAt(i)) >>> 0;
  return SCORING_TIPS[hash % SCORING_TIPS.length];
};

type AdStatus = "pending" | "filled" | "unfilled";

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
  const { t } = useTranslation();
  // AdSense is for the website only. Inside the iOS/Android app the page is
  // served from a local origin AdSense can't serve to (and AdSense isn't
  // allowed in app web views - the app uses native AdMob instead), so the
  // slot only ever rendered as empty reserved space there.
  const adsEnabled = process.env.REACT_APP_ENABLE_ADS === "true";

  const pathname =
    typeof window !== "undefined" ? window.location.pathname : "";

  const isBlockedUtilityRoute = !useHasAds(pathname);

  const shouldRender =
    adsEnabled &&
    show &&
    !Capacitor.isNativePlatform() &&
    !isBlockedUtilityRoute;

  const insRef = useRef<HTMLModElement>(null);
  useAdSensePush(insRef, shouldRender);

  const [adStatus, setAdStatus] = useState<AdStatus>("pending");
  useEffect(() => {
    const ins = insRef.current;
    if (!shouldRender || !ins) return undefined;
    const read = () => {
      const value = ins.getAttribute("data-ad-status");
      setAdStatus(
        value === "filled"
          ? "filled"
          : value?.startsWith("unfill")
            ? "unfilled"
            : "pending",
      );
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
            {t(tipFor(pathname))}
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
