const KEY = "csc-recent-searches";
const MAX = 6;

/** The last searches on this phone or computer, newest first. Never sent anywhere. */
export const recentSearches = (): string[] => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((x): x is string => typeof x === "string").slice(0, MAX) : [];
  } catch {
    return [];
  }
};

export const keepSearch = (q: string): void => {
  try {
    localStorage.setItem(KEY, JSON.stringify([q, ...recentSearches().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, MAX)));
  } catch {
    // blocked storage: there is just no list of last searches
  }
};

export const forgetSearches = (): void => {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nothing was kept either
  }
};

/**
 * A code instead of a name: an auction's (A and 6 more) or a match's (6, or T
 * and 6 more). Needs a figure in it, or every six-letter name would be one.
 */
export const codeIn = (text: string): { code: string; auction: boolean; path: string } | null => {
  const code = text.trim().toUpperCase();
  if (!/\d/.test(code) || !/[A-Z]/.test(code)) return null;
  if (/^A[A-Z0-9]{6}$/.test(code)) return { code, auction: true, path: `/auction/${code}` };
  if (/^(T[A-Z0-9]{6}|[A-Z0-9]{6})$/.test(code)) return { code, auction: false, path: `/join-game/${code}` };
  return null;
};
