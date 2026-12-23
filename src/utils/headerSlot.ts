import { useSyncExternalStore } from "react";

/**
 * Phones: a page's back button and title sit in the top bar, like in an app.
 * AppBar offers the place (setHeaderSlot), PageTitleWithBack fills it.
 */
let slot: HTMLElement | null = null;
const listeners = new Set<() => void>();

/** A long title makes the bar taller: what sticks under it (tabs, the live score) follows. */
let watcher: ResizeObserver | undefined;
const watchHeight = (bar: Element | null | undefined) => {
  watcher?.disconnect();
  watcher = undefined;
  if (!bar || typeof ResizeObserver === "undefined") return;
  watcher = new ResizeObserver(() => {
    const height = Math.round(bar.getBoundingClientRect().height);
    if (height > 0) document.documentElement.style.setProperty("--app-header-height", `${height}px`);
  });
  watcher.observe(bar);
};

export const setHeaderSlot = (el: HTMLElement | null) => {
  if (slot === el) return;
  slot = el;
  watchHeight(el?.closest(".app-header"));
  listeners.forEach((l) => l());
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** The place in the top bar, or null on wider screens (AppBar only offers it on phones). */
export const useHeaderSlot = () => useSyncExternalStore(subscribe, () => slot, () => null);
