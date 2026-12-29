import "@testing-library/jest-dom";
import React from "react";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import StreamOverlay from "../StreamOverlay";
import { encodeScoreStateForWire } from "../../utils/scoreStateWire";
import type { ScoreState } from "../../types/cricket";

// eslint-disable-next-line no-var
var mockListeners: Record<string, (data: unknown) => void> = {};
// eslint-disable-next-line no-var
var mockJoined: unknown[] = [];
jest.mock("../../services/WebSocketService", () => ({
  __esModule: true,
  default: class FakeWebSocketService {
    sendOnEveryConnect(event: string, data: unknown) { if (event === "GAME_JOIN") mockJoined.push(data); }
    send(event: string, data: unknown) { if (event === "GAME_JOIN") mockJoined.push(data); }
    startListening(event: string, cb: (data: unknown) => void) { mockListeners[event] = cb; }
    stopListening() {}
    close() {}
  },
}));
// eslint-disable-next-line no-var
var mockSearch = "";
// eslint-disable-next-line no-var
var mockGameId = "abc123";
// eslint-disable-next-line no-var
var mockNavigate = jest.fn();
jest.mock(
  "react-router-dom",
  () => ({
    useParams: () => ({ gameId: mockGameId }),
    useLocation: () => ({ pathname: "/overlay/abc123", search: mockSearch, state: null }),
    useNavigate: () => mockNavigate,
  }),
  { virtual: true },
);
jest.mock("react-helmet", () => ({ Helmet: () => null }));

const live: ScoreState = {
  score: 128, wickets: 3, targetScore: 0, currentOver: 15, currentBallOfOver: 2,
  targetOvers: 20, totalBalls: 120, teams: ["Tigers", "Lions"], remainingBalls: 28,
  winningTeam: "", recentEvents: {},
  recentEventsByTeams: {
    Tigers: {
      14: [
        { type: "run", value: 1, striker: "Rohit", bowler: "Starc" },
        { type: "run", value: 4, striker: "Gill", bowler: "Starc" },
        { type: "run", value: 6, striker: "Gill", bowler: "Starc" },
        { type: "run", value: 0, striker: "Gill", bowler: "Starc" },
      ],
      15: [
        { type: "wide", value: 1, striker: "Rohit", bowler: "Starc" },
        { type: "wicket", value: 0, striker: "Rohit", bowler: "Starc", outBatsman: "Rohit", wicketType: "bowled" },
        { type: "run", value: 2, striker: "Rohit", bowler: "Starc" },
      ],
    },
  },
  activePlayers: { striker: "Rohit", nonStriker: "Gill", bowler: "Starc" },
  playerScorecardByTeam: {
    Tigers: { batting: { Rohit: { runs: 45, balls: 30, fours: 4, sixes: 2, out: false }, Gill: { runs: 12, balls: 10, fours: 1, sixes: 0, out: false } }, bowling: {} },
    Lions: { batting: {}, bowling: { Starc: { balls: 20, runsConceded: 24, wickets: 2 } } },
  },
};

const push = (state: ScoreState) =>
  act(() => {
    mockListeners.GAME_SCORE_UPDATED?.(JSON.stringify(encodeScoreStateForWire(state)));
  });

// The private-link check: every key is valid unless a test says otherwise.
// eslint-disable-next-line no-var
var mockKeyValid = true;
beforeEach(() => {
  localStorage.clear();
  mockListeners = {};
  mockJoined = [];
  mockSearch = "?key=test-key";
  mockKeyValid = true;
  mockGameId = "abc123";
  global.fetch = jest.fn(async (url: RequestInfo | URL) => ({
    ok: true,
    json: async () =>
      String(url).includes("/overlay-key/check")
        ? { valid: mockKeyValid }
        : String(url).includes("/fixtures")
          ? mockFixtures
          : {},
  })) as unknown as typeof fetch;
});

test("joins the game and shows a waiting message before the first score", () => {
  render(<StreamOverlay />);
  expect(mockJoined).toEqual(["ABC123"]);
  expect(screen.getByText(/Connecting to match ABC123/)).toBeInTheDocument();
});

test("renders score, batters, bowler and last balls from a live update", () => {
  render(<StreamOverlay />);
  push(live);
  expect(screen.getByText("128/3")).toBeInTheDocument();
  expect(screen.getByText(/15\.2/)).toBeInTheDocument();
  expect(screen.getByText(/Rohit \*/)).toBeInTheDocument();
  expect(screen.getByText("Starc")).toBeInTheDocument();
  // Figures are rebuilt from the ball log on the receiving side.
  expect(screen.getByText(/^1-\d+ \(1\.0\)$/)).toBeInTheDocument();
  expect(screen.getByText("W")).toBeInTheDocument();
  expect(screen.getByText(/CRR 8\.35/)).toBeInTheDocument();
  expect(document.body.style.background).toBe("transparent");
});

test("shows the chase equation for the second innings", () => {
  render(<StreamOverlay />);
  push({ ...live, targetScore: 160, score: 130, currentOver: 15, currentBallOfOver: 2, recentEventsByTeams: {} });
  expect(screen.getByText("Need 30 off 28")).toBeInTheDocument();
  expect(screen.getByText(/RRR 6\.43/)).toBeInTheDocument();
});

