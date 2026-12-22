import { contrast, loadStreamTheme, OVERLAY_THEMES, overlayLook, parseOverlayTheme, saveStreamTheme } from "../overlayThemes";

const hexes = (css: string) => css.match(/#[0-9a-f]{6}/gi) ?? [];

test("knows its themes, own colours and links from before the themes", () => {
  expect(parseOverlayTheme("royal")).toBe("royal");
  expect(parseOverlayTheme("dark")).toBe("classic");
  expect(parseOverlayTheme("1E3A5F")).toBe("#1e3a5f");
  expect(parseOverlayTheme("#1e3a5f")).toBe("#1e3a5f");
  expect(parseOverlayTheme("url(evil)")).toBe("");
  expect(parseOverlayTheme(undefined)).toBe("");
  expect(overlayLook("nope")).toBe(overlayLook("classic"));
});

test.each([
  ...OVERLAY_THEMES.map((x) => x.id),
  "#000000", "#ffffff", "#ffeb3b", "#d32f2f", "#0d47a1", "#00e676", "#808080", "#7b1fa2", "#ff6f00", "#12100e",
])("text is readable in %s", (id) => {
  const look = overlayLook(id);
  const worst = (ink: string, backgrounds: string) => Math.min(...hexes(backgrounds).map((bg) => contrast(ink, bg)));
  expect(worst(look.onHi, look.hiBar)).toBeGreaterThanOrEqual(4.5);
  expect(worst("#ffffff", look.accent)).toBeGreaterThanOrEqual(4.5);
  expect(worst(look.hiInk, look.panel)).toBeGreaterThanOrEqual(4.5);
  expect(worst(look.light ? "#0c2a1f" : "#ffffff", look.panel)).toBeGreaterThanOrEqual(7);
});

test("remembers the scorer's choice", () => {
  saveStreamTheme("#123456");
  expect(loadStreamTheme()).toBe("#123456");
  localStorage.clear();
  expect(loadStreamTheme()).toBe("");
});
