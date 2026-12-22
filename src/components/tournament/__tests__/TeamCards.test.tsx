import React from "react";
import "@testing-library/jest-dom";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { TournamentTeam } from "../../../types/tournament";
import TeamCard from "../TeamCard";
import TeamPlayerStats from "../TeamPlayerStats";

const team = {
  id: "t1",
  name: "Milan XII",
  captainName: "Milanbhai",
  players: [
    { id: "1", name: "Milanbhai", username: "milan07", role: "Captain" },
    { id: "2", name: "Ravi", role: "Bowler" },
  ],
  statistics: { matchesPlayed: 3, wins: 2, losses: 1, points: 4, netRunRate: -0.456 },
} as unknown as TournamentTeam;

describe("TeamCard", () => {
  it("names the captain once and shows the record", () => {
    render(<TeamCard team={team} showPlayers onDelete={() => undefined} />);
    expect(screen.getAllByText("Milanbhai")).toHaveLength(1);
    expect(screen.getByText(/@milan07/)).toBeInTheDocument();
    expect(screen.getByText("Ravi")).toBeInTheDocument();
    expect(screen.getByTitle("Net run rate")).toHaveTextContent("-0.46");
    expect(screen.getByTitle("Points")).toHaveTextContent("4");
  });

  it("deletes only for the organizer", () => {
    const onDelete = jest.fn();
    const { rerender } = render(<TeamCard team={team} showPlayers onDelete={onDelete} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete Milan XII" }));
    expect(onDelete).toHaveBeenCalledTimes(1);
    rerender(<TeamCard team={team} showPlayers={false} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByText("Ravi")).not.toBeInTheDocument();
  });
});

it("puts each player's numbers under the right heading", () => {
  render(
    <TeamPlayerStats
      teamName="Milan XII"
      defaultOpen
      players={[{ id: "1", name: "Ravi", username: "ravi", matchesPlayed: 3, runs: 87, fours: 9, sixes: 4, wickets: 2 }]}
    />,
  );
  const table = screen.getByRole("table", { name: "Milan XII player stats" });
  expect(within(table).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["Player", "M", "Runs", "4s", "6s", "Wkts"]);
  expect(within(table).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["3", "87", "9", "4", "2"]);
});
