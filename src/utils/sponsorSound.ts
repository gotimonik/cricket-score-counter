/*
 * Sponsors' sounds and videos on the big screen. One audio element for all of
 * them: iPhones and iPads only let an element play by itself once it has
 * played during a tap.
 */
import type { Sponsor } from "./sponsors";

const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
let player: HTMLAudioElement | null = null;
const element = (): HTMLAudioElement => {
  if (!player) player = new Audio();
  return player;
};
const play = (el: HTMLMediaElement): Promise<void> => {
  try {
    return Promise.resolve(el.play());
  } catch (e) {
    return Promise.reject(e);
  }
};

/** Call from a tap: browsers only allow sound after one. */
export const unlockSponsorSound = (): void => {
  const el = element();
  el.src = SILENCE;
  play(el).catch(() => undefined);
};

/** Plays a sound once; `onEnd` also when it can't play. Returns what stops it. */
export const playSponsorSound = (url: string, onEnd: () => void): (() => void) => {
  const el = element();
  let over = false;
  const end = () => {
    if (over) return;
    over = true;
    onEnd();
  };
  el.onended = end;
  el.onerror = end;
  el.src = readyFile(url);
  play(el).catch(end);
  return () => {
    if (!over) {
      over = true;
      el.pause();
    }
  };
};

/** Plays a video with its sound, silently where the browser doesn't allow that. False when it can't play at all. */
export const playVideo = async (video: HTMLVideoElement): Promise<boolean> => {
  try {
    await play(video);
    return true;
  } catch {
    if (video.muted) return false;
    video.muted = true;
    return play(video).then(
      () => true,
      () => false,
    );
  }
};

// ---- Loaded before they are needed: a ground's internet is slow --------------
const ready = new Map<string, string>();
const loading = new Set<string>();
export const readyFile = (url: string): string => ready.get(url) ?? url;

export const loadSponsorFiles = async (sponsors: Sponsor[]): Promise<void> => {
  const urls = sponsors.flatMap((s) => [s.audioUrl, s.photoUrl, s.videoUrl]).filter((u): u is string => Boolean(u));
  // One after the other, so the live score keeps its share of the line.
  for (const url of urls) {
    if (ready.has(url) || loading.has(url)) continue;
    loading.add(url);
    try {
      const res = await fetch(url);
      if (res.ok) ready.set(url, URL.createObjectURL(await res.blob()));
    } catch {
      // It is asked for again when it plays, and at the next load.
    }
    loading.delete(url);
  }
};
