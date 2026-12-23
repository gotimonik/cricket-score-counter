import React from "react";
import "@testing-library/jest-dom";
import { fireEvent, render, screen, within } from "@testing-library/react";
import QualificationCard, { type QualificationRow } from "../QualificationCard";

const row = (teamId: string, teamName: string, points: number, runsFor = 300): QualificationRow => ({
  teamId, teamName, points, won: points / 2, runsFor, ballsFaced: 180, runsAgainst: 300, ballsBowled: 180,
});
const rows = [row("a", "Tigers", 6), row("b", "Lions", 4), row("c", "Eagles", 2, 280), row("d", "Hawks", 0)];
const left = [{ team1Id: "c", team2Id: "d" }];

test("shows every team's chance, what one team needs, and the win it needs on net run rate", () => {
  render(<QualificationCard rows={rows} left={left} size={2} groups={[]} matchBalls={10 * 6} />);
  expect(screen.queryByText("Tigers")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Work it out" }));
  expect(within(screen.getByRole("list", { name: "Teams" })).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
    "Tigers6 ptsThrough", "Lions4 ptsStill possible", "Eagles2 ptsStill possible", "Hawks0 ptsOut",
  ]);
  fireEvent.mouseDown(screen.getByRole("combobox", { name: /What does this team need/ }));
  fireEvent.click(screen.getByRole("option", { name: "Eagles" }));
  expect(screen.getByText("Win the last match")).toBeInTheDocument();
  expect(screen.getByText("Lose the last match")).toBeInTheDocument();
  expect(screen.getByText(/level on points and wins. Then net run rate decides/)).toBeInTheDocument();

  // Starts with the team just above.
  expect(screen.getByRole("combobox", { name: /Team to pass/ })).toHaveTextContent("Lions");
  fireEvent.change(screen.getByLabelText("First innings runs"), { target: { value: "100" } });
  // (280 + 100) v (300 + x) in 40 overs each: better than Lions' 0.000 needs x of 79 or fewer.
  expect(screen.getByRole("status")).toHaveTextContent("Keep Hawks to 79 or fewer: a win by 21 runs or more.");
});

test("nothing to show without knockouts or without matches left", () => {
  const { container, rerender } = render(<QualificationCard rows={rows} left={left} size={0} groups={[]} matchBalls={10 * 6} />);
  expect(container).toBeEmptyDOMElement();
  rerender(<QualificationCard rows={rows} left={[]} size={2} groups={[]} matchBalls={10 * 6} />);
  expect(container).toBeEmptyDOMElement();
});
