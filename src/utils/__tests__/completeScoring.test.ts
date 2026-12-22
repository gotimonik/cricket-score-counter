import type { BallEvent } from "../../types/cricket";
import { buildCommentary } from "../matchCentre";
import { aggregatePerformances, computeInnings, fieldingText, getPlayerPerformance, type OversMap } from "../matchStats";
import { mvpPoints } from "../mvpPoints";
import { buildScorecardsFromEvents } from "../scorecard";
import { ballEffect, legalBallsIn } from "../undoBall";

const ball = (e: Partial<BallEvent>): BallEvent => ({
  type: "run", value: 0, striker: "Asha", nonStriker: "Bina", bowler: "Mira", battingTeam: "Tigers", bowlingTeam: "Lions", ...e,
});
const over = [
  ball({ value: 4 }),
  ball({ value: 1, dropped: "Kavya" }),
  // Stumped off a wide: 1 run, a wicket for the bowler, not a legal ball.
  ball({ type: "wicket", extra_type: "wide", value: 1, wicketType: "stumped", outBatsman: "Asha", dismissalBy: "Kavya" }),
  ball({ type: "wicket", wicketType: "hit-wicket", striker: "Chetna", outBatsman: "Chetna" }),
  ball({ type: "wicket", wicketType: "stumped", striker: "Dia", outBatsman: "Dia", dismissalBy: "Kavya" }),
  ball({ type: "penalty", value: 5, striker: "Esha" }),
];
const events = { Tigers: { 0: over } };
const snapshot = { teams: ["Tigers", "Lions"], recentEventsByTeams: events, winningTeam: "" };

test("stumped, hit wicket, wides and drops in the innings figures", () => {
  const inn = computeInnings(events.Tigers as unknown as OversMap, "Tigers", "Lions");
  expect([inn.runs, inn.wickets, inn.legalBalls, inn.extras]).toEqual([11, 3, 4, 6]);
  const bowler = inn.bowling[0];
  // The penalty isn't the bowler's; the wide is.
  expect([bowler.wickets, bowler.runs, bowler.wides, bowler.balls]).toEqual([3, 6, 1, 4]);
  expect(bowler.wicketTypes).toEqual({ stumped: 2, "hit-wicket": 1 });
  expect(inn.batting.find((b) => b.name === "Asha")).toMatchObject({ runs: 5, balls: 2, out: true, wicketType: "stumped", fielder: "Kavya", bowler: "Mira" });

  const keeper = getPlayerPerformance(snapshot, "Lions", "Kavya")!;
  expect(keeper.fielding).toEqual({ catches: 0, runOuts: 0, stumpings: 2, drops: 1 });
  expect(fieldingText(keeper.fielding)).toBe("2 st");
  expect(mvpPoints(keeper).fielding).toBe(20);
  expect(aggregatePerformances([keeper, keeper]).fielding).toMatchObject({ stumpings: 4, drops: 2 });
});

test("the live scorecard agrees", () => {
  const cards = buildScorecardsFromEvents(["Tigers", "Lions"], { Tigers: [], Lions: [] }, events);
  expect(cards.Tigers.batting.Asha).toMatchObject({ runs: 5, balls: 2, out: true, dismissalText: "st Kavya b Mira" });
  expect(cards.Tigers.batting.Chetna.dismissalText).toBe("hit wicket b Mira");
  expect(cards.Lions.bowling.Mira).toEqual({ balls: 4, runsConceded: 6, wickets: 3 });
});

test("commentary says how, and who dropped it", () => {
  const text = JSON.stringify(buildCommentary("Tigers", events.Tigers as unknown as OversMap));
  expect(text).toContain("OUT! Stumped by Kavya off a wide.");
  expect(text).toContain("OUT! Hit wicket.");
  expect(text).toContain("Dropped! Kavya puts down a catch off Asha.");
});

test("undo takes back exactly what the ball added", () => {
  // A four off a no-ball: 5 runs and no legal ball.
  expect(ballEffect(ball({ value: 4, extra_type: "no-ball-extra" }))).toEqual({ runs: 5, wickets: 0, legal: false });
  expect(ballEffect(over[2])).toEqual({ runs: 1, wickets: 1, legal: false });
  expect(ballEffect(over[3])).toEqual({ runs: 0, wickets: 1, legal: true });
  expect(ballEffect(over[5])).toEqual({ runs: 5, wickets: 0, legal: false });
  expect(ballEffect(ball({ type: "wide", value: 2 }))).toEqual({ runs: 2, wickets: 0, legal: false });
  expect(legalBallsIn([...over, ball({ value: 1, extra_type: "no-ball-extra" })])).toBe(4);
});
