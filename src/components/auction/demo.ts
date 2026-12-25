import type { BidStep } from "../../utils/auctionRules";

/** Bid steps that suit a base price: half of it, then bigger ones as the price climbs. */
export const suggestSteps = (base: number): BidStep[] => {
  const tidy = (n: number) => {
    if (n <= 1) return 1;
    const size = 10 ** Math.floor(Math.log10(n));
    return ([5, 2, 1].find((k) => n >= k * size) ?? 1) * size;
  };
  const steps = [
    { from: 0, step: tidy(base / 5) },
    { from: base * 5, step: tidy(base / 2) },
    { from: base * 20, step: tidy(base) },
  ];
  return steps.filter((s, i) => i === 0 || s.step > steps[i - 1].step);
};

export const TEAM_COLORS = ["#c8202f", "#1c5fc4", "#0b7a55", "#6a32c9", "#b85500", "#0c7288", "#b81d6b", "#4d5a12", "#7a3b1d", "#31456e"];