test("players=0 hides batters and bowler; bg=green paints a chroma background", () => {
  mockSearch = "?key=test-key&players=0&bg=green";
  render(<StreamOverlay />);
  push(live);
  expect(screen.queryByText("Starc")).not.toBeInTheDocument();
  expect(document.body.style.background).toMatch(/rgb\(0, 177, 64\)|#00b140/);
});

test("bg accepts any hex colour for showing the score without a video", () => {
  mockSearch = "?key=test-key&bg=1e3a5f";
  render(<StreamOverlay />);
  push(live);
  expect(document.body.style.background).toMatch(/rgb\(30, 58, 95\)|#1e3a5f/);
});

test("the scorer's theme colours the overlay; one fixed in the link wins", () => {
  const hiInk = () => document.documentElement.style.getPropertyValue("--csc-hi-ink");
  const { unmount } = render(<StreamOverlay />);
  push({ ...live, overlayTheme: "royal" });
  expect(hiInk()).toBe("#FFD665");
  push({ ...live, overlayTheme: "violet" });
  expect(hiInk()).toBe("#ffa6db");
  unmount();
  expect(hiInk()).toBe("");
  mockSearch = "?key=test-key&theme=ocean";
  render(<StreamOverlay />);
  push({ ...live, overlayTheme: "royal" });
  expect(hiInk()).toBe("#7df0ea");
});

test("an unknown bg stays transparent", () => {
  mockSearch = "?key=test-key&bg=url(evil)";
  render(<StreamOverlay />);
  push(live);
  expect(document.body.style.background).toBe("transparent");
});

test("bar keeps a fixed design width whatever the names and scores are", () => {
  render(<StreamOverlay />);
  push(live);
  const bar = screen.getByTestId("stream-overlay");
  const width = bar.style.width;
  push({
    ...live,
    score: 7,
    teams: ["A very very long team name indeed", "Lions"],
    recentEventsByTeams: {},
    activePlayers: { striker: "Someone With An Extremely Long Name", nonStriker: "", bowler: "" },
  });
  expect(screen.getByTestId("stream-overlay").style.width).toBe(width);
});

test("portrait sources get the stacked layout", () => {
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 1080 });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: 1920 });
  render(<StreamOverlay />);
  push(live);
  expect(screen.getByTestId("stream-overlay").style.width).toBe("760px");
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 1024 });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: 768 });
});

test("x/y place the bar freely and keep it inside the frame", () => {
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 1920 });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: 1080 });
  mockSearch = "?key=test-key&x=100&y=0";
  render(<StreamOverlay />);
  push(live);
  const outer = screen.getByTestId("stream-overlay-frame");
  // Pushed to the top-right corner, but kept inside the 1920px frame.
  expect(parseFloat(outer.style.top)).toBeGreaterThanOrEqual(0);
  expect(parseFloat(outer.style.left) + 1920 * 0.8).toBeLessThanOrEqual(1920);
  expect(parseFloat(outer.style.left)).toBeGreaterThan(300);
});

test("the bar runs the full width of the stream unless it was moved, and shortens long names", () => {
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 1920 });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: 1080 });
  mockSearch = "?key=test-key";
  render(<StreamOverlay />);
  push({ ...live, activePlayers: { striker: "Rajanikant Kanani", nonStriker: "Gill", bowler: "Starc" } });
  const bar = screen.getByTestId("stream-overlay");
  expect(parseFloat(bar.style.width) * Number(/scale\((.+)\)/.exec(bar.style.transform)?.[1])).toBeCloseTo(1920);
  expect(screen.getByText(/^R\. Kanani/)).toBeInTheDocument();
  expect((window as unknown as { __cscOverlay: unknown }).__cscOverlay).toMatchObject({ status: "live", score: "128/3" });
});

test("editor preview shows sample data and follows settings sent by the editor", () => {
  mockSearch = "?key=test-key&preview=1";
  render(<StreamOverlay />);
  expect(screen.getByText("86/2")).toBeInTheDocument();
  act(() => {
    window.dispatchEvent(
      new MessageEvent("message", {
        origin: window.location.origin,
        data: { type: "csc-overlay-settings", settings: { players: false } },
      }),
    );
  });
  expect(screen.queryByText("Bowler")).not.toBeInTheDocument();
});

test("shows every delivery of the over, extras included", () => {
  const b = (type: "run" | "wide", value: number) => ({ type, value, striker: "Rohit", bowler: "Starc" });
  // The over that just finished had 8 deliveries (two wides); no ball of the
  // next over yet, so it stays on screen.
  const over = [b("run", 1), b("wide", 1), b("run", 1), b("run", 2), b("run", 0), b("wide", 1), b("run", 1), b("run", 2)];
  render(<StreamOverlay />);
  push({ ...live, currentOver: 1, currentBallOfOver: 0, recentEventsByTeams: { Tigers: { 0: over } } });
  expect(screen.getByText("Over 1")).toBeInTheDocument();
  expect(screen.getAllByText("wd")).toHaveLength(2);
  expect(screen.getAllByText("1")).toHaveLength(3);
  expect(screen.queryByText(/^\+/)).not.toBeInTheDocument();
});

test("a very long over keeps the column size and shows +n for the earliest balls", () => {
  const b = (type: "run" | "wide", value: number) => ({ type, value, striker: "Rohit", bowler: "Starc" });
  const over = [b("wide", 1), b("wide", 1), b("wide", 1), b("run", 3), b("run", 1), b("run", 1), b("run", 1), b("run", 1), b("run", 1), b("run", 6)];
  render(<StreamOverlay />);
  push({ ...live, currentOver: 0, currentBallOfOver: 6, recentEventsByTeams: { Tigers: { 0: over } } });
  expect(screen.getByText("+3")).toBeInTheDocument();
  expect(screen.getByText("6")).toBeInTheDocument();
});

