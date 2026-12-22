import React from "react";
import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import type { TournamentRecord } from "../../../types/tournament";
import TournamentDetailsCard, { statusTip } from "../TournamentDetailsCard";

const tournament = {
  id: "t",
  name: "Cup",
  organizerName: "Monik Goti",
  location: "Hari Om Turf",
  startDate: "2026-12-18",
  endDate: "2030-12-18",
  status: "draft",
  format: "league",
  squadMode: "with_players",
  oversPerMatch: 10,
  finalOvers: 12,
} as unknown as TournamentRecord;
const base = { tournament, ball: "Tennis", teamsCount: 2, playersCount: 16, today: "2026-12-22" };

it("shows plain dates and lets the organizer change the status", () => {
  const onStatus = jest.fn();
  render(<TournamentDetailsCard {...base} onStatus={onStatus} />);
  expect(screen.getByText("18 Dec 2026 to 18 Dec 2030")).toBeInTheDocument();
  expect(screen.getByText("Final: 12 overs")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Upcoming/, pressed: true })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Upcoming/ }));
  expect(onStatus).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: /Live/ }));
  expect(onStatus).toHaveBeenCalledWith("active");
});

it("is read-only for scorers", () => {
  render(<TournamentDetailsCard {...base} />);
  expect(screen.getByText("Upcoming")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Live|Edit|Delete/ })).not.toBeInTheDocument();
});

it("gives a tip only when dates and status disagree", () => {
  expect(statusTip("draft", "2026-12-23", "2026-12-30", "2026-12-22")).toBe("");
  expect(statusTip("draft", "2026-12-22", "2026-12-30", "2026-12-22")).toMatch(/choose Live/i);
  expect(statusTip("active", "2026-12-18", "2026-12-22", "2026-12-22")).toBe("");
  expect(statusTip("active", "2026-12-18", "2026-12-21", "2026-12-22")).toMatch(/Completed/);
  expect(statusTip("completed", "2026-12-18", "2026-12-21", "2026-12-22")).toBe("");
});
