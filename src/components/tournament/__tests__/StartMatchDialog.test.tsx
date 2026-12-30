import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import StartMatchDialog from "../StartMatchDialog";
import type { TournamentTeam } from "../../../types/tournament";
import { initialLineup } from "../../../utils/playingTeam";
import type { FixtureTossResult } from "../FixtureToss";

const team = (id: string, name: string, size: number, defaultLineup: string[] = []) =>
  ({ id, name, defaultLineup, players: Array.from({ length: size }, (_, i) => ({ id: `${id}${i + 1}`, name: `${name} ${i + 1}` })) }) as unknown as TournamentTeam;

const Harness: React.FC<{ team1: TournamentTeam; team2: TournamentTeam; usesPlayers?: boolean; onStart?: () => void }> = ({ team1, team2, usesPlayers = true, onStart = jest.fn() }) => {
  const [lineups, setLineups] = React.useState<Record<string, string[]>>({ [team1.id]: initialLineup(team1), [team2.id]: initialLineup(team2) });
  const [toss, setToss] = React.useState<FixtureTossResult | null>(null);
  return (
    <StartMatchDialog fixture={{ key: "m", team1, team2 }} usesPlayers={usesPlayers} lineups={lineups} onLineup={(id, ids) => setLineups((all) => ({ ...all, [id]: ids }))} keep={{}} toss={toss} onToss={setToss} warning={null} addPlayersHint="Ask the organizer to add them." starting={false} onStart={onStart} onClose={jest.fn()} />
  );
};
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const tossByHand = (winner: string) => {
  fireEvent.click(button("Already tossed on the ground?"));
  fireEvent.click(button(winner));
  fireEvent.click(button("Bat first"));
};

test("first team, second team, toss, start", () => {
  const onStart = jest.fn();
  render(<Harness team1={team("a", "Lions", 15)} team2={team("b", "Tigers", 15)} onStart={onStart} />);
  expect(button("Next team")).toBeDisabled();
  ["Lions 1", "Lions 2"].forEach((name) => fireEvent.click(screen.getByRole("checkbox", { name })));
  fireEvent.click(button("Next team"));
  fireEvent.click(button("All"));
  fireEvent.click(button("Next: toss"));
  expect(screen.getByText(/different numbers of players \(2 v 15\)/)).toBeInTheDocument();
  expect(button("Start match")).toBeDisabled();
  tossByHand("Tigers");
  fireEvent.click(button("Start match"));
  expect(onStart).toHaveBeenCalledTimes(1);
});

test("teams that are picked already go straight to the toss; a team left out is asked for", () => {
  const { unmount } = render(<Harness team1={team("a", "Lions", 11)} team2={team("b", "Tigers", 15, ["b1", "b2"])} />);
  expect(button("Already tossed on the ground?")).toBeInTheDocument();
  unmount();
  render(<Harness team1={team("a", "Lions", 11)} team2={team("b", "Tigers", 15)} />);
  expect(screen.getByRole("checkbox", { name: "Tigers 1" })).toBeInTheDocument();
  fireEvent.click(button(/^Toss/));
  expect(screen.queryByRole("button", { name: "Start match" })).not.toBeInTheDocument();
  fireEvent.click(button("Pick Tigers"));
  expect(screen.getByRole("checkbox", { name: "Tigers 1" })).toBeInTheDocument();
});

test("a team without players says so; scored by team only there is just the toss", () => {
  const { unmount } = render(<Harness team1={team("a", "Lions", 1)} team2={team("b", "Tigers", 11)} />);
  expect(screen.getByText("Lions needs at least 2 players")).toBeInTheDocument();
  expect(screen.getByText("Ask the organizer to add them.")).toBeInTheDocument();
  unmount();
  render(<Harness team1={team("a", "Lions", 0)} team2={team("b", "Tigers", 0)} usesPlayers={false} />);
  expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  tossByHand("Lions");
  expect(button("Start match")).toBeEnabled();
});