describe("cards", () => {
  const scene = (payload: Record<string, unknown>) =>
    act(() => {
      mockListeners.OVERLAY_SCENE?.(JSON.stringify({ gameId: "ABC123", id: String(Math.random()), ...payload }));
    });
  const fresh = {
    ...live, score: 0, wickets: 0, currentOver: 0, currentBallOfOver: 0, targetScore: 0,
    recentEventsByTeams: {}, activePlayers: { striker: "", nonStriker: "", bowler: "" },
  };

  test("match starting card before the first ball, gone after it", () => {
    render(<StreamOverlay />);
    push(fresh);
    expect(screen.getByText("Match starting soon")).toBeInTheDocument();
    expect(screen.getByText("20-over match")).toBeInTheDocument();
    push(live);
    expect(screen.queryByText("Match starting soon")).not.toBeInTheDocument();
    expect(screen.getByText("128/3")).toBeInTheDocument();
  });

  test("the toss opens by itself in TV view; on a stream only when the link asks for it", () => {
    const toss = { phase: "flying" as const, kind: "gold", caller: "Lions", call: 1 as const };
    const flying = { ...fresh, preMatch: { toss } };
    const { unmount } = render(<StreamOverlay />);
    push(flying);
    expect(screen.getByText("Match starting soon")).toBeInTheDocument();
    expect(screen.queryByTestId("toss-card")).not.toBeInTheDocument();
    unmount();

    const before = mockSearch;
    mockSearch = `${before || "?"}&toss=1`;
    const view = render(<StreamOverlay />);
    push(flying);
    expect(screen.getByText("Lions called tails")).toBeInTheDocument();
    view.unmount();
    mockSearch = before;

    render(<StreamOverlay tv />);
    push({ ...fresh, preMatch: {} });
    expect(screen.getByText("Match starting soon")).toBeInTheDocument();
    push({ ...fresh, preMatch: { toss: { ...toss, phase: "call", call: undefined } } });
    expect(screen.getByText("Lions will call")).toBeInTheDocument();
    push(flying);
    expect(screen.queryByText(/won the toss/)).not.toBeInTheDocument();
    push({ ...fresh, preMatch: { toss: { ...toss, phase: "landed", result: 1 as const, winner: "Lions" } } });
    expect(screen.getByText("It's tails")).toBeInTheDocument();
    expect(screen.getByText("Lions won the toss")).toBeInTheDocument();
    push({ ...fresh, toss: { winner: "Lions", decision: "bowl" } });
    expect(screen.getByText("and chose to bowl first")).toBeInTheDocument();
    push(live);
    expect(screen.queryByTestId("toss-card")).not.toBeInTheDocument();
  });

  test("innings break card with the target, until the chase starts", () => {
    render(<StreamOverlay />);
    push({ ...live, targetScore: 129, currentOver: 0, currentBallOfOver: 0 });
    expect(screen.getByText("Innings break")).toBeInTheDocument();
    expect(screen.getByText("Lions need 129 runs to win from 120 balls")).toBeInTheDocument();
    expect(screen.getByText("Tigers")).toBeInTheDocument();
  });

  test("result card when the match is won", () => {
    render(<StreamOverlay />);
    push({ ...live, targetScore: 129, winningTeam: "Tigers", recentEventsByTeams: { ...live.recentEventsByTeams, Lions: { 0: [{ type: "run", value: 1, striker: "X", bowler: "Rohit" }] } } });
    expect(screen.getByText("Result")).toBeInTheDocument();
  });

  test("player card: photo, today's figures and career from the squad previews", async () => {
    global.fetch = jest.fn(async (url: RequestInfo | URL) => ({
      ok: true,
      json: async () =>
        String(url).includes("/overlay-key/check")
          ? { valid: true }
          : String(url).includes("/squad-previews")
            ? {
                previews: {
                  Tigers: {
                    Rohit: {
                      playerId: "p1",
                      name: "Rohit",
                      avatarUrl: "/api/v1/players/p1/avatar?v=2",
                      battingStyle: "Right-hand bat",
                      bowlingStyle: "",
                      matches: 31,
                      batting: { innings: 30, runs: 1022, average: 39.3, strikeRate: 151.2, highest: "104*", last: "48 (27)", usualDismissal: { type: "caught", pct: 55 }, favouriteZone: null },
                      bowling: null,
                    },
                  },
                },
              }
            : {},
    })) as unknown as typeof fetch;
    render(<StreamOverlay />);
    push(live);
    scene({ kind: "player", remainingMs: 20000, player: { name: "Rohit", team: "Tigers" } });
    expect(screen.getByText("Rohit")).toBeInTheDocument();
    expect(await screen.findByText("1022")).toBeInTheDocument();
    expect(screen.getByText("Right-hand bat")).toBeInTheDocument();
    expect(screen.getByText("104*")).toBeInTheDocument();
    expect(screen.getByText(/Last innings 48 \(27\)/)).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining("/players/squad-previews?code=ABC123&team=Tigers&team=Lions"));
    expect(screen.getByRole("img", { hidden: true })).toHaveAttribute("src", expect.stringContaining("/api/v1/players/p1/avatar?v=2"));
  });

  test("scorer's cards show for their time, and 'hide' goes back to the bar", () => {
    jest.useFakeTimers();
    render(<StreamOverlay />);
    push(live);
    scene({ kind: "batting", remainingMs: 20000 });
    expect(screen.getByText("Tigers · Batting")).toBeInTheDocument();
    expect(screen.getByText("b Starc")).toBeInTheDocument();
    act(() => {
      jest.advanceTimersByTime(20001);
    });
    expect(screen.queryByText("Tigers · Batting")).not.toBeInTheDocument();
    scene({ kind: "next", remainingMs: 60000, next: { team1: "Eagles", team2: "Hawks", info: "Starts 4:30 PM" } });
    expect(screen.getByText("Up next")).toBeInTheDocument();
    expect(screen.getByText("Starts 4:30 PM")).toBeInTheDocument();
    scene({ kind: "hide" });
    expect(screen.queryByText("Up next")).not.toBeInTheDocument();
    jest.useRealTimers();
  });

  test("the batting card says how each batter got out and who took the wicket", () => {
    render(<StreamOverlay />);
    push({
      ...live,
      recentEventsByTeams: {
        ...live.recentEventsByTeams,
        Tigers: {
          ...live.recentEventsByTeams.Tigers,
          16: [
            { type: "wicket", value: 0, striker: "Gill", bowler: "Starc", outBatsman: "Gill", wicketType: "caught", dismissalBy: "Smith" },
            { type: "wicket", value: 0, striker: "Kohli", nonStriker: "Pant", bowler: "Starc", outBatsman: "Pant", wicketType: "run-out", dismissalBy: "Warner" },
          ],
        },
      },
    });
    scene({ kind: "batting", remainingMs: 20000 });
    expect(screen.getByText("b Starc")).toBeInTheDocument();
    expect(screen.getByText("c Smith b Starc")).toBeInTheDocument();
    expect(screen.getByText("run out (Warner)")).toBeInTheDocument();
    expect(screen.getAllByText("not out").length).toBeGreaterThan(0);
  });

  test("hiding an automatic card keeps it hidden until the next moment; cards=0 turns them off", () => {
    const { unmount } = render(<StreamOverlay />);
    push({ ...live, targetScore: 129, currentOver: 0, currentBallOfOver: 0 });
    expect(screen.getByText("Innings break")).toBeInTheDocument();
    scene({ kind: "hide" });
    expect(screen.queryByText("Innings break")).not.toBeInTheDocument();
    push({ ...live, targetScore: 129, winningTeam: "Tigers" });
    expect(screen.getByText("Result")).toBeInTheDocument();
    unmount();
    mockSearch = "?key=test-key&cards=0";
    render(<StreamOverlay />);
    push(fresh);
    expect(screen.queryByText("Match starting soon")).not.toBeInTheDocument();
  });
});


