import createCache from "@emotion/cache";
import { prefixer, type StylisElement } from "stylis";

/**
 * Smaller text on small screens, for the whole app at once.
 *
 * Every font size written in a component (`sx`, `styled`, the theme) passes
 * through here and is multiplied by `--app-text-fit`, which css/global.css sets
 * below 600px and leaves at 1 on wider screens. So components keep writing plain
 * sizes. Sizes set in an inline `style` are not touched (stream graphics).
 */

/** Text never gets smaller than this because of the fitting. */
const SMALLEST = "11px";

/** `15px` -> the same size, a little smaller on phones. Anything not in px or rem stays. */
export const fitFontSize = (value: string): string => {
  const important = /\s*!important\s*$/.test(value);
  const size = value.replace(/\s*!important\s*$/, "").trim();
  if (!/\d(px|rem)/.test(size) || /^0(px|rem)?$/.test(size) || size.includes("--app-text-fit")) return value;
  const fitted = `max(min(${size}, ${SMALLEST}), calc(${size} * var(--app-text-fit, 1)))`;
  return important ? `${fitted} !important` : fitted;
};

/** Typing in a field below 16px makes an iPhone zoom in, so fields keep their size. */
const isField = (selectors: unknown) =>
  Array.isArray(selectors) && selectors.some((selector) => /input|textarea/i.test(String(selector)));

const fitText = (element: StylisElement) => {
  if (element.type !== "decl" || element.props !== "font-size" || element.return) return;
  if (isField(element.root?.props) || isField(element.parent?.props)) return;
  const value = String(element.children);
  const fitted = fitFontSize(value);
  if (fitted !== value) element.return = `font-size:${fitted};`;
};

/** The app's style cache: Emotion's own, plus the fitting. */
export const createAppStyleCache = () => createCache({ key: "css", stylisPlugins: [fitText, prefixer] });
