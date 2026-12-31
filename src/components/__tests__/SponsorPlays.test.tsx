import { SPONSOR_LOOKS } from "../../utils/sponsorLooks";
import "@testing-library/jest-dom";
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import StreamOverlay from "../StreamOverlay";
import StreamPanel from "../StreamPanel";
import { SPONSOR_MAX_MS, SPONSOR_MIN_MS, SPONSOR_OUT_MS, WORD_MS } from "../streamOverlay/SponsorBreak";
import { encodeScoreStateForWire } from "../../utils/scoreStateWire";
import type { BallEvent, ScoreState } from "../../types/cricket";

// eslint-disable-next-line no-var
var mockOwner = true;
// eslint-disable-next-line no-var
var mockWeb = true;
jest.mock("../../utils/bigScreenAccess", () => ({ canManageBigScreen: () => mockOwner && mockWeb, showsSponsorPlays: () => mockWeb }));
// eslint-disable-next-line no-var
var mockListeners: Record<string, (data: unknown) => void> = {};
// eslint-disable-next-line no-var
var mockSent: unknown[] = [];
jest.mock("../../services/WebSocketService", () => ({
  __esModule: true,
  default: class {
    sendOnEveryConnect() {}
    send(event: string, data: unknown) { mockSent.push([event, data]); }
    startListening(event: string, cb: (data: unknown) => void) { mockListeners[event] = cb; }
    stopListening() {}
    isConnected() { return true; }
    close() {}
  },
}));
// eslint-disable-next-line no-var
var mockSearch = "";
// eslint-disable-next-line no-var
var mockGameId = "TABC234";
jest.mock("react-router-dom", () => ({ useParams: () => ({ gameId: mockGameId }), useLocation: () => ({ pathname: "/", search: mockSearch, state: null }), useNavigate: () => jest.fn() }), { virtual: true });
jest.mock("react-helmet", () => ({ Helmet: () => null }));

const list = [
  { id: "a", name: "Alpha Bank", roles: ["title"], videoUrl: "https://x.example/a.mp4" },
  { id: "b", name: "Beta Cafe", roles: ["six"], photoUrl: "https://x.example/b.jpg", audioUrl: "https://x.example/b.mp3" },
  { id: "c", name: "Gamma Tyres", roles: ["six", "wicket"] },
  { id: "d", name: "Delta Juice", roles: ["drinks"] },
];
const ball = (type: BallEvent["type"], value: number, extra: Partial<BallEvent> = {}): BallEvent => ({ type, value, striker: "Rohit", bowler: "Starc", ...extra });
const state = (balls: BallEvent[]): ScoreState =>
  ({
    score: balls.reduce((n, b) => n + b.value, 0), wickets: 0, targetScore: 0, currentOver: 0, currentBallOfOver: balls.length, targetOvers: 20, totalBalls: 120, teams: ["Tigers", "Lions"],
    remainingBalls: 120 - balls.length, winningTeam: "", recentEvents: {}, recentEventsByTeams: { Tigers: { 0: balls } }, activePlayers: { striker: "Rohit", nonStriker: "Gill", bowler: "Starc" }, playerScorecardByTeam: {},
  }) as unknown as ScoreState;
const push = (balls: BallEvent[]) => act(() => mockListeners.GAME_SCORE_UPDATED(JSON.stringify(encodeScoreStateForWire(state(balls)))));
const scene = (data: object) => act(() => mockListeners.OVERLAY_SCENE(JSON.stringify({ gameId: "TABC234", id: Math.random().toString(36), remainingMs: 20000, ...data })));
const settle = () => act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
const leave = () => act(() => { jest.advanceTimersByTime(SPONSOR_OUT_MS + 50); });
const plays = () => screen.queryByTestId("sponsor-break");

