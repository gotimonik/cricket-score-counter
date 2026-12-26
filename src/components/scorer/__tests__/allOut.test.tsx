import "@testing-library/jest-dom";
import "../../../i18n";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import CricketScorer from "../../CricketScorer";
import { putHandoff, type MatchHandoff } from "../../../utils/scorerDevice";

/* eslint-disable no-var */
var mockSent: Array<{ event: string; data: any }> = [];
/* eslint-enable no-var */
jest.mock("../../../services/WebSocketService", () => ({
  __esModule: true,
  default: class {
    isLoading() { return false; }
    isConnected() { return true; }
    sendOnEveryConnect() {}
    resendOnReconnect() {}
    send(event: string, data: unknown) { mockSent.push({ event, data }); }
    startListening() {}
    stopListening() {}
    close() {}
  },
}));
jest.mock("../../AppBar", () => ({ onRain, onChangeOvers }: { onRain?: () => void; onChangeOvers?: () => void }) => (
  <>
    {onRain && <button onClick={onRain}>rain</button>}
    {onChangeOvers && <button>overs</button>}
  </>
));
jest.mock("../../ScoringKeypad", () => ({ onEvent, onUndo }: { onEvent: (type: string, value: number) => void; onUndo: () => void }) => (
  <>
    <button onClick={() => onEvent("wicket", 0)}>wicket</button>
    <button onClick={onUndo}>undo</button>
  </>
));
jest.mock("../../MetaHelmet", () => () => null);
jest.mock("../../../hooks/useNavigationEvents", () => () => undefined);
jest.mock("../../../hooks/useAdMob", () => ({ useAdMob: () => ({ showInterstitial: () => undefined }) }));
jest.mock(
  "react-router-dom",
  () => {
    const navigate = () => undefined;
    return {
      useNavigate: () => navigate,
      useLocation: () => ({ pathname: "/create-game", search: "?handoff=ABC123", state: null }),
      useSearchParams: () => [new URLSearchParams("handoff=ABC123")],
      useParams: () => ({}),
      Link: ({ children }: { children: unknown }) => children,
    };
  },
  { virtual: true },
);

const overs = (n: number, perBall: number) =>
  Object.fromEntries(
    Array.from({ length: Math.ceil(n / 6) }, (_, o) => [o, Array.from({ length: Math.min(6, n - o * 6) }, () => ({ type: "run", value: perBall }))]),
  );
const wicket = { type: "wicket", value: 0 };
/** 20 overs a side, no players. Tigers (6 play) bat; or Lions (4 play) chase 61. */
const live = (wickets: number, chasing = false, allOutAt: Record<string, number> | undefined = { Tigers: 5, Lions: 3 }) => {
  const now = { 0: [...Array.from({ length: wickets }, () => wicket), { type: "run", value: 4 }] };
  return {
    state: {
      gameId: "ABC123", score: 4, targetScore: chasing ? 61 : 0, wickets, currentOver: 0, currentBallOfOver: wickets + 1,
      targetOvers: 20, totalBalls: 120, matchLengthMode: "overs", teams: ["Tigers", "Lions"], remainingBalls: chasing ? 119 - wickets : 0,
      winningTeam: "", playerRosterByTeam: {}, activePlayers: { striker: "", nonStriker: "", bowler: "" }, allOutAt,
      recentEventsByTeams: chasing ? { Tigers: overs(60, 1), Lions: now } : { Tigers: now },
    },
    setup: null,
    clientMatchId: "CM1",
  } as unknown as MatchHandoff;
};
const last = () => mockSent.filter((m) => m.event === "GAME_SCORE_UPDATE").slice(-1)[0]?.data;
const open = async (handoff: MatchHandoff) => {
  putHandoff("ABC123", handoff);
  render(<CricketScorer />);
  await waitFor(() => expect(last()?.wickets).toBe((handoff.state as any).wickets));
};
const takeWicket = async () => {
  const before = last().wickets;
  fireEvent.click(screen.getByText("wicket"));
  fireEvent.click(await screen.findByRole("button", { name: /save|confirm|done/i }));
  await waitFor(() => expect(last().wickets).toBe(before + 1));
};

beforeEach(() => {
  localStorage.clear();
  mockSent.length = 0;
  (global as any).fetch = jest.fn(() => Promise.reject(new Error("offline")));
});

test("first innings: ends at the team's own number of wickets, which viewers get too", async () => {
  await open(live(3));
  await takeWicket();
  expect(screen.queryByText(/Target Ready/)).toBeNull();
  await takeWicket();
  expect(await screen.findByText(/Target Ready/)).toBeInTheDocument();
  expect(last().allOutAt).toEqual({ Tigers: 5, Lions: 3 });
});

test("the chase: the other team's number counts, and all out loses the match", async () => {
  await open(live(2, true));
  await takeWicket();
  await waitFor(() => expect(last().winningTeam).toBe("Tigers"));
});

test("a match from before this: still ten wickets", async () => {
  const old = live(5);
  delete (old.state as any).allOutAt;
  await open(old);
  expect(screen.queryByText(/Target Ready/)).toBeNull();
});
