import {
  aggregatePerformances,
  computeInnings,
  getPlayerPerformance,
  isValidShot,
  shotZoneOf,
  summarizeShots,
  type StatEvent,
} from "../matchStats";

const run = (value: number, striker: string, shot?: StatEvent["shot"], extra: Partial<StatEvent> = {}): StatEvent => ({
  type: "run",
  value,
  striker,
  nonStriker: striker === "A" ? "B" : "A",
  bowler: "X",
  ...(shot ? { shot } : {}),
  ...extra,
});

describe("shotZoneOf", () => {
  it("maps a right-hander's shots clockwise from straight, off side on the right", () => {
    expect(shotZoneOf({ x: 0.1, y: 0.9 })).toBe("longOff");
    expect(shotZoneOf({ x: 0.8, y: 0.5 })).toBe("cover");
    expect(shotZoneOf({ x: 0.9, y: -0.2 })).toBe("point");
    expect(shotZoneOf({ x: 0.3, y: -0.9 })).toBe("thirdMan");
    expect(shotZoneOf({ x: -0.3, y: -0.9 })).toBe("fineLeg");
    expect(shotZoneOf({ x: -0.9, y: -0.2 })).toBe("squareLeg");
    expect(shotZoneOf({ x: -0.8, y: 0.5 })).toBe("midWicket");
    expect(shotZoneOf({ x: -0.1, y: 0.9 })).toBe("longOn");
  });

  it("mirrors left-handers", () => {
    expect(shotZoneOf({ x: -0.8, y: 0.5, lh: true })).toBe("cover");
    expect(shotZoneOf({ x: 0.9, y: -0.2, lh: true })).toBe("squareLeg");
  });
});

describe("isValidShot", () => {
  it("rejects missing, non-numeric, centre and far-off points", () => {
    expect(isValidShot(undefined)).toBe(false);
    expect(isValidShot({ x: "1", y: 0 })).toBe(false);
    expect(isValidShot({ x: 0, y: 0 })).toBe(false);
    expect(isValidShot({ x: 3, y: 0 })).toBe(false);
    expect(isValidShot({ x: 0.5, y: 0.5 })).toBe(true);
  });
});

describe("shots in innings and careers", () => {
  const overs = {
    0: [
      run(4, "A", { x: 0.8, y: 0.5 }),
      run(1, "A"), // no direction recorded
      run(6, "B", { x: -0.8, y: 0.5 }),
      { type: "wide", value: 1, striker: "A", nonStriker: "B", bowler: "X", shot: { x: 0.5, y: 0.5 } },
      run(2, "A", { x: -0.9, y: -0.2 }),
    ],
  };

  it("collects each batter's scoring shots with runs", () => {
    const innings = computeInnings(overs, "T1", "T2");
    const a = innings.batting.find((b) => b.name === "A");
    const b = innings.batting.find((x) => x.name === "B");
    expect(a?.shots).toEqual([
      { x: 0.8, y: 0.5, runs: 4 },
      { x: -0.9, y: -0.2, runs: 2 },
    ]);
    expect(b?.shots).toEqual([{ x: -0.8, y: 0.5, runs: 6 }]);
  });

  it("summarizes zones, sides and career wagon", () => {
    const summary = summarizeShots([
      { x: 0.8, y: 0.5, runs: 4 },
      { x: -0.9, y: -0.2, runs: 2 },
    ]);
    expect(summary.runs).toBe(6);
    expect(summary.zones.cover).toEqual({ shots: 1, runs: 4 });
    expect(summary.offSideRuns).toBe(4);
    expect(summary.legSideRuns).toBe(2);

    const snapshot = { teams: ["T1", "T2"], recentEventsByTeams: { T1: overs }, winningTeam: "T1" };
    const perf = getPlayerPerformance(snapshot, "T1", "A");
    expect(aggregatePerformances([perf!]).wagon).toBeUndefined();
    const career = aggregatePerformances([perf!, perf!], { wagon: true });
    expect(career.wagon?.shots).toBe(4);
    expect(career.wagon?.runs).toBe(12);
    expect(career.wagon?.points).toHaveLength(4);
  });

  it("leaves batters without directions untouched", () => {
    const innings = computeInnings({ 0: [run(1, "A"), run(4, "B")] }, "T1", "T2");
    innings.batting.forEach((line) => expect(line.shots).toBeUndefined());
    const perf = getPlayerPerformance({ teams: ["T1", "T2"], recentEventsByTeams: { T1: { 0: [run(1, "A")] } } }, "T1", "A");
    expect(aggregatePerformances([perf!], { wagon: true }).wagon).toBeUndefined();
  });
});
