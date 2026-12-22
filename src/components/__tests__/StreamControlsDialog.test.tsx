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

test("sends team cards, squads and comparisons", () => {
  const onSend = jest.fn();
  render(<StreamControlsDialog open onClose={() => undefined} onSend={onSend} squads={squads} onField={[rohit, starc]} />);

  fireEvent.click(within(screen.getByRole("group", { name: "Bowling card" })).getByText("Lions"));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "bowling", seconds: 20, team: "Lions" });
  fireEvent.click(within(screen.getByRole("group", { name: "Squad" })).getByText("Tigers"));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "squad", seconds: 20, team: "Tigers" });
  fireEvent.click(screen.getByText("Both squads"));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "squads", seconds: 20 });
  fireEvent.click(screen.getByText("Rohit v Starc"));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "compare", seconds: 20, players: [rohit, starc] });

  fireEvent.change(screen.getByLabelText("Player 1"), { target: { value: "0:1" } });
  fireEvent.change(screen.getByLabelText("Player 2"), { target: { value: "1:0" } });
  fireEvent.click(screen.getByRole("button", { name: "Compare" }));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "compare", seconds: 20, players: [{ team: "Tigers", name: "Gill" }, starc] });
});
