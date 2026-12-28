import React from "react";
import TossObject from "../live/TossObject";
import { TOSS_KINDS } from "../../modals/toss/tossKinds";
import type { ScoreState } from "../../types/cricket";
import CardHeader from "./CardHeader";
import Fit from "./Fit";
import { HI_INK } from "./look";

/** Something about the toss to show: it is being done, or it was done in the app. */
export const hasToss = (state: ScoreState): boolean => Boolean(state.preMatch?.toss || (!state.preMatch && state.toss));

/** The toss as it happens; then who won it and what they chose, until the first ball. */
const TossCard: React.FC<{
  state: ScoreState;
  stacked: boolean;
  tournamentName: string;
  colors: { ink: string; sub: string; strip: string; accent: string };
}> = ({ state, stacked, tournamentName, colors }) => {
  const { ink, sub, strip, accent } = colors;
  const toss = state.preMatch?.toss;
  const pad = stacked ? 24 : 30;
  const kind = TOSS_KINDS.find((item) => item.id === toss?.kind) ?? TOSS_KINDS[0];
  const landed = toss?.phase === "landed";

  let small = "";
  let big = "";
  let below = "";
  if (!toss) {
    big = `${state.toss?.winner ?? ""} won the toss`;
    below = `and chose to ${state.toss?.decision ?? "bat"} first`;
  } else if (landed) {
    small = kind.sides ? kind.results[toss.result ?? 0] : "Last step!";
    big = `${toss.winner ?? ""} won the toss`;
    below = "Bat or bowl? They are choosing";
  } else if (kind.sides) {
    big = toss.phase === "flying" ? kind.called[toss.call ?? 0].replace("{{caller}}", () => toss.caller) : `${toss.caller} will call`;
  } else {
    big = toss.phase === "flying" ? `${toss.caller} stepped first` : `${toss.caller} will step first`;
  }

  return (
    <div data-testid="toss-card">
      <CardHeader title="Toss" right={tournamentName || "cricket-score-counter.com"} background={accent} pad={pad} height={48} />
      {/* The same height all through the toss, so the card never jumps. */}
      <div
        style={{
          boxSizing: "border-box",
          minHeight: toss ? 330 : 0,
          padding: `${toss ? 14 : 30}px ${pad}px ${toss ? 16 : 30}px`,
          textAlign: "center",
          color: ink,
        }}
      >
        {toss && <TossObject toss={toss} size={150} />}
        {small && <Fit as="div" style={{ marginTop: 6, fontSize: 24, fontWeight: 900, color: HI_INK }}>{small}</Fit>}
        <Fit as="div" lines={2} style={{ marginTop: small ? 2 : 10, fontSize: 38, fontWeight: 900 }}>{big}</Fit>
        {below && <Fit as="div" style={{ marginTop: 6, fontSize: 24, fontWeight: 700, color: toss ? sub : HI_INK }}>{below}</Fit>}
      </div>
      <Fit as="div" style={{ height: 38, lineHeight: "38px", padding: `0 ${pad}px`, background: strip, fontSize: 19, fontWeight: 800, color: ink }}>
        {(state.teams ?? []).filter(Boolean).join(" vs ")}
      </Fit>
    </div>
  );
};

export default TossCard;