describe("private link", () => {
  test("a link without a key doesn't show the score", () => {
    mockSearch = "";
    render(<StreamOverlay />);
    push(live);
    expect(screen.getByText(/overlay link isn.t valid/)).toBeInTheDocument();
    expect(screen.queryByText("128/3")).not.toBeInTheDocument();
  });

  test("a wrong key is rejected once the server says so", async () => {
    mockKeyValid = false;
    mockSearch = "?key=wrong";
    render(<StreamOverlay />);
    push(live);
    expect(await screen.findByText(/overlay link isn.t valid/)).toBeInTheDocument();
    expect(screen.queryByText("128/3")).not.toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining("/live/ABC123/overlay-key/check?key=wrong"));
  });

  test("a valid key shows the score", async () => {
    render(<StreamOverlay />);
    push(live);
    expect(await screen.findByText("128/3")).toBeInTheDocument();
  });
});

describe("animations and moments", () => {
  const b = (type: "run" | "wicket", value: number, extra: Record<string, unknown> = {}) => ({
    type, value, striker: "Rohit", nonStriker: "Gill", bowler: "Starc", ...extra,
  });
  const at = (events: ReturnType<typeof b>[], active = { striker: "Rohit", nonStriker: "Gill", bowler: "Starc" }) => ({
    ...live,
    score: events.reduce((n, e) => n + e.value, 0),
    wickets: events.filter((e) => e.type === "wicket").length,
    currentOver: 0,
    currentBallOfOver: events.length,
    recentEventsByTeams: { Tigers: { 0: events } },
    activePlayers: active,
  });

  test("a six flashes over the bar, then goes", () => {
    jest.useFakeTimers();
    render(<StreamOverlay />);
    push(at([b("run", 1)]));
    push(at([b("run", 1), b("run", 6)]));
    expect(screen.getByText("SIX!")).toBeInTheDocument();
    expect(screen.getByText("7/0")).toBeInTheDocument(); // the bar stays
    act(() => {
      jest.advanceTimersByTime(3000);
    });
    expect(screen.queryByText("SIX!")).not.toBeInTheDocument();
    jest.useRealTimers();
  });

  test("a wicket shows the flash, then the batter's innings, then the new batter", () => {
    jest.useFakeTimers();
    render(<StreamOverlay />);
    const before = [b("run", 4), b("run", 2)];
    const wicket = [...before, b("wicket", 0, { outBatsman: "Rohit", wicketType: "bowled" })];
    push(at(before));
    push(at(wicket, { striker: "", nonStriker: "Gill", bowler: "Starc" }));
    expect(screen.getByText("WICKET!")).toBeInTheDocument();
    act(() => {
      jest.advanceTimersByTime(2700);
    });
    expect(screen.getByText("Out")).toBeInTheDocument();
    expect(screen.getByText("Fall of wicket 6/1 (0.3 ov) · Partnership 6 (3 balls)")).toBeInTheDocument();
    push(at(wicket, { striker: "Kohli", nonStriker: "Gill", bowler: "Starc" }));
    act(() => {
      jest.advanceTimersByTime(7100);
    });
    expect(screen.getByText("New batter · No. 3")).toBeInTheDocument();
    expect(screen.getByText("Kohli")).toBeInTheDocument();
    jest.useRealTimers();
  });

  test("anim=0 turns moments off", () => {
    mockSearch = "?key=test-key&anim=0";
    render(<StreamOverlay />);
    push(at([b("run", 1)]));
    push(at([b("run", 1), b("run", 6)]));
    expect(screen.queryByText("SIX!")).not.toBeInTheDocument();
  });

  test("the strip rotates extra stats", () => {
    jest.useFakeTimers();
    render(<StreamOverlay />);
    push(live);
    const first = screen.getByTestId("overlay-extra-stat").textContent;
    expect(first).toMatch(/Projected \d+/);
    act(() => {
      jest.advanceTimersByTime(7000);
    });
    expect(screen.getByTestId("overlay-extra-stat").textContent).not.toBe(first);
    jest.useRealTimers();
  });
});


