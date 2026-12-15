import "@testing-library/jest-dom";
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import BoundaryTracker from "../stats/BoundaryTracker";
import GroundInsightsCard from "../insights/GroundInsightsCard";
import TeamInsightsDialog from "../insights/TeamInsightsDialog";

// eslint-disable-next-line no-var
var mockGround: unknown = null;
// eslint-disable-next-line no-var
var mockTeam: unknown = null;
jest.mock("../../services/ExploreService", () => ({
  __esModule: true,
  default: {
    groundInsights: () => Promise.resolve(mockGround),
    teamInsights: () => (mockTeam instanceof Error ? Promise.reject(mockTeam) : Promise.resolve(mockTeam)),
  },
}));

const boundaries = {
  fours: 3,
  sixes: 3,
  teams: [
    { teamId: "l", teamName: "Lions", fours: 3, sixes: 3 },
    { teamId: "t", teamName: "Tigers", fours: 0, sixes: 0 },
  ],
  matches: [{ matchId: "m1", team1: "Lions", team2: "Tigers", fours: 2, sixes: 1, date: "2026-12-12T00:00:00Z" }],
  topSixHitters: [{ playerKey: "k", playerId: "p1", name: "Ashok", teamName: "Lions", sixes: 3, fours: 3 }],
  topFourHitters: [{ playerKey: "k", playerId: "p1", name: "Ashok", teamName: "Lions", sixes: 3, fours: 3 }],
};

describe("BoundaryTracker", () => {
  it("shows totals and boundary runs, and opens a hitter", () => {
    const open = jest.fn();
    render(<BoundaryTracker b={boundaries as never} onOpenPlayer={open} />);
    expect(screen.getByText("30")).toBeInTheDocument(); // 3×6 + 3×4
    fireEvent.click(screen.getAllByText("Ashok")[0]);
    expect(open).toHaveBeenCalledWith("p1");
  });
  it("says so when nobody has hit one", () => {
    render(<BoundaryTracker b={{ ...boundaries, fours: 0, sixes: 0 } as never} />);
    expect(screen.getByText("No boundaries hit yet.")).toBeInTheDocument();
  });
});

describe("GroundInsightsCard", () => {
  it("shows how the ground plays", async () => {
    mockGround = {
      location: "Shivaji Park, Mumbai", mapUrl: "", tournaments: 2, matches: 4,
      avgFirstInnings: 13.3, avgSecondInnings: 1, avgFirstInningsRate: 26.5,
      batFirstWins: 3, chaseWins: 1, ties: 0,
      toss: { decided: 3, winnerWon: 3, winnerWonPct: 100, choseBat: 3, choseBowl: 0 },
      highestTotals: [{ runs: 16, wickets: 0, team: "Lions", against: "Tigers", tournament: "Tennis Cup" }],
      lowestDefended: { runs: 11, team: "Lions", against: "Tigers", tournament: "Leather Cup" },
      notes: ["Runs on the board win here."],
    };
    render(<GroundInsightsCard tournamentId="t1" />);
    expect(await screen.findByText("Ground insights")).toBeInTheDocument();
    expect(screen.getByText("75%")).toBeInTheDocument();
    expect(screen.getByText("16/0")).toBeInTheDocument();
    expect(screen.getByText(/Runs on the board win here/)).toBeInTheDocument();
  });
  it("stays hidden with under two matches", async () => {
    mockGround = { matches: 1 };
    const { container } = render(<GroundInsightsCard tournamentId="t1" />);
    await act(async () => {
      await Promise.resolve();
    });
    // eslint-disable-next-line testing-library/no-container
    expect(container).toBeEmptyDOMElement();
  });
});

describe("TeamInsightsDialog", () => {
  it("shows the record and form", async () => {
    mockTeam = {
      team: "Lions", matches: 4, sources: { thisTournament: 2, otherTournaments: 2 },
      won: 4, lost: 0, noResult: 0, winPct: 100, form: ["W", "W", "W", "W"],
      toss: { won: 3, bat: 3, bowl: 0, winsAfterToss: 3, winPctAfterToss: 100 },
      battingFirst: { matches: 4, won: 4, avgScore: 13.3 }, chasing: { matches: 0, won: 0, avgScore: null },
      avgConceded: 1,
      highest: { runs: 16, against: "Tigers", tournament: "Tennis Cup" },
      lowest: { runs: 11, against: "Tigers", tournament: "Leather Cup" },
      phases: { batting: { powerplay: 26.5, middle: null, death: null }, bowling: { powerplay: 3, middle: null, death: null } },
      topBatters: [{ name: "Ashok", runs: 53, innings: 4, strikeRate: 441.7 }],
      topBowlers: [{ name: "Bilal", wickets: 4, economy: 3 }],
      notes: [{ kind: "strength", text: "Tight with the new ball." }],
    };
    render(<TeamInsightsDialog tournamentId="t1" team={{ id: "l", name: "Lions" }} onClose={() => {}} />);
    expect(await screen.findByText(/2 in other public tournaments/)).toBeInTheDocument();
    expect(screen.getAllByText("100%").length).toBeGreaterThan(0);
    expect(screen.getByText("Ashok")).toBeInTheDocument();
    expect(screen.getByText(/Tight with the new ball/)).toBeInTheDocument();
  });
  it("shows the error message", async () => {
    mockTeam = new Error("This team doesn't exist or is private.");
    render(<TeamInsightsDialog tournamentId="t1" team={{ id: "x", name: "Ghosts" }} onClose={() => {}} />);
    expect(await screen.findByText("This team doesn't exist or is private.")).toBeInTheDocument();
  });
});
