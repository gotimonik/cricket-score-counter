import AuthService from "../services/AuthService";

/**
 * What a page last showed, so coming back to it (or to a filter used before)
 * shows that at once while the latest is fetched. In memory only, and kept
 * apart per signed-in account.
 */
const MAX = 60;
const pages = new Map<string, unknown>();

const mine = (key: string): string => {
  const user = AuthService.getUser?.() as { id?: string; _id?: string } | null | undefined;
  return `${user?.id ?? user?._id ?? ""}|${key}`;
};

export const peekPage = <T,>(key: string): T | null => (pages.get(mine(key)) as T | undefined) ?? null;

export const keepPage = <T,>(key: string, value: T): T => {
  const k = mine(key);
  pages.delete(k);
  pages.set(k, value);
  if (pages.size > MAX) pages.delete(pages.keys().next().value as string);
  return value;
};

/** Tests only. */
export const forgetPages = () => pages.clear();