// eslint-disable-next-line no-var
var mockFixtures = {
  tournament: { name: "Pune Cup", logoUrl: "", format: "league" },
  currentMatchId: "m1",
  teams: [
    { id: "a", name: "Tigers", logoUrl: "" },
    { id: "b", name: "Lions", logoUrl: "" },
    { id: "c", name: "Eagles", logoUrl: "" },
  ],
  standings: ["a", "b", "c"],
  matches: [],
};

describe("analysis and tournament cards", () => {
  const scene = (payload: Record<string, unknown>) =>
    act(() => {
      mockListeners.OVERLAY_SCENE?.(JSON.stringify({ id: String(Math.random()), remainingMs: 20000, ...payload }));
    });
  const card = () => within(screen.getByTestId("overlay-card"));
  const b = (striker: string, nonStriker: string, value: number, more = {}) => ({ type: "run", value, striker, nonStriker, bowler: "Starc", ...more });
  const match = {
    ...live, score: 27, wickets: 2, currentOver: 1, currentBallOfOver: 3,
    recentEventsByTeams: {
      Tigers: {
        0: [b("Rohit", "Gill", 4), b("Rohit", "Gill", 6, { shot: { x: 0.5, y: 0.5 } }), b("Rohit", "Gill", 0, { type: "wicket", outBatsman: "Rohit", wicketType: "bowled" }), b("Kohli", "Gill", 2), b("Kohli", "Gill", 4), b("Kohli", "Gill", 0)],
        1: [b("Gill", "Kohli", 6), b("Gill", "Kohli", 0, { type: "wicket", outBatsman: "Gill", wicketType: "caught" }), b("Iyer", "Kohli", 5)],
      },
    },
  } as unknown as ScoreState;

  test("partnerships: every stand of the innings", () => {
    render(<StreamOverlay />);
    push(match);
    scene({ kind: "partnership" });
    expect(card().getByText("Tigers · Partnerships")).toBeInTheDocument();
    // 10 (Rohit-Gill), 12 (Gill-Kohli), 5* unbroken (Kohli-Iyer).
    expect(card().getByText("10")).toBeInTheDocument();
    expect(card().getByText("12")).toBeInTheDocument();
    expect(card().getByText("5*")).toBeInTheDocument();
  });

  test.each([
    ["fow", "Tigers · Fall of wickets"],
    ["overs", "Tigers · Last 2 overs"],
    ["manhattan", "Manhattan · runs per over"],
    ["worm", "Worm · runs so far"],
    ["runrate", "Run rate"],
    ["wagon", "Tigers · Wagon wheel"],
    ["teams", "Team comparison"],
    ["equation", "Projected score"],
    ["mvp", "Top performers so far"],
  ])("%s", (kind, title) => {
    render(<StreamOverlay />);
    push(match);
    scene({ kind });
    expect(card().getAllByText(title)[0]).toBeInTheDocument();
    // The score stays on.
    expect(screen.getAllByText("27/2").length).toBeGreaterThan(0);
  });

  test("overs card: each over's own balls and number, latest first", () => {
    render(<StreamOverlay />);
    push(match);
    scene({ kind: "overs" });
    const text = screen.getByTestId("overlay-card").textContent ?? "";
    expect(text).toMatch(/Over 2Starc6W511 runsOver 1Starc46W24016 runs/);
  });

  test("before a ball is bowled the cards say so instead of breaking", () => {
    render(<StreamOverlay />);
    push({ ...live, recentEventsByTeams: {} });
    ["partnership", "fow", "overs", "manhattan", "worm", "runrate", "wagon", "teams", "mvp"].forEach((kind) => {
      scene({ kind });
      expect(screen.getByTestId("overlay-card")).toBeInTheDocument();
    });
  });

  test("chase: runs needed", () => {
    render(<StreamOverlay />);
    push({ ...match, targetScore: 153, teams: ["Lions", "Tigers"] });
    scene({ kind: "equation" });
    expect(card().getByText("Tigers need")).toBeInTheDocument();
    expect(card().getByText("126")).toBeInTheDocument();
  });

  test("message", () => {
    render(<StreamOverlay />);
    push(match);
    scene({ kind: "message", message: { title: "Drinks break", detail: "Back in 5 minutes" } });
    expect(card().getByText("Back in 5 minutes")).toBeInTheDocument();
  });

  test("points table waits for the figures, then marks the teams playing", async () => {
    mockGameId = "TABC234";
    const before = global.fetch;
    global.fetch = jest.fn((url: string) =>
      String(url).includes("/tournament-stats")
        ? Promise.resolve({ ok: true, json: () => Promise.resolve({ points: [{ team: "Tigers", logoUrl: "", played: 2, won: 2, lost: 0, tied: 0, points: 4, netRunRate: 1.25 }], topRuns: [], topWickets: [], topSixes: [], toss: null }) })
        : (before as unknown as (u: string) => Promise<unknown>)(url),
    ) as unknown as typeof fetch;
    render(<StreamOverlay />);
    push(match);
    scene({ kind: "points" });
    expect(screen.queryByTestId("overlay-card")).not.toBeInTheDocument();
    expect(await screen.findByText("+1.250")).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining("/live/TABC234/tournament-stats?key=test-key"));
    global.fetch = before;
  });

  test("with groups, the points table is the group of the teams playing", async () => {
    mockGameId = "TABC234";
    const before = global.fetch;
    const row = (team: string, group: string, points: number) => ({ team, group, logoUrl: "", played: 1, won: 1, lost: 0, tied: 0, points, netRunRate: 0 });
    global.fetch = jest.fn((url: string) =>
      String(url).includes("/tournament-stats")
        ? Promise.resolve({ ok: true, json: () => Promise.resolve({ points: [row("Eagles", "Group A", 9), row("Lions", "Group B", 6), row("Tigers", "Group B", 4)], topRuns: [], topWickets: [], topSixes: [], toss: null }) })
        : (before as unknown as (u: string) => Promise<unknown>)(url),
    ) as unknown as typeof fetch;
    render(<StreamOverlay />);
    push(match);
    scene({ kind: "points" });
    expect(await screen.findByText("Points table · Group B")).toBeInTheDocument();
    expect(card().queryByText("Eagles")).not.toBeInTheDocument();
    expect(card().getByText("Tigers")).toBeInTheDocument();
    global.fetch = before;
  });
});

