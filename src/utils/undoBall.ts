import type { BallEvent } from "../types/cricket";
import { getEventTotalRuns, isLegalDelivery } from "./scorecard";

/** What the last ball added, so Undo takes back exactly that. */
export const ballEffect = (event: BallEvent): { runs: number; wickets: number; legal: boolean } => ({
  // Older matches stored a no-ball with runs as its own type.
  runs: event.type === "no-ball-extra" ? event.value + 1 : getEventTotalRuns(event),
  wickets: event.type === "wicket" ? 1 : 0,
  legal: isLegalDelivery(event),
});

export const legalBallsIn = (events: BallEvent[] | undefined): number => (events ?? []).filter(isLegalDelivery).length;
