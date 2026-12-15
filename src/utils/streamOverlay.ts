// Shared between the stream overlay page and its editor (kept separate so
// the share sheet does not pull the overlay page into its bundle).

export type OverlayOptions = {
  x: number | null;
  y: number | null;
  preview: boolean;
  top: boolean;
  light: boolean;
  scale: number;
  bg: string;
  players: boolean;
  balls: boolean;
  /** Automatic cards (match starting / innings break / result). */
  cards: boolean;
  /** Animations and player moments (FOUR / SIX / WICKET, milestones, new batter...). */
  anim: boolean;
  layout: "wide" | "stacked" | "auto";
};

export const OVERLAY_PREVIEW_MESSAGE = "csc-overlay-settings";
export const OVERLAY_PREVIEW_READY = "csc-overlay-ready";

/** Cards the scorer can put on the stream overlay ("hide" goes back to the bar). */
export type OverlaySceneKind = "summary" | "batting" | "bowling" | "partnership" | "next" | "fixtures" | "player" | "hide";

/** "player" card: whose profile and stats to show. */
export type OverlayPlayerPick = { name: string; team: string };

export type OverlayNextMatch = { team1: string; team2: string; info: string };

/** OVERLAY_SCENE from the live server. */
export type OverlayScenePayload = {
  gameId?: string;
  id?: string;
  kind?: OverlaySceneKind;
  remainingMs?: number;
  next?: OverlayNextMatch;
  player?: OverlayPlayerPick;
};
