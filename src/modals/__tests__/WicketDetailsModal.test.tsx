import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import WicketDetailsModal from "../WicketDetailsModal";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (s: string) => s }) }));

const FIELDERS = ["Mira", "Kavya"];
const INCOMING = ["Chetna"];
const setup = (props = {}) => {
  const onConfirm = jest.fn();
  render(
    <WicketDetailsModal open striker="Asha" nonStriker="Bina" fieldingPlayers={FIELDERS} bowler="Mira" availableIncomingBatters={INCOMING} onConfirm={onConfirm} {...props} />,
  );
  return onConfirm;
};
const tap = (name: RegExp) => fireEvent.click(screen.getByRole("button", { name }));

test("stumped: the striker is out, the keeper must be chosen and isn't the bowler", () => {
  const onConfirm = setup();
  tap(/^Stumped$/);
  expect(screen.queryByRole("button", { name: /Bina/ })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Mira/ })).not.toBeInTheDocument();
  tap(/Save wicket/);
  expect(onConfirm).not.toHaveBeenCalled();
  expect(screen.getByRole("alert")).toHaveTextContent("Choose the wicketkeeper");
  tap(/Kavya/);
  fireEvent.click(screen.getByRole("switch", { name: /The ball was a wide/ }));
  tap(/Save wicket/);
  expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ wicketType: "stumped", outBatsman: "Asha", dismissalBy: "Kavya", offWide: true }));
});

test("hit wicket needs no fielder; the last keeper is offered for a stumping", () => {
  const onConfirm = setup({ lastKeeper: "Kavya" });
  tap(/^Hit wicket$/);
  tap(/Save wicket/);
  expect(onConfirm).toHaveBeenLastCalledWith(expect.objectContaining({ wicketType: "hit-wicket", dismissalBy: undefined, offWide: false }));
  tap(/^Stumped$/);
  tap(/Save wicket/);
  expect(onConfirm).toHaveBeenLastCalledWith(expect.objectContaining({ wicketType: "stumped", dismissalBy: "Kavya" }));
});

test("a run out off a no-ball can't also be a wide", () => {
  setup({ initialWicketType: "run-out", lockWicketType: true });
  expect(screen.queryByRole("switch")).not.toBeInTheDocument();
});

test("a catch needs the fielder, and nobody is guessed", () => {
  const onConfirm = setup();
  tap(/^Catch$/);
  tap(/Save wicket/);
  expect(onConfirm).not.toHaveBeenCalled();
  expect(screen.getByRole("alert")).toHaveTextContent("Choose who took the catch.");
  tap(/Kavya/);
  tap(/Save wicket/);
  expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ wicketType: "caught", outBatsman: "Asha", dismissalBy: "Kavya" }));
});

test("only a run out can be the other batter; going back to bowled is the striker again", () => {
  const onConfirm = setup();
  tap(/^Run Out$/);
  tap(/Bina/);
  tap(/^Bowled$/);
  tap(/Save wicket/);
  expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ wicketType: "bowled", outBatsman: "Asha", dismissalBy: undefined }));
});

test("a batter who isn't on the list can be added without losing the choices", () => {
  const onAddBatter = jest.fn();
  const onConfirm = setup({ onAddBatter, takenNames: ["Mira"] });
  tap(/^LBW$/);
  tap(/Someone not on the list/);
  const field = screen.getByLabelText("New player's name");
  fireEvent.change(field, { target: { value: "mira" } });
  tap(/^Add$/);
  expect(onAddBatter).not.toHaveBeenCalled();
  fireEvent.change(field, { target: { value: "Dev" } });
  tap(/^Add$/);
  expect(onAddBatter).toHaveBeenCalledWith("Dev");
  tap(/Save wicket/);
  expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ wicketType: "lbw", incomingBatsman: "Dev" }));
});
