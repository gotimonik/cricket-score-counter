import type { BallEvent, ScoreState } from "../../../types/cricket";
import { detectMoments, sortMoments, trimQueue, type Moment } from "../moments";

const ev = (type: BallEvent["type"], value: number, striker = "Rohit", extra: Partial<BallEvent> = {}): BallEvent => ({
  type,
  value,
  striker,
  nonStriker: striker === "Rohit" ? "Gill" : "Rohit",
  bowler: "Starc",
  ...extra,
});

/** First-innings state for Tigers with these deliveries (6 legal balls per over). */
const st = (events: BallEvent[], active = { striker: "Rohit", nonStriker: "Gill", bowler: "Starc" }, over?: number): ScoreState => {
  const overs: { [k: number]: BallEvent[] } = {};
  let legal = 0;
  events.forEach((e) => {
    const o = Math.floor(legal / 6);
    (overs[o] ??= []).push(e);
    if (e.type !== "wide" && e.type !== "no-ball") legal += 1;
  });
  const runs = events.reduce((n, e) => n + e.value, 0);
  return {
    score: runs,
    wickets: events.filter((e) => e.type === "wicket").length,
    targetScore: 0,
    currentOver: over ?? Math.floor(legal / 6),
    currentBallOfOver: legal % 6,
    targetOvers: 20,
    totalBalls: 120,
    teams: ["Tigers", "Lions"],
    remainingBalls: 120 - legal,
    winningTeam: "",
    recentEvents: {},
    recentEventsByTeams: { Tigers: overs },
    activePlayers: active,
  };
};
const kinds = (m: Moment[]) => m.map((x) => x.kind);

test("nothing on the first update, after an undo or a big jump", () => {
  const a = st([ev("run", 1)]);
  expect(detectMoments(null, a)).toEqual([]);
  expect(detectMoments(st([ev("run", 1), ev("run", 4)]), a)).toEqual([]);
  const many = Array.from({ length: 8 }, () => ev("run", 4));
  expect(detectMoments(a, st([ev("run", 1), ...many]))).toEqual([]);
});

test("four and six flashes name the batter and bowler", () => {
  const a = st([ev("run", 1)]);
  const four = detectMoments(a, st([ev("run", 1), ev("run", 4, "Gill")]));
  expect(four[0]).toMatchObject({ kind: "four", batter: "Gill", bowler: "Starc", batterLine: "4* (1)" });
  const six = detectMoments(a, st([ev("run", 1), ev("run", 6, "Gill")]));
  expect(kinds(six)).toEqual(["six"]);
  // A boundary off a no-ball counts, and the next ball is a free hit.
  const nb = detectMoments(a, st([ev("run", 1), ev("run", 4, "Gill", { extra_type: "no-ball-extra" })]));
  expect(kinds(nb)).toEqual(["four", "freeHit"]);
  expect(nb[0]).toMatchObject({ noBall: true, batter: "Gill" });
});

test("a wicket gives the flash and the dismissed batter's innings", () => {
  const before = [ev("run", 4), ev("run", 2), ev("run", 1)];
  const a = st(before);
  const out = detectMoments(a, st([...before, ev("wicket", 0, "Gill", { outBatsman: "Gill", wicketType: "bowled" })]));
  expect(kinds(out)).toEqual(["wicket", "out"]);
  expect(out[0]).toMatchObject({ batter: "Gill", how: "b Starc" });
  expect(out[1]).toMatchObject({ kind: "out", fallScore: "7/1 (0.4 ov)" });
  expect((out[1] as Extract<Moment, { kind: "out" }>).batter).toMatchObject({ name: "Gill", runs: 0, balls: 1, dismissal: "b Starc" });
});

test("milestones: fifty, team fifty, 3 wickets", () => {
  const base = Array.from({ length: 12 }, () => ev("run", 4));
  const a = st(base);
  const found = detectMoments(a, st([...base, ev("run", 4)]));
  expect(found.find((m) => m.kind === "milestone" && m.title === "Fifty")).toMatchObject({ name: "Rohit", detail: "52* (13) · 13 × 4 · 0 × 6" });
  expect(found.find((m) => m.kind === "milestone" && m.title === "50 up")).toBeTruthy();

  const w = (who: string) => ev("wicket", 0, who, { outBatsman: who, wicketType: "bowled" });
  const two = [w("A"), w("B")];
  const three = detectMoments(st(two), st([...two, w("C")]));
  expect(three.find((m) => m.kind === "milestone" && m.title === "3 wickets")).toBeTruthy();
});

