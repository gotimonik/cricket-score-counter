import PlayerMatchService from "../services/PlayerMatchService";
import { getCompletedMatches, markMatchKept, type CompletedMatchRecord } from "./completedMatches";

/*
 * Friendly matches finished without an account (or without internet) are only
 * on this phone, and the match list shows the account's matches once someone
 * signs in. These are put into the account when people ask for it: a phone
 * can be shared, so never by itself.
 */
export const phoneOnlyMatches = (): CompletedMatchRecord[] => getCompletedMatches().filter((m) => m.phoneOnly);

/** Where to go after signing in, to put this one match into the account. */
export const keepLink = (id: string): string => `/match-history?keep=${encodeURIComponent(id)}`;

/** Puts them into the signed-in account. Returns how many are still only here. */
export const keepMatches = async (matches: CompletedMatchRecord[]): Promise<number> => {
  let left = 0;
  // Oldest first, so that the newest ends on top of the list.
  for (const match of [...matches].reverse()) {
    try {
      await PlayerMatchService.saveMatch({
        clientMatchId: match.clientMatchId || match.id,
        snapshot: { ...match.snapshot, winningTeam: match.winningTeam },
        status: "completed",
        resultText: match.resultText,
      });
      markMatchKept(match.id);
    } catch {
      left += 1;
    }
  }
  return left;
};
