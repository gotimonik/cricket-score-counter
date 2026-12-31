// Shared between the stream overlay page and its editor (kept separate so
// the share sheet does not pull the overlay page into its bundle).

import type { SponsorCue } from "./sponsors";
import type { OverlayBar } from "./overlayBars";

export type OverlayOptions = {
  x: number | null;
  y: number | null;
  preview: boolean;
  top: boolean;
  /** On the video of the app's own camera screen (Go live). */
  camera: boolean;
  /** Theme id, "#rrggbb", or "" to follow the scorer's choice (overlayThemes.ts). */
  theme: string;
  /** Shape of the wide bar, or "" to follow the scorer's choice (overlayBars.ts). */
  bar: OverlayBar | "";
  scale: number;
  bg: string;
  players: boolean;
  balls: boolean;
  /** Automatic cards (match starting / innings break / result). */
  cards: boolean;
  /** Animations and player moments (FOUR / SIX / WICKET, milestones, new batter...). */
  anim: boolean;
  /** The tournament's sponsor logos next to the bar and on the automatic cards. */
  sponsors: boolean;
  /** The toss as it happens, before the match. Off on streams unless asked for: the video runs
   *  behind, so the card would tell before viewers see it land. Always on in TV view. */
  toss: boolean;
  /** Sponsors play their video and sound. Off on streams unless asked for (YouTube doesn't allow
   *  sponsors' video ads inside a video): they show as a still card. Always on in TV view. */
  ads: boolean;
  layout: "wide" | "stacked" | "auto";
};

export const OVERLAY_PREVIEW_MESSAGE = "csc-overlay-settings";
export const OVERLAY_PREVIEW_READY = "csc-overlay-ready";

/** Cards the scorer can put on the stream overlay and TV view ("hide" goes back to the bar). */
export type OverlaySceneKind = "summary" | "batting" | "bowling" | "partnership" | "next" | "fixtures" | "player" | "squads" | "squad" | "compare" | "hide"
  // The last ball again: a ribbon here, the video itself on the phone that films (LiveStreamActivity)
  | "replay"
  // Match analysis
  | "fow" | "overs" | "manhattan" | "worm" | "runrate" | "wagon" | "teams" | "equation" | "mvp" | "crease"
  // Tournament, and a free message
  | "points" | "topRuns" | "topWickets" | "topSixes" | "toss" | "sponsors" | "message"
  // One sponsor's photo, video and sound, once
  | "sponsor"
  // Not a card: the commentary turned on or off for the tournament (`off`)
  | "commentary"
  // Not a card either: the control panel's other choices (`screen`)
  | "screen";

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
  /** Whose squad or card. For partnerships, wickets, overs and the wagon wheel:
   *  the side batting. Default: the innings being played. */
  team?: string;
  /** "compare": the two players. */
  players?: OverlayPlayerPick[];
  /** "player" and "compare": only the details, without the photo. */
  noPhoto?: boolean;
  message?: OverlayMessage;
  /** "sponsor": the id of the one that plays. */
  sponsor?: string;
  /** "sponsor" without one: the animation of this, with its own sponsor. */
  cue?: SponsorCue;
  /** "commentary" */
  off?: boolean;
  /** "screen": utils/screenSettings.ts */
  screen?: unknown;
};

/** "message" card, e.g. "Drinks break". */
export type OverlayMessage = {
  title: string;
  detail: string;
  /** The sponsor of the drinks break plays first. */
  cue?: "drinks";
};

type OverlayLeader = { name: string; team: string; value: number; detail: string };
/** GET /api/v1/live/:code/tournament-stats */
export type OverlayTournamentStats = {
  /** `group`: missing from older servers, "" without groups. */
  /** Test matches: `netRunRate` is runs per wicket. Missing on older servers. */
  test?: boolean;
  points: { team: string; group?: string; logoUrl: string; played: number; won: number; lost: number; tied: number; points: number; netRunRate: number }[];
  topRuns: OverlayLeader[];
  topWickets: OverlayLeader[];
  topSixes: OverlayLeader[];
  toss: { winner: string; decision: "bat" | "bowl" } | null;
};

/** What a card needs besides its kind (OVERLAY_SCENE_SET). */
export type OverlaySceneExtra = Pick<OverlayScenePayload, "next" | "player" | "team" | "players" | "message" | "sponsor" | "cue" | "noPhoto">;

/** "Player photos" in "Show on stream" and the control panel, remembered on the device. */
const PHOTOS_OFF_KEY = "csc-stream-no-photos";
export const loadPhotosOff = (): boolean => {
  try {
    return localStorage.getItem(PHOTOS_OFF_KEY) === "1";
  } catch {
    return false;
  }
};
export const savePhotosOff = (off: boolean): void => {
  try {
    localStorage.setItem(PHOTOS_OFF_KEY, off ? "1" : "0");
  } catch {
    // storage blocked: only until the page closes
  }
};
/** The card with that choice, where it has photos. */
export const withPhotoChoice = (kind: OverlaySceneKind, extra: OverlaySceneExtra | undefined, off: boolean): OverlaySceneExtra | undefined =>
  off && (kind === "player" || kind === "compare") ? { ...extra, noPhoto: true } : extra;

/**
 * ?bg= for the overlay page. Transparent by default (drawn over the video);
 * a named colour or any hex colour paints a solid background, for apps that
 * can't do transparency (chroma key) or for showing the score on its own
 * (a TV, a projector, a screen share) without a video behind it.
 */
export const OVERLAY_BACKGROUNDS: { name: string; label: string; color: string }[] = [
  { name: "green", label: "Green screen", color: "#00b140" },
  { name: "blue", label: "Blue screen", color: "#0047bb" },
  { name: "black", label: "Black", color: "#000000" },
  { name: "pitch", label: "Pitch green", color: "#0f2e25" },
  { name: "navy", label: "Navy", color: "#0c2340" },
  { name: "white", label: "White", color: "#ffffff" },
];

/** URL value (name, "1e3a5f", "#1e3a5f" or "fff") → CSS colour, or "transparent". */
export const parseOverlayBg = (value: string | null | undefined): string => {
  const raw = (value ?? "").trim().toLowerCase();
  if (!raw) return "transparent";
  const named = OVERLAY_BACKGROUNDS.find((b) => b.name === raw);
  if (named) return named.color;
  const hex = raw.replace(/^#/, "");
  if (/^[0-9a-f]{6}$/.test(hex)) return `#${hex}`;
  if (/^[0-9a-f]{3}$/.test(hex)) return `#${hex.split("").map((c) => c + c).join("")}`;
  return "transparent";
};

/** CSS colour → the shortest ?bg= value ("" for transparent). */
export const overlayBgParam = (color: string): string => {
  const c = parseOverlayBg(color);
  if (c === "transparent") return "";
  return OVERLAY_BACKGROUNDS.find((b) => b.color === c)?.name ?? c.slice(1);
};

// "Show on stream" without the preview: a tap goes to viewers at once.
// Remembered on this device; the preview comes first unless turned off.
const DIRECT_KEY = "csc-stream-direct";
export const loadStreamDirect = (): boolean => {
  try {
    return localStorage.getItem(DIRECT_KEY) === "1";
  } catch {
    return false;
  }
};
export const saveStreamDirect = (direct: boolean): void => {
  try {
    localStorage.setItem(DIRECT_KEY, direct ? "1" : "0");
  } catch {
    // storage blocked: only until the page closes
  }
};
