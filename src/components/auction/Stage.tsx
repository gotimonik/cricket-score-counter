import React from "react";
import { Box, Typography } from "@mui/material";
import useSWR from "swr";
import type { AuctionPlayer, AuctionState, AuctionTeam } from "../../services/AuctionService";
import AuthService from "../../services/AuthService";
import { amountText } from "../../utils/auctionMoney";
import { useSecondsLeft } from "../../hooks/useAuction";
import { A, figures, Paddle, PlayerPhoto, poster, goldSurface } from "./kit";
import { darkBoardBackground } from "../ui/Pavilion";
import IconPlayerBadge from "../player/IconPlayerBadge";

export const categoryOf = (state: AuctionState, p: AuctionPlayer) => state.auction.categories.find((c) => c.id === p.category)?.name ?? "";
export const teamById = (state: AuctionState, id: string | undefined): AuctionTeam | undefined => state.teams.find((t) => t.id === id);
export const playerOnStage = (state: AuctionState) => (state.live ? state.players.find((p) => p.id === state.live!.playerId) ?? null : null);
export const leaderOf = (state: AuctionState) => {
  const { live } = state;
  if (!live) return undefined;
  return teamById(state, live.phase === "sold" ? live.soldTo : live.bids[live.bids.length - 1]?.teamId);
};
export const detailsOf = (p: AuctionPlayer) => [p.role, p.batting, p.bowling, p.city].filter(Boolean).join(", ");

type Career = { matches: number; runs: number; strikeRate: string; highest: string; wickets: number; economy: string };
/** Figures from matches scored in this app, for players with a profile. */
export const useCareer = (profileId: string | undefined): Career | null => {
  const { data } = useSWR(
    profileId ? ["auction-career", profileId] : null,
    () => AuthService.request<{ stats?: { overall?: Record<string, any> }; overall?: Record<string, any> }>(`/players/${profileId}/stats`),
    { revalidateOnFocus: false, shouldRetryOnError: false },
  );
  const all = data?.stats?.overall ?? data?.overall;
  if (!all?.matches) return null;
  const { batting = {}, bowling = {} } = all as Record<string, Record<string, any>>;
  const number = (v: unknown, digits = 0) => (typeof v === "number" && Number.isFinite(v) ? v.toFixed(digits) : "");
  return {
    matches: Number(all.matches),
    runs: Number(batting.runs ?? 0),
    strikeRate: number(batting.strikeRate),
    highest: batting.highest ? `${batting.highest}${batting.highestNotOut ? "*" : ""}` : "",
    wickets: Number(bowling.wickets ?? 0),
    economy: number(bowling.economy, 1),
  };
};
export const careerParts = (c: Career): Array<[string, string]> =>
  ([["Matches", String(c.matches)], ["Runs", String(c.runs)], ["Strike rate", c.runs ? c.strikeRate : ""], ["Highest", c.runs ? c.highest : ""], ["Wickets", c.wickets ? String(c.wickets) : ""], ["Economy", c.wickets ? c.economy : ""]] as Array<[string, string]>).filter(([, v]) => v);

/** Seconds left, in a ring that empties. */
export const Clock: React.FC<{ endsAt: number | null | undefined; offset: number; total: number; size?: number | string }> = ({ endsAt, offset, total, size = 64 }) => {
  const left = useSecondsLeft(endsAt, offset);
  if (left === null) return null;
  const share = Math.min(left / Math.max(total, 1), 1);
  const late = left <= 5;
  return (
    <Box component="svg" role="timer" aria-label={`${left} seconds left`} viewBox="0 0 64 64" sx={{ flex: "none", width: size, height: size }}>
      <circle cx="32" cy="32" r="28" fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="6" />
      <circle cx="32" cy="32" r="28" fill="none" stroke={late ? "#ff7a59" : A.gold} strokeWidth="6" strokeLinecap="round" pathLength={1} strokeDasharray={`${share} 1`} transform="rotate(-90 32 32)" style={{ transition: "stroke-dasharray 250ms linear" }} />
      <text x="32" y="33" textAnchor="middle" dominantBaseline="central" fill="#fff" style={{ ...figures, fontSize: 26 }}>{left}</text>
    </Box>
  );
};

/** The stamp when the hammer has fallen. */
export const Stamp: React.FC<{ sold: boolean; size?: string | number }> = ({ sold, size = 40 }) => (
  <Box
    sx={{
      ...poster, display: "inline-block", fontSize: size, px: "0.32em", py: "0.12em", borderRadius: "0.16em", color: sold ? "#fff" : A.ink, background: sold ? A.sold : "#dfe8e4", transform: "rotate(-5deg)",
      "@keyframes auctionStamp": { from: { transform: "rotate(-14deg) scale(2.2)", opacity: 0 }, to: { transform: "rotate(-5deg) scale(1)", opacity: 1 } },
      animation: "auctionStamp 260ms cubic-bezier(.2,1.3,.4,1)", "@media (prefers-reduced-motion: reduce)": { animation: "none" },
    }}
  >
    {sold ? "Sold" : "Unsold"}
  </Box>
);

/** Phones: a long word gets smaller letters, so a name doesn't break in the middle. */
const nameSize = (name: string, room: number, largest: number) => Math.max(15, Math.min(largest, Math.floor(room / (0.64 * Math.max(...name.split(/\s+/).map((w) => w.length), 1)))));

