import { mostBallsToChase, mostToConcede, netRunRate, teamChances, winsNeeded, type Pairing, type Standing } from "../qualification";

const table = (points: Record<string, number>): Standing[] => Object.entries(points).map(([teamId, p]) => ({ teamId, points: p, won: Math.floor(p / 2) }));
const games = (...pairs: string[]): Pairing[] => pairs.map((p) => ({ team1Id: p[0], team2Id: p[1] }));
const chances = (...args: Parameters<typeof teamChances>) => Object.fromEntries(teamChances(...args) ?? []);

test("through, out and still open", () => {
  // One match left: c v d. Two go through.
  expect(chances(table({ a: 6, b: 4, c: 2, d: 0 }), games("cd"), 2)).toEqual({ a: "through", b: "open", c: "open", d: "out" });
  // With b on 5 nobody can catch it.
  expect(chances(table({ a: 6, b: 5, c: 2, d: 0 }), games("cd"), 2)).toEqual({ a: "through", b: "through", c: "out", d: "out" });
});

test("what each number of wins is worth", () => {
  const rows = table({ a: 6, b: 4, c: 2, d: 0 });
  // c wins: level with b on 4, so net run rate. c loses: out.
  expect(winsNeeded(rows, games("cd"), 2, [], "c")).toEqual([{ wins: 1, outcome: "nrr" }, { wins: 0, outcome: "out" }]);
  // Winner of b v c is through; b also when it loses? No: c then has 4 and b 4.
  expect(winsNeeded(rows, games("bc"), 2, [], "b")).toEqual([{ wins: 1, outcome: "through" }, { wins: 0, outcome: "nrr" }]);
  // d needs c to lose as well.
  expect(winsNeeded(table({ a: 6, b: 1, c: 3, d: 2 }), games("da", "cb"), 2, [], "d")![0].outcome).toBe("others");
});

test("a shared point counts: it can keep two rivals ahead", () => {
  // c and d both reach 3 if they share the points, and both pass b on 2.
  expect(chances(table({ a: 8, b: 2, c: 2, d: 2 }), games("cd"), 3)).toMatchObject({ b: "open" });
});

test("groups only look at their own matches; the best runner-up looks at all", () => {
  const groups = [{ id: "1", name: "A", teamIds: ["a", "b"] }, { id: "2", name: "B", teamIds: ["c", "d"] }, { id: "3", name: "C", teamIds: ["e", "f"] }];
  const rows = table({ a: 6, b: 4, c: 6, d: 2, e: 6, f: 0 });
  expect(chances(rows, games("ef"), 3, groups)).toEqual({ a: "through", b: "out", c: "through", d: "out", e: "through", f: "out" });
  expect(chances(rows, games("ef"), 4, groups)).toEqual({ a: "through", b: "through", c: "through", d: "out", e: "through", f: "out" });
});

test("level on points: most wins goes first, before net run rate", () => {
  const rows: Standing[] = [{ teamId: "a", points: 4, won: 2 }, { teamId: "b", points: 4, won: 1 }, { teamId: "c", points: 0, won: 0 }];
  expect(chances(rows, games("bc"), 1)).toEqual({ a: "open", b: "open", c: "out" });
  expect(winsNeeded(rows, games("ac"), 1, [], "a")).toEqual([{ wins: 1, outcome: "through" }, { wins: 0, outcome: "through" }]);
});

test("too many matches left: no guess", () => {
  const ids = "abcdefghij".split("");
  const all = ids.flatMap((x, i) => ids.slice(i + 1).map((y) => x + y));
  expect(teamChances(table(Object.fromEntries(ids.map((x) => [x, 0]))), games(...all), 4)).toBeNull();
});

test("brute force agrees on a small table", () => {
  const rows = table({ a: 4, b: 2, c: 2, d: 2, e: 0 });
  const left = games("ab", "cd", "de", "be");
  const got = teamChances(rows, left, 2)!;
  rows.forEach(({ teamId }) => {
    const seen = new Set<string>();
    for (let n = 0; n < 3 ** left.length; n += 1) {
      const p = Object.fromEntries(rows.map((r) => [r.teamId, r.points + r.won / 100]));
      left.forEach((m, i) => {
        const o = Math.floor(n / 3 ** i) % 3;
        p[m.team1Id] = Number((p[m.team1Id] + [2.01, 0, 1][o]).toFixed(2));
        p[m.team2Id] = Number((p[m.team2Id] + [0, 2.01, 1][o]).toFixed(2));
      });
      const rest = rows.filter((r) => r.teamId !== teamId).map((r) => p[r.teamId]);
      const above = rest.filter((x) => x > p[teamId]).length;
      const level = rest.filter((x) => x >= p[teamId]).length;
      seen.add(level < 2 ? "in" : above < 2 ? "nrr" : "out");
    }
    expect(got.get(teamId)).toBe(seen.size > 1 || seen.has("nrr") ? "open" : seen.has("in") ? "through" : "out");
  });
});

describe("net run rate", () => {
  const me = { runsFor: 300, ballsFaced: 120, runsAgainst: 310, ballsBowled: 120 };
  const rival = { runsFor: 320, ballsFaced: 120, runsAgainst: 300, ballsBowled: 120 };
  const ask = { me, rival, rivalIsOpponent: false, balls: 60 };

  test("the sum", () => {
    expect(netRunRate(me)).toBe(-0.5);
    expect(netRunRate(rival)).toBe(1);
    expect(netRunRate({ runsFor: 0, ballsFaced: 0, runsAgainst: 0, ballsBowled: 0 })).toBe(0);
  });

  test("batting first: win by more than 40", () => {
    // (300+100 - 310 - x) / 30 overs > 1  →  x < 60
    expect(mostToConcede(ask, 100)).toBe(59);
    expect(mostToConcede({ ...ask, rival: { ...rival, runsFor: 700 } }, 100)).toBeNull();
  });

  test("chasing: the last ball that is quick enough", () => {
    const used = mostBallsToChase(ask, 80)!;
    const after = (balls: number) => netRunRate({ runsFor: 381, ballsFaced: 120 + balls, runsAgainst: 390, ballsBowled: 180 });
    expect(after(used)).toBeGreaterThan(1);
    expect(after(used + 1)).toBeLessThanOrEqual(1);
  });

  test("beating the rival itself moves its figures too", () => {
    expect(mostToConcede({ ...ask, rivalIsOpponent: true }, 100)!).toBeGreaterThan(mostToConcede(ask, 100)!);
  });
});
