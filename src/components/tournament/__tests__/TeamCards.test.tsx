import React from "react";
import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
  it("shows a team in short and opens the rest", () => {
    const onOpen = jest.fn();
    render(<TeamCard team={team} showPlayers onOpen={onOpen} />);
    expect(screen.getByText("Captain: Milanbhai")).toBeInTheDocument();
    expect(screen.getByText("2 players · 3 played · 2 won · 4 points")).toBeInTheDocument();
    expect(screen.queryByText("Ravi")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Milan XII" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("shows four faces, those with a photo first, and counts the rest", () => {
    const players = ["Asha", "Bina", "Chetan", "Dev", "Esha", "Farhan", "Gita"].map((name, i) => ({ id: String(i), name, avatarUrl: name === "Gita" ? "/api/v1/players/g/avatar?v=1" : "" }));
    render(<TeamCard team={{ ...team, players }} showPlayers onOpen={jest.fn()} />);
    expect(screen.getByText("+3")).toBeInTheDocument();
    expect(screen.getAllByTitle(/^(Asha|Bina|Chetan|Dev|Esha|Farhan|Gita)$/).map((face) => face.title)).toEqual(["Gita", "Asha", "Bina", "Chetan"]);
  });

  it("edits and deletes only for the organizer, without opening the team", () => {
    const onOpen = jest.fn();
    const onDelete = jest.fn();
    const onEdit = jest.fn();
    const { rerender } = render(<TeamCard team={{ ...team, players: [] }} showPlayers onOpen={onOpen} onEdit={onEdit} onDelete={onDelete} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete Milan XII" }));
    fireEvent.click(screen.getByRole("button", { name: "Edit Milan XII" }));
    fireEvent.click(screen.getByRole("button", { name: "Add players" }));
    expect([onDelete, onEdit, onOpen].map((f) => f.mock.calls.length)).toEqual([1, 2, 0]);
    rerender(<TeamCard team={team} showPlayers={false} onOpen={onOpen} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.queryByText(/players/)).not.toBeInTheDocument();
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

it("a team's logo opens in full and closes again; without a logo there is nothing to open", async () => {
  const { rerender } = render(<TeamCard team={{ ...team, logoUrl: "https://x.example/logo.png" }} showPlayers onOpen={jest.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "View picture of Milan XII" }));
  expect(screen.getByRole("img", { name: "Milan XII" })).toHaveAttribute("src", "https://x.example/logo.png");
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  await waitFor(() => expect(screen.queryByRole("img", { name: "Milan XII" })).not.toBeInTheDocument());
  rerender(<TeamCard team={team} showPlayers onOpen={jest.fn()} />);
  expect(screen.queryByRole("button", { name: /View picture/ })).not.toBeInTheDocument();
});
