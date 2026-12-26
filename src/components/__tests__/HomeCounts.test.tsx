import "@testing-library/jest-dom";
import React from "react";
import { act, render, screen } from "@testing-library/react";
import HomeCounts from "../home/HomeCounts";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (text: string, values: Record<string, unknown> = {}) => text.replace(/{{(\w+)}}/g, (_, key) => String(values[key])) }),
}));

test("shows the real numbers, and leaves out a zero", () => {
  render(<HomeCounts loading={false} totals={{ players: 12345, registeredPlayers: 345, teams: 1, tournaments: 0, matches: 678 }} />);
  expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([`${(12345).toLocaleString()}Players345 registered + ${(12000).toLocaleString()} not registered`, "1Team", "678Matches"]);
});

test("an older server without the numbers: nothing is shown", () => {
  const { container } = render(<HomeCounts loading={false} />);
  expect(container).toBeEmptyDOMElement();
});

test("counts up once the numbers are on the screen", () => {
  let see: (entries: unknown[]) => void = () => undefined;
  let frame: FrameRequestCallback | null = null;
  (window as any).IntersectionObserver = class {
    constructor(callback: typeof see) { see = callback; }
    observe() {}
    disconnect() {}
  };
  jest.spyOn(window, "requestAnimationFrame").mockImplementation((next) => { frame = next; return 1; });
  render(<HomeCounts loading={false} totals={{ players: 0, registeredPlayers: 0, teams: 0, tournaments: 0, matches: 3853 }} />);
  const text = () => screen.getByRole("listitem").textContent;
  expect(text()).toBe("0Matches");
  act(() => see([{ isIntersecting: true }]));
  act(() => frame?.(1000));
  act(() => frame?.(1300));
  const half = Number(text()?.replace(/\D/g, ""));
  expect(half).toBeGreaterThan(0);
  expect(half).toBeLessThan(3853);
  act(() => frame?.(9000));
  expect(text()).toBe(`${(3853).toLocaleString()}Matches`);
  delete (window as any).IntersectionObserver;
  jest.restoreAllMocks();
});
