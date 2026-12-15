import React from "react";
import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import MatchCentre from "../MatchCentre";

const overs: Record<number, any[]> = {};
for (let o = 0; o < 5; o++) {
  overs[o] = Array.from({ length: 6 }, (_, b) => ({ type: "run", value: b === 0 ? 4 : 1, striker: "A", nonStriker: "B", bowler: o % 2 ? "Y" : "X" }));
}

it("shows the last 3 overs, then one previous over per tap", () => {
  render(<MatchCentre teams={["T1", "T2"]} recentEventsByTeams={{ T1: overs }} totalBalls={60} ballsPerOver={6} />);
  expect(screen.getByText(/End of over 5/)).toBeInTheDocument();
  expect(screen.getByText(/End of over 3/)).toBeInTheDocument();
  expect(screen.queryByText(/End of over 2/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Load previous over/ }));
  expect(screen.getByText(/End of over 2/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Load previous over/ }));
  expect(screen.getByText(/End of over 1 /)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Load previous over/ })).toBeNull();
});

it("shows every highlight, whatever the over", () => {
  render(<MatchCentre teams={["T1", "T2"]} recentEventsByTeams={{ T1: overs }} totalBalls={60} ballsPerOver={6} />);
  fireEvent.click(screen.getByText("Highlights"));
  expect(screen.getAllByText(/FOUR/)).toHaveLength(5);
  expect(screen.queryByRole("button", { name: /Load previous over/ })).toBeNull();
});