describe("upcoming matches (tournament)", () => {
  test("the scorer can put the tournament's upcoming matches on stream", async () => {
    mockGameId = "TABC234";
    render(<StreamOverlay />);
    push(live);
    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining("/live/TABC234/fixtures?key=test-key")));
    await act(async () => {
      await Promise.resolve();
    });
    act(() => {
      mockListeners.OVERLAY_SCENE?.(JSON.stringify({ gameId: "TABC234", id: "f1", kind: "fixtures", remainingMs: 20000 }));
    });
    expect(screen.getByText("Upcoming matches")).toBeInTheDocument();
    expect(screen.getByText("Up next")).toBeInTheDocument();
    expect(screen.getByText("Final")).toBeInTheDocument();
  });

  test("after the result, the result card and upcoming matches take turns", async () => {
    jest.useFakeTimers();
    mockGameId = "TABC234";
    render(<StreamOverlay />);
    push({ ...live, targetScore: 129, winningTeam: "Tigers" });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByText("Result")).toBeInTheDocument();
    act(() => {
      jest.advanceTimersByTime(21_000);
    });
    expect(screen.getByText("Upcoming matches")).toBeInTheDocument();
    act(() => {
      jest.advanceTimersByTime(21_000);
    });
    expect(screen.getByText("Result")).toBeInTheDocument();
    jest.useRealTimers();
  });

  test("casual matches never ask for fixtures", () => {
    render(<StreamOverlay />);
    push(live);
    expect(global.fetch).not.toHaveBeenCalledWith(expect.stringContaining("/fixtures"));
  });
});

