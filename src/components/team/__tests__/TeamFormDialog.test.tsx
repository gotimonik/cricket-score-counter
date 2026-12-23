import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import TeamFormDialog from "../TeamFormDialog";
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
