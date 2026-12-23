import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import LeaderboardsPage from "../LeaderboardsPage";
import ExploreService from "../../services/ExploreService";

const mockNavigate = jest.fn();
jest.mock(
  "react-router-dom",
  () => {
    const { useState } = jest.requireActual("react");
    return {
      useNavigate: () => mockNavigate,
      useLocation: () => ({ pathname: "/explore/leaderboards", search: "", state: null, key: "k" }),
      useSearchParams: () => useState(new URLSearchParams()),
    };
  },
  { virtual: true },
);
jest.mock("../AppBar", () => () => null);
jest.mock("../MetaHelmet", () => () => null);
jest.mock("../../services/ExploreService", () => ({ __esModule: true, default: { leaderboards: jest.fn() } }));

const row = (rank: number, name: string, value: number) => ({ rank, player: { id: `p${rank}`, name, city: "", avatarUrl: "" }, matches: rank, value, display: String(value), detail: "Avg 40.00" });
const five = ["Asha", "Bala", "Chan", "Dev", "Eli"].map((name, i) => row(i + 1, name, 500 - i * 100));

beforeEach(() => {
  mockNavigate.mockReset();
  (ExploreService.leaderboards as jest.Mock).mockResolvedValue({
    period: "all", city: "", updatedAt: "", minBallsForRates: 60, cities: ["Pune"],
    boards: { runs: five, wickets: five.slice(0, 2), sixes: [], mvp: [], highestScore: [], bestBowling: [], strikeRate: [], economy: [], catches: [] },
    teamBoards: { teamWins: [{ rank: 1, team: "Lions", matches: 4, value: 3, display: "3", detail: "4 matches" }], teamWinPct: [], teamHighest: [] },
  });
});

test("the best three stand on the podium in order, the rest follow, and each opens a profile", async () => {
  render(<LeaderboardsPage />);
  const podium = await screen.findByRole("list", { name: "Top three" });
  expect(within(podium).getAllByRole("listitem").map((li) => within(li).getByText(/^(Asha|Bala|Chan)$/).textContent)).toEqual(["Asha", "Bala", "Chan"]);
  const rest = screen.getByRole("list", { name: "Fourth place and below" });
  expect(within(rest).getAllByRole("listitem")).toHaveLength(2);
  fireEvent.click(within(rest).getByRole("button", { name: /Dev/ }));
  expect(mockNavigate).toHaveBeenCalledWith("/players/p4");
});

test("every board is one tap away; two players make a plain list, none a message", async () => {
  render(<LeaderboardsPage />);
  await screen.findByRole("list", { name: "Top three" });
  expect(within(screen.getByRole("group", { name: "Player leaderboards" })).getAllByRole("button")).toHaveLength(9);
  fireEvent.click(screen.getByRole("button", { name: "Most wickets" }));
  expect(within(await screen.findByRole("list", { name: "Ranking" })).getAllByRole("listitem")).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Most sixes" }));
  expect(await screen.findByText("Nobody on this board yet")).toBeInTheDocument();
});

test("teams have their own boards and no city", async () => {
  render(<LeaderboardsPage />);
  await screen.findByRole("list", { name: "Top three" });
  expect(screen.getByText("All cities")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("tab", { name: "Teams" }));
  expect(await screen.findByText("Lions")).toBeInTheDocument();
  expect(screen.queryByText("All cities")).toBeNull();
});

test("phones: the filters are one bar, when and city are on a sheet and work at once", async () => {
  window.matchMedia = ((query: string) => ({ matches: query.includes("max-width:599.95px"), media: query, addListener: () => undefined, removeListener: () => undefined, addEventListener: () => undefined, removeEventListener: () => undefined })) as never;
  try {
    render(<LeaderboardsPage />);
    await screen.findByRole("list", { name: "Top three" });
    expect(within(screen.getByRole("group", { name: "Player leaderboards" })).getAllByRole("button")).toHaveLength(9);
    expect(screen.queryByText("All cities")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Filter: All time" }));
    fireEvent.click(screen.getByRole("button", { name: "This month" }));
    expect(ExploreService.leaderboards).toHaveBeenLastCalledWith("month", "");
    expect(screen.getByText("All cities")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(ExploreService.leaderboards).toHaveBeenLastCalledWith("all", "");
  } finally {
    delete (window as any).matchMedia;
  }
});

test("best player is a rating out of 1000; an older server still shows points", async () => {
  const old = await ExploreService.leaderboards("all", "");
  const mvp = [row(1, "Asha", 812), row(2, "Bala", 640)];
  (ExploreService.leaderboards as jest.Mock).mockResolvedValue({ ...old, boards: { ...old.boards, mvp }, ratingMax: 1000, fullRatingMatches: 10 });
  const { unmount } = render(<LeaderboardsPage />);
  await screen.findByRole("list", { name: "Top three" });
  fireEvent.click(screen.getByRole("button", { name: "Best player" }));
  expect(await screen.findByText("812")).toBeInTheDocument();
  expect(screen.getAllByText("rating")).toHaveLength(2);
  expect(screen.getByRole("region", { name: "How the rating works" })).toHaveTextContent("A full rating needs 10 matches.");
  unmount();

  (ExploreService.leaderboards as jest.Mock).mockResolvedValue({ ...old, boards: { ...old.boards, mvp } });
  render(<LeaderboardsPage />);
  await screen.findByRole("list", { name: "Top three" });
  fireEvent.click(screen.getByRole("button", { name: "Best player" }));
  expect(await screen.findAllByText("points")).toHaveLength(2);
  expect(screen.queryByText("How the rating works")).toBeNull();
});
