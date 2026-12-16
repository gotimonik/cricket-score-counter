import React from "react";
import { Box, Typography } from "@mui/material";
import { GavelRounded, StadiumRounded } from "@mui/icons-material";
import { Link as RouterLink } from "react-router-dom";
import { BOARD } from "../../utils/brand";
import { GROUNDS } from "../../content/grounds";

interface ModeTabsProps {
  active: "grounds" | "rules";
}

const TABS = [
  { id: "grounds", to: "/cricket-grounds", label: "Grounds & fielding", hint: `${GROUNDS.length} famous grounds`, icon: <StadiumRounded /> },
  { id: "rules", to: "/cricket-rules-3d", label: "Rules in 3D", hint: "Laws, animated", icon: <GavelRounded /> },
] as const;

/** Switch between the 3D grounds explorer and the 3D rules lessons. */
const ModeTabs: React.FC<ModeTabsProps> = ({ active }) => (
  <Box
    component="nav"
    aria-label="3D cricket explorer"
    sx={{
      display: "grid",
      gridTemplateColumns: "1fr 1fr",
      gap: { xs: 0.5, sm: 0.75 },
      p: { xs: 0.5, sm: 0.6 },
      mb: { xs: 1.5, sm: 2 },
      borderRadius: 3,
      background: BOARD.green,
      border: "1px solid rgba(217,180,90,0.35)",
    }}
  >
    {TABS.map((tab) => {
      const on = tab.id === active;
      return (
        <Box
          key={tab.id}
          component={RouterLink}
          to={tab.to}
          aria-current={on ? "page" : undefined}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: { xs: 0.75, sm: 1 },
            px: { xs: 1, sm: 2 },
            py: { xs: 0.6, sm: 1 },
            minHeight: { xs: 38, sm: "auto" },
            borderRadius: 2.5,
            textDecoration: "none",
            color: on ? BOARD.greenDeep : "#ffffff",
            background: on ? `linear-gradient(180deg, ${BOARD.goldLight} 0%, ${BOARD.gold} 100%)` : "transparent",
            "& svg": { fontSize: { xs: 18, sm: 22 }, color: on ? BOARD.greenDeep : BOARD.goldLight },
            "&:hover": { background: on ? undefined : "rgba(255,255,255,0.06)" },
          }}
        >
          {tab.icon}
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontWeight: 900, fontSize: { xs: 12.5, sm: 15 }, lineHeight: 1.2, color: "inherit" }}>
              {tab.label}
            </Typography>
            <Typography
              sx={{
                fontSize: 11.5,
                fontWeight: 600,
                color: on ? "rgba(10,31,26,0.75)" : "rgba(255,255,255,0.7)",
                display: { xs: "none", sm: "block" },
              }}
            >
              {tab.hint}
            </Typography>
          </Box>
        </Box>
      );
    })}
  </Box>
);

export default ModeTabs;
