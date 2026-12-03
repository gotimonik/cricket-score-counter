import { isDesktopWeb } from "../platform";

const setEnv = (ua: string, finePointer: boolean, touchPoints = 0) => {
  Object.defineProperty(navigator, "userAgent", { configurable: true, value: ua });
  Object.defineProperty(navigator, "maxTouchPoints", { configurable: true, value: touchPoints });
  window.matchMedia = ((query: string) => ({ matches: finePointer, media: query })) as unknown as typeof window.matchMedia;
};

const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15";
const WIN = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36";

test("desktop browsers with a mouse count as desktop", () => {
  setEnv(MAC, true);
  expect(isDesktopWeb()).toBe(true);
  setEnv(WIN, true);
  expect(isDesktopWeb()).toBe(true);
});

test("phones, tablets and iPads posing as a Mac do not", () => {
  setEnv(IPHONE, false);
  expect(isDesktopWeb()).toBe(false);
  setEnv(ANDROID, false);
  expect(isDesktopWeb()).toBe(false);
  setEnv(MAC, true, 5); // iPadOS Safari reports a Mac user agent
  expect(isDesktopWeb()).toBe(false);
  setEnv(WIN, false); // touch-only Windows tablet
  expect(isDesktopWeb()).toBe(false);
});
