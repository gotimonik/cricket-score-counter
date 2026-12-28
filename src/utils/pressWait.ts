/*
 * A button that asks the server for something shows a spinner until the answer
 * is there (Monik, 2026-12-28). It works for every button by itself: the last
 * pressed one is remembered here, and AuthService tells when a change is sent.
 * Buttons that draw their own spinner keep it. The look is in global.css
 * ([data-waiting]).
 *
 * Only changes (POST, PUT, PATCH, DELETE) count, because pages load things by
 * themselves all the time. A button that only loads something: give it
 * `data-loads`.
 */

/** A request this long after the press still belongs to it (checks and small steps come first). */
const PRESS_MS = 700;
/** Quick answers don't flicker. */
const SHOW_AFTER_MS = 150;
/** Two requests after each other are one wait. */
const GAP_MS = 120;

/** Sent by the app on its own, also right after a press. */
const BACKGROUND = /^\/(stats|me\/devices|me\/notifications\/read)(\/|\?|$)/;
/** The scoring keypad saves in the background: a run button must never wait. */
const NEVER_ON = /^\/create-game(\/|$)/;

interface Press {
  button: HTMLElement;
  /** Its text colour when pressed: a disabled button turns pale, and so would the spinner. */
  color: string;
  path: string;
  at: number;
  /** Requests still running. */
  open: number;
  show?: ReturnType<typeof setTimeout>;
  hide?: ReturnType<typeof setTimeout>;
}

let last: Press | null = null;

const mark = ({ button, color }: Press) => {
  // It shows its own spinner, or is gone.
  if (!button.isConnected || button.querySelector('[role="progressbar"]')) return;
  const looks = ["on"];
  if (window.getComputedStyle(button).position === "static") looks.push("static");
  // A whole card that can be pressed: its text stays.
  if (button.offsetHeight > 90) looks.push("card");
  button.style.setProperty("--wait-color", color);
  button.setAttribute("data-waiting", looks.join(" "));
  button.setAttribute("aria-busy", "true");
};

const unmark = ({ button }: Press) => {
  if (!button.hasAttribute("data-waiting")) return;
  button.removeAttribute("data-waiting");
  button.removeAttribute("aria-busy");
  button.style.removeProperty("--wait-color");
};

const onPress = (event: Event) => {
  const target = event.target instanceof Element ? event.target : null;
  const button = target?.closest<HTMLElement>('button, [role="button"], a[href]');
  // Pressed again while it waits: the same press.
  if (button && last?.button === button && last.open > 0) return;
  // Links and tabs open something: what the next page sends isn't theirs.
  const counts = button && !button.matches('a[href], [role="tab"]');
  last = counts ? { button, color: window.getComputedStyle(button).color, path: window.location.pathname, at: Date.now(), open: 0 } : null;
};

if (typeof document !== "undefined") document.addEventListener("click", onPress, true);

/** Around every request to our server. Gives back the same answer. */
export const withPressWait = async <T>(path: string, method: string | undefined, work: () => Promise<T>): Promise<T> => {
  const press = last;
  const more = Boolean(press && (press.open > 0 || press.hide));
  const wanted = (method ?? "GET").toUpperCase() !== "GET" || more || press?.button.hasAttribute("data-loads");
  const belongs =
    press && wanted && (more || Date.now() - press.at <= PRESS_MS) &&
    press.path === window.location.pathname && !BACKGROUND.test(path) && !NEVER_ON.test(press.path);
  if (!press || !belongs) return work();

  clearTimeout(press.hide);
  press.hide = undefined;
  press.open += 1;
  if (!press.show) press.show = setTimeout(() => mark(press), SHOW_AFTER_MS);
  try {
    return await work();
  } finally {
    press.open -= 1;
    if (press.open === 0) {
      press.hide = setTimeout(() => {
        clearTimeout(press.show);
        press.show = undefined;
        press.hide = undefined;
        unmark(press);
      }, GAP_MS);
    }
  }
};
