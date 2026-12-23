import React from "react";
import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import CameraPage from "../CameraPage";
import { canGoLiveFromPhone } from "../../utils/liveStream";

jest.mock(
  "react-router-dom",
  () => ({
    useNavigate: () => jest.fn(),
    useParams: () => ({ gameId: "TABC234" }),
    useLocation: () => ({ search: "?key=a%2Bb" }),
  }),
  { virtual: true },
);
jest.mock("../../utils/liveStream", () => ({ canGoLiveFromPhone: jest.fn(), openGoLive: jest.fn() }));

const realAgent = navigator.userAgent;
const browser = (userAgent: string, maxTouchPoints = 0) => {
  Object.defineProperty(navigator, "userAgent", { value: userAgent, configurable: true });
  Object.defineProperty(navigator, "maxTouchPoints", { value: maxTouchPoints, configurable: true });
};

beforeEach(() => {
  (canGoLiveFromPhone as jest.Mock).mockReturnValue(false);
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ valid: true }) }) as unknown as typeof fetch;
});
afterEach(() => browser(realAgent));

test("an iPhone browser gets a link that opens the app, and the App Store", async () => {
  browser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1");
  render(<CameraPage />);
  // Without www: a link to the site you're already on never opens the app.
  expect(await screen.findByRole("link", { name: "Open in the app" })).toHaveAttribute(
    "href",
    "https://cricket-score-counter.com/camera/TABC234?key=a%2Bb",
  );
  expect(screen.getByRole("link", { name: "Get or update the app" })).toHaveAttribute("href", expect.stringContaining("apps.apple.com"));
});

test("an iPad says it's a Mac, but has a touch screen", async () => {
  browser("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15", 5);
  render(<CameraPage />);
  expect(await screen.findByRole("link", { name: "Open in the app" })).toBeInTheDocument();
});

test("an Android browser still hands over to the Android app", async () => {
  browser("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36", 5);
  render(<CameraPage />);
  expect((await screen.findByRole("link", { name: "Open in the app" })).getAttribute("href")).toMatch(/^intent:\/\/.*\/camera\/TABC234\?key=a%2Bb#Intent;/);
});

test("a computer is told to use a phone", async () => {
  browser("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15");
  render(<CameraPage />);
  expect(await screen.findByText(/Filming needs an iPhone or Android phone/)).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Open in the app" })).toBeNull();
});

test("an app with the camera screen shows Open camera", async () => {
  (canGoLiveFromPhone as jest.Mock).mockReturnValue(true);
  render(<CameraPage />);
  expect(await screen.findByRole("button", { name: "Open camera" })).toBeInTheDocument();
});
