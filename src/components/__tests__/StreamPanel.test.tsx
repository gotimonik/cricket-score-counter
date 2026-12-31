import "@testing-library/jest-dom";
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import StreamPanel, { panelExtra } from "../StreamPanel";
import type { ScoreState } from "../../types/cricket";
import { PANEL_ACTIONS } from "../../utils/panelKeys";
import { encodeScoreStateForWire } from "../../utils/scoreStateWire";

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
jest.mock("react-router-dom", () => ({ useParams: () => ({ gameId: "abc123" }), useLocation: () => ({ search: "?key=secret" }) }), { virtual: true });
jest.mock("react-helmet", () => ({ Helmet: () => null }));

const live = {
  score: 30, wickets: 1, targetScore: 0, currentOver: 4, currentBallOfOver: 2, targetOvers: 20, totalBalls: 120, teams: ["Tigers", "Lions"],
  remainingBalls: 90, winningTeam: "", recentEvents: {}, recentEventsByTeams: {}, activePlayers: { striker: "Rohit", nonStriker: "Gill", bowler: "Starc" },
} as unknown as ScoreState;
let valid = true;
beforeEach(() => {
  mockOwner = true;
  mockWeb = true;
  localStorage.clear();
  // The preview has its own test below.
  localStorage.setItem("csc-stream-direct", "1");
  mockSent = [];
  valid = true;
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ valid }) })) as unknown as typeof fetch;
});

test("keys and buttons send cards with the match's key", async () => {
  render(<StreamPanel />);
  await screen.findByText(/Waiting for match/);
  fireEvent.keyDown(window, { key: "s", code: "KeyS" });
  expect(mockSent).toHaveLength(0); // nobody is batting yet
  act(() => mockListeners.GAME_SCORE_UPDATED(JSON.stringify(encodeScoreStateForWire(live))));
  expect(screen.getByText(/Tigers v Lions · 30\/1 \(4\.2\)/)).toBeInTheDocument();
  fireEvent.keyDown(window, { key: "s", code: "KeyS" });
  expect(mockSent.pop()).toEqual(["OVERLAY_SCENE_SET", { gameId: "ABC123", key: "secret", kind: "player", seconds: 20, player: { name: "Rohit", team: "Tigers" } }]);
  fireEvent.click(screen.getByRole("button", { name: "10s" }));
  fireEvent.click(screen.getByRole("button", { name: /^Replay/ }));
  expect(mockSent.pop()).toEqual(["OVERLAY_SCENE_SET", { gameId: "ABC123", key: "secret", kind: "replay", seconds: 10 }]);
  // Not a tournament match.
  expect(screen.queryByRole("button", { name: /Points table/ })).not.toBeInTheDocument();
});

test("with the preview, a card goes to viewers only on the second press", async () => {
  localStorage.clear();
  render(<StreamPanel />);
  await screen.findByText(/Waiting for match/);
  expect(screen.queryByRole("group", { name: "Preview" })).not.toBeInTheDocument(); // no score yet
  act(() => mockListeners.GAME_SCORE_UPDATED(JSON.stringify(encodeScoreStateForWire(live))));
  expect(screen.getByRole("group", { name: "Preview" })).toBeInTheDocument();
  const card = { gameId: "ABC123", key: "secret", kind: "player", seconds: 20, player: { name: "Rohit", team: "Tigers" } };
  const s = () => fireEvent.keyDown(window, { key: "s", code: "KeyS" });
  s();
  expect(mockSent).toHaveLength(0);
  fireEvent.keyDown(window, { key: "Escape", code: "Escape" });
  expect(screen.queryByRole("button", { name: "Show now" })).not.toBeInTheDocument();
  s();
  s();
  expect(mockSent).toEqual([["OVERLAY_SCENE_SET", card]]);
  s();
  fireEvent.click(screen.getByRole("button", { name: "Show now" }));
  expect(mockSent).toHaveLength(2);
  // The replay and going back to the score bar never wait.
  fireEvent.click(screen.getByRole("button", { name: /^Replay/ }));
  expect(mockSent).toHaveLength(3);
  fireEvent.click(screen.getByRole("button", { name: "Preview first" }));
  expect(screen.queryByRole("group", { name: "Preview" })).not.toBeInTheDocument();
  s();
  expect(mockSent).toHaveLength(4);
});

test("player cards go without the photo when photos are off", async () => {
  render(<StreamPanel />);
  await screen.findByText(/Waiting for match/);
  act(() => mockListeners.GAME_SCORE_UPDATED(JSON.stringify(encodeScoreStateForWire(live))));
  fireEvent.click(screen.getByRole("button", { name: "Player photos" }));
  fireEvent.keyDown(window, { key: "s", code: "KeyS" });
  expect(mockSent.pop()).toMatchObject(["OVERLAY_SCENE_SET", { kind: "player", noPhoto: true }]);
  // Nothing to leave out on the others.
  fireEvent.keyDown(window, { key: "d", code: "KeyD" });
  expect((mockSent.pop() as unknown[])[1]).not.toHaveProperty("noPhoto");
  fireEvent.click(screen.getByRole("button", { name: "Player photos" }));
  fireEvent.keyDown(window, { key: "s", code: "KeyS" });
  expect((mockSent.pop() as unknown[])[1]).not.toHaveProperty("noPhoto");
});

test("a button can get another key", async () => {
  render(<StreamPanel />);
  await screen.findByText(/Waiting for match/);
  fireEvent.click(screen.getByRole("button", { name: "Change keys" }));
  fireEvent.click(screen.getByRole("button", { name: /^Replay/ }));
  fireEvent.keyDown(window, { key: "F6", code: "F6" });
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(mockSent).toHaveLength(0);
  fireEvent.keyDown(window, { key: "r", code: "KeyR" });
  expect(mockSent).toHaveLength(0);
  fireEvent.keyDown(window, { key: "F6", code: "F6" });
  expect(mockSent).toHaveLength(1);
});

test("a wrong link shows no buttons", async () => {
  valid = false;
  render(<StreamPanel />);
  expect(await screen.findByText(/isn't valid/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Replay/ })).not.toBeInTheDocument();
});

test("the second innings card waits for the second innings", () => {
  const second = PANEL_ACTIONS.find((a) => a.id === "innings2")!;
  expect(panelExtra(second, live)).toBeNull();
  expect(panelExtra(second, { ...live, targetScore: 31 })).toEqual({ team: "Lions" });
});

test("drinks break asks for its sponsor; the crease card has a button", async () => {
  render(<StreamPanel />);
  await screen.findByText(/Waiting for match/);
  fireEvent.keyDown(window, { key: "d", code: "KeyD" });
  expect(mockSent.pop()).toEqual(["OVERLAY_SCENE_SET", { gameId: "ABC123", key: "secret", kind: "message", seconds: 20, message: { title: "Drinks break", detail: "", cue: "drinks" } }]);
  fireEvent.click(screen.getByRole("button", { name: /^At the crease/ }));
  expect(mockSent.pop()).toMatchObject(["OVERLAY_SCENE_SET", { kind: "crease" }]);
});