/** The player being sold, with the bid and who has it. Phones and the auctioneer's desk. `narrow`: a phone's sizes on every screen. */
const Stage: React.FC<{ state: AuctionState; offset: number; children?: React.ReactNode; idle?: React.ReactNode; compact?: boolean; narrow?: boolean }> = ({ state, offset, children, idle, compact, narrow }) => {
  const { live, auction } = state;
  const player = playerOnStage(state);
  const career = useCareer(player?.profileId || undefined);
  const box = { position: "relative", borderRadius: { xs: "16px", sm: "20px" }, color: "#fff", background: darkBoardBackground, p: { xs: 1.75, sm: 2.5 }, overflow: "hidden" } as const;
  if (!live || !player) return <Box sx={{ ...box, minHeight: 180, display: "grid", placeItems: "center", textAlign: "center" }}>{idle}{children}</Box>;
  const leader = leaderOf(state);
  const top = live.bids[live.bids.length - 1];
  const over = live.phase === "sold" || live.phase === "unsold";
  const last = live.bids.slice(-4, -1).reverse();
  return (
    <Box sx={box}>
      <Box sx={{ display: "flex", gap: { xs: 1.5, sm: 2.5 }, alignItems: "stretch" }}>
        <PlayerPhoto key={player.id} player={player} sx={{ width: { xs: compact ? 76 : 112, sm: narrow ? 76 : 190 }, minHeight: { xs: compact ? 88 : 140, sm: narrow ? 88 : 226 }, borderRadius: "12px" }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {/* The name goes around the clock and below it. */}
          <Box sx={{ float: "right", ml: 1, mb: 0.5 }}><Clock endsAt={live.endsAt} offset={offset} total={auction.clock || 15} size={54} /></Box>
          <Typography sx={{ fontSize: 14.5, fontWeight: 650, color: "rgba(255,255,255,.82)" }}>{[`Player ${player.lot}`, categoryOf(state, player)].filter(Boolean).join(", ")}{state.round > 1 ? `, round ${state.round}` : ""}{player.isIcon && <IconPlayerBadge />}</Typography>
          <Typography component="h2" sx={{ ...poster, color: "#fff", fontSize: { xs: nameSize(player.name, compact ? 215 : 180, compact ? 25 : 29), sm: narrow ? nameSize(player.name, 215, 25) : 46 }, overflowWrap: "anywhere" }}>{player.name}</Typography>
          <Typography sx={{ mt: 0.75, fontSize: { xs: 14.5, sm: 16.5 }, lineHeight: 1.35, color: "rgba(255,255,255,.88)" }}>{detailsOf(player)}</Typography>
          {player.about && <Typography sx={{ mt: 0.5, fontSize: { xs: 14.5, sm: 16.5 }, lineHeight: 1.35, color: "#f1d68a" }}>{player.about}</Typography>}
          {over && <Box sx={{ mt: 1.5 }}><Stamp key={live.phase} sold={live.phase === "sold"} size={30} /></Box>}
        </Box>
      </Box>
      {career && (
        <Box sx={{ mt: 1.5, display: "flex", flexWrap: "wrap", columnGap: 2.5, rowGap: 0.5 }}>
          {careerParts(career).map(([label, value]) => (
            <Typography key={label} sx={{ fontSize: 14.5, color: "rgba(255,255,255,.82)" }}>{label} <Box component="b" sx={{ ...figures, color: "#fff", fontSize: 17 }}>{value}</Box></Typography>
          ))}
        </Box>
      )}
      <Box aria-live="polite" sx={{ mt: { xs: compact ? 1.25 : 1.75, sm: 2.25 }, p: { xs: compact ? 1.25 : 1.5, sm: 2 }, borderRadius: "12px", color: A.ink, background: live.phase === "sold" ? "#fff" : goldSurface, display: "flex", alignItems: "center", gap: 1.5 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: 14.5, fontWeight: 700, color: A.ink }}>{live.phase === "sold" ? (live.usedRtm ? "Matched for" : "Sold for") : top ? "Highest bid" : "Base price"}</Typography>
          <Typography key={top?.amount ?? live.base} sx={{ ...poster, ...{ fontVariantNumeric: "tabular-nums" }, color: A.ink, fontSize: { xs: compact ? 32 : 38, sm: narrow ? 34 : 56 }, overflowWrap: "anywhere" }}>{amountText(live.price ?? top?.amount ?? live.base, auction.unit)}</Typography>
          <Typography sx={{ mt: 0.5, fontSize: { xs: 16, sm: 18 }, fontWeight: 750, color: A.ink, overflowWrap: "anywhere" }}>
            {leader ? leader.name : live.phase === "unsold" ? "No team wanted this player" : "Waiting for the first bid"}
            {top?.by === "auto" && !over ? " (automatic bid)" : ""}
          </Typography>
        </Box>
        {leader && <Paddle key={leader.id} team={leader} size={compact ? 52 : 64} up />}
      </Box>
      {!over && last.length > 0 && (
        <Typography sx={{ mt: 1.25, fontSize: 14.5, lineHeight: 1.5, color: "rgba(255,255,255,.8)" }}>
          Before that: {last.map((b) => `${teamById(state, b.teamId)?.name ?? ""} ${amountText(b.amount, auction.unit)}`).join(", ")}
        </Typography>
      )}
      {children}
    </Box>
  );
};

export default Stage;
