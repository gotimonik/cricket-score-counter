import { OVERLAY_BARS } from "../overlayBars";
import { OVERLAY_DESIGNS } from "../overlayDesigns";
import { OVERLAY_THEMES } from "../overlayThemes";
import { breakLines } from "../streamThumbnail";

test("40 different ready-made designs, using every shape and theme", () => {
  expect(OVERLAY_DESIGNS).toHaveLength(40);
  expect(new Set(OVERLAY_DESIGNS.map((d) => d.name)).size).toBe(40);
  expect(new Set(OVERLAY_DESIGNS.map((d) => `${d.bar}|${d.theme}`)).size).toBe(40);
  expect(new Set(OVERLAY_DESIGNS.map((d) => d.bar))).toEqual(new Set(OVERLAY_BARS.map((b) => b.id)));
  expect(new Set(OVERLAY_DESIGNS.map((d) => d.theme))).toEqual(new Set(OVERLAY_THEMES.map((t) => t.id)));
});

test("thumbnail names go on more lines, never cut", () => {
  const fits = (l: string) => l.length <= 10;
  expect(breakLines(["Super", "Kings"], fits, 1)).toBeNull();
  expect(breakLines(["Super", "Kings"], fits, 2)).toEqual(["Super", "Kings"]);
  expect(breakLines(["Extraordinary"], fits, 2)).toBeNull();
});
