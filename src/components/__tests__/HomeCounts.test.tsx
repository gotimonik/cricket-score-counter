import "@testing-library/jest-dom";
import React from "react";
import { render, screen } from "@testing-library/react";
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
