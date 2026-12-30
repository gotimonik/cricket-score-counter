import React from "react";
import { Box, Button, ButtonBase, InputAdornment, TextField, Typography } from "@mui/material";
import { ExpandMoreRounded, SearchRounded } from "@mui/icons-material";
import type { AuctionPlayer, AuctionState, AuctionTeam } from "../../services/AuctionService";
import { AUCTION_ROLES } from "../../services/AuctionService";
import { amountText } from "../../utils/auctionMoney";
import { A, Empty, figures, Note, Paddle, PlayerPhoto } from "./kit";
import { categoryOf, detailsOf, teamById } from "./Stage";
import IconPlayerBadge from "../player/IconPlayerBadge";

export const squadOf = (state: AuctionState, teamId: string) =>
  state.players.filter((p) => p.status === "sold" && p.teamId === teamId).sort((a, b) => Number(Boolean(b.isIcon)) - Number(Boolean(a.isIcon)) || Number(b.retained) - Number(a.retained) || b.price - a.price);

const SHORT: Record<string, [string, string]> = { Batter: ["batter", "batters"], Bowler: ["bowler", "bowlers"], "All-rounder": ["all-rounder", "all-rounders"], Wicketkeeper: ["keeper", "keepers"] };
/** "3 batters, 2 bowlers, 1 keeper" */
export const balanceText = (players: AuctionPlayer[]) =>
  AUCTION_ROLES.flatMap((r) => {
    const n = players.filter((p) => p.role === r).length;
    return n ? [`${n} ${SHORT[r][n === 1 ? 0 : 1]}`] : [];
  }).join(", ");

/** What a squad still misses to be able to play. */
export const missingText = (state: AuctionState, team: AuctionTeam): string => {
  const squad = squadOf(state, team.id);
  const needs = [
    !squad.some((p) => p.role === "Wicketkeeper") && state.players.some((p) => p.role === "Wicketkeeper") ? "a wicketkeeper" : "",
    squad.filter((p) => p.role === "Bowler" || p.role === "All-rounder").length < 5 && state.players.some((p) => p.role === "Bowler") ? "more bowling" : "",
    team.count < state.auction.minSquad ? `${state.auction.minSquad - team.count} more ${state.auction.minSquad - team.count === 1 ? "player" : "players"}` : "",
  ].filter(Boolean);
  return needs.length ? `Still needs ${needs.length > 1 ? `${needs.slice(0, -1).join(", ")} and ${needs[needs.length - 1]}` : needs[0]}` : "";
};

/** How much of the purse is gone. */
export const PurseBar: React.FC<{ team: AuctionTeam; onDark?: boolean }> = ({ team, onDark }) => (
  <Box aria-hidden sx={{ height: 7, borderRadius: 9, overflow: "hidden", background: onDark ? "rgba(255,255,255,.2)" : "#e3ece8" }}>
    <Box sx={{ height: "100%", width: `${team.purse ? Math.max(0, Math.min(100, (team.left / team.purse) * 100)) : 0}%`, background: team.color, transition: "width 400ms ease" }} />
  </Box>
);

export const PlayerRow: React.FC<{ state: AuctionState; player: AuctionPlayer; onClick?: () => void; aside?: React.ReactNode; hideTeam?: boolean }> = ({ state, player: p, onClick, aside, hideTeam }) => {
  const team = teamById(state, p.teamId);
  const result = p.status === "sold" ? amountText(p.price, state.auction.unit) : p.status === "unsold" ? "Unsold" : amountText(p.base, state.auction.unit);
  const inside = (
    <>
      <PlayerPhoto player={p} plain sx={{ width: 46, height: 46, borderRadius: "9px" }} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontWeight: 750, fontSize: 16, lineHeight: 1.25, overflowWrap: "anywhere", color: A.ink }}>{p.name}{p.isIcon && <IconPlayerBadge />}</Typography>
        <Note>{[categoryOf(state, p), detailsOf(p)].filter(Boolean).join(", ")}</Note>
      </Box>
      <Box sx={{ textAlign: "right", flex: "none", maxWidth: "42%" }}>
        <Typography sx={{ ...figures, fontSize: 15.5, color: p.status === "sold" ? A.sold : A.ink }}>{result}</Typography>
        <Note sx={{ fontSize: 13.5 }}>{p.status === "sold" ? (p.retained ? "Kept" : hideTeam ? "" : team?.name) : p.status === "available" ? "Base price" : ""}</Note>
        {p.retained && !hideTeam && <Note sx={{ fontSize: 13.5 }}>{team?.name}</Note>}
      </Box>
    </>
  );
  const sx = { width: "100%", display: "flex", alignItems: "center", gap: 1.25, py: 1.1, textAlign: "left", fontFamily: "inherit" } as const;
  return (
    <Box component="li" sx={{ display: "flex", alignItems: "center", gap: 0.5, borderTop: `1px solid ${A.line}`, "&:first-of-type": { borderTop: 0 } }}>
      {onClick ? <ButtonBase onClick={onClick} sx={{ ...sx, borderRadius: "8px", "&.Mui-focusVisible": { outline: `3px solid ${A.goldDeep}` } }}>{inside}</ButtonBase> : <Box sx={sx}>{inside}</Box>}
      {aside}
    </Box>
  );
};

