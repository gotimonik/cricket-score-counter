import "@testing-library/jest-dom";
import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import NextBowlerModal from "../NextBowlerModal";
import OpeningPlayersModal from "../OpeningPlayersModal";
import { parsePlayerNames } from "../../utils/playerNames";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (text: string, v: Record<string, unknown> = {}) => text.replace(/{{(\w+)}}/g, (_, k) => String(v[k])),
  }),
}));
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

test("names out of a pasted list", () => {
  expect(parsePlayerNames("1. Ravi  Patel\n2) Amit\n- Jay\n\n* ravi patel")).toEqual(["Ravi Patel", "Amit", "Jay"]);
  expect(parsePlayerNames(" Anil, Dev ,, Sunil C.")).toEqual(["Anil", "Dev", "Sunil C."]);
  expect(parsePlayerNames(" , ")).toEqual([]);
  expect(parsePlayerNames("1 Rohit\n2 7Star\n11 - KL Rahul")).toEqual(["Rohit", "7Star", "KL Rahul"]);
});

const Openers = ({ onConfirm }: { onConfirm: (s: unknown) => void }) => {
  const [s, setS] = useState({ striker: "", nonStriker: "", bowler: "" });
  return (
    <OpeningPlayersModal open battingTeam="A" bowlingTeam="B" battingPlayers={["Asha", "Bina", "Chetna"]} bowlingPlayers={["Mira", "Kavya"]} {...s} onChange={setS} onConfirm={() => onConfirm(s)} />
  );
};

test("openers: nobody is filled in, three taps and start", () => {
  const onConfirm = jest.fn();
  render(<Openers onConfirm={onConfirm} />);
  expect(screen.getByRole("button", { name: "Start Scoring" })).toBeDisabled();
  tap("Bina");
  expect(screen.getByText("Who is at the other end?")).toBeInTheDocument();
  tap("Asha");
  tap("Kavya");
  // Changing one end to the batter at the other end swaps them.
  tap("Facing: Bina");
  tap(/^Asha/);
  tap("Start Scoring");
  expect(onConfirm).toHaveBeenCalledWith({ striker: "Asha", nonStriker: "Bina", bowler: "Kavya" });
});

test("next bowler: one tap, likely one first, and a double tap on the last ball is ignored", () => {
  const now = jest.spyOn(Date, "now").mockReturnValue(1000);
  const onConfirm = jest.fn();
  const onUndo = jest.fn();
  render(
    <NextBowlerModal open bowlers={["Mira", "Kavya", "Tara"]} currentBowler="Mira" likely="Tara" figures={{ Tara: { balls: 8, runsConceded: 9, wickets: 1 } }} onConfirm={onConfirm} onUndo={onUndo} />,
  );
  const names = screen.getAllByRole("button").map((b) => b.textContent);
  expect(names[0]).toBe("Tara1.2 ov · 9 runs · 1 wkt");
  expect(names).not.toContain("Mira");
  tap(/Tara/);
  expect(onConfirm).not.toHaveBeenCalled();
  now.mockReturnValue(1400);
  tap(/Tara/);
  expect(onConfirm).toHaveBeenCalledWith("Tara");
  tap("Undo last ball");
  expect(onUndo).toHaveBeenCalled();
  now.mockRestore();
});
