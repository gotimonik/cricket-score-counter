import { BOARD } from "../../utils/brand";

/** The home page's sporty look: team-shirt colours, slanted stripes, slanted heavy lettering. */

/** [light, dark] of a shirt; white text is readable on every one of them. */
export const SHIRTS = {
  red: ["#d32f2f", "#7f1010"],
  amber: ["#b36b00", "#5e3600"],
  blue: ["#1c6fc4", "#0b2f5c"],
  purple: ["#7b3fe4", "#38137f"],
  teal: ["#0f857b", "#06413c"],
  pink: ["#cc1f66", "#6b0a33"],
  steel: ["#4a6b88", "#1c2f40"],
  green: ["#2e8534", "#123f16"],
} as const;
export type Shirt = keyof typeof SHIRTS;

/** The shirt's colour, a shine from the corner and slanted stripes. */
export const shirtBackground = (shirt: Shirt): string =>
  [
    "radial-gradient(120% 90% at 0% 0%, rgba(255,255,255,0.22) 0%, transparent 55%)",
    "linear-gradient(115deg, transparent 0 58%, rgba(255,255,255,0.1) 58% 70%, transparent 70% 76%, rgba(255,255,255,0.1) 76% 82%, transparent 82%)",
    `linear-gradient(150deg, ${SHIRTS[shirt][0]} 0%, ${SHIRTS[shirt][1]} 100%)`,
  ].join(", ");

/**
 * A dot with a ring that grows and fades. Moved with transform and opacity
 * only: with a growing shadow the phone drew the page again 60 times a second.
 */
export const pingDotSx = (color: string, seconds: number) =>
  ({
    position: "relative",
    flexShrink: 0,
    borderRadius: "50%",
    bgcolor: color,
    "&::after": {
      content: '""',
      position: "absolute",
      inset: 0,
      borderRadius: "50%",
      background: color,
      animation: `homeRing ${seconds}s ease-out infinite`,
    },
    "@keyframes homeRing": {
      "0%": { transform: "scale(1)", opacity: 0.7 },
      "70%, 100%": { transform: "scale(2.9)", opacity: 0 },
    },
  }) as const;

/** Dark scoreboard panel with slanted stripes. */
export const scoreboardBackground = `repeating-linear-gradient(115deg, rgba(255,255,255,0.035) 0 16px, transparent 16px 32px), linear-gradient(150deg, #16382d 0%, ${BOARD.greenDeep} 100%)`;

/** Light and dark bands of a mown outfield, laid over the page colour. */
const outfield = "repeating-linear-gradient(100deg, rgba(255,255,255,0.045) 0 70px, transparent 70px 140px)";

const MINI: Shirt[] = ["blue", "green", "red", "purple", "teal", "amber", "pink", "steel"];

/**
 * For <GlobalStyles>, rendered by Home only, so no other page changes. The
 * text cards further down are plain boxes with these class names.
 */
export const sportyHomeStyles = {
  ".app-home-shell h1, .app-home-shell h2, .home-sport h2, .home-sport h3": { fontStyle: "italic" },
  ".app-home-shell .MuiButton-root, .home-sport .MuiButton-root": { fontStyle: "italic" },
  // Phones: global.css sets this background with !important.
  ".app-home-shell.app-home-shell": { background: `${outfield}, var(--app-page-gradient, linear-gradient(135deg, #43cea2 0%, #185a9d 100%)) !important` },
  ".home-sport-field::before": { content: '""', position: "absolute", inset: 0, pointerEvents: "none", background: outfield },
  ".home-sport-field": { position: "relative" },
  ".home-sport-field > *": { position: "relative" },
  ".home-content-card.home-content-card": { background: scoreboardBackground, border: "1px solid rgba(217,180,90,0.4)", borderTop: `4px solid ${BOARD.gold}` },
  ".home-content-mini.home-content-mini": { border: "1px solid rgba(255,255,255,0.2)", boxShadow: "0 6px 16px rgba(0,0,0,0.3)" },
  // Pure white: the soft green-white was hard to read on the colours.
  ".home-content-mini.home-content-mini > *": { color: "#fff !important" },
  ...Object.fromEntries(MINI.map((shirt, i) => [`.home-content-mini.home-content-mini:nth-of-type(8n + ${i + 1})`, { background: shirtBackground(shirt) }])),
} as const;