let play: jest.SpyInstance;
beforeEach(() => {
  mockOwner = true;
  mockWeb = true;
  jest.useFakeTimers();
  localStorage.clear();
  mockListeners = {};
  mockSent = [];
  mockSearch = "";
  mockGameId = "TABC234";
  play = jest.spyOn(window.HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  jest.spyOn(window.HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
  global.fetch = jest.fn(async (url: RequestInfo | URL) => ({
    ok: true,
    json: async () => (String(url).includes("/check") ? { valid: true } : /\/live\/TABC234$/.test(String(url)) ? { match: { status: "in_progress", tournamentName: "Cup", snapshot: null, sponsors: list } } : {}),
  })) as unknown as typeof fetch;
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const bigScreen = async () => {
  render(<StreamOverlay tv bigScreen match={{ code: "TABC234", key: "k" }} />);
  await settle();
  push([ball("run", 1)]);
};

test("a six plays its sponsor, and sponsors of the same thing take turns", async () => {
  await bigScreen();
  expect(plays()).not.toBeInTheDocument();
  push([ball("run", 1), ball("run", 6)]);
  expect(plays()).toHaveAttribute("data-cue", "six");
  expect(plays()).toHaveTextContent("SIX");
  // The sound starts with the word.
  expect(play).toHaveBeenCalledTimes(1);
  act(() => { jest.advanceTimersByTime(WORD_MS + 50); });
  expect(plays()).toHaveTextContent("Beta Cafe");
  expect(screen.getByRole("img", { name: "Beta Cafe" })).toHaveAttribute("src", "https://x.example/b.jpg");
  // The score stays on screen.
  expect(screen.getByText("7/0")).toBeInTheDocument();
  // Until the sound is over, however short the picture; never longer than the limit.
  act(() => { jest.advanceTimersByTime(SPONSOR_MIN_MS); });
  expect(plays()).toBeInTheDocument();
  act(() => { jest.advanceTimersByTime(SPONSOR_MAX_MS); });
  leave();
  expect(plays()).not.toBeInTheDocument();
  push([ball("run", 1), ball("run", 6), ball("run", 6)]);
  act(() => { jest.advanceTimersByTime(WORD_MS + 50); });
  expect(plays()).toHaveTextContent("Gamma Tyres");
  act(() => { jest.advanceTimersByTime(SPONSOR_MIN_MS); });
  leave();
  expect(plays()).not.toBeInTheDocument();
});

test("at the ground a four without a sponsor fills the screen and ends by itself; other balls play nothing", async () => {
  await bigScreen();
  push([ball("run", 1), ball("run", 4)]);
  expect(plays()).toHaveAttribute("data-cue", "four");
  expect(plays()).toHaveTextContent("FOUR");
  act(() => { jest.advanceTimersByTime(WORD_MS + 50); });
  leave();
  expect(plays()).not.toBeInTheDocument();
  push([ball("run", 1), ball("run", 4), ball("run", 2)]);
  expect(plays()).not.toBeInTheDocument();
});

test("in TV view a four without a sponsor keeps its ribbon", async () => {
  render(<StreamOverlay tv match={{ code: "TABC234", key: "k" }} />);
  await settle();
  push([ball("run", 1)]);
  push([ball("run", 1), ball("run", 4)]);
  expect(plays()).not.toBeInTheDocument();
  expect(screen.getByText("FOUR!")).toBeInTheDocument();
});

test("a fifty fills the big screen", async () => {
  await bigScreen();
  const sixes = Array.from({ length: 8 }, () => ball("run", 6));
  push([ball("run", 1), ...sixes]);
  act(() => { jest.advanceTimersByTime(SPONSOR_MAX_MS); });
  leave();
  push([ball("run", 1), ...sixes, ball("run", 2)]);
  expect(screen.getByTestId("big-moment")).toHaveTextContent("FIFTY");
});

test("the controller plays any sponsor and stops it; the drinks break plays its own first", async () => {
  await bigScreen();
  scene({ kind: "sponsor", sponsor: "a" });
  expect(plays()).toHaveTextContent("Title sponsor");
  expect(screen.getByTestId("sponsor-video")).toHaveAttribute("src", "https://x.example/a.mp4");
  scene({ kind: "hide", remainingMs: 0 });
  expect(plays()).not.toBeInTheDocument();
  scene({ kind: "sponsor", sponsor: "gone" });
  await settle();
  expect(plays()).not.toBeInTheDocument();
  scene({ kind: "message", id: "m1", message: { title: "Drinks break", detail: "", cue: "drinks" } });
  expect(plays()).toHaveAttribute("data-cue", "drinks");
  act(() => { jest.advanceTimersByTime(SPONSOR_MIN_MS + 100); });
  leave();
  expect(plays()).not.toBeInTheDocument();
  expect(screen.getByTestId("tv-card")).toHaveTextContent("Delta Juice");
  // The same card again, after a reconnect.
  scene({ kind: "message", id: "m1", message: { title: "Drinks break", detail: "", cue: "drinks" } });
  expect(plays()).not.toBeInTheDocument();
});

test("on a stream: a still card without video or sound, unless the link asks for them", async () => {
  mockSearch = "?key=k";
  const { unmount } = render(<StreamOverlay />);
  await settle();
  push([ball("run", 1)]);
  scene({ kind: "sponsor", sponsor: "a" });
  expect(screen.getByTestId("overlay-card")).toContainElement(plays());
  expect(screen.queryByTestId("sponsor-video")).not.toBeInTheDocument();
  scene({ kind: "sponsor", sponsor: "b" });
  expect(play).not.toHaveBeenCalled();
  unmount();
  mockSearch = "?key=k&ads=1";
  render(<StreamOverlay />);
  await settle();
  push([ball("run", 1)]);
  scene({ kind: "sponsor", sponsor: "a" });
  expect(screen.getByTestId("sponsor-video")).toBeInTheDocument();
});

test("TV view stays silent until its viewer turns the sponsors' sound on", async () => {
  render(<StreamOverlay tv />);
  await settle();
  push([ball("run", 1)]);
  scene({ kind: "sponsor", sponsor: "b" });
  expect(play).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Turn on sponsor sound" }));
  expect(play).toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Turn off sponsor sound" })).toBeInTheDocument();
});

test("the control panel has a button for every sponsor", async () => {
  mockSearch = "?key=secret";
  render(<StreamPanel />);
  await settle();
  fireEvent.click(screen.getByRole("button", { name: /Gamma Tyres/ }));
  expect(mockSent.pop()).toEqual(["OVERLAY_SCENE_SET", { gameId: "TABC234", key: "secret", kind: "sponsor", seconds: 30, sponsor: "c" }]);
});

test("in the phone apps nothing plays: the usual animation stays", async () => {
  mockWeb = false;
  await bigScreen();
  push([ball("run", 1), ball("run", 6)]);
  scene({ kind: "sponsor", sponsor: "a" });
  expect(plays()).not.toBeInTheDocument();
  expect(screen.getByText("SIX!")).toBeInTheDocument();
});

test("other accounts' control panel is as before", async () => {
  mockOwner = false;
  mockSearch = "?key=secret";
  render(<StreamPanel />);
  await settle();
  expect(screen.getByRole("button", { name: /^Striker/ })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Gamma Tyres/ })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^At the crease/ })).not.toBeInTheDocument();
});

