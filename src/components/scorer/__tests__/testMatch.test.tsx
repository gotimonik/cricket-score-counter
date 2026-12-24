import "@testing-library/jest-dom";
import "../../../i18n";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import CricketScorer from "../../CricketScorer";
import AuthService from "../../../services/AuthService";
import PlayerMatchService from "../../../services/PlayerMatchService";
import { putHandoff, type MatchHandoff } from "../../../utils/scorerDevice";

/* eslint-disable no-var */
var mockSearch = "handoff=ABC123";
var mockSent: Array<{ event: string; data: any }> = [];
/* eslint-enable no-var */
// eslint-disable-next-line no-var
var mockListeners: Record<string, (data: unknown) => void> = {};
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
jest.mock("../../AppBar", () => ({ onRain, onChangeOvers, onEndInning, onTestMatch }: Record<string, (() => void) | undefined>) => (
  <>
    {onRain && <button>rain</button>}
    {onChangeOvers && <button>overs</button>}
    {onEndInning && <button>end inning</button>}
    {onTestMatch && <button onClick={onTestMatch}>test menu</button>}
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
      useSearchParams: () => [new URLSearchParams(mockSearch)],
      useParams: () => ({}),
      Link: ({ children }: { children: unknown }) => children,
    };
  },
  { virtual: true },
);

