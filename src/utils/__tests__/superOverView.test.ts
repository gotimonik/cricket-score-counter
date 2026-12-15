import type { ScoreState } from "../../types/cricket";
import { getWinningSummaryFromSnapshot } from "../completedMatches";
import { decodeScoreStateWire, encodeScoreStateForWire } from "../scoreStateWire";
import {
  encodeSuperOverContext,
  mergedMatch,
  phaseToScoreState,
  splitSuperOvers,
  superOverLabel,
} from "../superOverView";
import fixture from "./fixtures/superOverMatch.json";

// A real tournament match: tied on 140, then JAYESH ELEVEN chased 14 in the super over.
const saved = fixture as unknown as ScoreState;

describe("splitSuperOvers", () => {
  it("leaves a normal match alone", () => {
    const { superOvers: _so, ...plain } = saved;
    const view = splitSuperOvers(plain as ScoreState);
    expect(view.regulation).toBeNull();
    expect(view.superOvers).toEqual([]);
    expect(view.current.score).toBe(140);
  });

  it("reads a saved match: the score bar shows the super over", () => {
    const view = splitSuperOvers(saved);
    expect(view.regulation?.score).toBe(140);
    expect(view.regulation?.superOvers).toBeUndefined();
    expect(view.superOvers).toHaveLength(1);
    expect(view.superOverLive).toBe(false);
    expect(view.current).toMatchObject({
      score: 18,
      wickets: 0,
      targetScore: 14,
      currentOver: 0,
      currentBallOfOver: 3,
      teams: ["RAHUL ELEVEN", "JAYESH ELEVEN"],
      winningTeam: "JAYESH ELEVEN",
    });
    expect(view.current.playerScorecardByTeam?.["JAYESH ELEVEN"]?.batting?.JAYESH?.runs).toBe(18);
    expect(getWinningSummaryFromSnapshot(mergedMatch(view), "JAYESH ELEVEN").resultText).toMatch(
      /Match tied\. JAYESH ELEVEN won the Super Over/,
    );
  });

  it("reads a super over saved mid-way as still in progress", () => {
    const phase = { ...saved.superOvers![0], winningTeam: "" };
    const view = splitSuperOvers({ ...saved, winningTeam: "Tied", superOvers: [phase] });
    expect(view.superOverLive).toBe(true);
    expect(view.current.winningTeam).toBe("");
  });

  it("reads the live payload: super over on top, regulation from the context", () => {
    const { superOvers, ...regulation } = saved;
    const live = phaseToScoreState(superOvers![0], "");
    const payload = {
      ...encodeScoreStateForWire(live),
      superOverContext: encodeSuperOverContext({ regulation: { ...regulation, winningTeam: "Tied" }, completed: [] }),
    };
    // The regulation match travels trimmed, like the live state.
    expect((payload.superOverContext.regulation as Partial<ScoreState>).playerScorecardByTeam).toBeUndefined();
    const decoded = decodeScoreStateWire(JSON.parse(JSON.stringify(payload)));
    const view = splitSuperOvers(decoded);
    expect(view.current.score).toBe(18);
    expect(view.regulation?.score).toBe(140);
    expect(view.regulation?.playerScorecardByTeam?.["JAYESH ELEVEN"]?.batting?.RAHUL?.runs).toBe(52);
    expect(view.superOvers).toHaveLength(1);
    expect(view.superOverLive).toBe(true);
  });

  it("labels several super overs", () => {
    expect(superOverLabel(0, 1)).toBe("Super Over");
    expect(superOverLabel(1, 2)).toBe("Super Over 2");
  });
});