test("the commentary goes and comes back with the control panel's switch", async () => {
  await bigScreen();
  expect(screen.getByTestId("tv-commentary")).toBeInTheDocument();
  scene({ kind: "commentary", off: true, remainingMs: 0 });
  expect(screen.queryByTestId("tv-commentary")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Commentary in Hindi" })).not.toBeInTheDocument();
  push([ball("run", 1), ball("run", 2)]);
  expect(screen.queryByTestId("tv-commentary")).not.toBeInTheDocument();
  scene({ kind: "commentary", off: false, remainingMs: 0 });
  expect(screen.getByTestId("tv-commentary")).toBeInTheDocument();
});

test("the tournament's control panel saves the switch; an older server shows none", async () => {
  mockGameId = "tournament";
  mockSearch = "?key=token";
  let off: boolean | undefined = false;
  let works = true;
  const calls: string[] = [];
  global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method === "PUT") {
      calls.push(`${url} ${init.body}`);
      if (works) off = JSON.parse(String(init.body)).off;
      return { ok: works, status: works ? 200 : 500, json: async () => ({}) };
    }
    return { ok: true, json: async () => ({ valid: true, code: "TABC234", key: "k", name: "Cup", commentaryOff: off }) };
  }) as unknown as typeof fetch;
  const { unmount } = render(<StreamPanel />);
  await settle();
  const button = () => screen.getByRole("switch", { name: "Commentary" });
  expect(button()).toBeChecked();
  fireEvent.click(button());
  await settle();
  expect(calls[0]).toMatch(/\/live\/tournament-screen\/token\/commentary \{"off":true\}$/);
  expect(button()).not.toBeChecked();
  works = false;
  fireEvent.click(button());
  await settle();
  expect(button()).not.toBeChecked();
  expect(screen.getByRole("alert")).toHaveTextContent("Couldn't save this");
  unmount();
  off = undefined;
  render(<StreamPanel />);
  await settle();
  expect(screen.queryByRole("switch")).not.toBeInTheDocument();
});

