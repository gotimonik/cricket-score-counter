import React from "react";
import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import PlayerSheet from "../PlayerSheet";
import { PlayerStatsService } from "../../../services/PlayerStatsService";

// CRA's Jest can't load react-router 7; the sheet only needs useNavigate.
jest.mock(
  "react-router-dom",
  () => ({ useNavigate: () => jest.fn() }),
  { virtual: true },
);

const snapshot = {
  teams: ["A", "B"],
  recentEventsByTeams: {
    A: { 0: [{ type: "run", value: 4, striker: "Ashok", nonStriker: "Bilal", bowler: "Xavi" }, { type: "run", value: 1, striker: "Ashok", nonStriker: "Bilal", bowler: "Xavi" }] },
  },
};

afterEach(() => jest.restoreAllMocks());

it("shows today's figures for an unlinked player and explains there's no record", () => {
  render(
      <PlayerSheet target={{ name: "Ashok", team: "A" }} onClose={() => {}} snapshot={snapshot} ballsPerOver={6} />
  );
  expect(screen.getByText("Ashok")).toBeInTheDocument();
  expect(screen.getByText("5* (2)")).toBeInTheDocument();
  expect(screen.getByText(/No linked player profile/)).toBeInTheDocument();
  expect(screen.queryByText(/Full profile/)).toBeNull();
});

it("loads the career record for a linked player", async () => {
  const career = {
    player: { name: "Ashok", avatarUrl: "" },
    overall: {
      matches: 12,
      batting: { runs: 312, average: 31.2, strikeRate: 141.8, highest: 78, highestNotOut: true },
      bowling: { wickets: 3, economy: 8.5, bestWickets: 2, bestRuns: 14 },
    },
    recentMatches: [{ matchId: "m1", opponent: "Tigers", batting: { runs: 23, balls: 15, out: true } }],
  };
  jest.spyOn(PlayerStatsService, "getCareer").mockResolvedValue(career as never);
  render(
      <PlayerSheet
        target={{ name: "Ashok", team: "A" }}
        onClose={() => {}}
        snapshot={snapshot}
        ballsPerOver={6}
        preview={{ playerId: "p1", name: "Ashok", avatarUrl: "", hand: "left", battingStyle: "Left-hand bat", bowlingStyle: "", matches: 12, batting: null, bowling: null }}
      />
  );
  expect(await screen.findByText("312")).toBeInTheDocument();
  expect(screen.getByText("78*")).toBeInTheDocument();
  expect(screen.getByText("2/14")).toBeInTheDocument();
  expect(screen.getByText(/vs/)).toBeInTheDocument();
  expect(screen.getByText(/Full profile/)).toBeInTheDocument();
  expect(screen.getByText(/Left-hand bat/)).toBeInTheDocument();
});
