import React from "react";
import { Box, Typography } from "@mui/material";
import { BOARD } from "../../utils/brand";
import { scoreboardBackground, shirtBackground, type Shirt } from "../home/sporty";
import PageTitleWithBack from "../PageTitleWithBack";

/*
 * The sporty look for public pages (Leaderboards, Looking for): a dark ground
 * with mown stripes and a team-shirt header. The choices are in FilterBar. Colours and stripes come from home/sporty.ts.
 */

/** The dark ground behind the whole page. */
export const SportyPage: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Box
    sx={{
      flex: "1 0 auto",
      pb: 6,
      background: `repeating-linear-gradient(100deg, rgba(255,255,255,0.04) 0 70px, transparent 70px 140px), linear-gradient(180deg, #17443a 0%, ${BOARD.green} 340px, ${BOARD.greenDeep} 100%)`,
    }}
  >
    <Box sx={{ maxWidth: 940, mx: "auto", px: { xs: 1.5, md: 3 }, pt: 2 }}>{children}</Box>
  </Box>
);

/**
 * The page's title on a team shirt, with its icon large and faint in the corner.
 * Phones show only the title, in the app's own header, so the list starts at the top.
 */
export const SportyHeader: React.FC<{ title: string; text: string; icon: React.ReactNode; shirt: Shirt; fallbackTo?: string; children?: React.ReactNode }> = ({ title, text, icon, shirt, fallbackTo, children }) => (
  <Box
    component="header"
    sx={{
      display: { xs: "none", sm: "block" },
      position: "relative",
      overflow: "hidden",
      mb: 2,
      p: { xs: 2, sm: 3 },
      borderRadius: { xs: 4, sm: 5 },
      border: "1px solid rgba(255,255,255,0.2)",
      borderTop: `4px solid ${BOARD.gold}`,
      background: shirtBackground(shirt),
      boxShadow: "0 10px 28px rgba(0,0,0,0.35)",
      "& h1": { color: "#fff !important", fontStyle: "italic", textShadow: "0 2px 6px rgba(0,0,0,0.4)" },
    }}
  >
    <Box aria-hidden sx={{ position: "absolute", right: { xs: -26, sm: 6 }, top: { xs: -14, sm: -22 }, lineHeight: 0, color: "#fff", opacity: 0.14, transform: "rotate(-12deg)", "& svg": { fontSize: { xs: 150, sm: 210 } } }}>{icon}</Box>
    <Box sx={{ position: "relative" }}>
      <PageTitleWithBack fallbackTo={fallbackTo} titleSx={{ fontWeight: 900, fontSize: { xs: "calc(27px * var(--app-font-scale, 1))", sm: "calc(38px * var(--app-font-scale, 1))" } }}>
        {title}
      </PageTitleWithBack>
      <Typography sx={{ maxWidth: 560, fontWeight: 600, lineHeight: 1.45, color: "#fff !important", fontSize: { xs: "calc(15px * var(--app-font-scale, 1))", sm: "calc(16.5px * var(--app-font-scale, 1))" } }}>{text}</Typography>
      {children}
    </Box>
  </Box>
);

/** A message in place of a list: nothing here yet, or sign in first. */
export const SportyNotice: React.FC<{ icon?: React.ReactNode; title: string; text: string; children?: React.ReactNode }> = ({ icon, title, text, children }) => (
  <Box sx={{ p: 3, borderRadius: 4, textAlign: "center", border: "1px solid rgba(217,180,90,0.45)", background: scoreboardBackground, "& svg": { fontSize: 44, color: BOARD.goldLight } }}>
    {icon}
    <Typography sx={{ fontWeight: 900, fontStyle: "italic", fontSize: 19, color: "#fff !important" }}>{title}</Typography>
    <Typography sx={{ mt: 0.5, mb: children ? 2 : 0, fontWeight: 500, fontSize: 15, lineHeight: 1.5, color: "rgba(255,255,255,0.88) !important" }}>{text}</Typography>
    {children}
  </Box>
);
