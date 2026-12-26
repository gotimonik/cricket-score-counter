import type { ScoreState } from "../../types/cricket";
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

/** From the catalogue page to the overlay in its frame. Nothing in it: back to the score bar. */
export const OVERLAY_DEMO_MESSAGE = "csc-overlay-demo";
export interface OverlayDemoMessage {
  type: typeof OVERLAY_DEMO_MESSAGE;
  scene?: OverlayScenePayload;
  moment?: Moment;
}
