import type { ScoreState } from "../../types/cricket";
import type { ScoreStateWirePayload } from "../../utils/scoreStateWire";
import type { Sponsor } from "../../utils/sponsors";
import type { OverlayScenePayload, OverlayTournamentStats } from "../../utils/streamOverlay";
import type { LiveFixturesResponse } from "../../utils/tournamentFixtures";
import type { Moment } from "./moments";
import type { Squad } from "./MomentView";
import type { OverlayPlayerPreview } from "./PlayerCard";

/** What the overlay normally gets from the server (utils/overlayDemo.ts fills it in). */
export interface OverlayDemo {
  state: ScoreState;
  tournamentName: string;
  squads: Squad[];
  sponsors: Sponsor[];
  fixtures: LiveFixturesResponse;
  stats: OverlayTournamentStats;
  previews: Record<string, OverlayPlayerPreview>;
}

/**
 * From the page around it to the overlay in its frame: the catalogue, and the
 * preview in "Show on stream". Nothing in it: back to the score bar.
 */
export const OVERLAY_DEMO_MESSAGE = "csc-overlay-demo";
export interface OverlayDemoMessage {
  type: typeof OVERLAY_DEMO_MESSAGE;
  scene?: OverlayScenePayload;
  moment?: Moment;
}

/** The match as it is now, for the preview in "Show on stream" (it has no live connection of its own). */
export const OVERLAY_TRIAL_MESSAGE = "csc-overlay-trial";
export interface OverlayTrialMessage {
  type: typeof OVERLAY_TRIAL_MESSAGE;
  payload: ScoreStateWirePayload;
}
