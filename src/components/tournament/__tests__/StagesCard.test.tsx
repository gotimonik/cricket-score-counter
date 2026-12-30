import React from "react";
import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import TournamentService from "../../../services/TournamentService";
import type { TournamentRecord, TournamentTeam } from "../../../types/tournament";
import StagesCard from "../StagesCard";
import KnockoutBracket from "../KnockoutBracket";
import { buildPlayoffPlan } from "../../../utils/playoffs";

const teams = "abcdefgh".split("").map((id) => ({ id, name: `Team ${id.toUpperCase()}`, players: [] })) as unknown as TournamentTeam[];
const tournament = { id: "t", groups: [], knockoutTeams: null, matches: [] } as unknown as TournamentRecord;

test("makes two groups with quarter-finals and saves them", async () => {
  const save = jest.spyOn(TournamentService, "updateStages").mockResolvedValue(tournament);
  const onSaved = jest.fn();
  render(<StagesCard tournament={tournament} teams={teams} onSaved={onSaved} onMessage={jest.fn()} />);
  expect(screen.getByText(/The top 4 go to the semi-finals/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Change" }));
  fireEvent.click(screen.getByRole("button", { name: /In groups/ }));
  fireEvent.click(screen.getByRole("button", { name: /Quarter-finals/ }));
  expect(screen.getByText("The top 4 of each group go to the quarter-finals.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(save).toHaveBeenCalledWith("t", {
    groups: [
      { name: "Group A", teamIds: ["a", "d", "e", "h"] },
      { name: "Group B", teamIds: ["b", "c", "f", "g"] },
    ],
    knockoutTeams: 8,
  });
});

test("two groups can't have the same name", () => {
  render(<StagesCard tournament={tournament} teams={teams} onSaved={jest.fn()} onMessage={jest.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Change" }));
  fireEvent.click(screen.getByRole("button", { name: /In groups/ }));
  fireEvent.change(screen.getByLabelText("Name of group 2"), { target: { value: "group a" } });
  expect(screen.getByRole("status")).toHaveTextContent("Two groups have the same name.");
  expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
});

test("can't change once the knockouts have started", () => {
  const started = { ...tournament, matches: [{ id: "m", stage: "semi_final", playoffSlot: "SF1", status: "in_progress" }] } as unknown as TournamentRecord;
  render(<StagesCard tournament={started} teams={teams} onSaved={jest.fn()} onMessage={jest.fn()} />);
  expect(screen.queryByRole("button", { name: "Change" })).not.toBeInTheDocument();
  expect(screen.getByText(/knockouts have started/)).toBeInTheDocument();
});

test("the bracket shows every round", () => {
  render(<KnockoutBracket plan={buildPlayoffPlan(teams, [], [], { knockoutTeams: 8 })} />);
  expect(screen.getAllByRole("region").map((r) => r.getAttribute("aria-label"))).toEqual(["Quarter-finals", "Semi-finals", "Final"]);
  expect(screen.getByText("8th")).toBeInTheDocument();
  expect(screen.getByText("Winner QF4")).toBeInTheDocument();
});

test("one semi-final can be chosen, and the bracket says it is one", async () => {
  const save = jest.spyOn(TournamentService, "updateStages").mockResolvedValue(tournament);
  const { unmount } = render(<StagesCard tournament={tournament} teams={teams} onSaved={jest.fn()} onMessage={jest.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Change" }));
  fireEvent.click(screen.getByRole("button", { name: /One semi-final/ }));
  expect(screen.getByText(/The 1st goes straight to the final\. The 2nd and 3rd play/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(save).toHaveBeenCalledWith("t", { groups: [], knockoutTeams: 3 }));
  unmount();
  render(<KnockoutBracket plan={buildPlayoffPlan(teams, [], [], { knockoutTeams: 3 })} />);
  expect(screen.getAllByRole("region").map((r) => r.getAttribute("aria-label"))).toEqual(["Semi-final", "Final"]);
});
