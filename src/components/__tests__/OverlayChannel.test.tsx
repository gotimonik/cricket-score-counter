import "@testing-library/jest-dom";
import React from "react";
import { act, render, screen } from "@testing-library/react";
import OverlayChannel from "../OverlayChannel";

// eslint-disable-next-line no-var
var mockSearch = "?key=user.sig";
jest.mock("react-router-dom", () => ({ useLocation: () => ({ search: mockSearch }) }), { virtual: true });
jest.mock("../StreamOverlay", () => ({
  __esModule: true,
  default: ({ match }: { match: { code: string; key: string } }) => <div>{`match ${match.code} ${match.key}`}</div>,
}));

let answer: { valid: boolean; code: string; key: string } | null;
beforeEach(() => {
  jest.useFakeTimers();
  mockSearch = "?key=user.sig";
  answer = { valid: true, code: "", key: "" };
  global.fetch = jest.fn(async () => {
    if (!answer) throw new Error("offline");
    return { ok: true, json: async () => answer };
  }) as unknown as typeof fetch;
});
afterEach(() => jest.useRealTimers());
const wait = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
    for (let i = 0; i < 6; i += 1) await Promise.resolve();
  });

test("waits for a match, shows it, and moves on to the next one", async () => {
  const { container } = render(<OverlayChannel />);
  await wait(0);
  expect(screen.getByText(/Your stream link works/)).toBeInTheDocument();
  // The hint must not stay on somebody's stream.
  await wait(21_000);
  expect(container).toBeEmptyDOMElement();
  answer = { valid: true, code: "AAAA11", key: "k1" };
  await wait(10_000);
  expect(screen.getByText("match AAAA11 k1")).toBeInTheDocument();
  // Between matches, and offline, the last one stays up.
  answer = { valid: true, code: "", key: "" };
  await wait(10_000);
  answer = null;
  await wait(10_000);
  expect(screen.getByText("match AAAA11 k1")).toBeInTheDocument();
  answer = { valid: true, code: "BBBB22", key: "k2" };
  await wait(10_000);
  expect(screen.getByText("match BBBB22 k2")).toBeInTheDocument();
});

test("says so when the link isn't valid", async () => {
  answer = { valid: false, code: "", key: "" };
  render(<OverlayChannel />);
  await wait(0);
  await wait(30_000);
  expect(screen.getByText(/link isn't valid/)).toBeInTheDocument();
});
