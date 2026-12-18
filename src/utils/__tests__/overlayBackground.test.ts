import { overlayBgParam, parseOverlayBg } from "../streamOverlay";
import { buildOverlayUrl } from "../../components/share/StreamOverlayEditor";

test("parseOverlayBg reads names and hex colours", () => {
  expect(parseOverlayBg("green")).toBe("#00b140");
  expect(parseOverlayBg("1E3A5F")).toBe("#1e3a5f");
  expect(parseOverlayBg("#fff")).toBe("#ffffff");
  expect(parseOverlayBg("")).toBe("transparent");
  expect(parseOverlayBg("red; x")).toBe("transparent");
});

test("overlayBgParam writes the shortest value", () => {
  expect(overlayBgParam("transparent")).toBe("");
  expect(overlayBgParam("#0f2e25")).toBe("pitch");
  expect(overlayBgParam("#1e3a5f")).toBe("1e3a5f");
});

test("buildOverlayUrl adds bg only when a colour is picked", () => {
  const base = "https://cricket-score-counter.com/overlay/ABC123?key=k";
  const opts = { x: 50, y: 100, scale: 1, light: false, players: true, balls: true };
  expect(buildOverlayUrl(base, { ...opts, bg: "transparent" })).not.toContain("bg=");
  expect(buildOverlayUrl(base, { ...opts, bg: "#00b140" })).toContain("bg=green");
  expect(buildOverlayUrl(base, { ...opts, bg: "#1e3a5f" })).toContain("bg=1e3a5f");
});
