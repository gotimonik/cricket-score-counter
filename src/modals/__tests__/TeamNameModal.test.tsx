import "@testing-library/jest-dom";
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import TeamNameModal from "../TeamNameModal";

jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn() }), { virtual: true });
jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (text: string, v: Record<string, unknown> = {}) => text.replace(/{{(\w+)}}/g, (_, k) => String(v[k])),
  }),
}));
jest.mock("../../services/AuthService", () => ({ __esModule: true, default: { isLoggedIn: () => false } }));
jest.mock("../../services/PlayerMatchService", () => ({ __esModule: true, default: {} }));
jest.mock("../../services/TeamLibraryService", () => ({ __esModule: true, default: {} }));

const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const five = (letter: string) => [1, 2, 3, 4, 5].map((n) => `${letter}${n}`);
const setUp = (lions: string[]) => {
  localStorage.setItem("cricket-last-teams", JSON.stringify(["Lions", "Tigers"]));
  localStorage.setItem("cricket-team-players", JSON.stringify({ Lions: lions, Tigers: five("T") }));
  localStorage.setItem("cricket-players-enabled", "true");
  const onSubmit = jest.fn();
  render(<TeamNameModal open requirePlayerRoster onSubmit={onSubmit} />);
  return onSubmit;
};
beforeEach(() => localStorage.clear());

test("teams, players, match: swap and start", () => {
  const onSubmit = setUp(five("L"));
  tap("Swap who bats first");
  tap("Next");
  expect(screen.getByText("L1, L2, L3, L4, L5")).toBeInTheDocument();
  tap("Next");
  expect(screen.getByText("Tigers bat first against Lions")).toBeInTheDocument();
  tap("Start match");
  expect(onSubmit.mock.calls[0].slice(0, 6)).toEqual(["Tigers", "Lions", 8, five("T"), five("L"), true]);
});

test("same teams as last time: straight to the last step", () => {
  const onSubmit = setUp(five("L"));
  tap("Match");
  tap("Start match");
  expect(onSubmit).toHaveBeenCalledTimes(1);
});

test("a step with something missing holds you there, and the message goes once it is fixed", () => {
  setUp(["L1", "L2"]);
  fireEvent.change(screen.getByLabelText("Bowling first"), { target: { value: "lions" } });
  tap("Next");
  expect(screen.getByRole("alert")).toHaveTextContent("Give the two teams different names.");
  fireEvent.change(screen.getByLabelText("Bowling first"), { target: { value: "Tigers" } });
  expect(screen.queryByRole("alert")).toBeNull();
  tap("Match");
  expect(screen.getByRole("alert")).toHaveTextContent("Please add at least 5 players for each team.");
  expect(screen.getByText("2 of 5 players needed")).toBeInTheDocument();
  tap("Back");
  expect(screen.getByLabelText("Batting first")).toHaveValue("Lions");
});

test("toss: one tap flips, the winner chooses, and the match starts that way round", () => {
  jest.useFakeTimers();
  const random = jest.spyOn(Math, "random").mockReturnValue(0.9); // tails
  const onSubmit = setUp(five("L"));
  tap("Match");
  tap("Toss first");
  tap("Heads"); // Tigers call, and lose
  expect(screen.queryByText("It's tails")).toBeNull();
  act(() => {
    jest.advanceTimersByTime(2000);
  });
  expect(screen.getByText("It's tails")).toBeInTheDocument();
  expect(screen.getByText("Lions won the toss. What do they choose?")).toBeInTheDocument();
  tap("Bowl first");
  expect(onSubmit.mock.calls[0].slice(0, 5)).toEqual(["Tigers", "Lions", 8, five("T"), five("L")]);
  random.mockRestore();
  jest.useRealTimers();
});

test("toss: the other team can call", () => {
  jest.useFakeTimers();
  const random = jest.spyOn(Math, "random").mockReturnValue(0.9); // tails
  setUp(five("L"));
  tap("Match");
  tap("Toss first");
  expect(screen.getByRole("radio", { name: "Tigers" })).toBeChecked();
  fireEvent.click(screen.getByRole("radio", { name: "Lions" }));
  expect(screen.getByText("Lions, call it")).toBeInTheDocument();
  tap("Heads"); // Lions call, and lose
  expect(screen.getByText("Lions called heads")).toBeInTheDocument();
  act(() => {
    jest.advanceTimersByTime(2000);
  });
  expect(screen.getByText("Tigers won the toss. What do they choose?")).toBeInTheDocument();
  random.mockRestore();
  jest.useRealTimers();
});

