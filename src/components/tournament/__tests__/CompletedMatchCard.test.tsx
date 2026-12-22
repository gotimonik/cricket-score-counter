import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import CompletedMatchCard, { shortDate } from "../CompletedMatchCard";

const teams = [
  { name: "Monik XII", score: "40/1 (3.0)", won: true },
  { name: "Milan XII", score: "24/0 (2.0)", won: false },
];
const award = { name: "Milanbhai", teamId: "2", teamName: "Milan XII", playerId: "", summary: "16 (6) · 1/5", auto: true };

test("shows the scores, result, rain note and best player", () => {
  const onPickAward = jest.fn();
  const onScorecard = jest.fn();
  render(
    <CompletedMatchCard teams={teams} resultText="Monik XII won by 8 runs (DLS method)" note="Par score 32 after 2 overs (DLS method)" date="2026-12-22T10:00:00Z" stage="Final" award={award} onPickAward={onPickAward} onScorecard={onScorecard} />,
  );
  expect(screen.getByText("40/1")).toBeInTheDocument();
  expect(screen.getByText("(2.0)")).toBeInTheDocument();
  expect(screen.getByText("Par score 32 after 2 overs (DLS method)")).toBeInTheDocument();
  expect(screen.getByText("Milan XII · 16 (6) · 1/5")).toBeInTheDocument();
  expect(screen.getByText("Man of the Match · picked by the app")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Change" }));
  fireEvent.click(screen.getByRole("button", { name: "Scorecard" }));
  expect([onPickAward.mock.calls.length, onScorecard.mock.calls.length]).toEqual([1, 1]);
  expect(screen.queryByRole("button", { name: "Share" })).not.toBeInTheDocument();
});

test("a match without scores, date or award stays simple", () => {
  render(<CompletedMatchCard teams={teams.map((t) => ({ ...t, score: "", won: false }))} resultText="No result" />);
  expect(screen.getByText("No result")).toBeInTheDocument();
  expect(screen.queryByText(/Man of the Match/)).not.toBeInTheDocument();
  expect([shortDate("2026-12-22T10:00:00Z"), shortDate(""), shortDate("x")]).toEqual(["22 Dec 2026", "", ""]);
});
