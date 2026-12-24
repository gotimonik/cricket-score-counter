import "@testing-library/jest-dom";
import "../../../i18n";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
    <button onClick={() => onEvent("run", 1)}>one</button>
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
/** 20 overs a side, no players. Tigers made 120; Lions are chasing when `chase` is set. */
const live = (first: number, chase?: number) => {
  const now = chase ?? first;
  return {
    state: {
      gameId: "ABC123", score: now, targetScore: chase === undefined ? 0 : 121, wickets: 0, currentOver: Math.floor(now / 6), currentBallOfOver: now % 6,
      targetOvers: 20, totalBalls: 120, matchLengthMode: "overs", teams: ["Tigers", "Lions"], remainingBalls: chase === undefined ? 0 : 120 - chase,
      winningTeam: "", playerRosterByTeam: {}, activePlayers: { striker: "", nonStriker: "", bowler: "" },
      recentEventsByTeams: { Tigers: overs(first, 1), ...(chase === undefined ? {} : { Lions: overs(chase, 1) }) },
    },
    setup: null,
    clientMatchId: "CM1",
  } as unknown as MatchHandoff;
};
const last = () => mockSent.filter((m) => m.event === "GAME_SCORE_UPDATE").slice(-1)[0]?.data;
const open = async (handoff: MatchHandoff) => {
  putHandoff("ABC123", handoff);
  render(<CricketScorer />);
  await waitFor(() => expect(last()?.score).toBe((handoff.state as any).score));
  fireEvent.click(screen.getByText("rain"));
};
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  localStorage.clear();
  mockSent.length = 0;
  (global as any).fetch = jest.fn(() => Promise.reject(new Error("offline")));
});

test("rain in the chase: fewer overs, a new target, and undo takes it back", async () => {
  await open(live(120, 60));
  fireEvent.click(screen.getByLabelText(/Average run rate/));
  fireEvent.change(screen.getByLabelText("Overs"), { target: { value: "15" } });
  expect(screen.getByText(/Target 91 · Average run rate/)).toBeInTheDocument();
  click("Use this target");
  await waitFor(() => expect(last()).toMatchObject({ targetScore: 91, totalBalls: 90, targetOvers: 15, remainingBalls: 30 }));
  expect(screen.getByText(/\(run rate method\)/)).toBeInTheDocument();

  // A ball, undo the ball, then undo the rain.
  fireEvent.click(screen.getByText("one"));
  await waitFor(() => expect(last()).toMatchObject({ score: 61, remainingBalls: 29 }));
  fireEvent.click(screen.getByText("undo"));
  await waitFor(() => expect(last()).toMatchObject({ score: 60, targetScore: 91, remainingBalls: 30 }));
  fireEvent.click(screen.getByText("undo"));
  await waitFor(() => expect(last()).toMatchObject({ score: 60, targetScore: 121, totalBalls: 120, remainingBalls: 60 }));
  expect(last().rain).toBeUndefined();
});

test("the umpires' target wins over the sums", async () => {
  await open(live(120, 60));
  fireEvent.click(screen.getByLabelText("Type the umpires' target"));
  expect(screen.getByRole("button", { name: "Use this target" })).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Target (runs to win)"), { target: { value: "99" } });
  click("Use this target");
  await waitFor(() => expect(last()).toMatchObject({ targetScore: 99, totalBalls: 120, rain: { method: "umpires", firstRuns: 120 } }));
});

test("the match can't go on: a result by the par score", async () => {
  await open(live(120, 65));
  fireEvent.click(screen.getByLabelText("The match can't go on"));
  fireEvent.click(screen.getByLabelText(/Average run rate/));
  expect(screen.getByTestId("rain-result")).toHaveTextContent("Match tied (run rate method)");
  fireEvent.click(screen.getByLabelText("Type the umpires' par score"));
  fireEvent.change(screen.getByLabelText("Par score"), { target: { value: "60" } });
  expect(screen.getByTestId("rain-result")).toHaveTextContent("Lions won by 5 runs");
  click("Finish with this result");
  click("End the match");
  await waitFor(() => expect(last()).toMatchObject({ winningTeam: "Lions", targetScore: 61, totalBalls: 65, remainingBalls: 0, rain: { stopped: true } }));
  expect(await screen.findByText("Lions won by 5 runs (revised target)")).toBeInTheDocument();
});

