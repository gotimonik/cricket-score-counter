import React from "react";
import { Accordion, AccordionDetails, AccordionSummary, Box, Typography } from "@mui/material";
import { ExpandMoreRounded } from "@mui/icons-material";
import { INK, SOFT, softCardSx } from "./softCard";
import TeamName from "./TeamName";
import IconPlayerBadge from "../player/IconPlayerBadge";

export interface PlayerStatsRow {
  id: string;
  name: string;
  username?: string;
  matchesPlayed: number;
  runs: number;
  fours: number;
  sixes: number;
  wickets: number;
  isIcon?: boolean;
}

const COLUMNS: Array<[string, string, (row: PlayerStatsRow) => number]> = [
  ["M", "Matches played", (row) => row.matchesPlayed],
  ["Runs", "Runs scored", (row) => row.runs],
  ["4s", "Fours", (row) => row.fours],
  ["6s", "Sixes", (row) => row.sixes],
  ["Wkts", "Wickets taken", (row) => row.wickets],
];

const cellSx = { px: { xs: 0.5, sm: 1.5 }, py: 1.25, verticalAlign: "middle" } as const;

/** One team's players and their numbers; opens and closes. */
const TeamPlayerStats: React.FC<{ teamName: string; players: PlayerStatsRow[]; defaultOpen?: boolean }> = ({ teamName, players, defaultOpen }) => (
  <Accordion
    defaultExpanded={defaultOpen}
    disableGutters
    elevation={0}
    sx={{ ...softCardSx, borderRadius: "16px !important", overflow: "hidden", "&:before": { display: "none" } }}
  >
    <AccordionSummary
      expandIcon={<ExpandMoreRounded sx={{ color: SOFT }} />}
      sx={{ minHeight: 60, px: { xs: 2, sm: 2.5 }, "& .MuiAccordionSummary-content": { alignItems: "center", flexWrap: "wrap", columnGap: 1.25, minWidth: 0 } }}
    >
      <Typography sx={{ minWidth: 0, fontSize: 16.5, fontWeight: 800, color: INK, overflowWrap: "anywhere" }}><TeamName name={teamName} size={30} /></Typography>
      <Typography sx={{ fontSize: 13.5, color: SOFT }}>
        {players.length} {players.length === 1 ? "player" : "players"}
      </Typography>
    </AccordionSummary>
    <AccordionDetails sx={{ px: { xs: 1.5, sm: 1 }, pt: 0, pb: 1 }}>
      <Box component="table" aria-label={`${teamName} player stats`} sx={{ width: "100%", borderCollapse: "collapse", fontVariantNumeric: "tabular-nums" }}>
        <thead>
          <tr>
            <Box component="th" scope="col" sx={{ ...cellSx, py: 0.75, textAlign: "left", fontSize: 13, fontWeight: 600, color: SOFT }}>
              Player
            </Box>
            {COLUMNS.map(([label, title]) => (
              <Box component="th" scope="col" key={label} title={title} sx={{ ...cellSx, py: 0.75, width: { xs: 40, sm: 80 }, textAlign: "right", fontSize: 13, fontWeight: 600, color: SOFT }}>
                {label}
              </Box>
            ))}
          </tr>
        </thead>
        <tbody>
          {players.map((row) => (
            <Box component="tr" key={row.id} sx={{ borderTop: "1px solid #edf2ef" }}>
              <Box component="th" scope="row" sx={{ ...cellSx, textAlign: "left", fontSize: 15, lineHeight: 1.35, fontWeight: 600, color: INK, overflowWrap: "anywhere" }}>
                {row.name}
                {row.isIcon && <IconPlayerBadge />}
                {row.username && <Box component="span" sx={{ display: "block", fontSize: 13, fontWeight: 400, color: SOFT }}>@{row.username}</Box>}
              </Box>
              {COLUMNS.map(([label, , value]) => (
                // Zeros are quiet, so the real numbers stand out.
                <Box component="td" key={label} sx={{ ...cellSx, textAlign: "right", fontSize: 15, fontWeight: label === "Runs" ? 700 : 500, color: value(row) ? INK : "#74827c" }}>
                  {value(row)}
                </Box>
              ))}
            </Box>
          ))}
        </tbody>
      </Box>
    </AccordionDetails>
  </Accordion>
);

export default TeamPlayerStats;
