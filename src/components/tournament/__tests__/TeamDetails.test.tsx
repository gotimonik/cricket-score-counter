import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import PointsTable, { type PointsRow } from "../PointsTable";
import TeamDetailsDialog from "../TeamDetailsDialog";
import TeamName, { TournamentTeamsProvider } from "../TeamName";
import { firstMatchesView } from "../MatchesViews";
import { teamMatches } from "../teamMatches";

const teams = [{ id: "a", name: "Tigers", logoUrl: "/tigers.png" }, { id: "b", name: "Lions" }];
const row = (teamId: string, teamName: string): PointsRow => ({ teamId, teamName, played: 1, won: 1, lost: 0, tied: 0, points: 2, runsFor: 50, runsAgainst: 40, netRunRate: 1 });

test("a team in the points table shows its logo and opens", () => {
  const onTeam = jest.fn();
  render(
    <TournamentTeamsProvider teams={teams}><PointsTable rows={[row("a", "Tigers"), row("b", "Lions")]} onTeam={onTeam} /></TournamentTeamsProvider>,
  );
  expect(screen.getByRole("img", { hidden: true })).toHaveAttribute("src", "/tigers.png");
  fireEvent.click(screen.getByRole("button", { name: "Lions" }));
  expect(onTeam).toHaveBeenCalledWith("b");
});

test("a name that is no team stays plain", () => {
  const { container } = render(<TournamentTeamsProvider teams={teams}><TeamName name="Winner SF1" /></TournamentTeamsProvider>);
  expect(container.innerHTML).toBe("Winner SF1");
});

test("a team's matches: live, finished, then those to come", () => {
  const match = (id: string, status: string, winnerTeamId = "") => ({ id, status, winnerTeamId, team1Id: "b", team2Id: "a", team1Name: "Lions", team2Name: "Tigers", resultText: winnerTeamId ? "Lions won by 9 runs" : "", stage: "league" });
  const rows = teamMatches("a", [match("1", "completed", "b"), match("2", "completed"), match("3", "in_progress"), match("4", "scheduled")], [
    { key: "f1", number: 5, team1: teams[0], team2: teams[1] },
    { key: "f2", number: 6, team1: teams[1], team2: { id: "c", name: "Bears" } },
  ]);
  expect(rows.map((r) => [r.key, r.state, r.opponent, r.result])).toEqual([["3", "live", "Lions", "Live now"], ["1", "lost", "Lions", "Lions won by 9 runs"], ["2", "even", "Lions", "Completed"], ["f1", "next", "Lions", ""]]);
});

test("the team's players are listed and linked ones open", () => {
  const onPlayer = jest.fn();
  render(<TeamDetailsDialog team={{ ...teams[0], stats: [["Points", 4]], matches: [], players: [{ key: "1", name: "Rohit", role: "Captain", profileId: "p1" }, { key: "2", name: "Gill" }] }} onClose={jest.fn()} onPlayer={onPlayer} />);
  expect(screen.getByRole("heading", { name: "Players (2)" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Gill/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Rohit/ }));
  expect(onPlayer).toHaveBeenCalledWith("p1");
});

test("the Matches tab opens on what there is to do", () => {
  expect(firstMatchesView({ toPlay: 3, knockoutsLeft: 3, leagueComplete: false, played: 4 })).toBe("play");
  expect(firstMatchesView({ toPlay: 0, knockoutsLeft: 2, leagueComplete: true, played: 6 })).toBe("knockouts");
  expect(firstMatchesView({ toPlay: 0, knockoutsLeft: 0, leagueComplete: true, played: 6 })).toBe("results");
  expect(firstMatchesView({ toPlay: 0, knockoutsLeft: 0, leagueComplete: false, played: 0 })).toBe("play");
});

test("only the organizer gets a star to give the icon player badge; everyone sees the badge", async () => {
  const team = { ...teams[0], stats: [], matches: [], players: [{ key: "1", name: "Rohit" }, { key: "2", name: "Gill", isIcon: true }] };
  const onIcon = jest.fn().mockResolvedValue(undefined);
  const { rerender } = render(<TeamDetailsDialog team={team} onClose={jest.fn()} onPlayer={jest.fn()} />);
  expect(screen.getAllByTitle("Icon player")).toHaveLength(1);
  expect(screen.queryByRole("button", { name: /^Icon player/ })).toBeNull();
  rerender(<TeamDetailsDialog team={team} onClose={jest.fn()} onPlayer={jest.fn()} onIcon={onIcon} />);
  expect(screen.getAllByRole("button", { name: /^Icon player/ }).map((b) => b.getAttribute("aria-label"))).toEqual(["Icon player: Gill", "Icon player: Rohit"]);
  expect(screen.getByRole("button", { name: "Icon player: Gill" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "Icon player: Rohit" }));
  expect(onIcon).toHaveBeenCalledWith("1", true);
  await waitFor(() => expect(screen.getByRole("button", { name: "Icon player: Rohit" })).toBeEnabled());
});