const settings = (screen: object) => scene({ kind: "screen", screen: { theme: "", bar: "", autoOff: [], soundOff: false, ...screen }, remainingMs: 0 });

test("the control panel plays the animation of a six with its sponsor, and chooses what plays by itself", async () => {
  await bigScreen();
  scene({ kind: "sponsor", cue: "six" });
  expect(plays()).toHaveAttribute("data-cue", "six");
  act(() => { jest.advanceTimersByTime(WORD_MS + 50); });
  expect(screen.getByText("Beta Cafe")).toBeInTheDocument();
  expect(play).toHaveBeenCalled();
  scene({ kind: "hide" });
  expect(plays()).not.toBeInTheDocument();
  // Off for sixes: the usual ribbon; a four still fills the screen.
  settings({ autoOff: ["six"] });
  push([ball("run", 1), ball("run", 6)]);
  expect(plays()).not.toBeInTheDocument();
  expect(screen.getByText("SIX!")).toBeInTheDocument();
  push([ball("run", 1), ball("run", 6), ball("run", 4)]);
  expect(plays()).toHaveAttribute("data-cue", "four");
  scene({ kind: "hide" });
  // Without sound.
  play.mockClear();
  settings({ soundOff: true });
  scene({ kind: "sponsor", sponsor: "b" });
  expect(plays()).toBeInTheDocument();
  expect(play).not.toHaveBeenCalled();
});

