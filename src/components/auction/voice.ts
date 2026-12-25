import type { AuctionEvent, AuctionState } from "../../services/AuctionService";
import { amountText } from "../../utils/auctionMoney";
import { speak } from "../../utils/auctionSound";

const words = (n: number, unit: string) => amountText(n, unit).replace("₹", "").replace(/ pts$/, " points") + (unit === "₹" ? " rupees" : "");

/** The player on the stage, read aloud: name, role and base price. */
export const callText = (state: AuctionState, playerId?: string): string => {
  const player = state.players.find((p) => p.id === (playerId ?? state.live?.playerId));
  if (!player) return "";
  return [`Next player: ${player.name}`, player.role, `Base price, ${words(state.live?.base ?? player.base, state.auction.unit)}`].filter(Boolean).join(". ") + ".";
};

/** Reads out who is called and who is sold; with `bids` every bid as well (the big screen). */
export const announce = (event: AuctionEvent, state: AuctionState, bids = false) => {
  const { unit } = state.auction;
  const player = state.players.find((p) => p.id === event.playerId);
  const team = state.teams.find((t) => t.id === event.teamId);
  if (event.kind === "open" && player) speak(callText(state, player.id));
  if (event.kind === "sold" && player && team) speak(`Sold! ${player.name}, to ${team.name}, for ${words(event.amount ?? 0, unit)}.`);
  if (event.kind === "unsold" && player) speak(`${player.name}, unsold.`);
  if (bids && event.kind === "bid" && team) speak(`${words(event.amount ?? 0, unit)}, ${team.name}.`);
  if (bids && event.kind === "rtm" && team) speak(`${team.name} can match the price.`);
};

const KEY = "csc-auction-sound";
/** On or off, remembered on this device for each kind of page. */
export const readSound = (page: string, fallback: boolean): boolean => {
  try {
    const saved = localStorage.getItem(`${KEY}:${page}`);
    return saved ? saved === "on" : fallback;
  } catch {
    return fallback;
  }
};
export const keepSound = (page: string, on: boolean) => {
  try {
    localStorage.setItem(`${KEY}:${page}`, on ? "on" : "off");
  } catch {
    // Only for this visit then.
  }
};
