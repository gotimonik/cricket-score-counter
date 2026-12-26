import type { AuctionBid, AuctionPlayer, AuctionState, AuctionTeam } from "../../services/AuctionService";
import { maxBidFor, nextBid } from "../../utils/auctionRules";

/*
 * A little auction for the tour (/player-auction) that runs in the browser:
 * three invented teams bid by themselves, the fourth is the visitor's.
 */
export const MY_TEAM = "strikers";
const TEAMS = [
  ["hawks", "Harbour Hawks", "#c8202f"], ["mango", "Mango City XI", "#1c5fc4"], ["riders", "Night Riders", "#0c7a50"], [MY_TEAM, "Royal Strikers", "#6a35c9"],
] as const;
const ROLES = ["Batter", "Bowler", "All-rounder", "Wicketkeeper"];
const NAMES = ["Rohan Pillai", "Arjun Rawat", "Kabir Shaikh", "Imran Qureshi", "Yash Thakur", "Manav Joshi", "Tejas Kulkarni", "Dev Patel", "Harsh Mehta", "Vivaan Rao", "Omkar Desai", "Sahil Naik", "Nikhil Verma", "Pranav Iyer", "Farhan Malik", "Jay Solanki"];
const PURSE = 100000;
const BASE = 1000;
const RULES = { basePrice: BASE, steps: [{ from: 0, step: 500 }, { from: 5000, step: 1000 }], minSquad: 3, maxSquad: 6, keepReserve: true, categories: [] };

const player = (name: string, i: number): AuctionPlayer => ({
  id: String(i), no: i + 1, name, role: ROLES[(i * 3 + Math.floor(i / 4)) % 4], category: "", base: BASE, city: "", batting: "", bowling: "", photoUrl: "", about: "", status: "available",
  teamId: "", price: 0, retained: false, bids: 0, lot: 0, previousTeamId: "", profileId: "",
});
const withMoney = (state: AuctionState): AuctionState => ({
  ...state,
  teams: state.teams.map((t): AuctionTeam => {
    const squad = state.players.filter((p) => p.status === "sold" && p.teamId === t.id);
    const spent = squad.reduce((n, p) => n + p.price, 0);
    const money = { purse: PURSE, spent, left: PURSE - spent, count: squad.length, byCategory: {} };
    return { ...t, ...money, maxBid: squad.length >= RULES.maxSquad ? 0 : maxBidFor(RULES, money) };
  }),
});
const sell = (state: AuctionState, id: string, teamId: string, price: number, bids: number): AuctionState => withMoney({
  ...state,
  players: state.players.map((p) => (p.id === id ? { ...p, status: "sold", teamId, price, bids } : p)),
});

/** Six players sold already, the seventh on the stage. */
export const startDemo = (): AuctionState => {
  let state = {
    code: "ADEMO27", rev: 1, now: 0, status: "live", round: 1, live: null, guessing: false, fans: [], pending: 0, summary: false, trades: [],
    auction: {
      code: "ADEMO27", name: "Sunday Premier League", organizerName: "", city: "", startsAt: null, logoUrl: "", unit: "pts", visibility: "public", purse: PURSE, ...RULES,
      order: "list", clock: 0, autoSell: false, phoneBids: true, rtmCards: 0, registration: false, questions: [], fee: "", upiId: "", tradesOpen: false, practice: true, previousCode: "", tournamentId: "", sponsors: [],
    },
    players: NAMES.map(player),
    teams: TEAMS.map(([id, name, color]) => ({ id, name, color, logoUrl: "", owner: "", rtmLeft: 0 })),
    me: { host: false, owner: false, admin: false, teamId: "", signedIn: false, autoMax: 0, hidden: false },
  } as unknown as AuctionState;
  [["hawks", 9000, 9], ["mango", 4500, 6], [MY_TEAM, 12000, 13], ["riders", 3000, 4], ["mango", 7000, 8], ["hawks", 2000, 3]].forEach(([team, price, bids], i) => {
    state = sell(state, String(i), team as string, price as number, bids as number);
    state.players[i].lot = i + 1;
  });
  return call(state);
};

/** The next player comes to the stage; after the last one it starts again. */
export const call = (state: AuctionState): AuctionState => {
  const next = state.players.find((p) => p.status === "available");
  if (!next) return startDemo();
  const lot = Math.max(...state.players.map((p) => p.lot)) + 1;
  return {
    ...state,
    rev: state.rev + 1,
    players: state.players.map((p) => (p === next ? { ...p, lot } : p)),
    live: { playerId: next.id, phase: "bidding", base: next.base, bids: [], endsAt: null, leftMs: null },
  };
};

export const priceNow = (state: AuctionState): number => {
  const bids = state.live?.bids ?? [];
  return nextBid(RULES.steps, bids.length ? bids[bids.length - 1].amount : null, state.live?.base ?? BASE);
};
export const leading = (state: AuctionState): string => state.live?.bids[state.live.bids.length - 1]?.teamId ?? "";

export const bid = (state: AuctionState, teamId: string, by: AuctionBid["by"] = "team"): AuctionState => {
  const { live } = state;
  const team = state.teams.find((t) => t.id === teamId);
  const amount = priceNow(state);
  if (live?.phase !== "bidding" || leading(state) === teamId || !team || team.maxBid < amount) return state;
  return { ...state, rev: state.rev + 1, live: { ...live, bids: [...live.bids, { teamId, amount, at: 0, by }] } };
};

/** What the other three do next: bid, stop, or the hammer falls. `random` is 0 to 1. */
export const step = (state: AuctionState, quiet: number, random: number): AuctionState => {
  const { live } = state;
  if (!live || live.phase !== "bidding") return call(state);
  const top = live.bids[live.bids.length - 1];
  // Slower and slower: with every bid it is likelier that nobody goes higher.
  const goOn = !top || (live.bids.length < 12 && random < 0.92 - live.bids.length * 0.07);
  if (goOn) {
    const others = state.teams.filter((t) => t.id !== MY_TEAM && t.id !== top?.teamId && t.maxBid >= priceNow(state));
    if (others.length) return bid(state, others[Math.floor(random * 997) % others.length].id);
  }
  // The visitor gets a moment before the hammer falls.
  if (!top || quiet < 2) return state;
  const sold = sell(state, live.playerId, top.teamId, top.amount, live.bids.length);
  return { ...sold, rev: state.rev + 1, live: { ...live, phase: "sold", soldTo: top.teamId, price: top.amount } };
};

/** The demo after its last sale, for the pictures. */
export const finishedDemo = (): AuctionState => {
  let state = startDemo();
  const order = [MY_TEAM, "riders", "mango", "hawks", MY_TEAM, "riders", "hawks", "mango", MY_TEAM, "riders"];
  state.players.slice(6).forEach((p, i) => { state = sell(state, p.id, order[i], [6000, 11000, 2500, 5000, 8000, 1500, 4000, 3500, 1000, 7000][i], [7, 12, 4, 6, 9, 2, 5, 5, 1, 8][i]); });
  return { ...state, status: "done", live: null };
};
