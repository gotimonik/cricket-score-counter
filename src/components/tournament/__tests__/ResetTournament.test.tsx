import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import ResetTournamentDialog from "../ResetTournamentDialog";
import ScoringMovedDialog from "../../scorer/ScoringMovedDialog";

test("nothing is erased until RESET is typed, and a failure stays on screen", async () => {
  const onReset = jest.fn().mockRejectedValue(new Error("No internet"));
  render(<ResetTournamentDialog open name="Surat Cup" played={3} live={1} onClose={jest.fn()} onReset={onReset} />);
  expect(screen.getByText("All 4 matches with scorecards and results")).toBeInTheDocument();
  expect(screen.getByText(/A match is being scored right now/)).toBeInTheDocument();
  const erase = screen.getByRole("button", { name: "Erase all matches" });
  expect(erase).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Type RESET to confirm"), { target: { value: "rese" } });
  expect(erase).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Type RESET to confirm"), { target: { value: "reset " } });
  fireEvent.click(erase);
  expect(await screen.findByText("No internet")).toBeInTheDocument();
  expect(onReset).toHaveBeenCalledTimes(1);
});

test("a phone still scoring an erased match can only leave", () => {
  const onLeave = jest.fn();
  render(<ScoringMovedDialog reason="reset" onTakeOver={jest.fn()} onWatch={jest.fn()} onLeave={onLeave} />);
  expect(screen.queryByRole("button", { name: "Take over" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Leave" }));
  expect(onLeave).toHaveBeenCalled();
});