test("toss settings: the bat has its own sides and is remembered; steps need no call", () => {
  jest.useFakeTimers();
  const random = jest.spyOn(Math, "random").mockReturnValue(0.9);
  const onSubmit = setUp(five("L"));
  tap("Match");
  tap("Toss first");
  tap("Change what you toss: Gold coin");
  tap("Bat");
  expect(localStorage.getItem("csc-toss-with")).toBe("bat");
  tap("Round"); // Tigers call, and win
  act(() => {
    jest.advanceTimersByTime(2000);
  });
  expect(screen.getByText("Round side up")).toBeInTheDocument();
  expect(screen.getByText("Tigers won the toss. What do they choose?")).toBeInTheDocument();
  tap("Redo the toss");
  tap("Change what you toss: Bat");
  tap("Steps");
  fireEvent.click(screen.getByRole("radio", { name: "Lions" }));
  tap("Start walking");
  act(() => {
    jest.advanceTimersByTime(5000);
  });
  expect(screen.getByText("Tigers won the toss. What do they choose?")).toBeInTheDocument();
  tap("Bat first");
  expect(onSubmit.mock.calls[0].slice(0, 2)).toEqual(["Tigers", "Lions"]);
  random.mockRestore();
  jest.useRealTimers();
});

test("without players: the number in each team decides all out, and is remembered", () => {
  localStorage.setItem("cricket-last-teams", JSON.stringify(["Lions", "Tigers"]));
  const onSubmit = jest.fn();
  const { unmount } = render(<TeamNameModal open requirePlayerRoster onSubmit={onSubmit} />);
  tap("Next");
  expect(screen.getByLabelText("Players in each team")).toHaveValue(11);
  expect(screen.getByText("All out after 10 wickets")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Players in each team"), { target: { value: "1" } });
  tap("Next");
  expect(screen.getByRole("alert")).toHaveTextContent("Each team needs 2 to 30 players.");
  fireEvent.change(screen.getByLabelText("Players in each team"), { target: { value: "7" } });
  tap("Teams have different numbers?");
  tap("More players: Players in Tigers");
  expect(screen.getByText("All out after 6 wickets")).toBeInTheDocument();
  expect(screen.getByText("All out after 7 wickets")).toBeInTheDocument();
  tap("Back");
  tap("Swap who bats first");
  tap("Match");
  expect(screen.getByText("8 players against 7")).toBeInTheDocument();
  tap("Start match");
  expect(onSubmit.mock.calls[0].slice(0, 2)).toEqual(["Tigers", "Lions"]);
  expect(onSubmit.mock.calls[0][10]).toEqual({ Tigers: 7, Lions: 6 });
  unmount();

  render(<TeamNameModal open requirePlayerRoster onSubmit={onSubmit} />);
  tap("Players");
  expect(screen.getByLabelText("Players in Lions")).toHaveValue(7);
  tap("Same number in both teams");
  fireEvent.click(screen.getByLabelText("Last batter can bat alone"));
  expect(screen.getByText("All out after 8 wickets")).toBeInTheDocument();
  tap("Match");
  tap("Start match");
  expect(onSubmit.mock.calls[1][10]).toEqual({ Lions: 8, Tigers: 8 });
});

test("with players the list decides, not a number", () => {
  const onSubmit = setUp(five("L"));
  tap("Match");
  tap("Start match");
  expect(onSubmit.mock.calls[0][10]).toBeUndefined();
});

test("link shared before the match: viewers get the teams, every step of the toss, and the result goes with the match", () => {
  jest.useFakeTimers();
  const random = jest.spyOn(Math, "random").mockReturnValue(0.9); // tails
  localStorage.setItem("cricket-last-teams", JSON.stringify(["Lions", "Tigers"]));
  const onSubmit = jest.fn();
  const onDraft = jest.fn();
  const onShare = jest.fn();
  const early = { onShare, onDraft, onStop: jest.fn() };
  const page = (shared: boolean) => <TeamNameModal open requirePlayerRoster onSubmit={onSubmit} early={{ ...early, shared }} />;
  const { rerender } = render(page(false));
  const passTime = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });
  const last = () => onDraft.mock.calls[onDraft.mock.calls.length - 1][0];

  // Not with a team missing.
  fireEvent.change(screen.getByLabelText("Bowling first"), { target: { value: "" } });
  tap("Share link");
  expect(onShare).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Bowling first"), { target: { value: "Tigers" } });
  tap("Share link");
  expect(onShare).toHaveBeenCalledWith(["Lions", "Tigers"]);
  passTime(1000);
  expect(onDraft).not.toHaveBeenCalled();

  rerender(page(true));
  passTime(500);
  expect(last()).toMatchObject({ teams: ["Lions", "Tigers"], overs: 8, totalBalls: 48 });
  expect(last().toss).toBeUndefined();

  tap("Match");
  tap("Toss first");
  passTime(10);
  expect(last().toss).toEqual({ phase: "call", kind: "gold", caller: "Tigers" });
  tap("Heads"); // Tigers call, and lose
  passTime(10);
  expect(last().toss).toEqual({ phase: "flying", kind: "gold", caller: "Tigers", call: 0 });
  passTime(2000);
  passTime(10);
  expect(last().toss).toEqual({ phase: "landed", kind: "gold", caller: "Tigers", call: 0, result: 1, winner: "Lions" });
  tap("Bowl first");
  expect(onSubmit.mock.calls[0].slice(0, 2)).toEqual(["Tigers", "Lions"]);
  expect(onSubmit.mock.calls[0][11]).toEqual({ winner: "Lions", decision: "bowl" });
  random.mockRestore();
  jest.useRealTimers();
});
