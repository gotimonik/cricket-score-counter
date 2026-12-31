import AuthService from "../services/AuthService";

/*
 * "No ads for 24 hours", earned by watching a video in the app. Kept on this
 * phone only. Premium can use the same switch later (isAdFree).
 */
const KEY = "csc-ad-free-until";
export const AD_FREE_MS = 24 * 60 * 60 * 1000;
/** Phones set their clock right by themselves, sometimes a little back. */
const CLOCK_SLACK_MS = 60 * 60 * 1000;

const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;

/** When the ads come back (ms), or 0. */
export const adFreeUntil = (): number => {
  try {
    const until = Number(localStorage.getItem(KEY)) || 0;
    const now = Date.now();
    // Much further away than one video gives: the phone's clock was changed.
    return until > now && until <= now + AD_FREE_MS + CLOCK_SLACK_MS ? until : 0;
  } catch {
    return 0;
  }
};

/** Signed in with an account the server gives no ads (NO_ADS_EMAILS there), on the website too. */
export const hasNoAdsAccount = (): boolean => AuthService.isLoggedIn() && AuthService.getUser()?.noAds === true;

export const isAdFree = (): boolean => hasNoAdsAccount() || adFreeUntil() > 0;

const changed = () => listeners.forEach((listener) => listener());

export const startAdFree = (): void => {
  try {
    localStorage.setItem(KEY, String(Date.now() + AD_FREE_MS));
  } catch {
    // Private mode: nothing to remember it with.
  }
  changed();
};

/** Told when it starts, when it is over (also while the app stays open), and on signing in or out. */
export const subscribeAdFree = (listener: () => void): (() => void) => {
  const wait = () => {
    clearTimeout(timer);
    const until = adFreeUntil();
    if (until) timer = setTimeout(changed, until - Date.now() + 1000);
  };
  const onChange = () => {
    wait();
    listener();
  };
  // Phones stop timers in the background: look again on coming back.
  const onShow = () => document.visibilityState === "visible" && onChange();
  listeners.add(onChange);
  const stopAuth = AuthService.subscribe(onChange);
  document.addEventListener("visibilitychange", onShow);
  wait();
  return () => {
    listeners.delete(onChange);
    stopAuth();
    document.removeEventListener("visibilitychange", onShow);
  };
};
