import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import PlayingTeamPicker from "../tournament/PlayingTeamPicker";
import type { TournamentTeam } from "../../types/tournament";
import { canKeepLineup, initialLineup, pickedNames, playingNames } from "../../utils/playingTeam";

const squad = (size: number, defaultLineup: string[] = []) =>
  ({
    id: "t1",
    name: "Milan XII",
    defaultLineup,
    players: Array.from({ length: size }, (_, i) => ({ id: `p${i + 1}`, name: `Player ${i + 1}`, role: i === 0 ? "Captain" : "" })),
  }) as unknown as TournamentTeam;
const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);

const Harness: React.FC<{ team: TournamentTeam; onLineup?: (ids: string[]) => void }> = ({ team, onLineup }) => {
  const [selected, setSelected] = React.useState(initialLineup(team));
  const [keep, setKeep] = React.useState(!team.defaultLineup?.length);
  React.useEffect(() => onLineup?.(selected), [selected, onLineup]);
  return <PlayingTeamPicker team={team} selected={selected} onChange={setSelected} keep={keep} onKeepChange={setKeep} />;
};

test("a big squad must be picked; any number works; offered as the default", () => {
  const onLineup = jest.fn();
  render(<Harness team={squad(18)} onLineup={onLineup} />);
  expect(screen.getByText("Pick who is playing (18 in the squad)")).toBeInTheDocument();
  for (let i = 1; i <= 12; i += 1) fireEvent.click(screen.getByRole("checkbox", { name: new RegExp(`^Player ${i}( ?Captain)?$`) }));
  expect(screen.getByText("12 of 18 playing")).toBeInTheDocument();
  expect(onLineup).toHaveBeenLastCalledWith(ids(12));
  expect(screen.getByRole("checkbox", { name: "Use this team for every match in this tournament" })).toBeChecked();
});

test("a saved default is picked already; changing it doesn't replace it unless asked", () => {
  render(<Harness team={squad(18, ids(11))} />);
  expect(screen.getByText("11 of 18 playing · default team")).toBeInTheDocument();
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Change/ }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Player 11" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Player 15" }));
  expect(screen.getByText("11 of 18 playing")).toBeInTheDocument();
  expect(screen.getByRole("checkbox", { name: "Make this the new default team for this tournament" })).not.toBeChecked();
});

test("stays closed when the parent fills in the picked team after mounting", () => {
  const team = squad(8);
  const props = { team, onChange: jest.fn(), keep: false, onKeepChange: jest.fn() };
  const { rerender } = render(<PlayingTeamPicker {...props} selected={[]} />);
  rerender(<PlayingTeamPicker {...props} selected={ids(8)} />);
  expect(screen.getByText("8 of 8 playing")).toBeInTheDocument();
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
});

test("lineup rules", () => {
  expect(initialLineup(squad(11))).toHaveLength(11);
  expect(initialLineup(squad(12))).toEqual([]);
  // Players who left the squad drop out of the default.
  expect(initialLineup(squad(15, ["p1", "p2", "gone"]))).toEqual(["p1", "p2"]);
  expect(canKeepLineup(squad(11), ids(11))).toBe(false);
  expect(canKeepLineup(squad(15), ids(1))).toBe(false);
  expect(pickedNames(squad(5), ["p3", "p1"])).toEqual(["Player 1", "Player 3"]);
  expect(playingNames(squad(15), ["A", "B"])).toEqual(["A", "B"]);
  expect(playingNames(squad(3), [])).toHaveLength(3);
});
