import type { TournamentScorerSetup } from "../types/tournament";
import type { ScoreStateWirePayload } from "./scoreStateWire";
import type { ScoreStateWithContext } from "./superOverView";

const KEY = "cricket-scorer-device";
let fallback = "";

/**
 * A private id for this phone, sent with every live update and save, so the
 * server knows which phone is scoring a match. Never shown or passed on.
 */
export const scorerDevice = (): string => {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return saved;
  } catch {
    // storage blocked: the id lasts as long as the page
  }
  if (!fallback) {
    const bytes = new Uint8Array(16);
    if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(bytes);
    else bytes.forEach((_, i) => (bytes[i] = Math.floor(Math.random() * 256)));
    fallback = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  try {
    localStorage.setItem(KEY, fallback);
  } catch {
    // as above
  }
  return fallback;
};

/** A live match as it was on the phone that scored it (POST /live/:code/claim). */
export interface MatchHandoff {
  /** null: the match isn't live right now. */
  state: (ScoreStateWirePayload & Pick<ScoreStateWithContext, "superOverContext"> & { dummy?: boolean }) | null;
  setup: TournamentScorerSetup | null;
  clientMatchId: string;
}

// From the "score here" page to the scoring screen. In memory only: after a
// refresh the scoring screen asks the server for the latest state instead.
let pending: { code: string; handoff: MatchHandoff } | null = null;
export const putHandoff = (code: string, handoff: MatchHandoff): void => {
  pending = { code, handoff };
};
export const takeHandoff = (code: string): MatchHandoff | null => (pending?.code === code ? pending.handoff : null);
export const clearHandoff = (): void => {
  pending = null;
};