test("level with par when rain ends it: a tie, no super over", async () => {
  await open(live(120, 65));
  fireEvent.click(screen.getByLabelText("The match can't go on"));
  fireEvent.click(screen.getByLabelText(/Average run rate/));
  click("Finish with this result");
  click("End the match");
  expect(await screen.findByText("Match tied (run rate method)")).toBeInTheDocument();
  expect(screen.queryByText("Start Super Over")).not.toBeInTheDocument();
  click("Finish Game");
  await waitFor(() => expect(JSON.parse(localStorage.getItem("cricket-completed-matches") ?? "[]")[0]).toMatchObject({ winningTeam: "Tied", resultText: "Match tied (run rate method)" }));
});

test("no result, from the first innings", async () => {
  await open(live(20));
  fireEvent.click(screen.getByLabelText("The match can't go on"));
  expect(screen.queryByText("Finish with this result")).not.toBeInTheDocument();
  click("No result");
  click("End the match");
  await waitFor(() => expect(last()).toMatchObject({ winningTeam: "No result", score: 20 }));
  expect(await screen.findByText("Rain ended the match. The scores are kept.")).toBeInTheDocument();
  click("Finish Game");
  await waitFor(() => expect(JSON.parse(localStorage.getItem("cricket-completed-matches") ?? "[]")[0]).toMatchObject({ resultText: "No result" }));
});

test("rain ends the first innings: the target is worked out, and the overs can change at the break", async () => {
  await open(live(63));
  fireEvent.click(screen.getByLabelText("This innings can't go on, the chase can"));
  click("End the innings");
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText(/Revised target \d+ from 10 overs \(DLS method\)/)).toBeInTheDocument();
  expect(last()).toMatchObject({ targetScore: 0, totalBalls: 63 });
  // The menu's plain "Change Overs" is gone once rain has changed the match.
  expect(screen.queryByText("overs")).not.toBeInTheDocument();

  click("Rain: overs and target");
  fireEvent.click(screen.getByLabelText(/Average run rate/));
  fireEvent.change(screen.getByLabelText("Overs"), { target: { value: "5" } });
  click("Start the chase");
  await waitFor(() => expect(last()).toMatchObject({ score: 0, targetScore: 31, totalBalls: 30, remainingBalls: 30, rain: { firstRuns: 63, firstBalls: 63 } }));
});

test("fewer overs for both during the first innings, and back", async () => {
  await open(live(20));
  fireEvent.change(screen.getByLabelText("Overs"), { target: { value: "12" } });
  click("Change to 12 overs");
  await waitFor(() => expect(last()).toMatchObject({ totalBalls: 72, targetOvers: 12, targetScore: 0 }));
  fireEvent.click(screen.getByText("undo"));
  await waitFor(() => expect(last()).toMatchObject({ score: 20, totalBalls: 120, targetOvers: 20 }));
  expect(last().rain).toBeUndefined();
});

test("a rain-hit tie goes to a super over, which starts without the rain", async () => {
  await open(live(120, 60));
  fireEvent.click(screen.getByLabelText(/Average run rate/));
  fireEvent.change(screen.getByLabelText("Overs"), { target: { value: "11" } });
  click("Use this target");
  await waitFor(() => expect(last()).toMatchObject({ targetScore: 67, remainingBalls: 6 }));
  for (let i = 1; i <= 6; i += 1) {
    fireEvent.click(screen.getByText("one"));
    // eslint-disable-next-line no-loop-func
    await waitFor(() => expect(last().score).toBe(60 + i));
  }
  click("Start Super Over");
  await waitFor(() => expect(last()).toMatchObject({ score: 0, targetScore: 0, totalBalls: 6, superOverContext: { regulation: { targetScore: 67, rain: { firstRuns: 120 } } } }));
  expect(last().rain).toBeUndefined();
  expect(screen.queryByText("rain")).not.toBeInTheDocument();
});

test("a match moved to this phone keeps its rain, and it can still be taken back here", async () => {
  const moved = live(120, 60) as any;
  Object.assign(moved.state, {
    targetScore: 91, totalBalls: 90, targetOvers: 15, remainingBalls: 30,
    rain: {
      method: "run-rate", g50: 200, firstRuns: 120, firstBalls: 120,
      cuts: [{ innings: 2, before: 120, after: 90, bowled: 60, wickets: 0, events: 60, undo: { kept: 0, targetScore: 121 } }],
    },
  });
  await open(moved);
  expect(last()).toMatchObject({ targetScore: 91, rain: { firstRuns: 120 } });
  click("Take it back");
  await waitFor(() => expect(last()).toMatchObject({ targetScore: 121, totalBalls: 120, remainingBalls: 60 }));
});
