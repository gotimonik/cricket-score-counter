// Balls scored faster than anyone can bowl them: usually wrong taps, sometimes
// a scorer catching up. Two warnings, then scoring pauses and asks which it is.
// It never blocks for good: catching up is a normal thing to do.
export const FAST_BALLS = 6;
export const FAST_MS = 5000;

export type PaceStep = "first" | "second" | "pause";

export const createPaceGuard = () => {
  let times: number[] = [];
  let strikes = 0;
  let trusted = false;
  return {
    /** A ball was scored. What to show, if anything. */
    ball: (now: number): PaceStep | null => {
      if (trusted) return null;
      times = [...times, now].slice(-FAST_BALLS);
      if (times.length < FAST_BALLS || now - times[0] > FAST_MS) return null;
      times = [];
      strikes += 1;
      return strikes === 1 ? "first" : strikes === 2 ? "second" : "pause";
    },
    /** A ball was taken back: it doesn't count as scored. */
    undo: () => {
      times = times.slice(0, -1);
    },
    /** "I'm catching up": no more warnings in this innings. */
    catchingUp: () => {
      trusted = true;
    },
    /** "It was a mistake", or a new innings: start again. */
    reset: () => {
      times = [];
      strikes = 0;
      trusted = false;
    },
  };
};
