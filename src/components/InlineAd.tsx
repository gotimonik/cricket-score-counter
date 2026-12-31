import React from "react";
import { Box } from "@mui/material";
import { Capacitor } from "@capacitor/core";
import { useAdsAllowed } from "../hooks/useHasAds";
import AdSenseBanner from "./AdSenseBanner";

/** A list with fewer entries has no ad in it. */
const LONG_LIST = 8;
const AFTER = 5;

/**
 * Website only: one ad inside a long list, with room around it so nobody taps
 * it by mistake. Call with every entry's place; it shows after the fifth.
 */
const InlineAd: React.FC<{ index: number; count: number; as?: "li" | "div" }> = ({ index, count, as = "div" }) => {
  const allowed = useAdsAllowed();
  if (index !== AFTER - 1 || count < LONG_LIST) return null;
  if (Capacitor.isNativePlatform() || !allowed || process.env.REACT_APP_ENABLE_ADS !== "true") return null;
  return (
    <Box component={as} aria-label="Advertisement" sx={{ gridColumn: "1 / -1", minWidth: 0, my: 1.5, listStyle: "none" }}>
      <AdSenseBanner show minContentLength={0} />
    </Box>
  );
};

export default InlineAd;
