import "@testing-library/jest-dom";
import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import superOverMatch from "../../utils/__tests__/fixtures/superOverMatch.json";
import ViewCricketScorer from "../ViewCricketScorer";

// Fake live socket: records mockListeners so the test can push score updates.
// eslint-disable-next-line no-var
var mockListeners: Record<string, (data: unknown) => void> = {};
jest.mock("../../services/WebSocketService", () => ({
  __esModule: true,
  default: class FakeWebSocketService {
    isLoading() { return false; }
    hasConnectionError() { return false; }
    isConnected() { return true; }
    sendOnEveryConnect() {}
    send() {}
    startListening(event: string, cb: (data: unknown) => void) { mockListeners[event] = cb; }
    stopListening() {}
    close() {}
  },
}));
jest.mock("../AppBar", () => () => null);
// CRA's Jest can't load react-router 7; the page only needs these hooks.
// eslint-disable-next-line no-var
var mockCode = "";
jest.mock(
  "react-router-dom",
  () => ({
    useParams: () => ({ gameId: mockCode }),
    useNavigate: () => jest.fn(),
    useLocation: () => ({ pathname: `/join-game/${mockCode}`, search: "", state: null }),
    Link: ({ children }: { children: unknown }) => children,
  }),
  { virtual: true },
);
// Fills in {{name}} like the real app does.
jest.mock("react-i18next", () => {
  const t = (text: string, values: Record<string, unknown> = {}) => text.replace(/{{(\w+)}}/g, (_, key) => String(values[key]));
  return { useTranslation: () => ({ t }) };
});
jest.mock("../MetaHelmet", () => () => null);

const savedMatch = {
  code: "TABC234",
  status: "in_progress",
  tournamentName: "Pune Premier League",
  team1: { name: "Tigers", logoUrl: "" },
  team2: { name: "Lions", logoUrl: "" },
  winnerTeamName: "",
  resultText: "",
  snapshot: {
    score: 42, wickets: 1, teams: ["Tigers", "Lions"], currentOver: 3, currentBallOfOver: 0,
    targetOvers: 5, totalBalls: 30, remainingBalls: 12, winningTeam: "", targetScore: 0,
    recentEvents: {}, recentEventsByTeams: {},
  },
};

const renderAt = (code: string) => {
  mockCode = code;
  return render(<ViewCricketScorer />);
};

beforeEach(() => {
  localStorage.clear();
  Object.keys(mockListeners).forEach((key) => delete mockListeners[key]);
  (global as any).fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ match: savedMatch }) });
});

test("a shared tournament match shows the saved score, then switches to live updates", async () => {
  renderAt("TABC234");
  expect(await screen.findByText("Pune Premier League")).toBeInTheDocument();
  expect((global as any).fetch).toHaveBeenCalledWith(expect.stringContaining("/api/v1/live/TABC234"));
  await waitFor(() => expect(screen.getAllByText("42/1").length).toBeGreaterThan(0));
  expect(screen.getByText(/Score saved at the end of the last over/)).toBeInTheDocument();

  act(() => {
    mockListeners.GAME_SCORE_UPDATED(
      JSON.stringify({ ...savedMatch.snapshot, score: 50, wickets: 2, currentBallOfOver: 2, gameId: "TABC234" }),
    );
  });
  await waitFor(() => expect(screen.getAllByText("50/2").length).toBeGreaterThan(0));
  expect(screen.queryByText(/Score saved at the end of the last over/)).not.toBeInTheDocument();
  expect(screen.getByText(/LIVE/)).toBeInTheDocument();
});

test("a finished tournament match shows the final result", async () => {
  (global as any).fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ match: { ...savedMatch, status: "completed", resultText: "Tigers won by 12 runs" } }),
  });
  renderAt("TABC234");
  expect(await screen.findByText(/Final · Tigers won by 12 runs/)).toBeInTheDocument();
  await waitFor(() => expect(screen.getAllByText("42/1").length).toBeGreaterThan(0));
});

test("casual game codes don't call the tournament API", async () => {
  renderAt("ABC123");
  await act(async () => {
    await new Promise((r) => setTimeout(r, 50));
  });
  expect((global as any).fetch).not.toHaveBeenCalled();
  expect(screen.queryByText("Pune Premier League")).not.toBeInTheDocument();
});

test("a match decided by a super over shows it, split into tabs", async () => {
  (global as any).fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      match: {
        ...savedMatch,
        code: "TBE3E22",
        status: "completed",
        team1: { name: "JAYESH ELEVEN", logoUrl: "" },
        team2: { name: "RAHUL ELEVEN", logoUrl: "" },
        winnerTeamName: "JAYESH ELEVEN",
        resultText: "Match tied. JAYESH ELEVEN won the Super Over (JAYESH ELEVEN won by 7 wickets).",
        snapshot: superOverMatch,
      },
    }),
  });
  renderAt("TBE3E22");
  // (The result pop-up is open on top, hence `hidden: true` below.)
  // Score bar: the super over chase; summary: the tied match and the super over.
  await waitFor(() => expect(screen.getAllByText("18/0").length).toBeGreaterThan(0));
  const summary = await screen.findByTestId("super-over-summary");
  expect(within(summary).getAllByText("140/1").length).toBeGreaterThan(0);
  expect(within(summary).getByText("13/0")).toBeInTheDocument();
  expect(within(summary).getByText("Tied")).toBeInTheDocument();
  expect(within(summary).getByText(/won/)).toBeInTheDocument();

  fireEvent.click(screen.getByRole("tab", { name: "Commentary", hidden: true }));
  expect(await screen.findByText("Super Over · JAYESH ELEVEN")).toBeInTheDocument();
  expect(screen.getByText("Super Over · RAHUL ELEVEN")).toBeInTheDocument();
  expect(screen.queryByTestId("super-over-summary")).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("tab", { name: "Scorecard", hidden: true }));
  expect(await screen.findByRole("heading", { name: "Super Over", hidden: true })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Match", hidden: true })).toBeInTheDocument();
});

const inningsBreak = {
  score: 104, wickets: 7, teams: ["Tigers", "Lions"], currentOver: 5, currentBallOfOver: 0,
  targetOvers: 5, totalBalls: 30, remainingBalls: 0, isInningsBallsComplete: true, winningTeam: "", targetScore: 0,
  recentEvents: {}, recentEventsByTeams: {},
};

test("opening a match during the innings break shows the target, with nothing in the way", async () => {
  (global as any).fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ match: { ...savedMatch, snapshot: inningsBreak } }) });
  renderAt("TABC234");
  expect(await screen.findByText("Lions need 105 runs to win")).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("the innings ends while watching: the pop-up can be closed", async () => {
  renderAt("TABC234");
  await waitFor(() => expect(screen.getAllByText("42/1").length).toBeGreaterThan(0));
  act(() => {
    mockListeners.GAME_SCORE_UPDATED(JSON.stringify({ ...inningsBreak, gameId: "TABC234" }));
  });
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByRole("button", { name: "Home" })).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole("button", { name: "Keep watching" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(screen.getByText("Lions need 105 runs to win")).toBeInTheDocument();
});
