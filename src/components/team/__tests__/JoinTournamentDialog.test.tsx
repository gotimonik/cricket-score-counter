import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import JoinTournamentDialog from "../JoinTournamentDialog";
import TournamentService from "../../../services/TournamentService";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (s: string) => s }) }));

const team = { id: "t1", name: "Kings", captainName: "Ravi", contactNumber: "", players: [{ id: "1", playerId: "p1", name: "Ravi", username: "ravi", role: "Captain" }, { id: "2", playerId: "p2", name: "Amit", username: "amit", role: "Bowler" }] };
const tournament = (id: string, extra = {}) => ({ id, name: `${id} Cup`, status: "draft", squadMode: "with_players", teamSetup: "teams", teams: [], playerPool: [], ...extra });
const show = (list: unknown[]) => {
  jest.spyOn(TournamentService, "getTournaments").mockResolvedValue({ tournaments: list, pagination: { hasMore: false } } as never);
  render(<JoinTournamentDialog team={team as never} onClose={jest.fn()} onOpenTournament={jest.fn()} onNewTournament={jest.fn()} />);
};
afterEach(() => jest.restoreAllMocks());

test("one tap adds the team; finished ones and ones I only score are left out", async () => {
  const add = jest.spyOn(TournamentService, "addTeam").mockResolvedValue({} as never);
  show([tournament("A"), tournament("B", { teams: [{ name: "kings", players: [] }] }), tournament("C", { status: "completed" }), tournament("D", { myRole: "scorer" })]);
  fireEvent.click(await screen.findByRole("button", { name: "Add Kings to A Cup" }));
  expect(await screen.findByText("Your team is in")).toBeInTheDocument();
  expect(add).toHaveBeenCalledWith("A", expect.objectContaining({ sourceTeamId: "t1", name: "Kings", captainName: "Ravi" }));
  expect(screen.getByText("Already in")).toBeInTheDocument();
  expect(screen.queryByText("C Cup")).not.toBeInTheDocument();
  expect(screen.queryByText("D Cup")).not.toBeInTheDocument();
});

test("a tournament that starts with players gets them on its list too", async () => {
  jest.spyOn(TournamentService, "addTeam").mockResolvedValue({} as never);
  jest.spyOn(TournamentService, "getTournament").mockResolvedValue({ playerPool: [{ id: "x", name: "Amit" }, { id: "y", name: "Zed" }] } as never);
  const pool = jest.spyOn(TournamentService, "updatePlayerPool").mockResolvedValue({} as never);
  show([tournament("A", { teamSetup: "players" })]);
  fireEvent.click(await screen.findByRole("button", { name: /^Add Kings/ }));
  await waitFor(() => expect(pool).toHaveBeenCalled());
  expect(pool.mock.calls[0][1].map((p) => p.name)).toEqual(["Amit", "Zed", "Ravi"]);
});

test("a refusal is shown", async () => {
  jest.spyOn(TournamentService, "addTeam").mockRejectedValue(new Error("Team already exists in this tournament"));
  show([tournament("A")]);
  fireEvent.click(await screen.findByRole("button", { name: /^Add Kings/ }));
  expect(await screen.findByText("Team already exists in this tournament")).toBeInTheDocument();
});
