import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { SWRConfig } from "swr";
import SearchPage from "../SearchPage";
import ExploreService from "../../../services/ExploreService";
import AuctionService from "../../../services/AuctionService";
import TournamentService from "../../../services/TournamentService";
import AuthService from "../../../services/AuthService";

const mockNavigate = jest.fn();
let mockKey = "one";
jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
  useLocation: () => ({ pathname: "/search", search: "", key: mockKey }),
  useSearchParams: () => [new URLSearchParams()],
}), { virtual: true });
jest.mock("../../AppBar", () => () => null);
jest.mock("../../MetaHelmet", () => () => null);

const meta = { page: 1, limit: 12, total: 1, totalPages: 1, hasMore: false };
const cup = { id: "t1", name: "Surat Cup", organizerName: "Ann", location: "Surat", startDate: "2026-12-01", endDate: "2026-12-02", logoUrl: "", status: "active", format: "league", ballType: "tennis", oversPerMatch: 10, visibility: "public" };
const auction = { code: "AB2C3D4", name: "Surat Auction", organizerName: "Ann", city: "Surat", startsAt: null, logoUrl: "", status: "done", practice: false, registration: false, teams: [] };

let tournaments: jest.SpyInstance;
beforeEach(() => {
  localStorage.clear();
  mockNavigate.mockClear();
  tournaments = jest.spyOn(ExploreService, "tournaments").mockResolvedValue({ tournaments: [cup], pagination: meta } as any);
  jest.spyOn(ExploreService, "players").mockResolvedValue({ players: [], pagination: { ...meta, total: 0 } } as any);
  jest.spyOn(ExploreService, "live").mockResolvedValue({ matches: [], count: 0 });
  jest.spyOn(AuctionService, "search").mockResolvedValue([auction] as any);
  jest.spyOn(TournamentService, "getTournaments").mockResolvedValue({ tournaments: [{ ...cup, visibility: "private" }] } as any);
  jest.spyOn(AuthService, "isLoggedIn").mockReturnValue(false);
});
afterEach(() => jest.restoreAllMocks());

const page = () => render(<SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}><SearchPage /></SWRConfig>);
const type = (text: string) => fireEvent.change(screen.getByRole("textbox", { name: "Search" }), { target: { value: text } });

test("one search finds tournaments and auctions, and hides what has nothing", async () => {
  mockKey = "a";
  page();
  expect(screen.getByText("Leaderboards")).toBeInTheDocument();
  type("surat");
  expect(await screen.findByText("Surat Cup")).toBeInTheDocument();
  fireEvent.click(await screen.findByText("Surat Auction"));
  expect(mockNavigate).toHaveBeenCalledWith("/auction/AB2C3D4", undefined);
  await waitFor(() => expect(screen.queryByRole("region", { name: "Players" })).toBeNull());
  expect(JSON.parse(localStorage.getItem("csc-recent-searches") ?? "[]")).toEqual(["surat"]);
});

test("back from a result: the search is still there; opened anew it is empty", async () => {
  mockKey = "b";
  const { unmount } = page();
  type("surat");
  await screen.findByText("Surat Cup");
  unmount();
  const view = page();
  expect(screen.getByRole("textbox", { name: "Search" })).toHaveValue("surat");
  expect(await screen.findByText("Surat Cup")).toBeInTheDocument();
  view.unmount();
  mockKey = "c";
  page();
  expect(screen.getByRole("textbox", { name: "Search" })).toHaveValue("");
});

test("my own tournament comes once and opens my page of it", async () => {
  mockKey = "d";
  (AuthService.isLoggedIn as jest.Mock).mockReturnValue(true);
  page();
  type("surat");
  const section = await screen.findByRole("region", { name: "Tournaments" });
  await within(section).findByText("Surat Cup");
  fireEvent.click(within(section).getByText("Surat Cup"));
  expect(mockNavigate).toHaveBeenCalledWith("/tournaments/t1", undefined);
});

test("a part that fails can be tried again, the rest still shows", async () => {
  mockKey = "e";
  tournaments.mockRejectedValue(new Error("no"));
  page();
  type("surat");
  expect(await screen.findByText("This couldn't be loaded.")).toBeInTheDocument();
  expect(await screen.findByText("Surat Auction")).toBeInTheDocument();
  tournaments.mockResolvedValue({ tournaments: [cup], pagination: meta });
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Surat Cup")).toBeInTheDocument();
});

test("a code opens its match", () => {
  mockKey = "f";
  page();
  type("TABC234");
  fireEvent.click(screen.getByRole("button", { name: /Watch the match with ID TABC234/ }));
  expect(mockNavigate).toHaveBeenCalledWith("/join-game/TABC234", undefined);
});
