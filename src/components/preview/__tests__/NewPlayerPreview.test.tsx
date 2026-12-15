import React from "react";
import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import NewPlayerPreview from "../NewPlayerPreview";
import type { PlayerPreview } from "../../../services/PlayerStatsService";

const ashok: PlayerPreview = {
  playerId: "1",
  name: "Ashok",
  hand: "left",
  battingStyle: "Left-hand bat",
  bowlingStyle: "",
  matches: 12,
  batting: { innings: 11, runs: 312, average: 31.2, strikeRate: 141.8, highest: "78*", last: "23 (15)", usualDismissal: { type: "caught", pct: 60 }, favouriteZone: { zone: "Cover", pct: 34 } },
  bowling: null,
};
const hardik: PlayerPreview = {
  ...ashok,
  playerId: "2",
  name: "Hardik",
  battingStyle: "",
  bowlingStyle: "Right-arm medium",
  batting: null,
  bowling: { innings: 9, wickets: 14, economy: 7.25, best: "3/12", last: "2/18 (3 ov)" },
};
const lookup = (team: string, name: string) => (team === "A" && name === "Ashok" ? ashok : team === "B" && name === "Hardik" ? hardik : undefined);
const base = { battingTeam: "A", bowlingTeam: "B", lookup };

it("shows a new batter's career when he walks in, not on first load", () => {
  const { rerender } = render(<NewPlayerPreview {...base} striker="Miral" nonStriker="Jay" bowler="Raj" inningsEvents={[]} />);
  expect(screen.queryByRole("status")).toBeNull();
  rerender(<NewPlayerPreview {...base} striker="Ashok" nonStriker="Jay" bowler="Raj" inningsEvents={[{ type: "wicket", value: 0, striker: "Miral", nonStriker: "Jay", bowler: "Raj" }]} />);
  expect(screen.getByText("Ashok")).toBeInTheDocument();
  expect(screen.getByText(/New batter · Left-hand bat/)).toBeInTheDocument();
  expect(screen.getByText("11 inns · 312 runs · avg 31.2 · SR 141.8 · HS 78*")).toBeInTheDocument();
  expect(screen.getByText("Last: 23 (15) · Usually out caught (60%) · Scores most to cover (34%)")).toBeInTheDocument();
});

it("shows a new bowler with today's spell, and ignores unlinked players", () => {
  // Hardik bowled earlier; Raj bowled the latest ball; now Hardik is back.
  const events = [
    { type: "run" as const, value: 4, striker: "Jay", nonStriker: "Miral", bowler: "Hardik" },
    { type: "run" as const, value: 1, striker: "Jay", nonStriker: "Miral", bowler: "Raj" },
  ];
  const { rerender } = render(<NewPlayerPreview {...base} striker="Jay" nonStriker="Miral" bowler="Raj" inningsEvents={events} />);
  rerender(<NewPlayerPreview {...base} striker="Jay" nonStriker="Miral" bowler="Hardik" inningsEvents={events} />);
  expect(screen.getByText(/New bowler · Right-arm medium/)).toBeInTheDocument();
  expect(screen.getByText("Last: 2/18 (3 ov) · Today: 0.1 ov, 0/4")).toBeInTheDocument();
  rerender(<NewPlayerPreview {...base} striker="Jay" nonStriker="Miral" bowler="Nobody" inningsEvents={events} />);
  expect(screen.getByText("Hardik")).toBeInTheDocument();
});

it("doesn't show a bowler again at the end of his over", () => {
  const over = Array.from({ length: 6 }, () => ({ type: "run" as const, value: 1, striker: "Jay", nonStriker: "Miral", bowler: "Hardik" }));
  const { rerender } = render(<NewPlayerPreview {...base} striker="Jay" nonStriker="Miral" bowler="Hardik" inningsEvents={over} />);
  // Over ends: bowler cleared while the next one is picked, then Hardik again.
  rerender(<NewPlayerPreview {...base} striker="Miral" nonStriker="Jay" bowler="" inningsEvents={over} />);
  rerender(<NewPlayerPreview {...base} striker="Miral" nonStriker="Jay" bowler="Hardik" inningsEvents={over} />);
  expect(screen.queryByRole("status")).toBeNull();
});
