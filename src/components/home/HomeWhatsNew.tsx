import React from "react";
import { Link as RouterLink, useLocation } from "react-router-dom";
import { Box, Typography } from "@mui/material";
import {
  AccountTreeRounded,
  CampaignRounded,
  ChevronRightRounded,
  GroupAddRounded,
  LiveTvRounded,
  NotificationsActiveRounded,
  PersonSearchRounded,
  WaterDropRounded,
} from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { BOARD } from "../../utils/brand";

export const WHATS_NEW_ID = "whats-new";
export const LIVE_STREAMING_ID = "live-streaming";

/**
 * What was added lately, most useful first. To announce something: put it on
 * top, take the oldest one off (six at most), and only list what people can
 * use today. The hero line below and the pop-up
 * (FirstVisitModal, new ANNOUNCEMENT_ID) name the first one in their own words.
 */
const NEWS: Array<{ title: string; body: string; to: string; icon: React.ReactNode; ga: string }> = [
  { title: "Find players, a team or an umpire", body: "Post what you need. People near you reply.", to: "/looking", icon: <PersonSearchRounded />, ga: "home_new_looking" },
  { title: "Live score on your video", body: "Put your score on a YouTube or Facebook stream.", to: `/#${LIVE_STREAMING_ID}`, icon: <LiveTvRounded />, ga: "home_new_stream" },
  { title: "Follow matches and players", body: "Get told when they play and who won.", to: "/explore/live", icon: <NotificationsActiveRounded />, ga: "home_new_follow" },
  { title: "Rain? Get the new target", body: "Overs cut short: the app works out the score to win.", to: "/create-game", icon: <WaterDropRounded />, ga: "home_new_rain" },
  { title: "Groups, quarter-finals and finals", body: "Tables fill in by themselves. See who can still qualify.", to: "/tournaments", icon: <AccountTreeRounded />, ga: "home_new_groups" },
  { title: "More scorers and your sponsors", body: "Let others score your tournament, and show sponsor logos.", to: "/tournaments", icon: <GroupAddRounded />, ga: "home_new_scorers" },
];

/** One line at the top of the hero, so the newest thing is seen without scrolling. */
export const HomeNewLine: React.FC = () => {
  const { t } = useTranslation();
  return (
    <Box
      component={RouterLink}
      to={NEWS[0].to}
      data-ga-click="home_new_line"
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: 1,
        maxWidth: "100%",
        mb: { xs: 2, sm: 2.5 },
        pl: 0.75,
        pr: 1,
        py: 0.6,
        minHeight: 40,
        boxSizing: "border-box",
        borderRadius: 99,
        textAlign: "left",
        textDecoration: "none",
        color: "#2a1f05",
        background: `linear-gradient(180deg, ${BOARD.goldLight} 0%, ${BOARD.gold} 100%)`,
        "&:hover": { filter: "brightness(1.05)" },
        "&:focus-visible": { outline: "3px solid #fff", outlineOffset: 2 },
      }}
    >
      <Box component="span" sx={{ flex: "none", px: 1, py: 0.3, borderRadius: 99, fontWeight: 900, fontSize: 13, color: "#fff", background: BOARD.green }}>
        {t("New")}
      </Box>
      <Box component="span" sx={{ minWidth: 0, fontWeight: 800, fontSize: 14.5, lineHeight: 1.25 }}>{t("Find players or an umpire")}</Box>
      <ChevronRightRounded aria-hidden sx={{ flex: "none", fontSize: 20 }} />
    </Box>
  );
};

/** Home: what was added lately, right under the main buttons. */
const HomeWhatsNew: React.FC = () => {
  const { t } = useTranslation();
  const { hash, key } = useLocation();
  // "/#whats-new" (from the pop-up) and "/#live-streaming" (from the list).
  // The wait lets the pop-up finish closing: that would stop the scrolling.
  React.useEffect(() => {
    if (hash !== `#${WHATS_NEW_ID}` && hash !== `#${LIVE_STREAMING_ID}`) return undefined;
    let theirTurn = false;
    const stop = () => {
      theirTurn = true;
    };
    const events = ["wheel", "touchstart", "keydown"] as const;
    const jump = () => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" });
    const first = window.setTimeout(() => {
      events.forEach((name) => window.addEventListener(name, stop, { passive: true }));
      jump();
    }, 500);
    // While the page is still loading, things moving about can stop the
    // scrolling halfway: finish it, unless the person is scrolling already.
    const again = window.setTimeout(() => !theirTurn && jump(), 2000);
    return () => {
      window.clearTimeout(first);
      window.clearTimeout(again);
      events.forEach((name) => window.removeEventListener(name, stop));
    };
  }, [hash, key]);
  return (
    <Box
      component="section"
      id={WHATS_NEW_ID}
      aria-labelledby="home-whats-new-title"
      sx={{
        width: "100%",
        maxWidth: 1080,
        mx: "auto",
        mb: 2,
        p: { xs: 1.75, sm: 2.5 },
        boxSizing: "border-box",
        borderRadius: { xs: 4, sm: 5 },
        textAlign: "left",
        background: "#f7f5ee",
        // Stay clear of the bar at the top after a jump to here.
        scrollMarginTop: "84px",
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}>
        <CampaignRounded aria-hidden sx={{ color: "#a87a14", fontSize: 26 }} />
        <Typography id="home-whats-new-title" component="h2" sx={{ fontWeight: 900, lineHeight: 1.2, color: `${BOARD.green} !important`, fontSize: { xs: "calc(21px * var(--app-font-scale, 1))", sm: "calc(25px * var(--app-font-scale, 1))" } }}>
          {t("What's new")}
        </Typography>
      </Box>
      <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 1, gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", md: "repeat(3, minmax(0, 1fr))" } }}>
        {NEWS.map((item) => (
          <Box component="li" key={item.title} sx={{ minWidth: 0, display: "flex" }}>
            <Box
              component={RouterLink}
              to={item.to}
              data-ga-click={item.ga}
              sx={{
                flex: 1,
                minWidth: 0,
                display: "flex",
                alignItems: "center",
                gap: 1.25,
                p: 1.25,
                borderRadius: 3,
                textDecoration: "none",
                background: "#fff",
                boxShadow: "0 1px 3px rgba(15,46,37,0.12)",
                "&:hover": { boxShadow: "0 4px 14px rgba(15,46,37,0.18)" },
                "&:focus-visible": { outline: `3px solid ${BOARD.gold}`, outlineOffset: 2 },
              }}
            >
              <Box aria-hidden sx={{ flex: "none", width: 42, height: 42, borderRadius: "50%", display: "grid", placeItems: "center", color: BOARD.goldLight, background: BOARD.green }}>{item.icon}</Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontWeight: 800, lineHeight: 1.25, color: `${BOARD.green} !important`, fontSize: "calc(15.5px * var(--app-font-scale, 1))" }}>{t(item.title)}</Typography>
                <Typography sx={{ mt: 0.3, fontWeight: 500, lineHeight: 1.4, color: "#56665f !important", fontSize: "calc(13.5px * var(--app-font-scale, 1))" }}>{t(item.body)}</Typography>
              </Box>
              <ChevronRightRounded aria-hidden sx={{ flex: "none", color: "#56665f" }} />
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
};

export default HomeWhatsNew;