const overs = (runs: number, wickets = 0) => {
  const balls = [...Array.from({ length: runs }, () => ({ type: "run", value: 1 })), ...Array.from({ length: wickets }, () => ({ type: "wicket", value: 0, wicketType: "bowled" }))];
  return Object.fromEntries(Array.from({ length: Math.ceil(balls.length / 6) }, (_, o) => [o, balls.slice(o * 6, o * 6 + 6)]));
};
/** Tigers bat first; no players, so ten wickets end an innings. `now` is the innings being played. */
const live = (now: [number, number], { before, first, days = 5 }: { before?: [number, number]; first?: [[number, number], [number, number]]; days?: number } = {}) => {
  const [score, wickets] = now;
  const legal = score + wickets;
  const batting = before ? "Lions" : "Tigers";
  const sum = (list: Array<[number, number]>) => list.reduce((n, [r]) => n + r, 0);
  const target = !before ? 0 : first ? first[0][0] + before[0] - first[1][0] + 1 : sum([before]) + 1;
  return {
    state: {
      gameId: "ABC123", score, wickets, targetScore: target, currentOver: Math.floor(legal / 6), currentBallOfOver: legal % 6, targetOvers: 90, totalBalls: 0,
      matchLengthMode: "overs", teams: ["Tigers", "Lions"], remainingBalls: 0, winningTeam: "", playerRosterByTeam: {},
      activePlayers: { striker: "", nonStriker: "", bowler: "" },
      recentEventsByTeams: { ...(before ? { Tigers: overs(...before) } : {}), [batting]: overs(score, wickets) },
      test: { days, day: 1, ...(first ? { first: { teams: ["Tigers", "Lions"], recentEventsByTeams: { Tigers: overs(...first[0]), Lions: overs(...first[1]) } } } : {}) },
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
};
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const menu = (name: string | RegExp) => {
  fireEvent.click(screen.getByText("test menu"));
  click(name);
};

beforeEach(() => {
  localStorage.clear();
  mockSent.length = 0;
  (global as any).fetch = jest.fn(() => Promise.reject(new Error("offline")));
});

test("no rain, overs or end-inning buttons in a Test match, and no limit on overs", async () => {
  await open(live([540, 3]));
  expect(screen.queryByText("rain")).toBeNull();
  expect(screen.queryByText("overs")).toBeNull();
  expect(screen.queryByText("end inning")).toBeNull();
  fireEvent.click(screen.getByText("one"));
  await waitFor(() => expect(last()).toMatchObject({ score: 541, winningTeam: "" }));
  expect(screen.getByText("(90.4 ov)")).toBeInTheDocument();
  expect(screen.getByText(/Day 1/)).toBeInTheDocument();
});

test("declare, then the other side bats and passes the score without winning", async () => {
  await open(live([4, 1]));
  menu(/Declare the innings/);
  click("Keep batting");
  menu(/Declare the innings/);
  expect(screen.getByText("Tigers 4/1d")).toBeInTheDocument();
  click("Lions bat next");
  await waitFor(() => expect(last()).toMatchObject({ score: 0, targetScore: 5, test: { declared: [1] } }));
  expect(screen.getByText(/Lions trail by 4 runs/)).toBeInTheDocument();
  for (let i = 0; i < 6; i += 1) {
    fireEvent.click(screen.getByText("one"));
    // eslint-disable-next-line no-loop-func
    await waitFor(() => expect(last().score).toBe(i + 1));
  }
  expect(last().winningTeam).toBe("");
  expect(screen.getByText(/Lions lead by 2 runs/)).toBeInTheDocument();
});

test("all out with a big lead: follow-on, the same side bats again", async () => {
  await open(live([20, 10], { before: [100, 10], days: 1 }));
  expect(await screen.findByText("Innings over")).toBeInTheDocument();
  expect(screen.getByText(/Tigers lead by 80, enough for the follow-on/)).toBeInTheDocument();
  click("Follow-on: Lions bat again");
  await waitFor(() => expect(last()).toMatchObject({ score: 0, wickets: 0, targetScore: 0, teams: ["Lions", "Tigers"], test: { followOn: true, first: { teams: ["Tigers", "Lions"] } } }));
  expect(last().recentEventsByTeams).toEqual({ Lions: {} });
  expect(screen.getByText(/Lions trail by 80 runs/)).toBeInTheDocument();
  expect(screen.getByText("Tigers 100 · Lions 20 & 0/0")).toBeInTheDocument();
});

test("the last ball can be taken back at the innings break", async () => {
  await open(live([20, 10], { before: [30, 10] }));
  click("Undo last ball");
  await waitFor(() => expect(last()).toMatchObject({ score: 20, wickets: 9 }));
  expect(screen.queryByText("Innings over")).toBeNull();
});

test("no follow-on for a small lead: a third innings, then a target over all innings", async () => {
  await open(live([20, 10], { before: [30, 10] }));
  expect(screen.queryByText(/Follow-on/)).toBeNull();
  click("Tigers bat next");
  await waitFor(() => expect(last()).toMatchObject({ targetScore: 0, teams: ["Tigers", "Lions"] }));
  fireEvent.click(screen.getByText("one"));
  await waitFor(() => expect(last().score).toBe(1));
  menu(/Declare the innings/);
  expect(screen.getByText("Lions need 12 runs to win")).toBeInTheDocument();
  click(/Start the chase/);
  await waitFor(() => expect(last()).toMatchObject({ targetScore: 12, score: 0, test: { declared: [3] } }));
});

test("winning run in the fourth innings", async () => {
  await open(live([10, 2], { before: [1, 10], first: [[30, 10], [20, 10]] }));
  expect(last().winningTeam).toBe("");
  fireEvent.click(screen.getByText("one"));
  await waitFor(() => expect(last().score).toBe(11));
  fireEvent.click(screen.getByText("one"));
  await waitFor(() => expect(last().winningTeam).toBe("Lions"));
  expect((await screen.findAllByText("Lions won by 8 wickets")).length).toBeGreaterThan(0);
});

test("the finished innings are sent until the server has them, and again when it asks or after a disconnect", async () => {
  await open(live([3, 2], { before: [1, 10], first: [[30, 10], [20, 10]] }));
  const kept = (id: string) => act(() => mockListeners.INNINGS_KEPT(JSON.stringify({ gameId: "ABC123", id })));
  const one = async (score: number) => {
    fireEvent.click(screen.getByText("one"));
    await waitFor(() => expect(last().score).toBe(score));
  };
  const { firstId } = last();
  expect(firstId).toBeTruthy();
  await one(4);
  expect(last().test.first).toBeTruthy();
  kept(firstId);
  await one(5);
  expect(last().firstId).toBe(firstId);
  expect(last().test.first).toBeUndefined();
  kept("");
  expect(last()).toMatchObject({ score: 5, test: { first: { teams: ["Tigers", "Lions"] } } });
  kept(firstId);
  await one(6);
  expect(last().test.first).toBeUndefined();
  act(() => mockListeners.disconnect(undefined));
  await one(7);
  expect(last().test.first).toBeTruthy();
});

test("balls scored too fast: two warnings, then scoring waits for an answer", async () => {
  await open(live([30, 0]));
  let score = 30;
  const fast = async () => {
    for (let i = 0; i < 6; i += 1) {
      fireEvent.click(screen.getByText("one"));
      score += 1;
      const now = score;
      await waitFor(() => expect(last().score).toBe(now));
    }
  };
  await fast();
  expect(await screen.findByText(/That was quick: 6 balls in 5 seconds/)).toBeInTheDocument();
  click("Undo");
  score -= 1;
  await waitFor(() => expect(last().score).toBe(score));
  await fast();
  expect(await screen.findByText(/Very fast again/)).toBeInTheDocument();
  await fast();
  expect(await screen.findByText("Scoring is paused")).toBeInTheDocument();
  fireEvent.click(screen.getByText("one"));
  expect(last().score).toBe(score);
  click("It was a mistake");
  await waitFor(() => expect(screen.queryByText("Scoring is paused")).toBeNull());
  click("Undo");
  await waitFor(() => expect(last().score).toBe(score - 1));
  click("Undo");
  await waitFor(() => expect(last().score).toBe(score - 2));
  score -= 2;
  await fast();
  await fast();
  await fast();
  expect(await screen.findByText("Scoring is paused")).toBeInTheDocument();
  click("I'm catching up");
  await waitFor(() => expect(screen.queryByText("Scoring is paused")).toBeNull());
  await fast();
  await fast();
  expect(screen.queryByText(/That was quick/)).toBeNull();
}, 30000);

test("a dummy match plays by itself, and is never saved", async () => {
  jest.useFakeTimers();
  // Signed in: a real match would be saved after every over.
  const login = jest.spyOn(AuthService, "isLoggedIn").mockReturnValue(true);
  const saveMatch = jest.spyOn(PlayerMatchService, "saveMatch");
  const savePlayers = jest.spyOn(PlayerMatchService, "savePlayers");
  localStorage.setItem("cricket-match-state", "the real match");
  mockSearch = "handoff=ABC123&dummy=test4";
  render(<CricketScorer />);

  await act(async () => {
    jest.advanceTimersByTime(100);
  });
  expect(screen.getByText("Dummy match: nothing is saved")).toBeInTheDocument();
  const { score, currentOver } = last();
  expect(last().dummy).toBe(true);
  click("Play fast");
  // Three overs and more, with new bowlers picked on the way.
  for (let i = 0; i < 24; i += 1) {
    await act(async () => {
      jest.advanceTimersByTime(130);
    });
  }
  expect(last().currentOver).toBeGreaterThanOrEqual(currentOver + 3);
  expect(last().score).toBeGreaterThanOrEqual(score);
  click("Stop");
  jest.useRealTimers();
  expect(localStorage.getItem("cricket-match-state")).toBe("the real match");
  expect(saveMatch).not.toHaveBeenCalled();
  expect(savePlayers).not.toHaveBeenCalled();
  login.mockRestore();
  mockSearch = "handoff=ABC123";
});

test("a tie is the end: no super over", async () => {
  await open(live([11, 10], { before: [1, 10], first: [[30, 10], [20, 10]] }));
  await waitFor(() => expect(last().winningTeam).toBe("Tied"));
  expect(await screen.findByText("Both teams made exactly the same number of runs.")).toBeInTheDocument();
  expect(screen.queryByText("Start Super Over")).toBeNull();
  expect(screen.getByRole("button", { name: "Finish Game" })).toBeInTheDocument();
});

test("the side behind can't close its second innings", async () => {
  await open(live([5, 2], { first: [[20, 10], [30, 10]] }));
  fireEvent.click(screen.getByText("test menu"));
  expect(screen.queryByRole("button", { name: /Declare the innings/ })).toBeNull();
});

test("stumps, the next day starts with the first ball, and a draw that is taken back", async () => {
  await open(live([4, 1], { days: 2 }));
  menu(/End of day 1/);
  await waitFor(() => expect(last().test).toMatchObject({ day: 1, pause: "stumps" }));
  expect(screen.getByText(/Day 1 · Stumps/)).toBeInTheDocument();
  fireEvent.click(screen.getByText("one"));
  await waitFor(() => expect(last().score).toBe(5));
  expect(last().test).toEqual({ days: 2, day: 2 });
  menu(/End of day 2/);
  fireEvent.click(screen.getByText("test menu"));
  expect(screen.getByText(/That was the last day/)).toBeInTheDocument();
  click(/End the match as a draw/);
  click("End as a draw");
  await waitFor(() => expect(last().winningTeam).toBe("Draw"));
  expect((await screen.findAllByText("Match drawn")).length).toBeGreaterThan(0);
  click("Not a draw, go back");
  await waitFor(() => expect(last().winningTeam).toBe(""));
});
