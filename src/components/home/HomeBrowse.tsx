import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Typography } from "@mui/material";
import {
  BadgeRounded,
  EmojiEventsRounded,
  GroupsRounded,
  HistoryRounded,
  LeaderboardRounded,
  PersonSearchRounded,
  PodcastsRounded,
  SearchRounded,
} from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { BOARD } from "../../utils/brand";

type Place = { label: string; icon: React.ReactNode; color: string; ga: string } & ({ to: string } | { mine: true });

/** Short names, one icon each. Eight fill the rows on phones (2 across) and computers (4 across). */
const PLACES: Place[] = [
  { label: "Live matches", to: "/explore/live", icon: <PodcastsRounded />, color: "#c62828", ga: "home_browse_live" },
  { label: "Tournaments", to: "/explore/tournaments", icon: <EmojiEventsRounded />, color: "#a86a00", ga: "home_browse_tournaments" },
  { label: "Players", to: "/explore", icon: <SearchRounded />, color: "#185a9d", ga: "home_browse_players" },
  { label: "Leaderboards", to: "/explore/leaderboards", icon: <LeaderboardRounded />, color: "#7b3fe4", ga: "home_browse_leaderboards" },
  { label: "Find a player or team", to: "/looking", icon: <PersonSearchRounded />, color: "#0f766e", ga: "home_browse_looking" },
  { label: "My player card", mine: true, icon: <BadgeRounded />, color: "#c2185b", ga: "home_benefit_profile" },
  { label: "My matches", to: "/match-history", icon: <HistoryRounded />, color: "#37536b", ga: "recent_history" },
  { label: "My teams", to: "/my-teams", icon: <GroupsRounded />, color: "#2e7d32", ga: "my_teams" },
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
          <Box component="li" key={place.label} sx={{ minWidth: 0, display: "flex" }}>
            <Box
              {...("to" in place ? { component: RouterLink, to: place.to } : { component: "button", type: "button", onClick: onMyCard })}
              data-ga-click={place.ga}
              sx={{
                flex: 1,
                minWidth: 0,
                minHeight: { xs: 90, sm: 72 },
                boxSizing: "border-box",
                display: "flex",
                // Phones: the icon above the name, so long names fit the tile.
                flexDirection: { xs: "column", sm: "row" },
                alignItems: "center",
                justifyContent: { xs: "center", sm: "flex-start" },
                gap: { xs: 0.75, sm: 1.5 },
                px: { xs: 0.5, sm: 1.75 },
                py: { xs: 1.25, sm: 1 },
                border: 0,
                borderRadius: 3,
                cursor: "pointer",
                textAlign: { xs: "center", sm: "left" },
                textDecoration: "none",
                fontFamily: "inherit",
                color: BOARD.green,
                background: "#fff",
                transition: "transform 150ms ease, box-shadow 150ms ease",
                "&:hover": { transform: "translateY(-2px)", boxShadow: "0 8px 20px rgba(0,0,0,0.3)" },
                "&:focus-visible": { outline: `3px solid ${BOARD.goldLight}`, outlineOffset: 2 },
              }}
            >
              <Box aria-hidden sx={{ flex: "none", width: { xs: 40, sm: 44 }, height: { xs: 40, sm: 44 }, borderRadius: "50%", display: "grid", placeItems: "center", color: "#fff", background: place.color, "& svg": { fontSize: { xs: 23, sm: 25 } } }}>
                {place.icon}
              </Box>
              <Box component="span" sx={{ minWidth: 0, maxWidth: "100%", overflowWrap: "anywhere", fontWeight: 800, lineHeight: 1.2, fontSize: { xs: "calc(14.5px * var(--app-font-scale, 1))", sm: "calc(16px * var(--app-font-scale, 1))" } }}>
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
