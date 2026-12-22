import { matchThemeVars } from "../matchTheme";
import { contrast, OVERLAY_THEMES } from "../overlayThemes";

test("no theme picked: the viewer's own look stays", () => {
  [undefined, "", "nonsense"].forEach((theme) => expect(matchThemeVars(theme)).toBeNull());
});

test.each([...OVERLAY_THEMES.map((x) => x.id), "#e53935", "#1e88e5", "#fdd835", "#111111", "#ffffff"])("%s is readable on the live score page", (theme) => {
  const v = matchThemeVars(theme)!;
  Object.entries(v).forEach(([key, value]) => expect(`${key}: ${value}`).not.toMatch(/undefined/));
  [v["--board-green"], v["--board-deep"], v["--app-accent-start"], v["--app-accent-end"]].forEach((dark) => expect(contrast(dark, "#ffffff")).toBeGreaterThanOrEqual(4.5));
  expect(contrast(v["--board-gold-light"], v["--board-green"])).toBeGreaterThanOrEqual(4.5);
  expect(contrast(v["--app-accent-text"], "#ffffff")).toBeGreaterThanOrEqual(4.5);
  expect(contrast(v["--board-on-gold"], v["--board-gold"])).toBeGreaterThanOrEqual(4);
});
