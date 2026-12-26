import "@testing-library/jest-dom";
import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import PlayerProfilePage from "../PlayerProfilePage";
import PlayerStatsService from "../../services/PlayerStatsService";
import { aggregatePerformances } from "../../utils/matchStats";
import { computeCareerInsights } from "../../utils/careerInsights";

let mockId = "p1";
const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
  useParams: () => ({ playerId: mockId }),
  useLocation: () => ({ pathname: "/players/p1", search: "", state: null }),
  useSearchParams: () => [new URLSearchParams(), jest.fn()],
}), { virtual: true });
jest.mock("../AppBar", () => () => null);
jest.mock("../MetaHelmet", () => () => null);
jest.mock("../PageTitleWithBack", () => () => null);
jest.mock("../follow/FollowButton", () => () => null);
jest.mock("../share/ShareSheet", () => () => null);
jest.mock("../../services/PlayerStatsService", () => ({ __esModule: true, default: { getCareer: jest.fn() } }));
const getCareer = PlayerStatsService.getCareer as jest.Mock;

const perf = (runs: number) => ({ team: "A", opponent: "B", result: "won", batting: { name: "Asha", position: 1, runs, balls: 10, fours: 0, sixes: 0, dots: 0, out: true }, fielding: { catches: 0, runOuts: 0 } });
const career = (id: string, runs: number, ball: string | null = null) => {
  const stats = aggregatePerformances([perf(runs)] as never);
  const none = aggregatePerformances([]);
  const insights = computeCareerInsights([]);
  return {
    filters: { ball, length: null, available: { ball: { tennis: 2, leather: 1, other: 0, unknown: 0 }, length: { short: 3, t20: 0, long: 0, unknown: 0 } } },
    player: { id, name: `Player ${id}`, username: id, role: "", city: "", battingStyle: "", bowlingStyle: "", registered: true, avatarUrl: "", isOwner: false, visibility: "public", memberSince: null },
    overall: stats, tournament: stats, friendly: none, tournaments: [], recentMatches: [], achievements: [], nextMilestones: [],
    insights: { overall: insights, tournament: insights, friendly: insights },
  };
};
const later = () => {
  let give: (v: unknown) => void = () => undefined;
  let fail: (e: Error) => void = () => undefined;
  const promise = new Promise((ok, no) => { give = ok; fail = no; });
  return { promise, give, fail };
};
const page = () => <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}><PlayerProfilePage /></SWRConfig>;

beforeEach(() => {
  mockId = "p1";
  getCareer.mockReset();
});

test("a new filter keeps the page, shimmers its figures and then shows the new ones", async () => {
  getCareer.mockResolvedValueOnce(career("p1", 4321));
  render(page());
  expect((await screen.findAllByText("4321")).length).toBeGreaterThan(0);
  const next = later();
  getCareer.mockReturnValueOnce(next.promise);
  fireEvent.click(screen.getByText(/Leather ball/));
  // A quick answer never flickers: nothing changes in the first moment.
  expect(screen.getAllByText("4321").length).toBeGreaterThan(0);
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Loading the figures"));
  expect(screen.queryByText("4321")).not.toBeInTheDocument();
  expect(screen.getByText("Player p1")).toBeInTheDocument();
  expect(screen.getAllByText("Strike rate").length).toBeGreaterThan(0);
  await act(async () => next.give(career("p1", 987, "leather")));
  expect((await screen.findAllByText("987")).length).toBeGreaterThan(0);
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(getCareer).toHaveBeenLastCalledWith("p1", { ball: "leather" });
});

test("a filter that can't be loaded goes back to the figures shown", async () => {
  getCareer.mockResolvedValue(career("p1", 4321));
  render(page());
  await screen.findAllByText("4321");
  getCareer.mockRejectedValueOnce(new Error("offline"));
  fireEvent.click(screen.getByText(/Leather ball/));
  expect(await screen.findByText(/Couldn't load those matches/)).toBeInTheDocument();
  await waitFor(() => expect(screen.getAllByText("4321").length).toBeGreaterThan(0));
});

test("another player's page never shows the last player's figures", async () => {
  getCareer.mockResolvedValueOnce(career("p1", 4321));
  const view = render(page());
  await screen.findAllByText("4321");
  getCareer.mockReturnValue(later().promise);
  mockId = "p2";
  view.rerender(page());
  expect(screen.queryByText("Player p1")).not.toBeInTheDocument();
});
