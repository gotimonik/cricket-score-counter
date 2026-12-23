/** Longest player name the setup screens accept. */
export const PLAYER_NAME_MAX = 30;

/**
 * Names out of whatever was typed or pasted: one name, names with commas
 * between them, or a list copied from a chat ("1. Ravi", "- Amit").
 */
export const parsePlayerNames = (text: string, max = PLAYER_NAME_MAX): string[] => {
  const seen = new Set<string>();
  return text
    .split(/[\n\r,;]+/)
    .map((line) =>
      line
        .replace(/^\s*(?:\d{1,2}(?:\s*[.):-]\s*|\s+)|[-*•]\s*)/, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max)
        .trim(),
    )
    .filter((name) => {
      const key = name.toLowerCase();
      if (!name || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};
