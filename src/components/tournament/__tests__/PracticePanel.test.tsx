import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import PracticePanel from "../PracticePanel";
import type { TournamentMatch, TournamentTeam } from "../../../types/tournament";

const teams = ["Tigers", "Lions", "Bears"].map((name, i) => ({ id: `t${i}`, name, players: [] })) as unknown as TournamentTeam[];
const match = (extra: Partial<TournamentMatch>) => ({ id: "p1", team1Id: "t0", team2Id: "t1", team1Name: "Tigers", team2Name: "Lions", status: "in_progress", practice: true, overs: 5, liveCode: "TABC234", ...extra }) as TournamentMatch;
const show = (props: Partial<React.ComponentProps<typeof PracticePanel>> = {}) => {
  const all = { teams, matches: [], overs: 12, busy: false, onStart: jest.fn(), onResume: jest.fn(), onShare: jest.fn(), scoreOf: () => "40/2 (5.0)", onScorecard: jest.fn(), onDelete: jest.fn().mockResolvedValue(undefined), ...props };
  render(<PracticePanel {...all} />);
  return all;
};

test("two different teams and fewer overs", async () => {
  const { onStart } = show();
  fireEvent.click(screen.getByRole("button", { name: "New practice match" }));
  const dialog = within(screen.getByRole("dialog"));
  const go = dialog.getByRole("button", { name: "Continue" });
  expect(go).toBeDisabled();
  fireEvent.mouseDown(dialog.getByLabelText("First team"));
  fireEvent.click(await screen.findByRole("option", { name: "Bears" }));
  fireEvent.mouseDown(dialog.getByLabelText("Second team"));
  expect(screen.queryByRole("option", { name: "Bears" })).toBeNull();
  fireEvent.click(await screen.findByRole("option", { name: "Tigers" }));
  expect(dialog.getByLabelText("Overs")).toHaveValue("12");
  fireEvent.change(dialog.getByLabelText("Overs"), { target: { value: "0" } });
  expect(go).toBeDisabled();
  fireEvent.change(dialog.getByLabelText("Overs"), { target: { value: "4" } });
  fireEvent.click(go);
  expect(onStart).toHaveBeenCalledWith(teams[2], teams[0], 4);
});

test("resume, scorecard, and delete after asking", async () => {
  const done = match({ id: "p2", status: "completed", winnerTeamName: "Lions", resultText: "Lions won by 5 runs" });
  const { onResume, onDelete } = show({ matches: [match({}), done] });
  fireEvent.click(screen.getByRole("button", { name: "Resume" }));
  expect(onResume).toHaveBeenCalledWith(expect.objectContaining({ id: "p1" }));
  expect(screen.getByText("Lions won by 5 runs")).toBeInTheDocument();
  fireEvent.click(screen.getAllByRole("button", { name: "Delete practice match Tigers vs Lions" })[1]);
  expect(onDelete).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
  await waitFor(() => expect(onDelete).toHaveBeenCalledWith(done));
});

test("scorers can't delete", () => {
  show({ matches: [match({})], onDelete: undefined });
  expect(screen.queryByRole("button", { name: /^Delete/ })).toBeNull();
});
