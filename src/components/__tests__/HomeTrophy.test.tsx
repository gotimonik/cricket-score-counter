import "@testing-library/jest-dom";
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import HomeTrophy, { wantsStillPicture } from "../home/HomeTrophy";

const mockCalls: string[] = [];
let mockOptions: { onReady?: () => void; onGiveUp?: () => void } = {};
jest.mock("../home/TrophyScene", () => ({
  TrophyScene: class {
    constructor(_mount: HTMLElement, options: typeof mockOptions) {
      mockOptions = options;
      mockCalls.push("made");
    }
    setActive(on: boolean) { mockCalls.push(on ? "run" : "pause"); }
    celebrate() { mockCalls.push("confetti"); }
    drag() { mockCalls.push("drag"); }
    lookAt() {}
    resize() {}
    dispose() { mockCalls.push("gone"); }
  },
}));

let see: (on: boolean) => void = () => undefined;
beforeEach(() => {
  mockCalls.length = 0;
  (window as unknown as { IntersectionObserver: unknown }).IntersectionObserver = class {
    constructor(cb: (e: { isIntersecting: boolean }[]) => void) { see = (on) => cb([{ isIntersecting: on }]); }
    observe() {}
    disconnect() {}
  };
  (window as unknown as { requestIdleCallback: unknown }).requestIdleCallback = (cb: () => void) => { cb(); return 1; };
  document.documentElement.removeAttribute("data-reduced-motion");
});
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 20)); });

test("someone who wants less movement keeps the picture", async () => {
  document.documentElement.setAttribute("data-reduced-motion", "true");
  expect(wantsStillPicture()).toBe(true);
  render(<HomeTrophy />);
  await settle();
  expect(mockCalls).toEqual([]);
  expect(screen.getByRole("img")).toHaveAttribute("src", "/images/home-trophy.webp");
});

test("it starts when seen, stops out of sight, and can be tapped and turned", async () => {
  const { unmount } = render(<HomeTrophy />);
  await settle();
  expect(mockCalls).toEqual([]);
  act(() => see(true));
  await settle();
  expect(mockCalls).toEqual(["made", "run"]);
  expect(screen.queryByRole("button")).toBeNull();
  act(() => mockOptions.onReady?.());
  expect(mockCalls).toContain("confetti");
  mockCalls.length = 0;
  const button = screen.getByRole("button", { name: "Spin the trophy" });
  fireEvent.click(button);
  expect(mockCalls).toEqual(["confetti"]);
  act(() => see(false));
  expect(mockCalls).toEqual(["confetti", "pause"]);
  unmount();
  expect(mockCalls).toEqual(["confetti", "pause", "gone"]);
});

// Last: from here on this visit keeps the picture.
test("a device that can't keep up goes back to the picture for good", async () => {
  render(<HomeTrophy />);
  act(() => see(true));
  await settle();
  act(() => mockOptions.onReady?.());
  act(() => mockOptions.onGiveUp?.());
  await settle();
  expect(mockCalls).toContain("gone");
  expect(screen.queryByRole("button")).toBeNull();
  expect(wantsStillPicture()).toBe(true);
});
