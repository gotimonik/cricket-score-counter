import { callFor, lineText, liveItems, resultLine, spoken, tossCall, waitsForShot, welcomeCall } from "../liveCommentary";
import { rankVoice } from "../commentator";
import type { BallEvent, ScoreState } from "../../types/cricket";

const ball = (value: number, more: Partial<BallEvent> = {}): BallEvent => ({ type: "run", value, striker: "Rohit", nonStriker: "Virat", bowler: "Starc", ...more });
const match = (balls: BallEvent[], more: Partial<ScoreState> = {}): ScoreState => ({
  score: 0, targetScore: 0, wickets: 0, currentOver: 0, currentBallOfOver: balls.length, targetOvers: 5, totalBalls: 30,
  teams: ["Tigers", "Lions"], remainingBalls: 0, winningTeam: "", recentEvents: {},
  recentEventsByTeams: { [more.targetScore ? "Lions" : "Tigers"]: { 0: balls } }, ...more,
});
const said = (s: ScoreState) => {
  const items = liveItems(s);
  return callFor(items[items.length - 1], s.teams[s.targetScore ? 1 : 0]);
};
const words = (s: ScoreState) => said(s).lines.map((l) => l.text).join(" ");
const cover = { x: 0.9, y: 0.45 };

test("a four with a recorded direction says exactly where it went, and that it went there before", () => {
  const s = match([ball(4, { shot: cover }), ball(4, { shot: cover })]);
  expect(said(s).lines[0].mood).toBe("roar");
  expect(said(s).sounds).toEqual(["bat", "cheer"]);
  expect(words(s)).toContain("All the way to the rope at extra cover. Second boundary there for Rohit.");
  expect(words(s)).toContain("Rohit moves to 8 from 2 balls.");
});

test("without a direction nothing is made up", () => {
  expect(words(match([ball(6)]))).not.toMatch(/rope|cover|wicket|long/i);
  expect(liveItems(match([ball(6)])).every((i) => i.kind !== "ball" || i.detail === undefined)).toBe(true);
});

test("near, far and left-handers", () => {
  const detail = (e: BallEvent) => lineText(liveItems(match([e]))[1]);
  expect(detail(ball(1, { shot: { x: -0.3, y: 0.1 } }))).toContain("Played close in, towards mid-wicket.");
  expect(detail(ball(1, { shot: { x: -0.2, y: 0.5 } }))).toContain("Into the infield, towards mid-on.");
  expect(detail(ball(2, { shot: { x: -0.9, y: 0.4 } }))).toContain("Out into the deep at cow corner.");
  expect(detail(ball(2, { shot: { x: 0.9, y: 0.4, lh: true } }))).toContain("Out into the deep at cow corner.");
  expect(detail(ball(4, { shot: { x: 0, y: 1 } }))).toContain("Straight back past the bowler");
  expect(detail(ball(6, { shot: { x: 0, y: 1 } }))).toContain("over the bowler's head");
});

test("a wicket: stumps, who, how and the score", () => {
  const s = match([ball(4), ball(0, { type: "wicket", wicketType: "bowled" })]);
  expect(said(s).sounds).toEqual(["stumps", "roar"]);
  expect(words(s)).toContain("Rohit is bowled by Starc. Rohit goes for 4 from 2 balls.");
  expect(words(s)).toContain("Tigers, 4 for 1.");
  const caught = match([ball(0, { type: "wicket", wicketType: "caught", dismissalBy: "Smith" })]);
  expect(said(caught).sounds).toEqual(["roar"]);
  expect(words(caught)).toContain("Rohit is caught by Smith, off the bowling of Starc.");
  expect(words(match([ball(0, { type: "wicket", wicketType: "run-out" })]))).not.toContain("Starc");
});

test("a tight chase calls the equation, an easy one doesn't", () => {
  expect(words(match([ball(1)], { targetScore: 10 }))).toContain("9 runs needed from 29 balls.");
  expect(words(match([ball(1)], { targetScore: 60 }))).not.toContain("needed");
});

test("over end, scores and big words are read like words", () => {
  const over = match([1, 0, 0, 2, 0, 0].map((n) => ball(n)));
  expect(words(over)).toContain("End of over 1. 3 runs from it. Tigers, 3 for 0. At the crease:");
  expect(spoken("FIFTY for Rohit: 50 off 30 balls. Tigers 56/2")).toBe("Fifty for Rohit: 50 off 30 balls. Tigers 56 for 2");
  expect(spoken("HAT-TRICK for Starc!")).toBe("Hat-trick for Starc!");
});

test("without player names", () => {
  expect(words(match([{ type: "run", value: 4 }]))).toContain("Tigers, 4 for 0.");
  expect(words(match([{ type: "wicket", value: 0, wicketType: "bowled" }]))).not.toContain("undefined");
});

test("waits for the scorer to tap the direction", () => {
  const s = (more: Partial<BallEvent>, value = 4) => match([ball(value, more)], { shotTracking: true });
  const waits = (state: ScoreState) => waitsForShot(state, liveItems(state));
  expect(waits(s({}))).toBe(true);
  expect(waits(s({ shot: cover }))).toBe(false);
  expect(waits(s({}, 0))).toBe(false);
  expect(waits(match([ball(4)]))).toBe(false);
});

