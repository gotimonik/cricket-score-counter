import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Typography } from "@mui/material";
import { SportsCricketRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { BOARD } from "../../utils/brand";
import { goldButtonSx } from "../ui/Pavilion";

/** Real screens of the app (390 x 700, saved at 520 wide). Take new ones when these screens change. */
const SCREENS = [
  { src: "/images/home-screen-menu.webp", alt: "The home menu: live matches, tournaments, players and leaderboards", turn: -8 },
  { src: "/images/home-screen-scoring.webp", alt: "Scoring a match ball by ball, with batters, bowler and partnership", turn: 0 },
  { src: "/images/home-screen-board.webp", alt: "The Looking for board, where teams find players and umpires", turn: 8 },
];

const floodlight = (at: string) => `radial-gradient(38% 46% at ${at}, rgba(255,250,220,0.5) 0%, rgba(255,250,220,0.12) 40%, transparent 70%)`;

/** Home: what the app looks like, on a floodlit ground. */
const HomeBanner: React.FC = () => {
  const { t } = useTranslation();
  return (
    <Box
      component="section"
      className="home-sport"
      aria-labelledby="home-banner-title"
      sx={{
        position: "relative",
        width: "100%",
        maxWidth: 1100,
        boxSizing: "border-box",
        overflow: "hidden",
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 0.85fr) minmax(0, 1fr)" },
        alignItems: "center",
        gap: { xs: 2.5, md: 3 },
        pt: { xs: 3.5, md: 5 },
        px: { xs: 2, sm: 4, md: 5 },
        borderRadius: { xs: 4, sm: 5 },
        border: "1px solid rgba(217,180,90,0.45)",
        borderTop: `4px solid ${BOARD.gold}`,
        // Two floodlights, a night sky, and mown grass along the bottom.
        background: [
          floodlight("4% 0%"),
          floodlight("96% 0%"),
          "linear-gradient(180deg, transparent 0 76%, rgba(0,0,0,0.35) 76%, transparent 80%)",
          "linear-gradient(180deg, #0b2a4a 0%, #0e3a5c 76%, transparent 76%)",
          "repeating-linear-gradient(100deg, #2f8a3a 0 60px, #277a32 60px 120px)",
        ].join(", "),
      }}
    >
      <Box sx={{ textAlign: { xs: "center", md: "left" }, pb: { md: 5 } }}>
        <Typography id="home-banner-title" component="h2" sx={{ fontWeight: 900, lineHeight: 1.08, color: "#fff !important", textShadow: "0 2px 8px rgba(0,0,0,0.5)", fontSize: { xs: "calc(29px * var(--app-font-scale, 1))", sm: "calc(40px * var(--app-font-scale, 1))" } }}>
          {t("Your whole match,")}{" "}
          <Box component="span" sx={{ display: "inline-block", color: BOARD.goldLight }}>{t("in one app")}</Box>
        </Typography>
        <Typography sx={{ mt: 1.25, mb: 2.25, fontWeight: 600, lineHeight: 1.5, color: "#fff !important", textShadow: "0 1px 4px rgba(0,0,0,0.6)", fontSize: { xs: "calc(16px * var(--app-font-scale, 1))", sm: "calc(18px * var(--app-font-scale, 1))" } }}>
          {t("Score every ball, share the live score, and find players near you. It's free.")}
        </Typography>
        <Button component={RouterLink} to="/create-game" startIcon={<SportsCricketRounded />} data-ga-click="home_banner_start" sx={{ ...goldButtonSx, minHeight: { xs: 42, sm: 48 } }}>
          {t("Start a match")}
        </Button>
      </Box>
      <Box sx={{ display: "flex", justifyContent: "center", alignItems: "flex-end" }}>
        {SCREENS.map(({ src, alt, turn }) => (
          <Box
            key={src}
            component="img"
            src={src}
            alt={t(alt)}
            width={520}
            height={933}
            loading="lazy"
            sx={{
              display: "block",
              flex: "none",
              width: turn ? "36%" : "42%",
              height: "auto",
              boxSizing: "border-box",
              border: { xs: "4px solid #10151a", sm: "6px solid #10151a" },
              borderRadius: { xs: "18px", sm: "26px" },
              boxShadow: "0 0 0 1px rgba(255,255,255,0.35), 0 18px 40px rgba(0,0,0,0.5)",
              // The middle phone in front; all three run off the bottom edge.
              position: "relative",
              zIndex: turn ? 0 : 1,
              mx: turn ? 0 : "-6%",
              mb: turn ? "-16%" : "-9%",
              transform: `rotate(${turn}deg)`,
            }}
          />
        ))}
      </Box>
    </Box>
  );
};

export default HomeBanner;
