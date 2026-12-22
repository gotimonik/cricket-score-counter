import { buildOverlayUrl } from "../../components/share/StreamOverlayEditor";
import { isLightPicture, readSponsors } from "../sponsors";

test("reads sponsors from the server, and nothing from an older one", () => {
  expect(readSponsors(undefined)).toEqual([]);
  // eslint-disable-next-line no-script-url
  expect(readSponsors([{ id: "a", name: "Shop", logoUrl: "", link: "javascript:alert(1)" }, null, { name: " " }])).toEqual([
    { id: "a", name: "Shop", logoUrl: "", link: "", dark: false },
  ]);
  expect(readSponsors([{ id: "b", name: "Cafe", logoUrl: "/api/v1/media/1", link: "https://cafe.example/", dark: true }])[0]).toMatchObject({
    logoUrl: expect.stringMatching(/\/api\/v1\/media\/1$/),
    link: "https://cafe.example/",
    dark: true,
  });
});

test("a white logo on a see-through background gets the dark tile", () => {
  const clear = [0, 0, 0, 0];
  const white = [255, 255, 255, 255];
  const red = [200, 20, 20, 255];
  expect(isLightPicture([...clear, ...white, ...white])).toBe(true);
  expect(isLightPicture([...clear, ...red, ...white])).toBe(false);
  // It brings its own white background: fine on white.
  expect(isLightPicture([...white, ...white, ...red])).toBe(false);
  expect(isLightPicture([...clear])).toBe(false);
});

test("the overlay link can leave the sponsors out", () => {
  const s = { x: 50, y: 100, scale: 1, theme: "", players: true, balls: true };
  expect(buildOverlayUrl("https://x.example/overlay/TABC234?key=k", { ...s, sponsors: false })).toContain("sponsors=0");
  expect(buildOverlayUrl("https://x.example/overlay/TABC234?key=k", { ...s, sponsors: true })).not.toContain("sponsors");
});
