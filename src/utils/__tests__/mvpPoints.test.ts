import { mvpPoints, rankMatchMvp, sumMvp } from "../mvpPoints";
import type { PlayerMatchPerformance, StatEvent } from "../matchStats";

const perf = (p: Partial<PlayerMatchPerformance>): PlayerMatchPerformance => ({
  team: "T1",
  opponent: "T2",
  result: "none",
  fielding: { catches: 0, runOuts: 0 },
  ...p,
});

describe("mvpPoints", () => {
  it("splits batting, bowling, fielding and win", () => {
    const m = mvpPoints(
      perf({
        result: "won",
        batting: { name: "A", position: 1, runs: 56, balls: 34, fours: 5, sixes: 3, dots: 10, out: true },
        bowling: { name: "A", balls: 24, runs: 18, wickets: 3, dots: 12, maidens: 1, wides: 0, noBalls: 0 },
        fielding: { catches: 1, runOuts: 1 },
      }),
    );
    // 56 + 5 + 6 + 10 (fifty) + min(15, 22*0.5=11) = 88
    expect(m.batting).toBe(88);
    // 75 + 12 + 12 + 10 (3-fer) + min(15, (1.25-0.75)*24*0.5=6) = 115
    expect(m.bowling).toBe(115);
    expect(m.fielding).toBe(18);
    expect(m.win).toBe(5);
    expect(m.total).toBe(226);
  });

  it("caps slow batting and expensive bowling penalties", () => {
    const m = mvpPoints(
      perf({
        batting: { name: "A", position: 1, runs: 5, balls: 40, fours: 0, sixes: 0, dots: 30, out: true },
        bowling: { name: "A", balls: 12, runs: 40, wickets: 0, dots: 0, maidens: 0, wides: 0, noBalls: 0 },
      }),
    );
    expect(m.batting).toBe(-5);
    expect(m.bowling).toBe(-10);
  });
});

describe("rankMatchMvp", () => {
  const ev = (type: string, value: number, striker: string, bowler: string, extra: Partial<StatEvent> = {}): StatEvent => ({
    type, value, striker, nonStriker: striker === "A" ? "B" : "A", bowler, ...extra,
  });
  it("ranks every player of both teams", () => {
    const snapshot = {
      teams: ["T1", "T2"],
      winningTeam: "T1",
      playerRosterByTeam: { T1: ["A", "B", "Bench"], T2: ["X", "Y"] },
      recentEventsByTeams: {
        T1: { 0: [ev("run", 6, "A", "X"), ev("run", 4, "A", "X"), ev("run", 1, "A", "X"), ev("run", 1, "B", "X")] },
        T2: { 0: [ev("run", 0, "X", "B"), ev("wicket", 0, "X", "B", { wicketType: "caught", outBatsman: "X", dismissalBy: "A" })] },
      },
    };
    const rows = rankMatchMvp(snapshot);
    expect(rows[0]).toMatchObject({ name: "B", team: "T1" });
    expect(rows.map((r) => r.name)).toEqual(expect.arrayContaining(["A", "B", "X"]));
    expect(rows.find((r) => r.name === "Bench")).toBeUndefined();
    expect(rows.find((r) => r.name === "A")?.summary).toBe("11* (3) · 1 ct");
  });

  it("sums matches", () => {
    const p = perf({ batting: { name: "A", position: 1, runs: 10, balls: 5, fours: 0, sixes: 0, dots: 0, out: false } });
    expect(sumMvp([p, p])).toMatchObject({ batting: 20, total: 20, matches: 2 });
  });
});
