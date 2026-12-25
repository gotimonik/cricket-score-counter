import { loadStreamBar, OVERLAY_BARS, parseOverlayBar, saveStreamBar } from "../overlayBars";
import { buildOverlayUrl } from "../../components/share/StreamOverlayEditor";

test("only known score bar shapes are accepted", () => {
  OVERLAY_BARS.forEach((b) => expect(parseOverlayBar(b.id)).toBe(b.id));
  expect(parseOverlayBar(" Rounded ")).toBe("rounded");
  [undefined, null, 3, "", "wavy"].forEach((v) => expect(parseOverlayBar(v)).toBe(""));
});

test("the scorer's shape is remembered on the device", () => {
  localStorage.clear();
  expect(loadStreamBar()).toBe("");
  saveStreamBar("centre");
  expect(loadStreamBar()).toBe("centre");
});

test("a shape fixed in the editor goes into the link, also the one for every match", () => {
  const s = { x: 50, y: 100, scale: 1, theme: "", players: true, balls: true };
  const url = new URL(buildOverlayUrl("https://x.com/overlay/my?key=abc.def", { ...s, bar: "rows" }));
  expect(url.pathname).toBe("/overlay/my");
  expect(url.searchParams.get("key")).toBe("abc.def");
  expect(url.searchParams.get("bar")).toBe("rows");
  expect(buildOverlayUrl("https://x.com/overlay/AAAA11?key=k", { ...s, bar: "" })).not.toContain("bar=");
});
