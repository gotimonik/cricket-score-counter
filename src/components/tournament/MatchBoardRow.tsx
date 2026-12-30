import React from "react";
import { Box, Typography } from "@mui/material";
import type { TournamentTeam } from "../../types/tournament";
import { BOARD } from "../../utils/brand";
import { dayParts, timeRange, type MatchSlot } from "../../utils/matchSlots";
import TeamBadge from "./TeamBadge";

type Team = Pick<TournamentTeam, "id" | "name" | "logoUrl">;
const LINE = "rgba(241,214,138,0.28)";

/** A gold band above the matches of a day, like on a printed schedule. */
export const DayBand: React.FC<{ day?: number; dates: { startDate?: string; endDate?: string }; text?: string; hidden?: boolean }> = ({ day, dates, text, hidden }) => {
  const { name, date } = day ? dayParts(day, dates) : { name: text ?? "Day not decided yet", date: "" };
  return (
    <Box
      role="heading"
      aria-level={3}
      sx={{
        visibility: hidden ? "hidden" : undefined,
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "center",
        columnGap: { xs: 1.25, sm: 2.5 },
        px: { xs: 2.5, sm: 4 },
        py: 0.75,
        minHeight: 42,
        color: "#1c1503",
        background: `linear-gradient(90deg, #c4973f 0%, ${BOARD.goldLight} 45%, #fbeab9 60%, #c4973f 100%)`,
        clipPath: "polygon(12px 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 12px 100%, 0 50%)",
      }}
    >
      <Box component="span" sx={{ fontWeight: 900, fontSize: 18, letterSpacing: "0.03em", textTransform: day ? "uppercase" : "none" }}>{name}</Box>
      {date && " "}
      {date && <Box component="span" sx={{ pl: { xs: 1.25, sm: 2.5 }, borderLeft: "1px solid rgba(28,21,3,0.45)", fontWeight: 700, fontSize: 14.5 }}>{date}</Box>}
    </Box>
  );
};

interface Props {
  number?: number;
  team1?: Team;
  team2?: Team;
  slot: MatchSlot;
  /** In place of the time: a button that changes it. */
  time?: React.ReactNode;
  /** "Semi-final". Shown big until both teams are known. */
  knockout?: string;
  /** Under the knockout's name until the teams are known: "2nd vs 3rd". */
  seeds?: string;
  /** "Group A". */
  note?: React.ReactNode;
  state?: "live" | "next" | "played";
  /** In front, e.g. the handle to drag it. */
  before?: React.ReactNode;
  /** At the end, e.g. its menu. */
  after?: React.ReactNode;
  /** Start and share. On a phone they go under the teams. */
  actions?: React.ReactNode;
  /** Every row of the list keeps the same room for its buttons, so all columns stand under each other. */
  actionsWidth?: number;
}

const STATES = { live: { text: "Live now", color: "#ffb4a8" }, next: { text: "Up next", color: BOARD.goldLight }, played: { text: "Played", color: "#9fe0c4" } } as const;

const Side: React.FC<{ team: Team; right?: boolean }> = ({ team, right = false }) => (
  <Box sx={{ minWidth: 0, display: "flex", flexDirection: { xs: "column", sm: right ? "row-reverse" : "row" }, alignItems: { xs: right ? "flex-end" : "flex-start", sm: "center" }, gap: { xs: 0.75, sm: 1.5 } }}>
    <TeamBadge team={team} size={46} />
    <Box sx={{ minWidth: 0, maxWidth: "100%", textAlign: right ? "right" : "left", fontWeight: 800, fontSize: { xs: 12.5, sm: 16 }, lineHeight: 1.2, overflowWrap: "anywhere", color: "#fff" }}>{team.name}</Box>
  </Box>
);

