import "@testing-library/jest-dom";
import "../../../i18n";
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import MatchFormatPicker from "../MatchFormatPicker";
import { MATCH_FORMATS, ballsInMatch, formatText, lengthProblem, type MatchLength } from "../../../utils/matchFormats";

let now: MatchLength;
const Form = ({ start }: { start: MatchLength }) => {
  const [value, setValue] = React.useState(start);
  now = value;
  return <MatchFormatPicker value={value} onChange={setValue} />;
};
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

test("T20, One-day and The Hundred in one tap, the rest behind More formats", () => {
  render(<Form start={{ mode: "overs", overs: 8, balls: 30 }} />);
  tap(/^T20/);
  expect(now).toEqual({ mode: "overs", overs: 20, balls: 30 });
  tap(/^One-day/);
  expect(now.overs).toBe(50);
  tap(/^The Hundred/);
  expect(now).toMatchObject({ mode: "balls", balls: 100 });
  expect(screen.getByRole("button", { name: /^The Hundred/ })).toHaveAttribute("aria-pressed", "true");
  expect(screen.queryByRole("button", { name: /^40 overs/ })).toBeNull();
  tap("More formats");
  tap(/^40 overs/);
  expect(now).toMatchObject({ mode: "overs", overs: 40 });
});

test("own length: any overs or balls, and it says what is wrong", () => {
  render(<Form start={{ mode: "overs", overs: 20, balls: 30 }} />);
  tap(/^Own length/);
  fireEvent.change(screen.getByLabelText("Overs each side"), { target: { value: "18" } });
  expect(now.overs).toBe(18);
  fireEvent.change(screen.getByLabelText("Overs each side"), { target: { value: "101" } });
  expect(screen.getByText("Overs each side must be 1 to 100.")).toBeInTheDocument();
  tap("Balls");
  fireEvent.change(screen.getByLabelText("Balls each side"), { target: { value: "72" } });
  expect(screen.getByText(/in steps of 5/)).toBeInTheDocument();
});

test("names and lengths", () => {
  expect(new Set(MATCH_FORMATS.map((f) => f.id)).size).toBe(MATCH_FORMATS.length);
  MATCH_FORMATS.forEach((f) => expect(lengthProblem({ mode: f.mode, overs: f.length, balls: f.length })).toBe(""));
  expect(formatText({ oversPerMatch: 20 })).toBe("T20");
  expect(formatText({ oversPerMatch: 18 })).toBe("18 overs");
  // An older server sends no balls: then it is a match by overs.
  expect(formatText({ oversPerMatch: 20, matchLengthMode: "balls", ballsPerMatch: 0 })).toBe("T20");
  const hundred = { oversPerMatch: 20, matchLengthMode: "balls" as const, ballsPerMatch: 100 };
  expect(formatText(hundred)).toBe("The Hundred");
  expect(ballsInMatch(hundred)).toBe(100);
  expect(ballsInMatch({ oversPerMatch: 20 })).toBe(120);
});

test("Test matches are shown where they are offered, but can't be chosen yet", () => {
  const start: MatchLength = { mode: "overs", overs: 20, balls: 30 };
  const { unmount } = render(<Form start={start} />);
  expect(screen.queryByRole("button", { name: /^Test match/ })).toBeNull();
  unmount();
  const onChange = jest.fn();
  render(<MatchFormatPicker allowTest value={start} onChange={onChange} />);
  const tile = screen.getByRole("button", { name: /^Test match.*Coming soon/ });
  expect(tile).toBeDisabled();
  fireEvent.click(tile);
  expect(onChange).not.toHaveBeenCalled();
});

test("a tournament that is a Test already can still change its days", () => {
  const Tournament = () => {
    const [value, setValue] = React.useState<MatchLength>({ mode: "overs", overs: 20, balls: 30, testDays: 5 });
    now = value;
    return <MatchFormatPicker allowTest value={value} onChange={setValue} />;
  };
  render(<Tournament />);
  expect(now.testDays).toBe(5);
  expect(screen.getByText(/A lead of 200 runs or more allows the follow-on/)).toBeInTheDocument();
  tap("2");
  expect(now.testDays).toBe(2);
  expect(screen.getByText(/A lead of 100 runs/)).toBeInTheDocument();
  expect(lengthProblem(now)).toBe("");
  expect(formatText({ oversPerMatch: 90, matchType: "test", testDays: 2 })).toBe("Test match");
  tap(/^T20/);
  expect(now).toMatchObject({ mode: "overs", overs: 20, testDays: undefined });
});