test("the tournament's control panel has the controls of Show on stream and the sponsor animations", async () => {
  mockGameId = "tournament";
  mockSearch = "?key=token";
  const puts: string[] = [];
  let works = true;
  global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method === "PUT") {
      puts.push(`${String(url).split("/token/")[1]} ${init.body}`);
      return { ok: works, status: works ? 200 : 500, json: async () => ({}) };
    }
    if (/\/live\/TABC234$/.test(String(url))) return { ok: true, json: async () => ({ match: { sponsors: list } }) };
    if (String(url).endsWith("/TABC234/fixtures?key=k")) {
      const teams = ["Tigers", "Lions", "Bears"].map((name, i) => ({ id: `t${i}`, name, logoUrl: "" }));
      return { ok: true, json: async () => ({ tournament: { name: "Cup", logoUrl: "", format: "knockout", scheduleMode: "custom", fixtures: [{ id: "f1", team1Id: "t0", team2Id: "t1" }, { id: "f2", team1Id: "t1", team2Id: "t2" }] }, currentMatchId: "m", teams, standings: [], matches: [{ id: "m", team1Id: "t0", team2Id: "t1", fixtureId: "f1", team1Name: "Tigers", team2Name: "Lions", status: "in_progress", stage: "league", playoffSlot: "", winnerTeamId: "", date: "2027-01-02" }] }) };
    }
    return { ok: true, json: async () => ({ valid: true, code: "TABC234", key: "k", name: "Cup", commentaryOff: false, screen: { theme: "", bar: "", autoOff: ["four"], soundOff: false } }) };
  }) as unknown as typeof fetch;
  render(<StreamPanel />);
  await settle();
  push([ball("run", 1)]);
  await settle();
  // A sponsor's animation goes out at once, without the preview.
  fireEvent.click(screen.getByRole("button", { name: /^Six/ }));
  expect(mockSent.pop()).toEqual(["OVERLAY_SCENE_SET", { gameId: "TABC234", key: "k", kind: "sponsor", seconds: 20, cue: "six" }]);
  fireEvent.click(screen.getByRole("button", { name: /^Gamma Tyres/ }));
  expect(mockSent.pop()).toEqual(["OVERLAY_SCENE_SET", { gameId: "TABC234", key: "k", kind: "sponsor", seconds: 20, sponsor: "c" }]);
  fireEvent.click(screen.getByRole("button", { name: "Stop" }));
  expect(mockSent.pop()).toEqual(["OVERLAY_SCENE_SET", { gameId: "TABC234", key: "k", kind: "hide", seconds: 20 }]);
  // A card is tried in the preview first, as on the scoring screen.
  mockSent = [];
  fireEvent.click(screen.getByRole("button", { name: "Match summary" }));
  expect(mockSent).toHaveLength(0);
  fireEvent.click(screen.getByRole("button", { name: "Show to viewers" }));
  expect(mockSent.pop()).toEqual(["OVERLAY_SCENE_SET", { gameId: "TABC234", key: "k", kind: "summary", seconds: 20 }]);
  // Up next, picked from what is still to be played.
  expect(screen.queryByRole("button", { name: /Tigers v Lions/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Match 2: Lions v Bears" }));
  fireEvent.click(screen.getByRole("button", { name: "Show to viewers" }));
  expect(mockSent.pop()).toEqual(["OVERLAY_SCENE_SET", { gameId: "TABC234", key: "k", kind: "next", seconds: 20, next: { team1: "Lions", team2: "Bears", info: "Match 2" } }]);
  // What plays by itself.
  const four = () => screen.getByRole("checkbox", { name: "On every four" });
  expect(four()).not.toBeChecked();
  fireEvent.click(four());
  await settle();
  expect(puts.pop()).toBe('settings {"autoOff":[]}');
  expect(four()).toBeChecked();
  works = false;
  fireEvent.click(four());
  await settle();
  expect(four()).toBeChecked();
  expect(screen.getByText("Couldn't save this. Try again in a moment.")).toBeInTheDocument();
  // Fields to type in: no single keys here.
  fireEvent.keyDown(window, { key: "m", code: "KeyM" });
  expect(mockSent).toHaveLength(0);
}, 20_000);

test("the next ball stops whatever plays, its sound too, and ends a break", async () => {
  await bigScreen();
  push([ball("run", 1), ball("run", 6)]);
  expect(plays()).toHaveAttribute("data-cue", "six");
  // Only another name at the crease: not a ball.
  act(() => mockListeners.GAME_SCORE_UPDATED(JSON.stringify(encodeScoreStateForWire({ ...state([ball("run", 1), ball("run", 6)]), activePlayers: { striker: "Rohit", nonStriker: "Kohli", bowler: "Starc" } } as ScoreState))));
  expect(plays()).toBeInTheDocument();
  push([ball("run", 1), ball("run", 6), ball("run", 0)]);
  expect(plays()).not.toBeInTheDocument();
  scene({ kind: "sponsor", sponsor: "1" });
  scene({ kind: "message", message: { title: "Inning break", detail: "Stay tuned" } });
  expect(screen.getByText("Inning break")).toBeInTheDocument();
  push([ball("run", 1), ball("run", 6), ball("run", 0), ball("run", 4)]);
  expect(screen.queryByText("Inning break")).not.toBeInTheDocument();
  // The four itself starts.
  expect(plays()).toHaveAttribute("data-cue", "four");
});

test("the big screen without the score, with the banner where the organizer wants it", async () => {
  await bigScreen();
  expect(screen.getByText("1/0")).toBeInTheDocument();
  expect(screen.queryByTestId("big-screen-banner")).not.toBeInTheDocument();
  settings({ bannerPlace: "top-right", bannerSize: 200 });
  expect(screen.getByTestId("big-screen-banner")).toHaveAttribute("data-place", "top-right");
  // One banner, not also the one next to the score.
  expect(screen.getAllByTestId("overlay-sponsor")).toHaveLength(1);
  expect(screen.getByText("1/0")).toBeInTheDocument();
  // The sponsors' own colours, picked on the control panel.
  settings({ bannerPlace: "top-right", sponsorLook: "ice" });
  expect(screen.getByText("Alpha Bank").parentElement).toHaveStyle({ color: SPONSOR_LOOKS.find((x) => x.id === "ice")!.look.ink });
  // In the middle it fills everything above the score.
  settings({ bannerPlace: "center" });
  expect(screen.getByTestId("sponsor-board")).toBeInTheDocument();
  expect(screen.queryByTestId("big-screen-banner")).not.toBeInTheDocument();
  expect(screen.getByText(/^Rohit/)).toBeInTheDocument();
  settings({ scoreOff: true, bannerPlace: "top-right" });
  expect(screen.queryByText("1/0")).not.toBeInTheDocument();
  expect(screen.getByTestId("big-screen-banner")).toBeInTheDocument();
  // Not put in a corner: the sponsor fills the screen, with all of them along the bottom.
  settings({ scoreOff: true });
  expect(screen.queryByTestId("big-screen-banner")).not.toBeInTheDocument();
  expect(screen.getByTestId("sponsor-board")).toHaveTextContent("Alpha Bank");
  // A six still fills the screen.
  push([ball("run", 1), ball("run", 6)]);
  expect(plays()).toHaveAttribute("data-cue", "six");
  expect(screen.queryByTestId("sponsor-board")).not.toBeInTheDocument();
  scene({ kind: "hide" });
  settings({ scoreOff: true, bannerOff: true });
  expect(screen.queryByTestId("overlay-sponsor")).not.toBeInTheDocument();
  expect(screen.queryByTestId("sponsor-board")).not.toBeInTheDocument();
  settings({});
  expect(screen.getByText("7/0")).toBeInTheDocument();
});

test("TV view keeps its score, whatever the big screen does", async () => {
  render(<StreamOverlay tv match={{ code: "TABC234", key: "k" }} />);
  await settle();
  push([ball("run", 1)]);
  settings({ scoreOff: true, bannerOff: true });
  expect(screen.getByText("1/0")).toBeInTheDocument();
  expect(screen.getByTestId("overlay-sponsor")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Play sponsor/ })).not.toBeInTheDocument();
});

