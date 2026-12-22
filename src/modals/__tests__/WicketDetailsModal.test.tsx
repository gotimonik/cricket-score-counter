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
  expect(screen.getByRole("button", { name: /Bina/ })).toBeDisabled();
  expect(screen.queryByRole("button", { name: /Mira/ })).not.toBeInTheDocument();
  tap(/Continue/);
  expect(onConfirm).not.toHaveBeenCalled();
  expect(screen.getByRole("alert")).toHaveTextContent("Choose the wicketkeeper");
  tap(/Kavya/);
  fireEvent.click(screen.getByRole("switch", { name: /The ball was a wide/ }));
  tap(/Continue/);
  expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ wicketType: "stumped", outBatsman: "Asha", dismissalBy: "Kavya", offWide: true }));
});

test("hit wicket needs no fielder; the last keeper is offered for a stumping", () => {
  const onConfirm = setup({ lastKeeper: "Kavya" });
  tap(/^Hit wicket$/);
  tap(/Continue/);
  expect(onConfirm).toHaveBeenLastCalledWith(expect.objectContaining({ wicketType: "hit-wicket", dismissalBy: undefined, offWide: false }));
  tap(/^Stumped$/);
  tap(/Continue/);
  expect(onConfirm).toHaveBeenLastCalledWith(expect.objectContaining({ wicketType: "stumped", dismissalBy: "Kavya" }));
});

test("a run out off a no-ball can't also be a wide", () => {
  setup({ initialWicketType: "run-out", lockWicketType: true });
  expect(screen.queryByRole("switch")).not.toBeInTheDocument();
});
