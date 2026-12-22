import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import StreamControlsDialog from "../StreamControlsDialog";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (s: string) => s }) }));

const squads = [
  { team: "Tigers", players: ["Rohit", "Gill"] },
  { team: "Lions", players: ["Starc"] },
];
const rohit = { team: "Tigers", name: "Rohit" };
const starc = { team: "Lions", name: "Starc" };

test("innings cards follow the chosen innings; bowling is the other side", () => {
  const onSend = jest.fn();
  render(<StreamControlsDialog open onClose={() => undefined} onSend={onSend} squads={squads} onField={[rohit, starc]} />);
  fireEvent.click(screen.getByText("All partnerships"));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "partnership", seconds: 20 });
  fireEvent.click(screen.getAllByRole("radio")[1]);
  fireEvent.click(screen.getByText("Fall of wickets"));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "fow", seconds: 20, team: "Tigers" });
  fireEvent.click(screen.getByText("Bowling card"));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "bowling", seconds: 20, team: "Lions" });
  // No shots recorded: explained, not sent. No tournament cards either.
  expect(screen.getByText("Turn on shot tracking")).toBeInTheDocument();
  expect(screen.queryByText("Points table")).not.toBeInTheDocument();
});

test("sends players, squads, comparisons, tournament cards and messages", () => {
  const onSend = jest.fn();
  render(<StreamControlsDialog open onClose={() => undefined} onSend={onSend} squads={squads} onField={[rohit, starc]} isTournament hasShots />);
  const players = within(screen.getByRole("group", { name: "Players" }));
  fireEvent.click(players.getByText("Both teams"));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "squads", seconds: 20 });
  fireEvent.click(players.getByText("Rohit v Starc"));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "compare", seconds: 20, players: [rohit, starc] });
  fireEvent.change(screen.getByLabelText("Any player"), { target: { value: "0:1" } });
  fireEvent.click(within(screen.getByRole("group", { name: "Player card" })).getByText("Wagon wheel"));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "wagon", seconds: 20, player: { team: "Tigers", name: "Gill" } });
  fireEvent.click(screen.getByRole("button", { name: "Show card" }));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "player", seconds: 20, player: { team: "Tigers", name: "Gill" } });
  fireEvent.click(screen.getByText("Points table"));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "points", seconds: 20 });
  fireEvent.click(screen.getByText("Drinks break"));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "message", seconds: 20, message: { title: "Drinks break", detail: "" } });
  fireEvent.click(screen.getByRole("button", { name: "Back to score bar" }));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "hide", seconds: 20 });
});

test("offers the themes and any team colour", () => {
  const onTheme = jest.fn();
  render(<StreamControlsDialog open onClose={() => undefined} onSend={jest.fn()} theme="royal" onTheme={onTheme} />);
  expect(screen.getByRole("radio", { name: /Royal blue/ })).toHaveAttribute("aria-checked", "true");
  fireEvent.click(screen.getByRole("radio", { name: /Crimson/ }));
  expect(onTheme).toHaveBeenLastCalledWith("crimson");
  fireEvent.change(screen.getByLabelText("Your colour", { selector: "input" }), { target: { value: "#112233" } });
  expect(onTheme).toHaveBeenLastCalledWith("#112233");
});