/** One match on the board: first team, "VS" with the time in the middle, second team. */
const MatchBoardRow = React.forwardRef<HTMLDivElement, Props & Omit<React.HTMLAttributes<HTMLDivElement>, "slot">>(function MatchBoardRow(
  { number, team1, team2, slot, time, knockout, seeds, note, state, before, after, actions, actionsWidth, ...rest },
  ref,
) {
  const range = time ?? timeRange(slot);
  const known = team1 && team2;
  const middle = (
    <>
      {state && <Box sx={{ fontWeight: 800, fontSize: 12.5, lineHeight: 1.3, color: STATES[state].color }}>{STATES[state].text}</Box>}
      {known && <Box sx={{ fontWeight: 900, fontSize: 16, lineHeight: 1.2, letterSpacing: "0.06em", color: BOARD.goldLight }}>VS</Box>}
      {range && <Box sx={{ fontWeight: 700, fontSize: { xs: 12.5, sm: 14 }, lineHeight: 1.3, color: "#fff", fontVariantNumeric: "tabular-nums" }}>{range}</Box>}
    </>
  );
  return (
    <Box
      ref={ref}
      {...rest}
      sx={{
        minWidth: 0,
        borderRadius: 3,
        border: `1px solid ${knockout ? BOARD.gold : state === "next" ? "rgba(241,214,138,0.75)" : LINE}`,
        background: `${knockout ? "linear-gradient(90deg, #7d5a1c 0%, rgba(94,68,22,0.75) 25%, rgba(94,68,22,0) 60%), " : ""}linear-gradient(100deg, #1a4638 0%, ${BOARD.green} 50%, ${BOARD.greenDeep} 100%)`,
        ...(state === "live" && { boxShadow: "inset 4px 0 0 #e0463c" }),
        color: "#fff",
        p: 1,
        display: "grid",
        alignItems: "center",
        columnGap: { xs: 0.5, sm: 1.25 },
        rowGap: 1,
        gridTemplateColumns: { xs: "auto minmax(0, 1fr) auto", md: `auto minmax(0, 1fr) auto ${actions ? `${actionsWidth ?? 116}px` : "0px"}` },
        gridTemplateAreas: { xs: `"lead match after"${actions ? ' "actions actions actions"' : ""}`, md: '"lead match after actions"' },
      }}
    >
      <Box sx={{ gridArea: "lead", alignSelf: "stretch", display: "flex", flexDirection: { xs: "column-reverse", sm: "row" }, alignItems: "center", justifyContent: "center", gap: 0.5 }}>
        {before}
        {number !== undefined && (
          <Box role="img" aria-label={`Match ${number}`} sx={{ width: { xs: 30, sm: 38 }, height: { xs: 30, sm: 38 }, flex: "none", display: "grid", placeItems: "center", borderRadius: 2, border: `1px solid ${LINE}`, background: "rgba(255,255,255,0.08)", color: BOARD.goldLight, fontWeight: 800, fontSize: { xs: 14, sm: 16 } }}>{number}</Box>
        )}
      </Box>
      <Box sx={{ gridArea: "match", minWidth: 0 }}>
        {known ? (
          <>
            {(knockout || note) && <Typography component="div" sx={{ mb: 0.75, textAlign: "center", fontWeight: 800, fontSize: 13, lineHeight: 1.3, color: BOARD.goldLight }}>{[knockout, note].filter(Boolean).join(" · ")}</Typography>}
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr) 72px minmax(0, 1fr)", sm: "minmax(0, 1fr) 172px minmax(0, 1fr)" }, alignItems: { xs: "start", sm: "center" }, columnGap: { xs: 0.25, sm: 1.5 } }}>
              <Side team={team1} />
              <Box sx={{ py: 0.25, alignSelf: "stretch", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 0.25, textAlign: "center", borderLeft: { sm: `1px solid ${LINE}` }, borderRight: { sm: `1px solid ${LINE}` } }}>{middle}</Box>
              <Side team={team2} right />
            </Box>
          </>
        ) : (
          <Box sx={{ minHeight: 50, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1.5 }}>
            <Box sx={{ minWidth: 0 }}>
              <Box sx={{ fontWeight: 900, fontSize: { xs: 17, sm: 21 }, lineHeight: 1.2, letterSpacing: "0.03em", textTransform: "uppercase", color: "#fbeab9" }}>{knockout}</Box>
              {(seeds || note) && <Box sx={{ mt: 0.25, fontWeight: 600, fontSize: 13, lineHeight: 1.35, color: "rgba(255,255,255,0.85)", overflowWrap: "anywhere" }}>{[seeds, note].filter(Boolean).join(" · ")}</Box>}
            </Box>
            <Box sx={{ flex: "none", maxWidth: { xs: 78, sm: "none" }, minWidth: { sm: 172 }, textAlign: "center" }}>{middle}</Box>
          </Box>
        )}
      </Box>
      {after && <Box sx={{ gridArea: "after" }}>{after}</Box>}
      {actions && <Box sx={{ gridArea: "actions", display: "flex", alignItems: "center", justifyContent: { xs: "center", md: "flex-end" }, gap: 1 }}>{actions}</Box>}
    </Box>
  );
});

export default MatchBoardRow;