test("welcome, toss and result", () => {
  expect(welcomeCall(null).lines[0].text).toContain("Welcome!");
  expect(welcomeCall(match([ball(4)], { targetScore: 60, score: 4 })).lines.map((l) => l.text).join(" ")).toContain("56 more runs to win");
  expect(tossCall(match([], { preMatch: { toss: { phase: "landed", kind: "gold", caller: "Lions", winner: "Lions" } } }))?.call.lines[0].text).toBe("Lions win the toss!");
  expect(tossCall(match([], { toss: { winner: "Lions", decision: "bat" } }))?.call.lines[0].text).toBe("Lions won the toss, and chose to bat first.");
  expect(resultLine(match([ball(4)], { winningTeam: "Tied" }))).toBe("The match is tied");
});

test("voices: lifelike and Indian English first, novelty ones last", () => {
  const order = [
    { name: "Zarvox", lang: "en-US" }, { name: "Rishi", lang: "en-IN" }, { name: "Samantha", lang: "en-US" },
    { name: "Microsoft Neerja Online (Natural)", lang: "en-IN" },
  ].sort((a, b) => rankVoice(b) - rankVoice(a)).map((v) => v.name);
  expect(order).toEqual(["Microsoft Neerja Online (Natural)", "Rishi", "Samantha", "Zarvox"]);
});

test("never says undefined: every kind of ball, in every over, with and without names", () => {
  const kinds: Partial<BallEvent>[] = [
    ...[0, 1, 2, 3, 4, 5, 6].map((value) => ({ type: "run" as const, value })),
    { type: "wide", value: 1 }, { type: "no-ball", value: 1 }, { type: "no-ball-extra", value: 4 }, { type: "bye", value: 2 }, { type: "leg-bye", value: 4 }, { type: "penalty", value: 5 },
    ...(["bowled", "caught", "lbw", "run-out", "stumped", "hit-wicket", undefined] as const).map((wicketType) => ({ type: "wicket" as const, value: 0, wicketType })),
  ];
  const bad: string[] = [];
  for (let over = 0; over < 50; over += 1) {
    kinds.forEach((kind, k) => {
      (["en", "hi"] as const).forEach((lang) => [{}, { striker: "Rohit", nonStriker: "Virat", bowler: "Starc" }, { striker: "Rohit" }, { bowler: "Starc" }].forEach((names) => {
        [0, 12, 200].forEach((targetScore) => {
          const balls = [{ ...kind, ...names }, { ...kinds[(k + over) % kinds.length], ...names, shot: cover }] as BallEvent[];
          const s = match([], { targetScore });
          s.recentEventsByTeams = { [targetScore ? "Lions" : "Tigers"]: { [over]: balls } };
          liveItems(s, lang).forEach((item) => {
            const text = [...callFor(item, "Tigers", lang).lines.map((l) => l.text), lineText(item, lang)].join(" ");
            // Hindi: no English left in it, apart from names and the scoreboard line ("Rohit c Smith b Starc 4 (2) · 4s 1 · 6s 0").
            const rest = text.replace(/Rohit|Virat|Starc|Tigers|Lions|RRR|[46]s| [bc] | st /g, " ");
            if (/undefined|null|NaN|\[object/.test(text) || (lang === "hi" && /[A-Za-z]{2,}/.test(rest))) bad.push(text);
          });
        });
      }));
    });
  }
  expect(bad.slice(0, 5)).toEqual([]);
});

describe("Hindi", () => {
  const hindi = (s: ScoreState) => {
    const items = liveItems(s, "hi");
    return callFor(items[items.length - 1], s.teams[s.targetScore ? 1 : 0], "hi").lines.map((l) => l.text).join(" ");
  };
  test("a four, with the direction and the batter's score", () => {
    const s = match([ball(4, { shot: cover }), ball(4, { shot: cover })]);
    expect(hindi(s)).toMatch(/चौका|चार रन/);
    expect(hindi(s)).toContain("एक्स्ट्रा कवर से होकर, सीमा रेखा के पार। इसी दिशा में Rohit की दूसरी बाउंड्री।");
    expect(hindi(s)).toContain("Rohit का स्कोर अब 8 रन, 2 गेंदों में।");
  });
  test("wickets", () => {
    expect(hindi(match([ball(0, { type: "wicket", wicketType: "bowled" })]))).toContain("Starc ने Rohit को क्लीन बोल्ड कर दिया!");
    const caught = match([ball(0, { type: "wicket", wicketType: "caught", dismissalBy: "Smith" })]);
    expect(hindi(caught)).toContain("Rohit कैच आउट, कैच Smith ने पकड़ा। गेंदबाज़, Starc।");
    expect(hindi(caught)).toContain("Tigers का स्कोर, 1 विकेट पर 0 रन।");
    expect(lineText(liveItems(caught, "hi")[1], "hi")).toContain("Starc से Rohit को, आउट! कैच Smith ने पकड़ा।");
  });
  test("a tight chase and the result", () => {
    expect(hindi(match([ball(1)], { targetScore: 10 }))).toContain("जीत के लिए 29 गेंदों में 9 रन चाहिए।");
    const won = match([ball(4)], { teams: ["Tigers", "Lions"], targetScore: 5, winningTeam: "Tigers", recentEventsByTeams: { Tigers: { 0: [ball(4)] }, Lions: { 0: [ball(1)] } } });
    expect(resultLine(won, "hi")).toBe("Tigers ने 3 रन से मैच जीत लिया");
  });
});
