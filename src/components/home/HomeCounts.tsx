import React from "react";
import { Box, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import type { PlatformTotals } from "../../services/StatsService";
import { BOARD } from "../../utils/brand";
import CountUp from "./CountUp";
import { scoreboardBackground } from "./sporty";

const OTHERS: Array<{ key: "teams" | "tournaments" | "matches"; one: string; many: string }> = [
  { key: "teams", one: "Team", many: "Teams" },
  { key: "tournaments", one: "Tournament", many: "Tournaments" },
  { key: "matches", one: "Match", many: "Matches" },
];

const digits = (size: { xs: number; sm: number }) =>
  ({
    display: "block",
    fontWeight: 900,
    fontStyle: "italic",
    lineHeight: 1.1,
    fontVariantNumeric: "tabular-nums",
    color: `${BOARD.goldLight} !important`,
    textShadow: "0 0 16px rgba(241,214,138,0.35)",
    fontSize: { xs: `calc(${size.xs}px * var(--app-font-scale, 1))`, sm: `calc(${size.sm}px * var(--app-font-scale, 1))` },
  }) as const;

/**
 * Home: how much is on Cricket Score Counter, as a scoreboard. Real numbers
 * from the server, counting up when they come into view. `loading` keeps the space, so nothing below jumps.
 */
const HomeCounts: React.FC<{ totals?: PlatformTotals; loading: boolean }> = ({ totals, loading }) => {
  const { t } = useTranslation();
  if (!totals && !loading) return null;
  // A "0" tells nobody anything.
  const others = OTHERS.filter(({ key }) => !totals || totals[key] > 0);
  const players = !totals || totals.players > 0;
  if (!players && others.length === 0) return null;
  const show = (n?: number) => (totals ? <CountUp value={n ?? 0} /> : "\u00a0");
  const registered = Math.min(totals?.registeredPlayers ?? 0, totals?.players ?? 0);
  const notRegistered = (totals?.players ?? 0) - registered;
  return (
    <Box
      component="ul"
      aria-label={t("On Cricket Score Counter so far")}
      aria-busy={!totals}
      sx={{
        listStyle: "none",
        p: { xs: 1.75, sm: 2.25 },
        m: 0,
        mt: { xs: 3, sm: 3.5 },
        display: "grid",
        gridTemplateColumns: { xs: `repeat(${Math.max(others.length, 1)}, minmax(0, 1fr))`, md: `${players ? "minmax(0, 2fr) " : ""}repeat(${others.length}, minmax(0, 1fr))` },
        alignItems: "center",
        rowGap: 1.75,
        columnGap: 0.5,
        borderRadius: 4,
        border: "1px solid rgba(217,180,90,0.45)",
        background: scoreboardBackground,
      }}
    >
      {players && (
        <Box
          component="li"
          sx={{
            minWidth: 0,
            textAlign: "center",
            gridColumn: { xs: "1 / -1", md: "auto" },
            pb: { xs: others.length ? 1.75 : 0, md: 0 },
            borderBottom: { xs: others.length ? "1px solid rgba(255,255,255,0.14)" : 0, md: 0 },
          }}
        >
          <Typography component="span" sx={digits({ xs: 38, sm: 42 })}>{show(totals?.players)}</Typography>
          <Typography component="span" sx={{ display: "block", mt: 0.25, fontWeight: 800, color: "#fff !important", fontSize: "calc(16px * var(--app-font-scale, 1))" }}>
            {t(totals?.players === 1 ? "Player" : "Players")}
          </Typography>
          <Typography component="span" sx={{ display: "block", mt: 0.4, minHeight: "1.4em", fontWeight: 600, lineHeight: 1.4, color: "rgba(255,255,255,0.85) !important", fontSize: "calc(14px * var(--app-font-scale, 1))" }}>
            {[registered > 0 && t("{{n}} registered", { n: registered.toLocaleString() }), notRegistered > 0 && t("{{n}} not registered", { n: notRegistered.toLocaleString() })].filter(Boolean).join(" + ")}
          </Typography>
        </Box>
      )}
      {others.map(({ key, one, many }) => (
        <Box component="li" key={key} sx={{ minWidth: 0, textAlign: "center" }}>
          <Typography component="span" sx={digits({ xs: 25, sm: 32 })}>{show(totals?.[key])}</Typography>
          <Typography component="span" sx={{ display: "block", mt: 0.3, fontWeight: 700, lineHeight: 1.25, color: "#fff !important", fontSize: "calc(clamp(11.5px, 3.6vw, 15px) * var(--app-font-scale, 1))" }}>
            {t(totals?.[key] === 1 ? one : many)}
          </Typography>
        </Box>
      ))}
    </Box>
  );
};

export default HomeCounts;
