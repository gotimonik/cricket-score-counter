import { isAdFree } from "./adFree";
import { canUnlockWithVideo } from "../hooks/useAdMob";
import AuctionService from "../services/AuctionService";
import TournamentService from "../services/TournamentService";

/*
 * Apps only (Monik, 2026-12-28): the first tournament and the first auction are
 * free, each one after that costs one video. Never a dead end: without a video,
 * or when the server can't be asked, the person goes on for free.
 */
export type Unlockable = "tournament" | "auction";

/** A watched video counts until something is really made with it (kept on this phone). */
const key = (kind: Unlockable) => `csc-video-pass-${kind}`;

export const hasPass = (kind: Unlockable): boolean => {
  try {
    return localStorage.getItem(key(kind)) === "1";
  } catch {
    return false;
  }
};

export const givePass = (kind: Unlockable): void => {
  try {
    localStorage.setItem(key(kind), "1");
  } catch {
    // Private mode: it opens now, it just isn't remembered.
  }
};

/** Call when the tournament or auction was made. */
export const spendPass = (kind: Unlockable): void => {
  try {
    localStorage.removeItem(key(kind));
  } catch {
    // Nothing was kept.
  }
};

const hasOne = async (kind: Unlockable): Promise<boolean> => {
  if (kind === "auction") return (await AuctionService.list()).mine.some((a) => !a.practice);
  const { tournaments } = await TournamentService.getTournaments({ page: 1, limit: 50 });
  // Being a scorer in someone else's doesn't count.
  return tournaments.some((t) => t.myRole !== "scorer");
};

const needsVideo = async (kind: Unlockable): Promise<boolean> => {
  // "No ads for 24 hours" is a promise: no video asked in that time.
  if (!canUnlockWithVideo() || isAdFree() || hasPass(kind)) return false;
  try {
    return await hasOne(kind);
  } catch {
    return false;
  }
};

export interface VideoQuestion {
  kind: Unlockable;
  /** The page it was asked on: leaving that page is a "no". */
  path: string;
  answer: (open: boolean) => void;
}

let ask: ((question: VideoQuestion) => void) | undefined;
/** VideoPassDialog puts itself here. */
export const setVideoAsker = (asker?: (question: VideoQuestion) => void): void => {
  ask = asker;
};

const waiting: Partial<Record<Unlockable, Promise<boolean>>> = {};

/** True: open the form. False: the person said "Not now". Asks at most once at a time. */
export const mayCreate = (kind: Unlockable): Promise<boolean> => {
  const now = waiting[kind];
  if (now) return now;
  const path = window.location.pathname;
  const answer = needsVideo(kind)
    .then((needed) => {
      if (!needed || !ask) return true;
      if (window.location.pathname !== path) return false;
      return new Promise<boolean>((resolve) => ask!({ kind, path, answer: resolve }));
    })
    .finally(() => {
      delete waiting[kind];
    });
  waiting[kind] = answer;
  return answer;
};
