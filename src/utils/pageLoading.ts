import { lazy, type ComponentType } from "react";

/*
 * Loading the code of the pages (each page is its own file).
 */

type Loader = () => Promise<unknown>;

const loaded = new Map<Loader, unknown>();

/** Loads a page's code and remembers it for page(). */
export const fetchPage = (load: Loader): Promise<unknown> =>
  load().then((module) => {
    loaded.set(load, module);
    return module;
  });

/**
 * React.lazy, but a page whose code is here already is drawn at once. Plain
 * lazy always waits a moment, and that moment is an empty page: a flash, and
 * everything below it jumps.
 */
export const page = <T extends ComponentType<any>>(load: () => Promise<{ default: T }>) =>
  lazy<T>(() => {
    const module = loaded.get(load) as { default: T } | undefined;
    if (!module) return load();
    // React calls then() itself and takes the answer right away.
    const now = { then: (done: (value: { default: T }) => void) => done(module) };
    return now as unknown as Promise<{ default: T }>;
  });

/** Time for taps between two pages. */
const PAUSE_MS = 250;
/** The page people opened goes first. */
const START_MS = 2500;
/** Not while someone is tapping or typing. */
const AFTER_TAP_MS = 1500;

/**
 * Loads the other pages for later, one at a time and only when the browser has
 * nothing to do. All at once, they held up the first taps and, on slow
 * connections, the page itself. Gives back how to stop.
 */
export const loadPagesQuietly = (loaders: Loader[]): (() => void) => {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (connection?.saveData || /2g/.test(connection?.effectiveType ?? "")) return () => undefined;

  const queue = loaders.filter((load) => !loaded.has(load));
  let stopped = false;
  let timer = 0;
  let idle = 0;
  let lastTap = 0;
  const tapped = () => {
    lastTap = Date.now();
  };
  const next = () => {
    if (stopped) return;
    const rest = lastTap + AFTER_TAP_MS - Date.now();
    if (rest > 0) {
      timer = window.setTimeout(next, rest);
      return;
    }
    const load = queue.shift();
    if (!load) {
      stop();
      return;
    }
    fetchPage(load)
      .catch(() => undefined) // offline: it is loaded when it is opened
      .then(() => {
        if (!stopped) timer = window.setTimeout(whenIdle, PAUSE_MS);
      });
  };
  const whenIdle = () => {
    if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(next, { timeout: 4000 });
    else next();
  };
  const begin = () => {
    timer = window.setTimeout(whenIdle, START_MS);
  };
  const stop = () => {
    stopped = true;
    window.clearTimeout(timer);
    if (idle) window.cancelIdleCallback?.(idle);
    window.removeEventListener("load", begin);
    window.removeEventListener("pointerdown", tapped, true);
    window.removeEventListener("keydown", tapped, true);
  };
  window.addEventListener("pointerdown", tapped, { capture: true, passive: true });
  window.addEventListener("keydown", tapped, { capture: true, passive: true });
  if (document.readyState === "complete") begin();
  else window.addEventListener("load", begin, { once: true });
  return stop;
};
