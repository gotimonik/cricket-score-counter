import React from "react";
import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import FixtureToss, { battingFirstOf, type FixtureTossResult } from "../FixtureToss";

const mockToss = { winner: "Lions", choice: "ball" as "bat" | "ball" };
jest.mock("../../../modals/TossDialog", () => ({
  __esModule: true,
  default: ({ open, onDone }: { open: boolean; onDone: (winner: string, choice: "bat" | "ball") => void }) =>
    open ? <button onClick={() => onDone(mockToss.winner, mockToss.choice)}>land</button> : null,
}));

const tigers = { id: "t", name: "Tigers" };
const lions = { id: "l", name: "Lions" };
const seen: Array<FixtureTossResult | null> = [];
const Harness = () => {
  const [toss, setToss] = React.useState<FixtureTossResult | null>(null);
  return <FixtureToss team1={tigers} team2={lions} value={toss} onChange={(next) => { seen.push(next); setToss(next); }} />;
};
const tap = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

test("the friendly match's toss decides who bats first, and can be done again", () => {
  render(<Harness />);
  tap("Start the toss");
  tap("land");
  expect(screen.getByRole("status")).toHaveTextContent("Lions won the toss and chose to bowl.");
  expect(screen.getByText("Tigers bat first")).toBeInTheDocument();
  expect(seen.pop()).toEqual({ winnerId: "l", decision: "bowl" });
  tap("Toss again");
  expect(seen.pop()).toBeNull();
  expect(screen.getByRole("button", { name: "Start the toss" })).toBeInTheDocument();
});

test("a toss done on the ground is filled in by hand", () => {
  render(<Harness />);
  tap("Already tossed on the ground?");
  expect(screen.queryByRole("button", { name: "Bat first" })).not.toBeInTheDocument();
  tap("Lions");
  tap("Bat first");
  expect(screen.getByText("Lions bat first")).toBeInTheDocument();
  expect(battingFirstOf(tigers, lions, { winnerId: "t", decision: "bowl" })).toBe(lions);
});