test("new batter walking in after a wicket", () => {
  const events = [ev("run", 1), ev("wicket", 0, "Gill", { outBatsman: "Gill", wicketType: "bowled" })];
  const waiting = st(events, { striker: "Rohit", nonStriker: "", bowler: "Starc" });
  const joined = st(events, { striker: "Rohit", nonStriker: "Kohli", bowler: "Starc" });
  const found = detectMoments(waiting, joined);
  expect(found).toEqual([
    expect.objectContaining({ kind: "newBatter", name: "Kohli", team: "Tigers", position: 3, teamScore: "1/1 (0.2 ov)" }),
  ]);
});

test("bowler card only when the scorer confirms the bowler for a new over", () => {
  const over1 = Array.from({ length: 6 }, () => ev("run", 1));
  // End of the over: the scorer app clears the bowler while the next one is picked.
  const waiting = st(over1, { striker: "Gill", nonStriker: "Rohit", bowler: "" });
  const confirmed = st(over1, { striker: "Gill", nonStriker: "Rohit", bowler: "Cummins" });
  expect(detectMoments(st(over1), waiting)).toEqual([]);
  expect(detectMoments(waiting, confirmed)).toEqual([
    expect.objectContaining({ kind: "bowler", name: "Cummins", team: "Lions", firstOver: true }),
  ]);
  // "Change bowler" to fix a wrong pick (one name to another): no card.
  const fixed = st(over1, { striker: "Gill", nonStriker: "Rohit", bowler: "Hazlewood" });
  expect(detectMoments(confirmed, fixed)).toEqual([]);
});

test("the first bowler of the innings gets the card once picked", () => {
  const before = st([], { striker: "Rohit", nonStriker: "Gill", bowler: "" });
  const picked = st([], { striker: "Rohit", nonStriker: "Gill", bowler: "Starc" });
  expect(kinds(detectMoments(before, picked))).toEqual(["bowler"]);
});

test("order and trimming keep the important moments", () => {
  const ms: Moment[] = [
    { kind: "newBatter", name: "K", team: "T", position: 3, teamScore: "", context: "" },
    { kind: "out", team: "T", fallScore: "", partnership: "", batter: { name: "G", runs: 1, balls: 1, fours: 0, sixes: 0, out: true, dismissal: "", position: 2 } },
    { kind: "wicket", batter: "G", how: "", bowler: "S" },
  ];
  expect(kinds(sortMoments(ms))).toEqual(["wicket", "out", "newBatter"]);
  const hat: Moment = { kind: "milestone", title: "Hat-trick", name: "S", detail: "" };
  expect(kinds(sortMoments([ms[1], hat, ms[2]]))).toEqual(["wicket", "milestone", "out"]);
  const fours = Array.from({ length: 6 }, (_, i) => ({ id: i, moment: { kind: "four", batter: "", batterLine: "", bowler: "" } as Moment }));
  const trimmed = trimQueue([...fours, { id: 99, moment: ms[2] }], 4);
  expect(trimmed).toHaveLength(4);
  expect(trimmed.some((q) => q.id === 99)).toBe(true);
});

describe("bowler card follows the scorer's Confirm (bowlerPick)", () => {
  const over1 = Array.from({ length: 6 }, () => ev("run", 1));
  const at = (bowler: string, bowlerPick: number, events = over1): ScoreState => ({
    ...st(events, { striker: "Gill", nonStriker: "Rohit", bowler }),
    bowlerPick,
  });

  test("over ends, a bowler is filled in automatically: no card; Confirm: card", () => {
    const endOfOver = at("", 1);
    const autoFilled = at("RG", 1); // first name in the squad, while the dialog is open
    const confirmed = at("VK", 2);
    expect(detectMoments(at("YG", 1), endOfOver)).toEqual([]);
    expect(detectMoments(endOfOver, autoFilled)).toEqual([]);
    expect(detectMoments(autoFilled, confirmed)).toEqual([
      expect.objectContaining({ kind: "bowler", name: "VK", firstOver: true }),
    ]);
  });

  test("Change bowler (no Confirm count) never shows the card", () => {
    expect(detectMoments(at("VK", 2), at("BD", 2))).toEqual([]);
  });

  test("Confirm and the first ball in the same update still show the card", () => {
    const withBall = at("VK", 2, [...over1, ev("run", 1, "Gill", { bowler: "VK" })]);
    expect(kinds(detectMoments(at("", 1), withBall))).toContain("bowler");
  });
});


