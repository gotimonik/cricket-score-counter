import React from "react";
import { Link as RouterLink, useLocation } from "react-router-dom";
import { Box } from "@mui/material";
import { EmojiEventsRounded, HomeRounded, PersonRounded, PodcastsRounded, SportsCricketRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { isAuctionRoom } from "../utils/adRules";
import { BOARD } from "../utils/brand";

const TABS = [
  { label: "Home", to: "/", icon: <HomeRounded />, on: /^\/$/ },
  { label: "Live", to: "/explore/live", icon: <PodcastsRounded />, on: /^\/(explore\/live|join-game)(\/|$)/ },
  { label: "Score", to: "/create-game", icon: <SportsCricketRounded />, on: /^\/create-game/ },
  { label: "Tournaments", to: "/tournaments", icon: <EmojiEventsRounded />, on: /^\/(tournaments|t|explore\/tournaments)(\/|$)/ },
  { label: "Me", to: "/me", icon: <PersonRounded />, on: /^\/(me|account|my-teams|match-history|app-preferences)(\/|$)/ },
] as const;

/** Scoring needs the whole screen; signing in is one task to finish. */
const WITHOUT = /^\/(create-game|score-here|login|signup|reset-password)(\/|$)/;
export const hasTabBar = (pathname: string) => !WITHOUT.test(pathname) && !isAuctionRoom(pathname);

const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !/^(button|checkbox|radio|range|submit|reset|file|color|image)$/.test(el.type));

/**
 * Phones: the app's main places at the bottom, within reach of the thumb.
 * Wider screens never see it (see "App frame on phones" in global.css, which
 * also keeps the room for it free at the end of every page).
 */
const BottomTabBar: React.FC = () => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [typing, setTyping] = React.useState(false);
  const shown = hasTabBar(pathname);

  React.useEffect(() => {
    const root = document.documentElement;
    if (shown) root.setAttribute("data-tabbar", "on");
    else root.removeAttribute("data-tabbar");
    return () => root.removeAttribute("data-tabbar");
  }, [shown]);

  // The keyboard would push the bar up over the field being filled in.
  React.useEffect(() => {
    const onIn = (event: FocusEvent) => setTyping(isTyping(event.target));
    const onOut = () => setTyping(false);
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    return () => {
      document.removeEventListener("focusin", onIn);
      document.removeEventListener("focusout", onOut);
    };
  }, []);

  if (!shown) return null;
  return (
    <Box
      component="nav"
      aria-label={t("Main menu")}
      className="app-tabbar"
      sx={{ visibility: typing ? "hidden" : "visible" }}
    >
      {TABS.map((tab) => {
        const on = tab.on.test(pathname);
        const main = tab.label === "Score";
        return (
          <Box
            key={tab.label}
            component={RouterLink}
            to={tab.to}
            aria-current={on ? "page" : undefined}
            data-ga-click={`tabbar_${tab.label.toLowerCase()}`}
            sx={{
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "flex-end",
              gap: "2px",
              pb: "7px",
              textDecoration: "none",
              fontWeight: 700,
              fontSize: "clamp(10.5px, 3vw, 12px)",
              lineHeight: 1.2,
              color: on || main ? BOARD.goldLight : "rgba(255,255,255,0.82)",
              "&:active": { opacity: 0.7 },
              "&:focus-visible": { outline: `2px solid ${BOARD.goldLight}`, outlineOffset: -3, borderRadius: "10px" },
              "& svg": { fontSize: main ? 27 : 25 },
            }}
          >
            {main ? (
              <Box aria-hidden sx={{ width: 50, height: 50, mt: "-22px", borderRadius: "50%", display: "grid", placeItems: "center", color: BOARD.green, border: `3px solid ${BOARD.greenDeep}`, background: `linear-gradient(180deg, ${BOARD.goldLight} 0%, ${BOARD.gold} 100%)`, boxShadow: "0 4px 12px rgba(0,0,0,0.4)" }}>{tab.icon}</Box>
            ) : (
              tab.icon
            )}
            {t(tab.label)}
          </Box>
        );
      })}
    </Box>
  );
};

export default BottomTabBar;
