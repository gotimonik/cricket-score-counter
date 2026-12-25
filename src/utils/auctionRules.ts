/*
 * The money and squad rules of an auction. Pure, and kept word for word
 * the same in the app and the backend (utils/auctionRules.ts in both), so a team's phone and the server always
 * agree on the next bid and on what a team can still pay.
 */

/** From this bid on, the next bid is this much higher. */
export interface BidStep {
  from: number;
  step: number;
}

export interface AuctionCategory {
  id: string;
  name: string;
  basePrice: number;
  /** Most players of this category in one team. 0 = no limit. */
  maxPerTeam: number;
}

export interface AuctionRules {
  basePrice: number;
  steps: BidStep[];
  minSquad: number;
  maxSquad: number;
  /** Teams keep enough to fill their smallest squad at the lowest price. */
  keepReserve: boolean;
  categories: AuctionCategory[];
}

/** One team's money and squad, worked out from the players it has. */
export interface TeamMoney {
  purse: number;
  spent: number;
  left: number;
  count: number;
  byCategory: Record<string, number>;
}

export const MAX_AMOUNT = 1_000_000_000_000;

export const nextBid = (steps: BidStep[], bid: number | null, base: number): number => {
  if (bid === null) return base;
  let step = steps[0]?.step ?? 1;
  for (const s of steps) if (bid >= s.from) step = s.step;
  return bid + Math.max(step, 1);
};

export const teamMoney = (
  purse: number,
  adjust: number,
  players: Array<{ price: number; category: string }>,
): TeamMoney => {
  const byCategory: Record<string, number> = {};
  let spent = 0;
  for (const p of players) {
    spent += p.price;
    if (p.category) byCategory[p.category] = (byCategory[p.category] ?? 0) + 1;
  }
  return { purse: purse + adjust, spent, left: purse + adjust - spent, count: players.length, byCategory };
};

/** The lowest price a place in the squad can be filled for. */
export const cheapestPlace = (rules: AuctionRules): number =>
  Math.min(rules.basePrice, ...rules.categories.map((c) => c.basePrice));

/** The most a team may bid now, after keeping money for the places it still has to fill. */
export const maxBidFor = (rules: AuctionRules, team: Pick<TeamMoney, "left" | "count">): number => {
  const toFill = rules.keepReserve ? Math.max(rules.minSquad - team.count - 1, 0) : 0;
  return Math.max(team.left - toFill * cheapestPlace(rules), 0);
};

/** Why this team can't bid this amount on this player, or "". */
export const bidProblem = (
  rules: AuctionRules,
  team: Pick<TeamMoney, "left" | "count" | "byCategory">,
  category: string,
  amount: number,
): string => {
  if (team.count >= rules.maxSquad) return "This squad is full.";
  const cat = rules.categories.find((c) => c.id === category);
  if (cat && cat.maxPerTeam > 0 && (team.byCategory[cat.id] ?? 0) >= cat.maxPerTeam) {
    return `This team already has all the ${cat.name} players it may have.`;
  }
  if (amount > team.left) return "There isn't enough left in the purse.";
  if (amount > maxBidFor(rules, team)) return "This would leave too little to fill the squad.";
  return "";
};

/** Points for guessing the final price: spot on, within 10%, within 25%. */
export const guessPoints = (guess: number, price: number): number => {
  if (guess === price) return 10;
  const off = Math.abs(guess - price) / Math.max(price, 1);
  return off <= 0.1 ? 5 : off <= 0.25 ? 2 : 0;
};