describe("TV view", () => {
  test("needs no key, shows the bar on the branded stage with the match title", () => {
    mockSearch = "";
    mockKeyValid = false;
    render(<StreamOverlay tv />);
    push(live);
    expect(screen.queryByText(/isn't valid/)).not.toBeInTheDocument();
    expect(screen.getByTestId("stream-overlay")).toBeInTheDocument();
    expect(screen.getByTestId("tv-backdrop")).toBeInTheDocument();
    expect(screen.getByText("Tigers vs Lions")).toBeInTheDocument();
    expect(screen.getByText("LIVE")).toBeInTheDocument();
    expect(document.body.style.background).not.toBe("transparent");
  });

  test("ignores ?bg and placement options so it can't be made transparent", () => {
    mockSearch = "?bg=green&x=10&y=10";
    render(<StreamOverlay tv />);
    push(live);
    expect(document.body.style.background).not.toMatch(/rgb\(0, 177, 64\)|#00b140/);
    expect(document.body.style.background).not.toBe("transparent");
  });

  const scene = (payload: Record<string, unknown>) =>
    act(() => {
      mockListeners.OVERLAY_SCENE?.(JSON.stringify({ id: String(Math.random()), remainingMs: 20000, ...payload }));
    });
  // The score bar stays on screen too, so look inside the card.
  const inCard = () => within(screen.getByTestId("tv-card"));

  test("viewers can't pick or close cards", () => {
    mockSearch = "";
    render(<StreamOverlay tv />);
    push(live);
    scene({ kind: "summary" });
    expect(inCard().getByText("Match summary")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Scorecard|Cards|Close/ })).not.toBeInTheDocument();
  });

  test("the scorer puts up squads and either side's cards; hide goes back to the bar", () => {
    mockSearch = "";
    render(<StreamOverlay tv />);
    push(live);
    scene({ kind: "squads" });
    expect(inCard().getByText("Squads")).toBeInTheDocument();
    expect(inCard().getByText("Starc")).toBeInTheDocument();
    scene({ kind: "squad", team: "Tigers" });
    expect(inCard().getByText("Tigers · Squad")).toBeInTheDocument();
    // Today's figures come from the ball log (Gill: 4, 6, 0).
    expect(inCard().getByText("10* (3)")).toBeInTheDocument();
    scene({ kind: "bowling", team: "Lions" });
    expect(inCard().getByText("Lions · Bowling")).toBeInTheDocument();
    scene({ kind: "bowling", team: "Tigers" });
    expect(inCard().getByText("No overs bowled yet")).toBeInTheDocument();
    scene({ kind: "hide" });
    expect(screen.queryByTestId("tv-card")).not.toBeInTheDocument();
    expect(screen.getByText("128/3")).toBeInTheDocument();
  });

  test("the scorer puts up a head to head, in the stream overlay too", () => {
    const players = [{ name: "Rohit", team: "Tigers" }, { name: "Gill", team: "Tigers" }];
    mockSearch = "";
    const view = render(<StreamOverlay tv />);
    push(live);
    scene({ kind: "compare", players });
    expect(inCard().getByText("Head to head")).toBeInTheDocument();
    expect(inCard().getByText("10")).toBeInTheDocument();
    view.unmount();
    mockSearch = "?key=test-key";
    render(<StreamOverlay />);
    push(live);
    scene({ kind: "compare", players });
    expect(screen.getByText("Head to head")).toBeInTheDocument();
  });

  test("no card opens by itself during the overs", () => {
    jest.useFakeTimers();
    try {
      mockSearch = "";
      render(<StreamOverlay tv />);
      push(live);
      for (let i = 0; i < 40; i += 1) {
        act(() => jest.advanceTimersByTime(7000));
        expect(screen.queryByTestId("tv-card")).not.toBeInTheDocument();
      }
      expect(screen.getByText("128/3")).toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });

  test("graphics already in the stream: the video alone, no second score", () => {
    mockSearch = "?video=abcdefghijk&graphics=stream";
    render(<StreamOverlay tv />);
    push(live);
    scene({ kind: "summary" });
    expect(screen.getByTestId("tv-live-video")).toBeInTheDocument();
    expect(screen.queryByText("128/3")).not.toBeInTheDocument();
    expect(screen.queryByTestId("tv-card")).not.toBeInTheDocument();
  });

  test("stream overlay: a card opens with the score bar still on", () => {
    mockSearch = "?key=test-key";
    render(<StreamOverlay />);
    push(live);
    scene({ kind: "bowling", team: "Lions" });
    expect(within(screen.getByTestId("overlay-card")).getByText("Lions · Bowling")).toBeInTheDocument();
    expect(screen.getByText("128/3")).toBeInTheDocument();
  });

  test("with a live video, nothing is drawn over the player", () => {
    mockSearch = "?video=abcdefghijk";
    render(<StreamOverlay tv />);
    push(live);
    const px = (el: HTMLElement, k: "left" | "top" | "width" | "height") => parseFloat(el.style[k]);
    const alone = px(screen.getByTestId("tv-live-video"), "left");
    scene({ kind: "bowling" });
    const video = screen.getByTestId("tv-live-video");
    const card = screen.getByTestId("tv-card");
    expect(px(video, "left")).toBeLessThan(alone);
    expect(px(card, "left")).toBeGreaterThanOrEqual(px(video, "left") + px(video, "width"));
    expect(screen.getByText("128/3")).toBeInTheDocument();
  });

  test("Rotate lays the stage out sideways; Live score goes back", () => {
    mockSearch = "";
    render(<StreamOverlay tv />);
    push(live);
    expect(screen.queryByTestId("tv-rotated")).not.toBeInTheDocument();
    act(() => screen.getByText(/Rotate/).click());
    expect(screen.getByTestId("tv-rotated")).toBeInTheDocument();
    act(() => screen.getByLabelText("Back to live score").click());
    expect(mockNavigate).toHaveBeenCalledWith("/join-game/ABC123", { replace: true });
  });
});

test("rain: the revised target and the method show on the bar and in the result", () => {
  render(<StreamOverlay />);
  const rain: ScoreState["rain"] = { method: "dls", firstRuns: 180, firstBalls: 120, cuts: [{ innings: 2, before: 120, after: 108, bowled: 60, wickets: 1, events: 60 }] };
  const chase = { ...live, targetScore: 160, score: 130, totalBalls: 108, currentOver: 15, currentBallOfOver: 2, recentEventsByTeams: {}, rain };
  push(chase);
  expect(screen.getByText("Need 30 off 16")).toBeInTheDocument();
  push({ ...chase, winningTeam: "No result" });
  expect(screen.getAllByText("No result").length).toBeGreaterThan(0);
  expect(screen.queryByText(/No result won/)).not.toBeInTheDocument();
});

describe("sponsors (tournament)", () => {
  const withSponsors = (sponsors: unknown) => {
    const before = global.fetch;
    global.fetch = jest.fn((url: string) =>
      /\/live\/TABC234$/.test(String(url))
        ? Promise.resolve({ ok: true, json: () => Promise.resolve({ match: { status: "in_progress", tournamentName: "Cup", resultText: "", snapshot: null, sponsors } }) })
        : (before as unknown as (u: string) => Promise<unknown>)(url),
    ) as unknown as typeof fetch;
    mockGameId = "TABC234";
  };
  const two = [{ id: "a", name: "Alpha Bank" }, { id: "b", name: "Beta Cafe" }];
  const scene = (kind: string) =>
    act(() => {
      mockListeners.OVERLAY_SCENE?.(JSON.stringify({ gameId: "TABC234", id: "s1", kind, remainingMs: 20000 }));
    });

  test("take turns next to the bar; the scorer can show them all", async () => {
    withSponsors(two);
    render(<StreamOverlay />);
    push(live);
    expect(await screen.findByTestId("overlay-sponsor")).toHaveTextContent("Alpha Bank");
    scene("sponsors");
    expect(screen.getByTestId("overlay-card")).toHaveTextContent("Our sponsors");
    expect(screen.getByTestId("overlay-card")).toHaveTextContent("Beta Cafe");
    // Not twice.
    expect(screen.queryByTestId("overlay-sponsor")).not.toBeInTheDocument();
  });

  test("the result card ends with them; ?sponsors=0 leaves them out", async () => {
    withSponsors(two);
    const { unmount } = render(<StreamOverlay />);
    push({ ...live, targetScore: 129, winningTeam: "Tigers" });
    expect(await screen.findByTestId("card-sponsors")).toHaveTextContent("Alpha Bank");
    unmount();
    mockSearch = "?key=test-key&sponsors=0";
    render(<StreamOverlay />);
    push(live);
    expect(await screen.findByText("Cup")).toBeInTheDocument();
    expect(screen.queryByTestId("overlay-sponsor")).not.toBeInTheDocument();
  });

  test("no sponsors: the scorer's sponsors card is ignored", async () => {
    withSponsors(undefined);
    render(<StreamOverlay />);
    push(live);
    await screen.findByText("Cup");
    scene("sponsors");
    expect(screen.queryByTestId("overlay-card")).not.toBeInTheDocument();
    expect(screen.queryByTestId("overlay-sponsor")).not.toBeInTheDocument();
  });
});

describe("the bar keeps its size on a phone's live stream", () => {
  const realWidth = window.innerWidth;
  const inView = (width: number) => {
    Object.defineProperty(window, "innerWidth", { value: width, configurable: true });
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
  };
  const page = document.documentElement;
  beforeEach(() => {
    Object.defineProperty(page, "clientWidth", { value: 465, configurable: true });
    Object.defineProperty(page, "clientHeight", { value: 262, configurable: true });
    document.head.innerHTML = '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5">';
  });
  afterEach(() => {
    delete (page as unknown as Record<string, unknown>).clientWidth;
    delete (page as unknown as Record<string, unknown>).clientHeight;
    Object.defineProperty(window, "innerWidth", { value: realWidth, configurable: true });
    document.head.innerHTML = "";
  });

  test("it follows the page, not the part of it that's in view, and can't be zoomed", () => {
    const { unmount } = render(<StreamOverlay />);
    push(live);
    const size = screen.getByTestId("stream-overlay").style.transform;
    expect(size).toBe(`scale(${465 / 1600})`);
    inView(900);
    expect(screen.getByTestId("stream-overlay").style.transform).toBe(size);
    inView(290);
    expect(screen.getByTestId("stream-overlay").style.transform).toBe(size);
    // eslint-disable-next-line testing-library/no-node-access
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]')!;
    expect(meta.content).toContain("minimum-scale=1, maximum-scale=1");
    unmount();
    expect(meta.content).toContain("maximum-scale=5");
  });

  test("the main line stays the same when the scorer's internet drops", () => {
    render(<StreamOverlay />);
    push(live);
    act(() => {
      mockListeners.GAME_STATUS?.({ gameId: "ABC123", status: "scorer_offline" });
    });
    expect(screen.getByText("CRR 8.35")).toBeInTheDocument();
    expect(screen.getByText("Scorer reconnecting")).toBeInTheDocument();
  });
});

test.each(["blocks", "rounded", "centre", "rows", "angled", "wings", "slim"])("score bar design %s shows the whole score", (bar) => {
  // Upright frames always use the stacked bar.
  mockSearch = "?key=test-key&layout=wide";
  render(<StreamOverlay />);
  push({ ...live, overlayBar: bar });
  const box = within(screen.getByTestId(`bar-${bar}`));
  expect(box.getByText("128/3")).toBeInTheDocument();
  expect(box.getByText(/TIGERS/)).toBeInTheDocument();
  expect(box.getByText(/Rohit \*/)).toBeInTheDocument();
  expect(box.getByText("Gill")).toBeInTheDocument();
  expect(box.getByText("Starc")).toBeInTheDocument();
  expect(box.getByText("W")).toBeInTheDocument();
  expect(box.getByText(/CRR 8\.35/)).toBeInTheDocument();
});

test("a design fixed in the link wins over the scorer's, and unknown ones are ignored", () => {
  mockSearch = "?key=test-key&layout=wide&bar=rows";
  const { unmount } = render(<StreamOverlay />);
  push({ ...live, overlayBar: "blocks" });
  expect(screen.getByTestId("bar-rows")).toBeInTheDocument();
  unmount();
  mockSearch = "?key=test-key&layout=wide&bar=wavy";
  render(<StreamOverlay />);
  push(live);
  expect(screen.queryByTestId(/^bar-/)).not.toBeInTheDocument();
  expect(screen.getByText("128/3")).toBeInTheDocument();
});

test("Both teams: the side that batted first keeps its score on the bar", () => {
  mockSearch = "?key=test-key&layout=wide&bar=wings";
  render(<StreamOverlay />);
  push(live);
  expect(screen.getByText("Yet to bat")).toBeInTheDocument();
  push({ ...live, targetScore: 129, score: 0, wickets: 0, currentOver: 0, currentBallOfOver: 0 });
  expect(screen.queryByText("Yet to bat")).not.toBeInTheDocument();
});

test("a replay: the ribbon for everyone, the tag while the camera screen plays it", () => {
  render(<StreamOverlay />);
  push(live);
  const w = window as unknown as { __cscReplay?: (on: boolean, ribbon?: boolean) => void; __cscReplayAsked?: string };
  act(() => mockListeners.OVERLAY_SCENE?.(JSON.stringify({ gameId: "ABC123", id: "r1", kind: "replay", remainingMs: 20000 })));
  expect(w.__cscReplayAsked).toBe("r1");
  expect(screen.getByText("Watch it again")).toBeInTheDocument();
  expect(screen.queryByTestId("replay-tag")).not.toBeInTheDocument();
  act(() => w.__cscReplay?.(true));
  expect(screen.getByTestId("replay-tag")).toBeInTheDocument();
  act(() => w.__cscReplay?.(false));
  expect(screen.queryByTestId("replay-tag")).not.toBeInTheDocument();
});

test("cards of a match scored without player names count boundaries and dots from the balls", () => {
  mockSearch = "";
  render(<StreamOverlay tv />);
  const ball = (value: number) => ({ type: "run" as const, value });
  push({
    ...live, score: 11, wickets: 1, currentOver: 1, currentBallOfOver: 0, activePlayers: undefined, playerScorecardByTeam: undefined,
    recentEventsByTeams: { Tigers: { 0: [ball(4), ball(6), ball(0), ball(1), { type: "wicket", value: 0 }, ball(0)] } },
  });
  const show = (kind: string) => act(() => { mockListeners.OVERLAY_SCENE?.(JSON.stringify({ gameId: "ABC123", id: kind, kind, remainingMs: 20000 })); });
  const card = () => within(screen.getByTestId("tv-card"));
  show("summary");
  expect(card().getByText(/4s 1 · 6s 1 · Dots 50%/)).toBeInTheDocument();
  show("teams");
  expect(screen.getByTestId("tv-card")).toHaveTextContent(/1Fours–.*1Sixes–.*3Dot balls–/);
  ["fow", "overs", "manhattan", "worm", "runrate", "equation"].forEach((kind) => {
    show(kind);
    expect(card().getAllByText(/Tigers/i).length).toBeGreaterThan(0);
  });
});
