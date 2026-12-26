import "@testing-library/jest-dom";
import { DEMO_CARDS, DEMO_MOMENTS, DEMO_PLAYERS, DEMO_STATE, DEMO_TEAMS } from "../../utils/overlayDemo";
import { bid, call, finishedDemo, leading, MY_TEAM, priceNow, startDemo, step } from "../showcase/demoAuction";
import { AREAS, NEWS } from "../showcase/news";

describe("the made-up match of the catalogue", () => {
  it("is a chase that isn't over, with players on the field and figures for them", () => {
    expect(DEMO_STATE.teams).toEqual([...DEMO_TEAMS]);
    expect(DEMO_STATE.score).toBeLessThan(DEMO_STATE.targetScore);
    expect(JSON.stringify(DEMO_STATE)).not.toMatch(/dummy/i);
    const batting = DEMO_STATE.playerScorecardByTeam?.[DEMO_TEAMS[1]]?.batting ?? {};
    expect(batting[DEMO_PLAYERS.striker].runs).toBeGreaterThan(20);
    expect(batting[DEMO_PLAYERS.nonStriker].runs).toBeGreaterThan(10);
  });
  it("has a name of its own for every animation and card", () => {
    const labels = [...DEMO_MOMENTS.map((m) => m.label), ...DEMO_CARDS.flatMap((g) => g.cards.map((c) => c.label))];
    expect(new Set(labels).size).toBe(labels.length);
  });
});

describe("the auction of the tour", () => {
  it("lets the visitor bid, but not twice in a row, and never lets anyone overspend", () => {
    let state = bid(startDemo(), MY_TEAM);
    expect(leading(state)).toBe(MY_TEAM);
    expect(bid(state, MY_TEAM)).toBe(state);
    let quiet = 0;
    for (let i = 0; i < 600; i += 1) {
      const next = step(state, quiet, (i * 0.37) % 1);
      quiet = next === state ? quiet + 1 : 0;
      state = next;
      expect(Math.min(...next.teams.map((t) => t.left))).toBeGreaterThanOrEqual(0);
      expect(Math.max(...next.teams.map((t) => t.count))).toBeLessThanOrEqual(next.auction.maxSquad);
    }
  });
  it("sells to the highest bid after a pause, and starts again after the last player", () => {
    let state = bid(startDemo(), MY_TEAM);
    const price = state.live!.bids[0].amount;
    expect(priceNow(state)).toBeGreaterThan(price);
    expect(step(state, 0, 0.999)).toBe(state);
    state = step(state, 2, 0.999);
    expect(state.live).toMatchObject({ phase: "sold", soldTo: MY_TEAM, price });
    expect(finishedDemo().players.every((p) => p.status === "sold")).toBe(true);
    expect(call(finishedDemo()).live?.phase).toBe("bidding");
  });
});

it("What's new: every entry has a place, and something to open unless it waits for the apps", () => {
  NEWS.forEach((n) => {
    expect(AREAS).toContain(n.area);
    expect(n.where).toBeTruthy();
    expect(Boolean(n.to && n.action)).toBe(!n.nextApp);
  });
});
