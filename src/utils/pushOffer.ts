/*
 * The offer to turn on phone notifications: a pop-up after signing in
 * (PushWelcome) and a card on the home page (PushOffer). Both say the same
 * and share one "Not now".
 */
export const OFFER_TITLE = "Get your figures on your phone";
export const OFFER_TEXT =
  "Your runs and wickets after a match, a reminder the evening before your tournament, and matches you left unfinished. Never at night, at most two reminders a day.";

const LATER_KEY = "csc-push-offer-later";
const ANSWERED = "csc:push-offer-answered";
const DAY = 24 * 60 * 60_000;

const said = (): { times: number; at: number } => {
  try {
    const { times = 0, at = 0 } = JSON.parse(localStorage.getItem(LATER_KEY) ?? "{}") ?? {};
    return { times, at };
  } catch {
    return { times: 0, at: 0 };
  }
};

/** After "Not now": once more a month later, then never again. */
export const mayOffer = (): boolean => {
  const { times, at } = said();
  return times === 0 || (times === 1 && Date.now() - at > 30 * DAY);
};

/** The pop-up comes only to people who never said "Not now". */
export const neverAnswered = (): boolean => said().times === 0;

export const saidLater = (): void => {
  try {
    localStorage.setItem(LATER_KEY, JSON.stringify({ times: said().times + 1, at: Date.now() }));
  } catch {
    // It may be offered again then.
  }
};

/** Tells the card on the page below that the pop-up was answered. */
export const offerAnswered = (): void => void window.dispatchEvent(new Event(ANSWERED));
export const onOfferAnswered = (listener: () => void): (() => void) => {
  window.addEventListener(ANSWERED, listener);
  return () => window.removeEventListener(ANSWERED, listener);
};
