import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import FixtureBuilder from "../FixtureBuilder";
import { TournamentService } from "../../../services/TournamentService";
import type { TournamentRecord, TournamentTeam } from "../../../types/tournament";

jest.mock("../../../services/TournamentService", () => ({ TournamentService: { updateFixtures: jest.fn() } }));

const teams = ["Tigers", "Lions", "Bears"].map((name, i) => ({ id: `t${i}`, name, players: [] })) as unknown as TournamentTeam[];
const tournament = {
  id: "x",
  format: "league",
  scheduleMode: "custom",
  fixtures: [{ id: "f0", team1Id: "t0", team2Id: "t1" }, { id: "f1", team1Id: "t1", team2Id: "t2" }],
  matches: [{ id: "m0", fixtureId: "f0", team1Id: "t0", team2Id: "t1", status: "completed", createdAt: "2027-01-01T00:00:00.000Z" }],
} as unknown as TournamentRecord;
const update = TournamentService.updateFixtures as jest.Mock;
const show = () => render(<FixtureBuilder tournament={tournament} teams={teams} onSaved={jest.fn()} onMessage={jest.fn()} />);

beforeEach(() => {
  update.mockReset();
  update.mockResolvedValue(tournament);
});

test("a played match can be moved but not removed", async () => {
  show();
  fireEvent.click(screen.getByRole("button", { name: "Change match 1: Tigers vs Lions" }));
  expect(screen.getByRole("menuitem", { name: "Move up" })).toHaveAttribute("aria-disabled", "true");
  expect(screen.getByRole("menuitem", { name: "Started or played: can't be removed" })).toHaveAttribute("aria-disabled", "true");
  fireEvent.click(screen.getByRole("menuitem", { name: "Move down" }));
  await waitFor(() => expect(update.mock.calls[0][1].map((f: { id: string }) => f.id)).toEqual(["f1", "f0"]));
});

test("an unplayed match can be removed", async () => {
  show();
  fireEvent.click(screen.getByRole("button", { name: "Change match 2: Lions vs Bears" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Remove match" }));
  await waitFor(() => expect(update.mock.calls[0][1].map((f: { id: string }) => f.id)).toEqual(["f0"]));
});

test("adding a match asks for two different teams", async () => {
  show();
  fireEvent.click(screen.getByRole("button", { name: "Add match" }));
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByRole("button", { name: "Add match" })).toBeDisabled();
  fireEvent.mouseDown(dialog.getByLabelText("First team"));
  fireEvent.click(await screen.findByRole("option", { name: "Bears" }));
  fireEvent.mouseDown(dialog.getByLabelText("Second team"));
  expect(screen.queryByRole("option", { name: "Bears" })).toBeNull();
  fireEvent.click(await screen.findByRole("option", { name: "Tigers" }));
  fireEvent.click(dialog.getByRole("button", { name: "Add match" }));
  await waitFor(() => expect(update.mock.calls[0][1]).toHaveLength(3));
  expect(update.mock.calls[0][1][2]).toMatchObject({ team1Id: "t2", team2Id: "t0" });
});
