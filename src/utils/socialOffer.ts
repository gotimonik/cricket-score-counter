/*
 * When the home page may ask people to follow us (home/SocialFollow):
 * from the second day they come back, not on their first. "Not now": once
 * more after 30 days, then never. Opening one of our pages: never again.
 */
const KEY = "csc-social-offer";
const DAY = 24 * 60 * 60_000;

type Saved = { firstDay?: string; later?: number; at?: number; done?: boolean };

/** null: nothing can be remembered here, so "Not now" would not work either. */
const read = (): Saved | null => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {};
  } catch {
    return null;
  }
};

const save = (more: Saved): boolean => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), ...more }));
    return true;
  } catch {
    return false;
  }
};

/** Call on a visit to the home page: notes the first day, says if it may show. */
export const maySocialOffer = (now = new Date()): boolean => {
  const saved = read();
  if (!saved || saved.done) return false;
  const today = now.toDateString();
  if (!saved.firstDay) {
    save({ firstDay: today });
    return false;
  }
  if (saved.firstDay === today) return false;
  const later = saved.later ?? 0;
  return later === 0 || (later === 1 && now.getTime() - (saved.at ?? 0) > 30 * DAY);
};

export const socialLater = (now = Date.now()): void => void save({ later: (read()?.later ?? 0) + 1, at: now });
export const socialOpened = (): void => void save({ done: true });
