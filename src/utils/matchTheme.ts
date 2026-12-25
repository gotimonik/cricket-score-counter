import { contrast, overlayLook, parseOverlayTheme } from "./overlayThemes";

const hexes = (gradient: string): string[] => gradient.match(/#[0-9a-f]{6}/gi) ?? [];

const PALE = "#cfe2ff";

/**
 * The scorer's stream theme (ScoreState.overlayTheme) as the app's colour
 * variables, so the live score page looks like the stream and TV view.
 * null when the scorer hasn't picked one: the page keeps the viewer's own look.
 */
export const matchThemeVars = (theme: unknown): Record<string, string> | null => {
  const id = parseOverlayTheme(theme);
  if (!id) return null;
  const look = overlayLook(id);
  const [accent, accentDeep] = hexes(look.accent);
  const [barTop, bar] = hexes(look.hiBar);
  // The page puts white text on its boards: the light theme's white panel
  // can't be one, its header colours can.
  const [board, deep] = look.light ? [accentDeep, accentDeep] : hexes(look.panel);
  // A light theme with a dark highlight (white & blue) would put blue on blue
  // here: its boards get a pale highlight instead.
  const pale = look.light && contrast(barTop, board) < 4.5;
  return {
    "--board-top": look.light ? accent : `color-mix(in srgb, ${accentDeep} 55%, ${board})`,
    "--board-green": board,
    "--board-deep": deep,
    "--board-gold": pale ? PALE : bar,
    "--board-gold-light": pale ? PALE : look.light ? barTop : look.hiInk,
    "--board-on-gold": pale ? accentDeep : look.onHi,
    "--app-page-gradient": `radial-gradient(120% 90% at 20% 0%, ${accentDeep} 0%, ${board} 50%, ${deep} 100%)`,
    "--app-accent-start": accent,
    "--app-accent-end": accentDeep,
    "--app-accent-text": accentDeep,
    "--app-accent-contrast-text": "#ffffff",
  };
};