test("buttons on the big screen: the next sponsor with each press, stop, and the score", async () => {
  const save = jest.fn().mockResolvedValue(undefined);
  render(<StreamOverlay tv bigScreen match={{ code: "TABC234", key: "k" }} onScreenChange={save} />);
  await settle();
  push([ball("run", 1)]);
  settings({});
  const press = (name: RegExp) => fireEvent.click(screen.getByRole("button", { name }));
  press(/Play sponsor/);
  expect(plays()).toHaveTextContent("Alpha Bank");
  press(/Stop sponsor/);
  expect(plays()).not.toBeInTheDocument();
  press(/Play sponsor/);
  expect(plays()).toHaveTextContent("Beta Cafe");
  press(/Stop sponsor/);
  press(/Hide score/);
  expect(save).toHaveBeenCalledWith({ scoreOff: true });
  expect(screen.queryByText("1/0")).not.toBeInTheDocument();
  // It couldn't be saved: back as it was.
  save.mockRejectedValue(new Error("offline"));
  press(/Show score/);
  expect(screen.getByText("1/0")).toBeInTheDocument();
  await settle();
  expect(screen.queryByText("1/0")).not.toBeInTheDocument();
});

test("only sound: it is heard, and the picture and the ribbon go on", async () => {
  await bigScreen();
  settings({ plays: "sound", soundOff: true });
  push([ball("run", 1), ball("run", 6)]);
  expect(plays()).not.toBeInTheDocument();
  expect(play).toHaveBeenCalledTimes(1);
  expect(screen.getByText("SIX!")).toBeInTheDocument();
  scene({ kind: "hide" });
  // Nobody has a sound for a wicket, and Gamma has none at all.
  play.mockClear();
  scene({ kind: "sponsor", cue: "wicket" });
  scene({ kind: "sponsor", sponsor: "c" });
  expect(play).not.toHaveBeenCalled();
  expect(plays()).not.toBeInTheDocument();
  // Without a sound of its own: the video's.
  scene({ kind: "sponsor", sponsor: "a" });
  expect(play).toHaveBeenCalledTimes(1);
  expect(plays()).not.toBeInTheDocument();
});

