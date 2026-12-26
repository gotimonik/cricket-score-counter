import type { AuctionPlayer, AuctionState, AuctionTeam } from "../services/AuctionService";
import { amountText } from "./auctionMoney";

export interface Highlight {
  title: string;
  /** The player, team or fan it is about. */
  name: string;
  text: string;
  player?: AuctionPlayer;
  team?: AuctionTeam;
}

/** What people talk about after an auction. Each player is in it once. */
export const auctionHighlights = (state: Pick<AuctionState, "auction" | "players" | "teams" | "fans">): Highlight[] => {
  const { unit } = state.auction;
  const bought = state.players.filter((p) => p.status === "sold" && !p.retained);
  if (!bought.length) return [];
  const teamOf = (p: AuctionPlayer) => state.teams.find((t) => t.id === p.teamId);
  const used = new Set<string>();
  const best = (score: (p: AuctionPlayer) => number, least: number) => {
    const p = bought.filter((x) => !used.has(x.id) && score(x) >= least).sort((a, b) => score(b) - score(a) || b.price - a.price)[0];
    if (p) used.add(p.id);
    return p;
  };
  const out: Highlight[] = [];
  const add = (title: string, p: AuctionPlayer | undefined, text: (p: AuctionPlayer) => string) => p && out.push({ title, name: p.name, text: text(p), player: p, team: teamOf(p) });
  add("Most expensive", best((p) => p.price, 1), (p) => `${amountText(p.price, unit)} to ${teamOf(p)?.name ?? ""}`);
  add("Biggest fight", best((p) => p.bids ?? 0, 3), (p) => `${p.bids} bids, then ${amountText(p.price, unit)} to ${teamOf(p)?.name ?? ""}`);
  add("Biggest jump", best((p) => (p.base > 0 ? p.price / p.base : 0), 2), (p) => `${Math.round((p.price / p.base) * 10) / 10} times the base price, to ${teamOf(p)?.name ?? ""}`);
  const saver = [...state.teams].filter((t) => t.count > 0 && t.left > 0).sort((a, b) => b.left - a.left)[0];
  if (saver && state.teams.length > 1) out.push({ title: "Careful with money", name: saver.name, text: `${amountText(saver.left, unit)} still in the purse`, team: saver });
  const fan = state.fans[0];
  if (fan) out.push({ title: "Best at guessing prices", name: fan.name, text: `${fan.points} points` });
  return out;
};
