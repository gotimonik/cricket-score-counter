const MINUTE = 60_000;

type Moment = string | null | undefined;
const past = (iso: Moment, now: number): number | null => {
  const at = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(at) ? null : now - at;
};

/**
 * An auction that was left standing: running, but nothing has happened for a
 * while (a break may take longer). The same times as the server's
 * `utils/auctionAlerts.ts`. False with an older server, which doesn't say when.
 */
export const isQuiet = (status: string, touchedAt: Moment, now = Date.now()): boolean => {
  const still = past(touchedAt, now);
  if (still === null) return false;
  return (status === "live" && still >= 45 * MINUTE) || (status === "paused" && still >= 180 * MINUTE);
};

/** Its start time has passed and nobody has started it. */
export const isLate = (status: string, startsAt: Moment, now = Date.now()): boolean => {
  const over = past(startsAt, now);
  return status === "setup" && over !== null && over >= 5 * MINUTE;
};
