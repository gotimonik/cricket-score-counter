import { computePlayerBallDetail, computeProInsights, phaseOf } from "../proInsights";
import { getPlayerPerformance, type StatEvent } from "../matchStats";

const ball = (type: string, value: number, striker: string, bowler: string, extra: Partial<StatEvent> = {}): StatEvent => ({
  type,
  value,
  striker,
  nonStriker: striker === "A" ? "B" : "A",
  bowler,
  ...extra,
});

// 2-over match (12 balls): powerplay = first 4 legal balls, death = last 3.
const snapshot = {
  teams: ["T1", "T2"],
  targetOvers: 2,
  totalBalls: 12,
  winningTeam: "T2",
  recentEventsByTeams: {
    T1: {
      0: [
        ball("run", 4, "A", "X"),
        ball("run", 0, "A", "X"),
        ball("wide", 1, "A", "X"),
        ball("run", 1, "A", "X"),
        ball("run", 6, "B", "X"),
        ball("run", 1, "B", "X"),
        ball("run", 2, "A", "X"),
      ],
      1: [
        ball("run", 0, "A", "Y"),
        ball("run", 0, "A", "Y"),
        ball("run", 6, "A", "Y"),
        ball("wicket", 0, "A", "Y", { wicketType: "bowled", outBatsman: "A" }),
        ball("run", 1, "C", "Y"),
        ball("run", 1, "C", "Y"),
      ],
    },
    T2: {
      0: [ball("run", 1, "P", "A"), ball("run", 0, "Q", "A"), ball("wicket", 0, "Q", "A", { wicketType: "caught", outBatsman: "Q", dismissalBy: "B" })],
    },
  },
};

describe("phaseOf", () => {
  it("splits an innings into powerplay, middle and death", () => {
    expect([0, 3, 4, 8, 9, 11].map((i) => phaseOf(i, 12))).toEqual([
      "powerplay", "powerplay", "middle", "middle", "death", "death",
    ]);
    expect(phaseOf(5, 0)).toBe("middle");
  });
});

describe("computePlayerBallDetail", () => {
  it("splits batting by phase and bowler, and bowling by phase and batter", () => {
    const d = computePlayerBallDetail(snapshot, "T1", "A")!;
    expect(d.battedSecond).toBe(false);
    // Legal balls: PP 0:A4 1:A0 2:A1 3:B6 | middle 4:B1 5:A2 6:A0 7:A0 8:A6 | death 9:A out 10 11
    expect(d.batting.powerplay).toEqual({ runs: 5, balls: 3, outs: 0, fours: 1, sixes: 0, dots: 1 });
    expect(d.batting.middle).toEqual({ runs: 8, balls: 4, outs: 0, fours: 0, sixes: 1, dots: 2 });
    expect(d.batting.death).toEqual({ runs: 0, balls: 1, outs: 1, fours: 0, sixes: 0, dots: 1 });
    expect(d.vsBowlers.x).toEqual({ name: "X", runs: 7, balls: 4, outs: 0 });
    expect(d.vsBowlers.y).toEqual({ name: "Y", runs: 6, balls: 4, outs: 1 });
    expect(d.bowling.powerplay).toEqual({ balls: 3, runs: 1, wickets: 1, dots: 2, boundaries: 0 });
    expect(d.vsBatters.q).toEqual({ name: "Q", runs: 0, balls: 2, wickets: 1 });
  });

  it("returns null for someone who did nothing", () => {
    expect(computePlayerBallDetail(snapshot, "T1", "Nobody")).toBeNull();
  });
});

describe("computeProInsights", () => {
  it("aggregates phases, set/chase splits, matchups and notes", () => {
    const perf = getPlayerPerformance(snapshot, "T1", "A")!;
    const detail = computePlayerBallDetail(snapshot, "T1", "A");
    const rows = [1, 2, 3].map((i) => ({ date: `2026-0${i}-01`, perf, detail }));
    const p = computeProInsights(rows);
    expect(p.matches).toBe(3);
    expect(p.batting.setting.innings).toBe(3);
    expect(p.batting.setting.runs).toBe(39);
    expect(p.batting.chasing.innings).toBe(0);
    expect(p.batting.phases[1]).toMatchObject({ phase: "middle", runs: 24, balls: 12, strikeRate: 200 });
    expect(p.matchups.nemesis).toMatchObject({ name: "Y", outs: 3 });
    expect(p.matchups.bunny).toMatchObject({ name: "Q", outs: 3 });
    expect(p.notes.some((n) => n.text.includes("Dismissed 3 times by Y"))).toBe(true);
  });

  it("copes with no ball-by-ball data", () => {
    const p = computeProInsights([]);
    expect(p.matches).toBe(0);
    expect(p.notes).toEqual([]);
    expect(p.form.trend).toBeNull();
  });
});
