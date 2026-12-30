import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import TeamFormDialog from "../TeamFormDialog";
import { playedFor } from "../tournamentTeam";
import type { TournamentMatch, TournamentTeam } from "../../../types/tournament";
import TeamLibraryService from "../../../services/TeamLibraryService";
import type { SavedPlayerTeam } from "../../../types/playerTeam";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (s: string) => s }) }));
jest.mock("../../player/QuickAddPlayers", () => () => null);
jest.mock("../TeamLogoPicker", () => () => null);

const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const setup = (team: SavedPlayerTeam | null = null) => {
  const onClose = jest.fn();
  const onSaved = jest.fn();
  render(<TeamFormDialog open team={team} onClose={onClose} onSaved={onSaved} />);
  return { onClose, onSaved };
};
const rows = () => within(screen.getByRole("list")).getAllByRole("listitem").map((li) => li.textContent);

afterEach(() => jest.restoreAllMocks());

test("many names at once, one captain, roles, and a typed name counts on save", async () => {
  const create = jest.spyOn(TeamLibraryService, "createTeam").mockResolvedValue({} as never);
  const { onSaved } = setup();
  type("Team name", "Rahul Eleven");
  type("Type a player's name", "A1 One, Bee, Cee, Dee, Eee, bee");
  tap("Add");
  expect(rows()).toHaveLength(5);
  tap("Save team");
  expect(screen.getByRole("alert")).toHaveTextContent("Add 3 more players");
  type("Type a player's name", "Bee, Fff, Ggg");
  tap("Add");
  expect(screen.getByRole("status")).toHaveTextContent("Already in this team: Bee");

  tap(/^3 Cee/);
  tap("Bowler");
  tap(/^2 Bee/);
  tap("Make captain");
  expect(rows().slice(0, 3)).toEqual(["1BeeCaptain", "2A1 One", "3CeeBowler"]);

  type("Type a player's name", "Hhh");
  tap("Save team");
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith(false));
  const sent = create.mock.calls[0][0];
  expect(sent.players.map((p) => p.name)).toEqual(["Bee", "A1 One", "Cee", "Dee", "Eee", "Fff", "Ggg", "Hhh"]);
  expect(sent.players.map((p) => p.role)).toEqual(["Captain", "", "Bowler", "", "", "", "", ""]);
});

test("closing asks first only when something would be lost", () => {
  const { onClose } = setup();
  tap("Close");
  expect(onClose).toHaveBeenCalledTimes(1);
  type("Team name", "X");
  tap("Close");
  expect(screen.getByText("Leave without saving?")).toBeInTheDocument();
  expect(onClose).toHaveBeenCalledTimes(1);
  tap("Leave");
  expect(onClose).toHaveBeenCalledTimes(2);
});

const inTournament = {
  id: "t1", name: "Anida Avengers", captainName: "Bee", contactNumber: "N/A", logoUrl: "",
  players: [{ id: "1", name: "Aye", role: "Bowler" }, { id: "2", name: "Bee", role: "Captain", contactNumber: "98" }, { id: "3", name: "Cee", role: "" }],
} as unknown as TournamentTeam;

test("a tournament team: few players are fine, and nothing is saved in My Teams", async () => {
  const create = jest.spyOn(TeamLibraryService, "createTeam");
  const save = jest.fn(async () => undefined);
  const onSaved = jest.fn();
  render(<TeamFormDialog open team={inTournament} tournament={{ showPlayers: true, askCaptain: false, played: null, save }} onClose={jest.fn()} onSaved={onSaved} />);
  // The captain comes first and stays captain ("B": the initials shown without a photo).
  expect(rows()[0]).toBe("1BBeeCaptain");
  type("Team name", "Anida Kings");
  tap(/^2 Aye/);
  tap("Remove");
  tap("Save changes");
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(save).toHaveBeenCalledWith({
    name: "Anida Kings", logoUrl: "", contactNumber: "N/A", captainName: "Bee",
    players: [expect.objectContaining({ name: "Bee", role: "Captain", contactNumber: "98" }), expect.objectContaining({ name: "Cee" })],
  });
  expect(create).not.toHaveBeenCalled();
});

test("names stay once they are on a scorecard; others can still change", () => {
  const match = (status: string, extra = {}) => ({ status, team1Id: "x", team2Id: "t1", team2Lineup: ["Aye", "Bee"], ...extra }) as unknown as TournamentMatch;
  expect(playedFor(inTournament, [match("scheduled")])).toBeNull();
  const played = playedFor(inTournament, [match("completed")]);
  expect(played).toEqual(new Set(["aye", "bee"]));
  // Older matches don't say who played.
  expect(playedFor(inTournament, [match("completed", { team2Lineup: [] })])?.size).toBe(3);
  render(<TeamFormDialog open team={inTournament} tournament={{ showPlayers: true, askCaptain: false, played, save: jest.fn() }} onClose={jest.fn()} onSaved={jest.fn()} />);
  expect(screen.getByLabelText("Team name")).toBeDisabled();
  tap(/^2 Aye/);
  expect(screen.getByText(/Has played for this team/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Remove" })).not.toBeInTheDocument();
  tap(/^3 Cee/);
  expect(screen.getByRole("button", { name: "Remove" })).toBeInTheDocument();
});
