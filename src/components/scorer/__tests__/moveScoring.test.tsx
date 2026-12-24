import "@testing-library/jest-dom";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import CricketScorer from "../../CricketScorer";
import ScorerService from "../../../services/ScorerService";
import { putHandoff, type MatchHandoff } from "../../../utils/scorerDevice";

/* eslint-disable no-var */
var mockListeners: Record<string, (data: unknown) => void> = {};
var mockSent: Array<{ event: string; data: any }> = [];
var mockNavigate = jest.fn();
/* eslint-enable no-var */
jest.mock("../../../services/WebSocketService", () => ({
  __esModule: true,
  default: class {
    isLoading() { return false; }
    isConnected() { return true; }
    sendOnEveryConnect() {}
    resendOnReconnect() {}
    send(event: string, data: unknown) { mockSent.push({ event, data }); }
    startListening(event: string, cb: (data: unknown) => void) { mockListeners[event] = cb; }
    stopListening() {}
    close() {}
  },
}));
jest.mock("../../AppBar", () => ({ onMoveScoring }: { onMoveScoring?: () => void }) => (onMoveScoring ? <button onClick={onMoveScoring}>move</button> : null));
jest.mock("../../MetaHelmet", () => () => null);
jest.mock("../../../hooks/useNavigationEvents", () => () => undefined);
jest.mock("../../../hooks/useAdMob", () => ({ useAdMob: () => ({}) }));
jest.mock(
  "react-router-dom",
  () => ({
    useNavigate: () => mockNavigate,
    useLocation: () => ({ pathname: "/create-game", search: "?handoff=ABC123", state: null }),
    useSearchParams: () => [new URLSearchParams("handoff=ABC123")],
    useParams: () => ({}),
    Link: ({ children }: { children: unknown }) => children,
  }),
  { virtual: true },
);

const ball = (value: number, bowler = "Xi") => ({ type: "run", value, striker: "Ana", nonStriker: "Ben", bowler });
const live = (balls: number, extra: object = {}) =>
  ({
    state: {
      gameId: "ABC123", score: balls, targetScore: 0, wickets: 0, currentOver: Math.floor(balls / 6), currentBallOfOver: balls % 6,
      targetOvers: 5, totalBalls: 30, matchLengthMode: "overs", teams: ["Tigers", "Lions"], remainingBalls: 0, winningTeam: "",
      playerRosterByTeam: { Tigers: ["Ana", "Ben", "Cy"], Lions: ["Xi", "Yo", "Zed"] },
      activePlayers: { striker: "Ana", nonStriker: "Ben", bowler: "Xi" },
      recentEventsByTeams: { Tigers: { 0: Array.from({ length: balls }, () => ball(1)) } },
      ...extra,
    },
    setup: null,
    clientMatchId: "CM1",
  }) as unknown as MatchHandoff;
const updates = () => mockSent.filter((m) => m.event === "GAME_SCORE_UPDATE").map((m) => m.data);

beforeEach(() => {
  localStorage.clear();
  mockSent.length = 0;
  mockNavigate.mockClear();
  (global as any).fetch = jest.fn(() => Promise.reject(new Error("offline")));
});
afterEach(() => jest.restoreAllMocks());

test("a match taken over carries on, stops when it moves on, and can come back", async () => {
  putHandoff("ABC123", live(4));
  render(<CricketScorer />);
  await waitFor(() => expect(updates().length).toBeGreaterThan(0));
  expect(updates()[0]).toMatchObject({ gameId: "ABC123", score: 4, currentBallOfOver: 4 });
  expect(updates()[0].scorerDevice).toMatch(/^[0-9a-f]{32}$/);

  // Another phone takes it.
  act(() => mockListeners.SCORER_MOVED(JSON.stringify({ gameId: "ABC123", reason: "moved" })));
  expect(await screen.findByText("Scoring moved to another phone")).toBeInTheDocument();
  const before = updates().length;

  // Refused first, then allowed: this phone gets the other one's latest score.
  const claim = jest.spyOn(ScorerService, "claim").mockRejectedValueOnce(new Error("Not allowed"));
  fireEvent.click(screen.getByRole("button", { name: "Score here again" }));
  expect(await screen.findByText("Not allowed")).toBeInTheDocument();
  expect(updates()).toHaveLength(before);
  claim.mockResolvedValueOnce(live(5));
  fireEvent.click(screen.getByRole("button", { name: "Score here again" }));
  await waitFor(() => expect(updates().slice(-1)[0].score).toBe(5));
  await waitFor(() => expect(screen.queryByText("Scoring moved to another phone")).not.toBeInTheDocument());
});

test("moved between overs: the new phone picks the next bowler", async () => {
  putHandoff("ABC123", live(6, { activePlayers: { striker: "Ben", nonStriker: "Ana", bowler: "" } }));
  render(<CricketScorer />);
  expect(await screen.findByText("Who bowls next?")).toBeInTheDocument();
  await waitFor(() => expect(updates().length).toBeGreaterThan(0));
  expect(updates().slice(-1)[0].activePlayers.bowler).toBe("");
});

test("after a refresh it asks the server for the latest state", async () => {
  const claim = jest.spyOn(ScorerService, "claim").mockResolvedValue(live(3));
  render(<CricketScorer />);
  await waitFor(() => expect(updates().slice(-1)[0]?.score).toBe(3));
  expect(claim).toHaveBeenCalledWith("ABC123");
});