test("only video: at once, on its own, and over when it ends", async () => {
  await bigScreen();
  settings({ plays: "video" });
  scene({ kind: "sponsor", sponsor: "a" });
  expect(plays()).toHaveAttribute("data-plays", "video");
  expect(plays()).not.toHaveTextContent("Title sponsor");
  fireEvent.ended(screen.getByTestId("sponsor-video"));
  leave();
  expect(plays()).not.toBeInTheDocument();
  // No video: its photo, silently.
  play.mockClear();
  push([ball("run", 1), ball("run", 6)]);
  expect(plays()).not.toHaveTextContent("SIX");
  expect(screen.getByRole("img", { name: "Beta Cafe" })).toBeInTheDocument();
  expect(play).not.toHaveBeenCalled();
  scene({ kind: "hide" });
  // Nobody sponsors fours: the ribbon.
  push([ball("run", 1), ball("run", 6), ball("run", 4)]);
  expect(plays()).not.toBeInTheDocument();
});

test("only animation: the scene and the logo, no files", async () => {
  await bigScreen();
  settings({ plays: "animation" });
  push([ball("run", 1), ball("run", 6)]);
  expect(plays()).toHaveTextContent("SIX");
  act(() => { jest.advanceTimersByTime(WORD_MS + 50); });
  expect(plays()).toHaveTextContent("Beta Cafe");
  expect(screen.queryByRole("img", { name: "Beta Cafe" })).not.toBeInTheDocument();
  scene({ kind: "sponsor", sponsor: "a" });
  expect(screen.queryByTestId("sponsor-video")).not.toBeInTheDocument();
  expect(play).not.toHaveBeenCalled();
});

test("the control panel sets the big screen up and has one button for the next sponsor", async () => {
  mockGameId = "tournament";
  mockSearch = "?key=token";
  const puts: string[] = [];
  global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method === "PUT") {
      puts.push(String(init.body));
      return { ok: true, status: 200, json: async () => ({}) };
    }
    if (/\/live\/TABC234$/.test(String(url))) return { ok: true, json: async () => ({ match: { sponsors: list } }) };
    return { ok: true, json: async () => ({ valid: true, code: "TABC234", key: "k", name: "Cup", commentaryOff: false, screen: { theme: "", bar: "", autoOff: [], soundOff: false } }) };
  }) as unknown as typeof fetch;
  render(<StreamPanel />);
  await settle();
  push([ball("run", 1)]);
  await settle();
  const press = async (name: string) => {
    fireEvent.click(screen.getByRole("button", { name }));
    await settle();
  };
  await press("Play next sponsor");
  await press("Play next sponsor");
  expect(mockSent.map((m) => (m as [string, { sponsor?: string }])[1].sponsor).slice(-2)).toEqual(["a", "b"]);
  fireEvent.click(screen.getByRole("checkbox", { name: "Score" }));
  await settle();
  await press("Middle");
  await press("Only sound");
  expect(puts).toEqual(['{"scoreOff":true}', '{"bannerPlace":"center"}', '{"plays":"sound"}']);
  expect(screen.getByRole("button", { name: "Middle" })).toHaveAttribute("aria-pressed", "true");
  // Without a sound there is no button for it.
  expect(screen.queryByRole("button", { name: /^Gamma Tyres/ })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^Wicket/ })).toBeDisabled();
}, 20_000);
