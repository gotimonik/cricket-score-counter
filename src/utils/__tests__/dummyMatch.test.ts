import { DUMMY_KINDS, DUMMY_TEAMS, dummyMatch } from "../dummyMatch";
import { eventTotalRuns, isLegalBall } from "../matchStats";
import { decodeScoreStateWire } from "../scoreStateWire";
import { testInnings, testSituation } from "../testMatch";

test.each(DUMMY_KINDS.map((k) => k.kind))("%s: a match that follows the rules, for many seeds", (kind) => {
  for (let seed = 1; seed <= 40; seed += 1) {
    const state = dummyMatch(kind, seed * 7919).state!;
    expect(state.dummy).toBe(true);
    const { dummy, ...wire } = state;
    const match = decodeScoreStateWire(wire);
    const overs = Object.values(match.recentEventsByTeams[DUMMY_TEAMS[1]]);
    const balls = overs.flat();
    // The score is what the balls add up to, and the chase isn't over.
    expect(balls.reduce((n, e) => n + eventTotalRuns(e), 0)).toBe(match.score);
    expect(balls.filter((e) => e.type === "wicket")).toHaveLength(match.wickets);
    expect(balls.filter(isLegalBall)).toHaveLength(match.currentOver * 6 + match.currentBallOfOver);
    if (kind !== "test2") expect(match.score).toBeLessThan(match.targetScore);
    overs.forEach((over, i) => {
      expect(new Set(over.map((e) => e.bowler)).size).toBe(1);
      if (i) expect(over[0].bowler).not.toBe(overs[i - 1][0].bowler);
    });
    // Nobody bats on after getting out.
    const out = new Set<string>();
    balls.forEach((e) => {
      expect(out.has(e.striker!) || out.has(e.nonStriker!)).toBe(false);
      if (e.type === "wicket") out.add(e.outBatsman!);
    });
    const { striker, nonStriker, bowler } = match.activePlayers!;
    expect(new Set([striker, nonStriker, bowler]).size).toBe(3);
    expect(out.has(striker) || out.has(nonStriker)).toBe(false);
    if (kind === "test4") {
      expect(testInnings(match).map((i) => i.declared)).toEqual([true, true, true, false]);
      expect(testSituation(match)).toMatchObject({ kind: "need", team: DUMMY_TEAMS[1] });
    }
  }
});
