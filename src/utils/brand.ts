// Brand tokens for the "Pavilion" look: a pavilion honours board, deep
// board green with gold-leaf lettering. Used by the header, page titles,
// back buttons and the player card.
export const BOARD = {
  green: "#0F2E25",
  greenDeep: "#0A1F1A",
  gold: "#D9B45A",
  goldLight: "#F1D68A",
  // Text on board green: pure white (was warm chalk #EDE9DC, which read as
  // grey on dark buttons).
  chalk: "#FFFFFF",
  seam: "#B5382B",
} as const;

/**
 * The same colours for screens that follow a match's stream theme (the live
 * score page): variables set by utils/matchTheme.ts, board green and gold
 * everywhere else.
 */
export const LIVE_BOARD = {
  top: "var(--board-top, #1a4638)",
  green: `var(--board-green, ${BOARD.green})`,
  greenDeep: `var(--board-deep, ${BOARD.greenDeep})`,
  gold: `var(--board-gold, ${BOARD.gold})`,
  goldLight: `var(--board-gold-light, ${BOARD.goldLight})`,
  /** Text on gold. */
  onGold: `var(--board-on-gold, ${BOARD.green})`,
} as const;

/** Light gold at an opacity (percent), for borders and glows. */
export const goldGlow = (percent: number) => `color-mix(in srgb, ${LIVE_BOARD.goldLight} ${percent}%, transparent)`;
