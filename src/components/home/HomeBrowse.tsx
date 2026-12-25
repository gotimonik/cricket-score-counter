import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Typography } from "@mui/material";
import {
  BadgeRounded,
  EmojiEventsRounded,
  GavelRounded,
  GroupsRounded,
  HistoryRounded,
  LeaderboardRounded,
  PersonSearchRounded,
  PodcastsRounded,
  SearchRounded,
} from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { BOARD } from "../../utils/brand";
import { SHIRTS, shirtBackground, type Shirt } from "./sporty";

type Place = { label: string; icon: React.ReactNode; shirt: Shirt; ga: string; wide?: boolean } & ({ to: string } | { mine: true });

/** Short names, one icon each. The first has a row of its own; the other eight fill the rows on phones (2 across) and computers (4 across). */
const PLACES: Place[] = [
  { label: "Player auction", to: "/auction", icon: <GavelRounded />, shirt: "purple", ga: "home_browse_auction", wide: true },
  { label: "Live matches", to: "/explore/live", icon: <PodcastsRounded />, shirt: "red", ga: "home_browse_live" },
  { label: "Tournaments", to: "/explore/tournaments", icon: <EmojiEventsRounded />, shirt: "amber", ga: "home_browse_tournaments" },
  { label: "Players", to: "/explore", icon: <SearchRounded />, shirt: "blue", ga: "home_browse_players" },
  { label: "Leaderboards", to: "/explore/leaderboards", icon: <LeaderboardRounded />, shirt: "purple", ga: "home_browse_leaderboards" },
  { label: "Find a player or team", to: "/looking", icon: <PersonSearchRounded />, shirt: "teal", ga: "home_browse_looking" },
  { label: "My player card", mine: true, icon: <BadgeRounded />, shirt: "pink", ga: "home_benefit_profile" },
  { label: "My matches", to: "/match-history", icon: <HistoryRounded />, shirt: "steel", ga: "recent_history" },
  { label: "My teams", to: "/my-teams", icon: <GroupsRounded />, shirt: "green", ga: "my_teams" },
];

/** Home: everything people can open, right under the main buttons. */
const HomeBrowse: React.FC<{ onMyCard: () => void }> = ({ onMyCard }) => {
  const { t } = useTranslation();
  return (
    <Box component="nav" aria-labelledby="home-browse-title" sx={{ mt: { xs: 3, sm: 3.5 }, textAlign: "left" }}>
      <Typography id="home-browse-title" component="h2" sx={{ mb: 1.25, textAlign: "center", fontWeight: 800, color: "#fff !important", fontSize: { xs: "calc(17px * var(--app-font-scale, 1))", sm: "calc(19px * var(--app-font-scale, 1))" } }}>
        {t("Where do you want to go?")}
      </Typography>
      <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: { xs: 1, sm: 1.25 }, gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" } }}>
        {PLACES.map((place) => (
          <Box component="li" key={place.label} sx={{ minWidth: 0, display: "flex", ...(place.wide ? { gridColumn: "1 / -1" } : {}) }}>
            <Box
              {...("to" in place ? { component: RouterLink, to: place.to } : { component: "button", type: "button", onClick: onMyCard })}
              data-ga-click={place.ga}
              sx={{
                position: "relative",
                overflow: "hidden",
                flex: 1,
                minWidth: 0,
                minHeight: place.wide ? 74 : { xs: 112, sm: 118 },
                boxSizing: "border-box",
                display: "flex",
                flexDirection: place.wide ? "row" : "column",
                alignItems: place.wide ? "center" : "flex-start",
                justifyContent: place.wide ? "flex-start" : "space-between",
                gap: 1,
                p: { xs: 1.25, sm: 1.75 },
                border: "1px solid rgba(255,255,255,0.22)",
                borderRadius: 3.5,
                cursor: "pointer",
                textAlign: "left",
                textDecoration: "none",
                fontFamily: "inherit",
                color: "#fff",
                background: place.wide ? "radial-gradient(90% 200% at 100% 0%, #6b2453 0%, #4a1238 55%, #2f0a24 100%)" : shirtBackground(place.shirt),
                boxShadow: "0 6px 16px rgba(0,0,0,0.35)",
                transition: "transform 150ms ease, box-shadow 150ms ease",
                "&:hover": { transform: "translateY(-3px)", boxShadow: "0 12px 26px rgba(0,0,0,0.45)" },
                "&:active": { transform: "scale(0.98)" },
                "&:focus-visible": { outline: `3px solid ${BOARD.goldLight}`, outlineOffset: 2 },
              }}
            >
              {/* The same icon, large and faint, running off the corner. */}
              <Box aria-hidden sx={{ position: "absolute", right: -14, bottom: -18, lineHeight: 0, opacity: 0.16, transform: "rotate(-12deg)", "& svg": { fontSize: { xs: 92, sm: 108 } } }}>{place.icon}</Box>
              <Box aria-hidden sx={{ position: "relative", width: 42, height: 42, borderRadius: "50%", display: "grid", placeItems: "center", color: SHIRTS[place.shirt][1], background: "#fff", boxShadow: "0 3px 8px rgba(0,0,0,0.25)", "& svg": { fontSize: 25 } }}>
                {place.icon}
              </Box>
              <Box component="span" sx={{ position: "relative", maxWidth: "100%", overflowWrap: "anywhere", fontWeight: 900, fontStyle: "italic", lineHeight: 1.15, textShadow: "0 1px 3px rgba(0,0,0,0.4)", fontSize: { xs: "calc(clamp(12.5px, 3.9vw, 15.5px) * var(--app-font-scale, 1))", sm: "calc(18px * var(--app-font-scale, 1))" } }}>
                {t(place.label)}
              </Box>
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
};

export default HomeBrowse;