/** Every team with its purse; tap one to see its squad. */
export const TeamsList: React.FC<{ state: AuctionState; aside?: (team: AuctionTeam) => React.ReactNode; onPlayer?: (p: AuctionPlayer) => void; open?: string }> = ({ state, aside, onPlayer, open: first = "" }) => {
  const [open, setOpen] = React.useState(first);
  if (!state.teams.length) return <Empty title="No teams yet" text="The teams appear here as soon as the organizer adds them." />;
  return (
    <Box sx={{ display: "grid", gap: 1.25, gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(2, minmax(0,1fr))" }, alignItems: "start" }}>
      {state.teams.map((team) => {
        const squad = squadOf(state, team.id);
        const shown = open === team.id;
        const missing = state.status === "setup" || state.status === "done" ? "" : missingText(state, team);
        return (
          <Box key={team.id} sx={{ background: "#fff", border: `1px solid ${A.line}`, borderRadius: "14px", p: 1.75 }}>
            <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.5 }}>
              <Paddle team={team} size={46} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography component="h3" sx={{ fontWeight: 800, fontSize: 17.5, lineHeight: 1.2, overflowWrap: "anywhere" }}>{team.name}</Typography>
                {team.owner && <Note>{team.owner}</Note>}
                <Typography sx={{ mt: 0.75, fontSize: 15 }}><Box component="b" sx={{ ...figures, fontSize: 18 }}>{amountText(team.left, state.auction.unit)}</Box> left of {amountText(team.purse, state.auction.unit)}</Typography>
              </Box>
            </Box>
            <Box sx={{ my: 1.25 }}><PurseBar team={team} /></Box>
            <Note>{squad.length ? `${squad.length} of ${state.auction.maxSquad} players: ${balanceText(squad) || "no roles set"}` : "No players yet"}{missing && squad.length ? `. ${missing}.` : ""}</Note>
            <Box sx={{ mt: 1, display: "flex", flexWrap: "wrap", gap: 0.75, alignItems: "center" }}>
              {squad.length > 0 && <Button size="small" variant="outlined" aria-expanded={shown} endIcon={<ExpandMoreRounded sx={{ transform: shown ? "rotate(180deg)" : "none" }} />} onClick={() => setOpen(shown ? "" : team.id)}>{shown ? "Hide squad" : "Show squad"}</Button>}
              {aside?.(team)}
            </Box>
            {shown && <Box component="ul" sx={{ listStyle: "none", m: 0, mt: 1, p: 0 }}>{squad.map((p) => <PlayerRow key={p.id} state={state} player={p} hideTeam onClick={onPlayer && (() => onPlayer(p))} />)}</Box>}
          </Box>
        );
      })}
    </Box>
  );
};

type Filter = "all" | "available" | "sold" | "unsold";
/** The whole list, with a search and a filter. */
export function PlayersList<P extends AuctionPlayer>({ state, players, onPlayer, aside, empty }: { state: AuctionState; players: P[]; onPlayer?: (p: P) => void; aside?: (p: P) => React.ReactNode; empty?: React.ReactNode }) {
  const [text, setText] = React.useState("");
  const [filter, setFilter] = React.useState<Filter>("all");
  const [many, setMany] = React.useState(60);
  const count = (f: Filter) => players.filter((p) => f === "all" || p.status === f).length;
  const words = text.trim().toLowerCase();
  const found = players.filter((p) => (filter === "all" || p.status === filter) && (!words || [p.name, p.role, p.city, categoryOf(state, p), teamById(state, p.teamId)?.name ?? ""].join(" ").toLowerCase().includes(words)));
  if (!players.length) return <>{empty ?? <Empty title="No players yet" text="The players appear here as soon as the organizer adds them." />}</>;
  const filters: Array<[Filter, string]> = [["all", "All"], ["available", "To come"], ["sold", "Sold"], ["unsold", "Unsold"]];
  return (
    <Box>
      <TextField size="small" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search name, role, city or team" inputProps={{ "aria-label": "Search players", maxLength: 60 }} InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded /></InputAdornment> }} />
      <Box role="group" aria-label="Show" sx={{ my: 1.25, display: "flex", flexWrap: "wrap", gap: 0.5 }}>
        {filters.map(([f, label]) => (
          <Button key={f} size="small" aria-pressed={f === filter} onClick={() => setFilter(f)} sx={{ minHeight: { xs: 36, sm: 40 }, px: 1.5, color: f === filter ? "#fff" : A.ink, background: f === filter ? A.board : "transparent", "&:hover": { background: f === filter ? A.boardLight : "#eff5f2" } }}>{label} {count(f)}</Button>
        ))}
      </Box>
      <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>{found.slice(0, many).map((p) => <PlayerRow key={p.id} state={state} player={p} onClick={onPlayer && (() => onPlayer(p))} aside={aside?.(p)} />)}</Box>
      {!found.length && <Note sx={{ py: 2 }}>No player matches this.</Note>}
      {found.length > many && <Button variant="outlined" sx={{ mt: 1 }} onClick={() => setMany((n) => n + 100)}>Show more</Button>}
    </Box>
  );
}
