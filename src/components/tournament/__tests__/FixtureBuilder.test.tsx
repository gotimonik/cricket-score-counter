import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import FixtureBuilder from "../FixtureBuilder";
import { dropIndex, moveItem } from "../../../hooks/useDragSort";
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

test("a match is moved with the arrow keys on its handle, and stays put while saving", async () => {
  let done: (value: unknown) => void = () => undefined;
  update.mockReturnValue(new Promise((resolve) => (done = resolve)));
  show();
  fireEvent.keyDown(screen.getByRole("button", { name: /^Move match 1: Tigers vs Lions/ }), { key: "ArrowDown" });
  expect(update.mock.calls[0][1].map((f: { id: string }) => f.id)).toEqual(["f1", "f0"]);
  expect(screen.getByRole("button", { name: /^Move match 2: Tigers vs Lions/ })).toBeDisabled();
  done(tournament);
  await waitFor(() => expect(screen.getByRole("button", { name: /^Move match 1/ })).toBeEnabled());
});

test("where a dragged match lands", () => {
  const tops = [0, 100, 200, 300];
  const heights = [90, 90, 90, 90];
  expect([dropIndex(tops, heights, 0, 40), dropIndex(tops, heights, 0, 100), dropIndex(tops, heights, 0, 300)]).toEqual([0, 1, 3]);
  expect([dropIndex(tops, heights, 3, -40), dropIndex(tops, heights, 3, -200), dropIndex(tops, heights, 2, -200)]).toEqual([3, 1, 0]);
  expect(moveItem(["a", "b", "c", "d"], 0, 2)).toEqual(["b", "c", "a", "d"]);
  expect(moveItem(["a", "b", "c", "d"], 3, 0)).toEqual(["d", "a", "b", "c"]);
});

test("a match's teams are switched, keeping its place, unless it was played", async () => {
  show();
  fireEvent.click(screen.getByRole("button", { name: "Change match 1: Tigers vs Lions" }));
  expect(screen.queryByRole("menuitem", { name: /^Switch teams/ })).toBeNull();
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  fireEvent.click(screen.getByRole("button", { name: "Change match 2: Lions vs Bears" }));
  fireEvent.click(screen.getByRole("menuitem", { name: /^Switch teams\s*Bears vs Lions$/ }));
  await waitFor(() => expect(update.mock.calls[0][1]).toEqual([
    { id: "f0", team1Id: "t0", team2Id: "t1" },
    { id: "f1", team1Id: "t2", team2Id: "t1" },
  ]));
});

test("switching while adding a match", async () => {
  show();
  fireEvent.click(screen.getByRole("button", { name: "Add match" }));
  const dialog = within(screen.getByRole("dialog"));
  fireEvent.mouseDown(dialog.getByLabelText("First team"));
  fireEvent.click(await screen.findByRole("option", { name: "Bears" }));
  fireEvent.mouseDown(dialog.getByLabelText("Second team"));
  fireEvent.click(await screen.findByRole("option", { name: "Tigers" }));
  fireEvent.click(dialog.getByRole("button", { name: "Switch teams" }));
  fireEvent.click(dialog.getByRole("button", { name: "Add match" }));
  await waitFor(() => expect(update.mock.calls[0][1][2]).toEqual({ team1Id: "t0", team2Id: "t2" }));
});
