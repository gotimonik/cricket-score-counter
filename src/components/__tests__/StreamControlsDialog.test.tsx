import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import StreamControlsDialog from "../StreamControlsDialog";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (s: string) => s }) }));

const squads = [
  { team: "Tigers", players: ["Rohit", "Gill"] },
  { team: "Lions", players: ["Starc"] },
];
const rohit = { team: "Tigers", name: "Rohit" };
const starc = { team: "Lions", name: "Starc" };

test("innings cards follow the chosen innings; bowling is the other side", () => {
  const onSend = jest.fn();
  render(<StreamControlsDialog open onClose={() => undefined} onSend={onSend} squads={squads} onField={[rohit, starc]} />);
  fireEvent.click(screen.getByText("All partnerships"));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "partnership", seconds: 20 });
  fireEvent.click(screen.getAllByRole("radio")[1]);
  fireEvent.click(screen.getByText("Fall of wickets"));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "fow", seconds: 20, team: "Tigers" });
  fireEvent.click(screen.getByText("Bowling card"));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "bowling", seconds: 20, team: "Lions" });
  // No shots recorded: explained, not sent. No tournament cards either.
  expect(screen.getByText("Turn on shot tracking")).toBeInTheDocument();
  expect(screen.queryByText("Points table")).not.toBeInTheDocument();
});

test("sends players, squads, comparisons, tournament cards and messages", () => {
  const onSend = jest.fn();
  render(<StreamControlsDialog open onClose={() => undefined} onSend={onSend} squads={squads} onField={[rohit, starc]} isTournament hasShots />);
  const players = within(screen.getByRole("group", { name: "Players" }));
  fireEvent.click(players.getByText("Both teams"));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "squads", seconds: 20 });
  fireEvent.click(players.getByText("Rohit v Starc"));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "compare", seconds: 20, players: [rohit, starc] });
  fireEvent.change(screen.getByLabelText("Any player"), { target: { value: "0:1" } });
  fireEvent.click(within(screen.getByRole("group", { name: "Player card" })).getByText("Wagon wheel"));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "wagon", seconds: 20, player: { team: "Tigers", name: "Gill" } });
  fireEvent.click(screen.getByRole("button", { name: "Show card" }));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "player", seconds: 20, player: { team: "Tigers", name: "Gill" } });
  fireEvent.click(screen.getByText("Points table"));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "points", seconds: 20 });
  fireEvent.click(screen.getByText("Drinks break"));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "message", seconds: 20, message: { title: "Drinks break", detail: "", cue: "drinks" } });
  fireEvent.click(screen.getByRole("button", { name: "Back to score bar" }));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "hide", seconds: 20 });
});

test("offers the themes and any team colour", () => {
  const onTheme = jest.fn();
  render(<StreamControlsDialog open onClose={() => undefined} onSend={jest.fn()} theme="royal" onTheme={onTheme} />);
  expect(screen.getByRole("radio", { name: /Royal blue/ })).toHaveAttribute("aria-checked", "true");
  fireEvent.click(screen.getByRole("radio", { name: /Crimson/ }));
  expect(onTheme).toHaveBeenLastCalledWith("crimson");
  fireEvent.change(screen.getByLabelText("Your colour", { selector: "input" }), { target: { value: "#112233" } });
  expect(onTheme).toHaveBeenLastCalledWith("#112233");
});

describe("with a preview", () => {
  const preview = { code: "ABC123", payload: { teams: ["Tigers", "Lions"], recentEventsByTeams: {} } as never };
  const setup = () => {
    const calls = { onSend: jest.fn(), onTheme: jest.fn(), onBar: jest.fn() };
    const props = { onClose: () => undefined, squads, preview, theme: "royal", bar: "blocks" as const, ...calls };
    const view = render(<StreamControlsDialog open {...props} />);
    return { ...calls, reopen: () => { view.rerender(<StreamControlsDialog open={false} {...props} />); view.rerender(<StreamControlsDialog open {...props} />); } };
  };
  const show = () => screen.getByRole("button", { name: "Show to viewers" });
  beforeEach(() => localStorage.clear());

  test("nothing reaches viewers before Show to viewers, then card and design together", () => {
    const { onSend, onTheme, onBar } = setup();
    expect(show()).toBeDisabled();
    fireEvent.click(screen.getByText("Match summary"));
    fireEvent.click(screen.getByRole("radio", { name: /Crimson/ }));
    expect(screen.getByRole("radio", { name: /Crimson/ })).toHaveAttribute("aria-checked", "true");
    expect(onSend).not.toHaveBeenCalled();
    expect(onTheme).not.toHaveBeenCalled();
    fireEvent.click(show());
    expect(onSend).toHaveBeenCalledTimes(1);
    expect(onSend).toHaveBeenCalledWith({ kind: "summary", seconds: 20 });
    expect(onTheme).toHaveBeenCalledWith("crimson");
    expect(onBar).not.toHaveBeenCalled();
  });

  test("undo, a second tap and closing drop what was tried", () => {
    const { reopen } = setup();
    const card = () => screen.getByText("Match summary");
    fireEvent.click(card());
    fireEvent.click(card());
    expect(show()).toBeDisabled();
    fireEvent.click(card());
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(show()).toBeDisabled();
    fireEvent.click(card());
    expect(show()).toBeEnabled();
    reopen();
    expect(show()).toBeDisabled();
  });

  test("replay and back to score bar never wait", () => {
    const { onSend } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Show the last ball again" }));
    expect(onSend).toHaveBeenLastCalledWith({ kind: "replay", seconds: 20 });
    fireEvent.click(screen.getByRole("button", { name: "Back to score bar" }));
    expect(onSend).toHaveBeenLastCalledWith({ kind: "hide", seconds: 20 });
  });

  test("Show right away skips the preview and is remembered", () => {
    const { onSend, onTheme } = setup();
    expect(screen.getByTitle("Preview of the stream")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Show right away", { selector: "input" }));
    expect(screen.queryByTitle("Preview of the stream")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Match summary"));
    expect(onSend).toHaveBeenCalledWith({ kind: "summary", seconds: 20 });
    fireEvent.click(screen.getByRole("radio", { name: /Crimson/ }));
    expect(onTheme).toHaveBeenCalledWith("crimson");
    expect(localStorage.getItem("csc-stream-direct")).toBe("1");
  });
});

test("a match without player names: only the cards that need none", () => {
  const onSend = jest.fn();
  render(<StreamControlsDialog open onClose={() => undefined} onSend={onSend} squads={[{ team: "Tigers", players: [] }, { team: "Lions", players: [] }]} withPlayers={false} />);
  ["Match summary", "Projected score", "Team comparison", "Fall of wickets", "Last 5 overs", "Manhattan", "Worm", "Run rate", "Drinks break"].forEach((card) => expect(screen.getByText(card)).toBeInTheDocument());
  ["Top performers", "Batting card", "Bowling card", "All partnerships", "Wagon wheel", "Show the last ball again", "Get the overlay link"].forEach((card) => expect(screen.queryByText(card)).not.toBeInTheDocument());
  fireEvent.click(screen.getByText("Match summary"));
  expect(onSend).toHaveBeenLastCalledWith({ kind: "summary", seconds: 20 });
});