describe("more occasions", () => {
  const w = (who: string, bowler = "Starc", extra: Partial<BallEvent> = {}) =>
    ev("wicket", 0, who, { outBatsman: who, wicketType: "bowled", bowler, ...extra });

  test("a run out off a no-ball is still a WICKET (and a free hit follows)", () => {
    const a = st([ev("run", 1)]);
    const found = detectMoments(a, st([ev("run", 1), w("Rohit", "Starc", { wicketType: "run-out", extra_type: "no-ball-extra" })]));
    expect(kinds(sortMoments(found))).toEqual(["wicket", "freeHit", "out"]);
    expect(found[0]).toMatchObject({ how: "run out · off a no-ball" });
  });

  test("a plain no-ball: NO BALL, then the free hit", () => {
    const a = st([ev("run", 1)]);
    expect(kinds(detectMoments(a, st([ev("run", 1), ev("no-ball", 1)])))).toEqual(["noBall", "freeHit"]);
  });

  test("a run out says so on its ribbon", () => {
    const a = st([ev("run", 1)]);
    const wicket = (type: string) =>
      detectMoments(a, st([ev("run", 1), w("Rohit", "Starc", { wicketType: type as "run-out" })])).find((m) => m.kind === "wicket");
    expect(wicket("run-out")).toMatchObject({ runOut: true });
    expect(wicket("bowled")).toMatchObject({ runOut: false });
  });

  test("ducks: golden duck first ball", () => {
    const a = st([ev("run", 1, "Gill")]);
    const out = detectMoments(a, st([ev("run", 1, "Gill"), w("Rohit")])).find((m) => m.kind === "out");
    expect(out).toMatchObject({ duck: "Golden duck" });
  });

  test("on a hat-trick, then the hat-trick, then 4 and 5 wickets", () => {
    const one = [ev("run", 1), w("A")];
    const two = [...one, w("B")];
    expect(detectMoments(st(one), st(two))).toEqual(
      expect.arrayContaining([expect.objectContaining({ title: "On a hat-trick", name: "Starc" })]),
    );
    const two2 = [...two, w("C")];
    const hat = detectMoments(st(two), st(two2));
    expect(hat).toEqual(expect.arrayContaining([expect.objectContaining({ title: "Hat-trick" })]));
    expect(hat.some((m) => m.kind === "milestone" && m.title === "On a hat-trick")).toBe(false);
    const four = [...two2, ev("run", 1), w("D")];
    expect(detectMoments(st([...two2, ev("run", 1)]), st(four))).toEqual(
      expect.arrayContaining([expect.objectContaining({ title: "4 wickets" })]),
    );
    const five = [...four, ev("run", 1), w("E")];
    expect(detectMoments(st([...four, ev("run", 1)]), st(five))).toEqual(
      expect.arrayContaining([expect.objectContaining({ title: "5-wicket haul" })]),
    );
  });

  test("maiden and wicket maiden", () => {
    const dots = Array.from({ length: 5 }, () => ev("run", 0));
    const maiden = detectMoments(st(dots), st([...dots, ev("run", 0)]));
    expect(maiden).toEqual(expect.arrayContaining([expect.objectContaining({ title: "Maiden over", name: "Starc" })]));
    const withW = [...Array.from({ length: 4 }, () => ev("run", 0)), w("Gill", "Starc")];
    const wm = detectMoments(st(withW), st([...withW, ev("run", 0)]));
    expect(wm).toEqual(expect.arrayContaining([expect.objectContaining({ title: "Wicket maiden" })]));
  });

  test("three sixes in a row", () => {
    const two = [ev("run", 6), ev("run", 6)];
    const found = detectMoments(st(two), st([...two, ev("run", 6)]));
    expect(found).toEqual(expect.arrayContaining([expect.objectContaining({ title: "3 sixes in a row", name: "Rohit" })]));
  });

  test("last over of a chase", () => {
    const chase = (events: BallEvent[]): ScoreState => {
      const s1 = st(events);
      return { ...s1, targetScore: 200, totalBalls: 12, targetOvers: 2, teams: ["Lions", "Tigers"] };
    };
    const five = Array.from({ length: 5 }, () => ev("run", 1));
    const found = detectMoments(chase(five), chase([...five, ev("run", 1)]));
    expect(found).toEqual(
      expect.arrayContaining([expect.objectContaining({ title: "Last over", detail: "Need 194 runs from 6 balls" })]),
    );
  });
});

test("a revised target in the middle of the chase gets its own card, once", () => {
  const balls = Array.from({ length: 6 }, () => ev("run", 1));
  const chase = (extra: Partial<ScoreState>): ScoreState => {
    const s = st(balls);
    return { ...s, teams: ["Lions", "Tigers"], targetScore: 121, ...extra };
  };
  const rain: ScoreState["rain"] = { method: "dls", firstRuns: 120, firstBalls: 120, cuts: [{ innings: 2, before: 120, after: 60, bowled: 6, wickets: 0, events: 6 }] };
  const cut = chase({ targetScore: 80, totalBalls: 60, rain });
  expect(detectMoments(chase({}), cut)).toEqual([
    { kind: "milestone", title: "Revised target 80", name: "Tigers", detail: "Need 74 from 54 balls (DLS method)" },
  ]);
  expect(detectMoments(cut, cut)).toEqual([]);
});
