import { contrast, overlayLook, OVERLAY_THEMES } from "../overlayThemes";
import { readScreenSettings } from "../screenSettings";
import { MATCH_LOOK, parseSponsorLook, sponsorLook, SPONSOR_LOOKS } from "../sponsorLooks";

const classic = overlayLook("");

test("only known looks, the match's colours or a colour count", () => {
  expect(parseSponsorLook("Silver")).toBe("silver");
  expect(parseSponsorLook("match")).toBe(MATCH_LOOK);
  expect(parseSponsorLook("#FF7A1A")).toBe("#ff7a1a");
  expect(parseSponsorLook("red;}")).toBe("");
  expect(parseSponsorLook(undefined)).toBe("");
  expect(sponsorLook("", classic)).toBe(SPONSOR_LOOKS[0].look);
});

test("an older server, which can't keep it, is told apart from gold", () => {
  expect(readScreenSettings({ theme: "" })?.sponsorLook).toBeUndefined();
  expect(readScreenSettings({ sponsorLook: "" })?.sponsorLook).toBe("");
  expect(readScreenSettings({ sponsorLook: "ruby" })?.sponsorLook).toBe("ruby");
});

test("names read well on the dark plaque in every look, also from a dark own colour", () => {
  const looks = [
    ...SPONSOR_LOOKS.map((x) => x.look),
    ...OVERLAY_THEMES.map((x) => sponsorLook(MATCH_LOOK, x.look)),
    ...["#000000", "#10104a", "#7a0000", "#ffffff", "#00ff00"].map((c) => sponsorLook(c, classic)),
  ];
  looks.forEach((l) => {
    expect(contrast(l.ink, "#1d1f1a")).toBeGreaterThan(4.5);
    [...l.face, ...l.side, ...l.glow, ...l.hall].forEach((v) => expect(v >= 0 && v <= 1).toBe(true));
  });
});
