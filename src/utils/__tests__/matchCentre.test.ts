import { buildCommentary, buildInningsSeries, buildWinSeries, chaseWinProbability } from "../matchCentre";
import type { StatEvent } from "../matchStats";

const b = (type: string, value: number, striker: string, bowler: string, extra: Partial<StatEvent> = {}): StatEvent => ({
  type,
  value,
  striker,
  nonStriker: striker === "A" ? "B" : "A",
  bowler,
  ...extra,
});

const overs = {
  0: [b("run", 4, "A", "X", { shot: { x: 0.8, y: 0.5 } }), b("run", 0, "A", "X"), b("wide", 2, "A", "X"), b("run", 1, "A", "X"), b("run", 6, "B", "X"), b("wicket", 0, "B", "X", { wicketType: "caught", outBatsman: "B", dismissalBy: "Y" }), b("run", 0, "C", "X")],
  1: [b("run", 2, "C", "Z"), b("leg-bye", 1, "C", "Z")],
};

describe("buildInningsSeries", () => {
  it("builds per-over totals, wickets and rates", () => {
    const s = buildInningsSeries("T1", overs, 6, { target: 40, totalBalls: 12 });
    expect(s.points).toHaveLength(2);
    expect(s.points[0]).toMatchObject({ over: 1, runs: 13, wickets: 1, total: 13, wicketsDown: 1, balls: 6, runRate: 13 });
    expect(s.points[0].requiredRate).toBe(27);
    expect(s.points[1]).toMatchObject({ over: 2, runs: 3, total: 16, balls: 8 });
  });
});

describe("chaseWinProbability", () => {
  const base = { target: 120, score: 0, wicketsDown: 0, wicketsAvailable: 10, ballsBowled: 0, totalBalls: 120 };
  it("is near even at the start of a par chase and decided at the ends", () => {
    const start = chaseWinProbability(base);
    expect(start).toBeGreaterThan(35);
    expect(start).toBeLessThan(65);
    expect(chaseWinProbability({ ...base, score: 120 })).toBe(100);
    expect(chaseWinProbability({ ...base, ballsBowled: 120, score: 100 })).toBe(0);
    expect(chaseWinProbability({ ...base, wicketsDown: 10, score: 50, ballsBowled: 60 })).toBe(0);
  });
  it("moves the right way", () => {
    const easy = chaseWinProbability({ ...base, score: 100, ballsBowled: 90, wicketsDown: 2 });
    const hard = chaseWinProbability({ ...base, score: 60, ballsBowled: 90, wicketsDown: 7 });
    expect(easy).toBeGreaterThan(90);
    expect(hard).toBeLessThan(10);
    const fewWickets = chaseWinProbability({ ...base, score: 80, ballsBowled: 84, wicketsDown: 8 });
    const manyWickets = chaseWinProbability({ ...base, score: 80, ballsBowled: 84, wicketsDown: 2 });
    expect(manyWickets).toBeGreaterThan(fewWickets);
  });
});

describe("buildWinSeries", () => {
  it("has a start point plus one per legal ball", () => {
    const s = buildWinSeries(overs, 30, 12, 4);
    expect(s).toHaveLength(1 + 8);
    expect(s[1].label).toBe("0.1");
    expect(s[8].label).toBe("1.2");
  });
});

describe("buildCommentary", () => {
  it("writes ball-by-ball lines with scores, events and an over summary", () => {
    const items = buildCommentary("T1", overs, 6);
    expect(items[0]).toMatchObject({ kind: "event", text: "A and B open the batting. X to bowl." });
    const balls = items.filter((i) => i.kind === "ball");
    expect(balls[0]).toMatchObject({ overBall: "0.1", tag: "four", badge: "4", who: "X to A", text: "FOUR through the covers!", batterScore: "A 4 (1)", highlight: true });
    expect(balls[1]).toMatchObject({ tag: "dot", text: "No run.", highlight: false });
    expect(balls[2]).toMatchObject({ overBall: "0.3", tag: "extra", badge: "2wd", text: "Wide, 1 extra run as well." });
    expect(balls[3]).toMatchObject({ overBall: "0.3", text: "1 run." });
    expect(balls[5]).toMatchObject({ tag: "wicket", text: "OUT! Caught by Y.", extra: "B c Y b X 6 (2) · 4s 0 · 6s 1" });
    expect(balls[5].kind === "ball" && balls[5].notes).toEqual(["Fall of wicket: 13/1 (0.5 ov)."]);
    expect(items.some((i) => i.kind === "event" && i.text === "C comes to the crease.")).toBe(true);
    expect(items.some((i) => i.kind === "event" && i.text === "Z comes into the attack.")).toBe(true);
    const end = items.find((i) => i.kind === "overEnd");
    expect(end).toMatchObject({ over: 1, runs: 13, wickets: 1, total: "13/1", bowler: "X", bowlerFigures: "1-0-13-1", balls: ["4", "•", "2wd", "1", "6", "W", "•"] });
    expect(end && end.kind === "overEnd" && end.batters).toEqual(["C 0 (1)", "A 5 (3)"]);
    expect(items[items.length - 1]).toMatchObject({ kind: "ball", text: "1 leg bye." });
  });

  it("calls out milestones, boundaries in a row and the team total", () => {
    const big = { 0: Array.from({ length: 9 }, () => b("run", 6, "A", "X")) };
    const items = buildCommentary("T1", big, 6);
    const notes = items.flatMap((i) => (i.kind === "ball" ? i.notes ?? [] : []));
    expect(notes).toContain("FIFTY for A: 54 off 9 balls.");
    expect(notes).toContain("Back-to-back boundaries.");
    expect(notes).toContain("3 boundaries in a row for A!");
    expect(notes).toContain("T1 reach 50 in 1.3 overs.");
    expect(notes).toContain("50-run partnership between A and B (9 balls).");
  });

  it("adds the chase equation, free hits and hat-tricks", () => {
    const chase = {
      0: [
        b("no-ball", 0, "A", "X"),
        b("run", 4, "A", "X"),
        b("wicket", 0, "A", "X", { wicketType: "bowled", outBatsman: "A" }),
        b("wicket", 0, "C", "X", { wicketType: "bowled", outBatsman: "C" }),
        b("wicket", 0, "D", "X", { wicketType: "lbw", outBatsman: "D" }),
        b("run", 1, "E", "X"),
        b("run", 1, "B", "X"),
      ],
    };
    const items = buildCommentary("T2", chase, 6, { inningsBalls: 12, target: 30 });
    const balls = items.filter((i) => i.kind === "ball");
    expect(balls[0]).toMatchObject({ text: "No ball. Free hit to come." });
    expect(balls[1]).toMatchObject({ text: "Free hit: FOUR!" });
    const notes = items.flatMap((i) => (i.kind === "ball" ? i.notes ?? [] : []));
    expect(notes).toContain("X is on a hat-trick.");
    expect(notes).toContain("HAT-TRICK for X!");
    expect(notes).toContain("Third wicket for X.");
    expect(notes).toContain("Golden duck.");
    const end = items.find((i) => i.kind === "overEnd");
    expect(end).toMatchObject({ chase: "Need 24 runs from 6 balls · RRR 24.00" });
  });
});
