let mockNative = true;
const mockHide = jest.fn();
jest.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => mockNative, getPlatform: () => "android" } }));
jest.mock("@capacitor/splash-screen", () => ({ SplashScreen: { hide: (options?: object) => mockHide(options) } }));

import { startAppIntro } from "../appIntro";
import { introPlaying } from "../introPlaying";

const box = () => document.querySelector(".cscIntro");
const settle = async () => {
  for (let i = 0; i < 6; i += 1) await Promise.resolve();
};
const start = () => {
  startAppIntro();
};
let decode: jest.Mock;

beforeEach(() => {
  jest.useFakeTimers();
  mockNative = true;
  mockHide.mockReset().mockImplementation(() => Promise.resolve());
  sessionStorage.clear();
  document.body.innerHTML = '<div id="root"><p>app</p></div>';
  decode = jest.fn(() => Promise.resolve());
  Object.defineProperty(HTMLImageElement.prototype, "decode", { configurable: true, value: decode });
});
afterEach(() => jest.useRealTimers());

test("plays once when the app is opened, then shows the app and lets ads go on", async () => {
  start();
  const done = jest.fn();
  void introPlaying()?.then(done);
  // The phone's own screen stays until the picture can move.
  expect(mockHide).not.toHaveBeenCalled();
  await settle();
  expect(mockHide).toHaveBeenCalledWith({ fadeOutDuration: 0 });
  expect(box()?.querySelector(".cscIntroMoves")).toBeTruthy();
  jest.advanceTimersByTime(2000);
  expect(box()).toBeTruthy();
  expect(done).not.toHaveBeenCalled();
  jest.advanceTimersByTime(1000);
  await settle();
  expect(box()).toBeNull();
  expect(done).toHaveBeenCalled();
  expect(introPlaying()).toBeNull();
  // The page loads again: the app wasn't opened.
  start();
  expect(box()).toBeNull();
});

test("a tap skips it", async () => {
  start();
  await settle();
  box()!.dispatchEvent(new Event("pointerdown"));
  jest.advanceTimersByTime(400);
  expect(box()).toBeNull();
});

test("a picture that can't be shown never keeps the app closed", async () => {
  decode.mockImplementation(() => Promise.reject(new Error("broken")));
  start();
  await settle();
  jest.advanceTimersByTime(400);
  expect(mockHide).toHaveBeenCalled();
  expect(box()).toBeNull();
  sessionStorage.clear();
  decode.mockImplementation(() => new Promise(() => undefined));
  start();
  jest.advanceTimersByTime(6400);
  expect(box()).toBeNull();
});

test("not on the website", () => {
  mockNative = false;
  start();
  expect(box()).toBeNull();
});
