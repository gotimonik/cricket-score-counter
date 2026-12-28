import "@testing-library/jest-dom";
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import useCommentator from "../useCommentator";
import type { BallEvent, ScoreState } from "../../types/cricket";

const spokenLines: string[] = [];
beforeEach(() => {
  jest.useFakeTimers();
  spokenLines.length = 0;
  Object.assign(window, {
    SpeechSynthesisUtterance: class {
      onend?: () => void;
      constructor(public text: string) {}
    },
    speechSynthesis: {
      getVoices: () => [],
      cancel: () => undefined,
      speak: (u: { text: string; onend?: () => void }) => {
        spokenLines.push(u.text);
        window.setTimeout(() => u.onend?.(), 10);
      },
    },
  });
});
afterEach(() => jest.useRealTimers());

const ball = (value: number, more: Partial<BallEvent> = {}): BallEvent => ({ type: "run", value, striker: "Rohit", nonStriker: "Virat", bowler: "Starc", ...more });
const match = (balls: BallEvent[], more: Partial<ScoreState> = {}): ScoreState => ({
  score: 0, targetScore: 0, wickets: 0, currentOver: 0, currentBallOfOver: balls.length, targetOvers: 5, totalBalls: 30,
  teams: ["Tigers", "Lions"], remainingBalls: 0, winningTeam: "", recentEvents: {}, recentEventsByTeams: { Tigers: { 0: balls } }, ...more,
});
const Page = ({ state, lang }: { state: ScoreState; lang?: "en" | "hi" }) => {
  const c = useCommentator(state, "", lang);
  return <button onClick={c.on ? c.stop : c.start}>{c.on ? "Stop" : "Listen"}</button>;
};
const passTime = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });
const heard = () => spokenLines.splice(0).join(" ");
const listen = (state: ScoreState) => {
  const view = render(<Page state={state} />);
  fireEvent.click(screen.getByRole("button", { name: "Listen" }));
  passTime(300);
  return (next: ScoreState) => view.rerender(<Page state={next} />);
};

test("says nothing until asked, then only what is new", () => {
  const show = listen(match([ball(4)]));
  expect(heard()).toContain("Welcome to the match!");
  show(match([ball(4), ball(6)]));
  passTime(500);
  expect(heard()).toBe("");
  passTime(1000);
  const line = heard();
  expect(line).toMatch(/six/i);
  expect(line).toContain("Rohit moves to 10 from 2 balls.");
  show(match([ball(4), ball(6)]));
  passTime(3000);
  expect(heard()).toBe("");
  fireEvent.click(screen.getByRole("button", { name: "Stop" }));
  show(match([ball(4), ball(6), ball(6)]));
  passTime(3000);
  expect(heard()).toBe("");
});

test("a ball undone straight away is never said, and is said when it is scored again", () => {
  const show = listen(match([ball(4)]));
  heard();
  show(match([ball(4), ball(0, { type: "wicket", wicketType: "bowled" })]));
  passTime(400);
  show(match([ball(4)]));
  passTime(3000);
  expect(heard()).toBe("");
  show(match([ball(4), ball(1)]));
  passTime(1500);
  expect(heard()).toMatch(/single|One run/);
});

test("with the wagon wheel on it waits for the direction, but not for ever", () => {
  const wheel = { shotTracking: true };
  const show = listen(match([ball(0)], wheel));
  heard();
  show(match([ball(0), ball(4)], wheel));
  passTime(2000);
  expect(heard()).toBe("");
  show(match([ball(0), ball(4, { shot: { x: 0.9, y: 0.45 } })], wheel));
  passTime(100);
  expect(heard()).toContain("at extra cover");
  show(match([ball(0), ball(4, { shot: { x: 0.9, y: 0.45 } }), ball(4)], wheel));
  passTime(5200);
  expect(heard()).toMatch(/four|boundary/i);
});

test("after a gap only the last ball, then the result once", () => {
  const show = listen(match([]));
  heard();
  show(match([ball(6), ball(6), ball(6), ball(1)]));
  passTime(1500);
  expect(heard()).not.toMatch(/six/i);
  const over = match([ball(6), ball(6), ball(6), ball(1)], { winningTeam: "Tigers" });
  show(over);
  passTime(1500);
  expect(heard()).toContain("And that's it!");
  show({ ...over });
  passTime(1500);
  expect(heard()).toBe("");
});

test("changing to Hindi while listening: says hello, repeats nothing, goes on in Hindi", () => {
  const view = render(<Page state={match([ball(4)])} />);
  fireEvent.click(screen.getByRole("button", { name: "Listen" }));
  passTime(300);
  heard();
  view.rerender(<Page state={match([ball(4)])} lang="hi" />);
  passTime(3000);
  expect(heard()).toBe("नमस्कार! अब कमेंट्री हिंदी में।");
  view.rerender(<Page state={match([ball(4), ball(6)])} lang="hi" />);
  passTime(1500);
  expect(heard()).toContain("Rohit का स्कोर अब 10 रन, 2 गेंदों में।");
});

test("no Hindi voice on the device: silent, not Hindi in an English voice", () => {
  Object.assign(window.speechSynthesis, { getVoices: () => [{ name: "Rishi", lang: "en-IN", voiceURI: "r" }] });
  render(<Page state={match([ball(4)])} lang="hi" />);
  fireEvent.click(screen.getByRole("button", { name: "Listen" }));
  passTime(1000);
  expect(heard()).toBe("");
});
