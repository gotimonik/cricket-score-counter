import createCache from "@emotion/cache";
import { prefixer, type StylisElement } from "stylis";

/**
 * Smaller text, pictures, buttons and spacing on small screens, for the whole app at once.
 *
 * Every font size written in a component (`sx`, `styled`, the theme) passes
 * through here and is multiplied by `--app-text-fit`, which css/global.css sets
 * below 600px and leaves at 1 on wider screens. So components keep writing plain
 * sizes. Sizes set in an inline `style` are not touched (stream graphics).
 *
 * Pictures, icons, buttons, padding and gaps go through `fitSize` in the same way,
 * with `--app-size-fit`. A size that is a `calc()`, `clamp()` or `var()` already
 * is left as it is.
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

/** What is tapped or looked at keeps at least this, so buttons stay easy to hit. */
const SMALLEST_TAP = 36;
/** Wider or higher than this is a column, a map or a stage, not a picture or a button. */
const LARGEST_FITTED = 200;
const SPACING = /^(padding|margin)(-(top|right|bottom|left|inline|block)(-(start|end))?)?$|^(row-|column-)?gap$/;
const BOX = /^(min-)?(width|height)$/;

/** `16px` -> the same size, a little smaller on small screens. Hairlines, %, auto and calc() stay. */
export const fitSize = (property: string, value: string): string => {
  const spacing = SPACING.test(property);
  const moved = property === "transform";
  if (!spacing && !moved && !BOX.test(property)) return value;
  // A transform is only fitted where it moves something: a field's label goes with its padding.
  if (moved ? !/^translate(X|Y)?\([^()]*\)( scale\([^()]*\))?$/.test(value.trim()) : value.includes("(")) return value;
  return value.replace(/(^|[\s(,])(-?\d*\.?\d+)px/g, (whole, before: string, amount: string) => {
    const size = Math.abs(Number(amount));
    if (size < 4) return whole;
    const fitted = `calc(${amount}px * var(--app-size-fit, 1))`;
    if (spacing || moved) return `${before}${fitted}`;
    if (size > LARGEST_FITTED) return whole;
    return size >= SMALLEST_TAP ? `${before}max(${SMALLEST_TAP}px, ${fitted})` : `${before}${fitted}`;
  });
};

/** Typing in a field below 16px makes an iPhone zoom in, so fields keep their size. */
const isField = (selectors: unknown) =>
  Array.isArray(selectors) && selectors.some((selector) => /input|textarea/i.test(String(selector)));

const fitText = (element: StylisElement) => {
  if (element.type !== "decl" || element.return) return;
  if (element.props !== "font-size") {
    const property = String(element.props);
    const size = String(element.children);
    const fittedSize = fitSize(property, size);
    if (fittedSize !== size) element.return = `${property}:${fittedSize};`;
    return;
  }
  if (isField(element.root?.props) || isField(element.parent?.props)) return;
  const value = String(element.children);
  const fitted = fitFontSize(value);
  if (fitted !== value) element.return = `font-size:${fitted};`;
};

/** The app's style cache: Emotion's own, plus the fitting. */
export const createAppStyleCache = () => createCache({ key: "css", stylisPlugins: [fitText, prefixer] });
