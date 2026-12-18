import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import MyPlayersDialog from "../MyPlayersDialog";
import PlayerAccountService from "../../../services/PlayerAccountService";

jest.mock("../../../services/PlayerAccountService", () => {
  const service = { mine: jest.fn() };
  return { __esModule: true, default: service, PlayerAccountService: service, playerAvatarSrc: () => "" };
});

const roster = [
  { name: "Ravi", role: "Bowler", playerId: "p1", player: null, tournaments: 3, lastTeam: "Strikers", lastUsedAt: null },
  { name: "Amit", role: "", playerId: "", player: null, tournaments: 1, lastTeam: "Kings", lastUsedAt: null },
  { name: "Sohail", role: "Batsman", playerId: "", player: null, tournaments: 1, lastTeam: "", lastUsedAt: null },
];

test("lists the organizer's players and adds the picked ones", async () => {
  (PlayerAccountService.mine as jest.Mock).mockResolvedValue({ players: roster });
  const onAdd = jest.fn();
  render(
    <MyPlayersDialog
      open
      onClose={() => {}}
      existing={[{ name: "amit" }]}
      unavailable={new Map([["name:sohail", "In Kings XI"]])}
      onAdd={onAdd}
    />,
  );
  await waitFor(() => expect(screen.getByText("Ravi")).toBeTruthy());
  expect(screen.getByText("Already added")).toBeTruthy();
  expect(screen.getByText("In Kings XI")).toBeTruthy();
  expect(screen.getByText(/Bowler · last in Strikers · 3 tournaments/)).toBeTruthy();

  fireEvent.click(screen.getByText("Select all"));
  fireEvent.click(screen.getByText("Add 1 player"));
  await waitFor(() =>
    expect(onAdd).toHaveBeenCalledWith([{ name: "Ravi", playerId: "p1", username: undefined, role: "Bowler" }]),
  );
});
