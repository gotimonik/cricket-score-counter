// What the commentator says: the ball-by-ball commentary (utils/matchCentre.ts)
// turned into short spoken lines, each with a mood, in English or in Hindi.
// Only things that were scored are said: where the ball went comes from the
// wagon wheel.
import { getBallsPerOver, type MatchToss, type ScoreState } from "../types/cricket";
import { buildCommentary, type CommentaryBall, type CommentaryItem, type CommentaryOverEnd, type NoteKind } from "./matchCentre";
import { hiBalls, pick, type CommentaryLang, type OutFacts } from "./commentaryWords";
import type { OversMap } from "./matchStats";
import { getWinningSummaryFromSnapshot } from "./completedMatches";
import { hasWinner } from "./rain";
import { isTestMatch } from "./testMatch";
import { realTarget, testHeader } from "./testView";

/** calm: between balls. up: something is on. roar: FOUR, SIX, OUT. low: after a wicket. */
export type Mood = "calm" | "up" | "roar" | "low";
export interface Line {
  text: string;
  mood: Mood;
}
export type CrowdSound = "bat" | "cheer" | "roar" | "stumps" | "groan";
export interface Call {
  lines: Line[];
  sounds?: CrowdSound[];
}

/** The commentary of the innings being played, oldest first. */
export const liveItems = (s: ScoreState, lang: CommentaryLang = "en"): CommentaryItem[] => {
  const batting = s.targetScore > 0 ? s.teams[1] : s.teams[0];
  if (!batting) return [];
  const bpo = getBallsPerOver(s.matchLengthMode);
  return buildCommentary(batting, s.recentEventsByTeams?.[batting] as unknown as OversMap, bpo, {
    inningsBalls: isTestMatch(s) ? 0 : s.totalBalls || Math.round((s.targetOvers || 0) * bpo),
    target: realTarget(s),
    lang,
  });
};

/** Same ball, same outcome: a direction added later, or another language, doesn't count as a change. */
export const signatureOf = (item: CommentaryItem): string => (item.kind === "ball" ? `${item.badge}|${item.extra ?? ""}` : "");

/** The scorer still has to tap where the last ball went. */
export const waitsForShot = (s: ScoreState, items: CommentaryItem[]): boolean => {
  const last = [...items].reverse().find((i): i is CommentaryBall => i.kind === "ball");
  return Boolean(s.shotTracking && last && last.runs > 0 && last.tag !== "wicket" && !last.detail);
};

// ---- Words ---------------------------------------------------------------------
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Written text made fit for a voice: "56/2" is read as a fraction, "FIFTY" as letters. */
export const spoken = (text: string, lang: CommentaryLang = "en"): string =>
  lang === "hi"
    ? text.replace(/(\d+)\/(\d+)/g, "$2 विकेट पर $1 रन").replace(/·/g, ",")
    : text
        .replace(/(\d+)\/(\d+)/g, "$1 for $2")
        .replace(/\(([\d.]+) ov\)/g, "after $1 overs")
        .replace(/\b(?:[A-Z]{3,}-)?[A-Z]{4,}\b(?=( for |!|:))/g, (w) => w[0] + w.slice(1).toLowerCase())
        .replace(/·/g, ",");

interface Speech {
  freeHit: string;
  score: (team: string, total: string) => string;
  out: string[];
  outHow: (name: string, how: string, bowledBy: string, facts?: OutFacts) => string;
  outFor: (name: string, runs: number, balls: number) => string;
  punished: string;
  four: string[];
  six: string[];
  movesTo: (name: string, runs: number, balls: number) => string;
  freeHitNext: string;
  intro: (bowler: string, striker: string) => string;
  dot: (bowler: string) => string[];
  one: (striker: string) => string[];
  two: (striker: string, team: string) => string[];
  more: (runs: number) => string;
  needed: (need: number, left: number) => string;
  overEnd: (over: number, runs: number, wickets: number) => string;
  atCrease: (batters: string) => string;
  chase: (need: number, left: number, rate: string) => string;
  notStarted: string;
  hello: string;
  versus: (a: string, b: string) => string;
  now: (team: string, score: number, wickets: number, overs: string) => string;
  waiting: string;
  moreToWin: (n: number) => string;
  tied: string;
  won: (result: string) => string;
  bye: string;
  inningsOver: (team: string) => string;
  target: (team: string, runs: number, balls: number) => string;
  willCall: (team: string) => string;
  tossUp: string;
  tossWon: (team: string) => string;
  toss: (toss: MatchToss) => string;
  correction: string;
  /** After picking a voice or a language. */
  sample: string;
}

const EN: Speech = {
  freeHit: "Free hit. ",
  score: (team, total) => `${team}, ${spoken(total)}.`,
  out: ["Out!", "Gone! That's out!", "Wicket!", "That's the breakthrough! Out!"],
  outHow: (name, how, by) => `${name} is ${how}${by ? `${how === "bowled" ? " by" : ", off the bowling of"} ${by}` : ""}.`,
  outFor: (name, runs, balls) => `${name} goes for ${runs} from ${count(balls, "ball")}.`,
  punished: "No ball, and it's punished!",
  four: ["Four! Lovely shot!", "Four runs! No stopping that!", "That's four! Beautifully played!", "Boundary! Four more!"],
  six: ["Six! That is huge!", "Six runs! What a hit!", "That's gone all the way! Six!", "Up, up, and over! Six!"],
  movesTo: (name, runs, balls) => `${name} moves to ${runs} from ${count(balls, "ball")}.`,
  freeHitNext: "And a free hit to come!",
  intro: (bowler, striker) => `${bowler} to ${striker}. `,
  dot: (bowler) => ["No run.", "Dot ball.", bowler ? `Good ball from ${bowler}. No run.` : "Good ball. No run.", "Nothing off that one."],
  one: (striker) => [striker ? `${striker} takes a single.` : "Just a single.", "One run.", "They take the single."],
  two: (striker, team) => ["Two runs.", "They come back for the second. Two more.", `Two to ${striker || team}.`],
  more: (runs) => `${count(runs, "run")}! Good running.`,
  needed: (need, left) => `${count(need, "run")} needed from ${count(left, "ball")}.`,
  overEnd: (over, runs, wickets) => `End of over ${over}. ${runs === 0 ? "Nothing scored from it" : `${count(runs, "run")} from it`}${wickets ? `, and ${count(wickets, "wicket")}` : ""}.`,
  atCrease: (batters) => `At the crease: ${batters}.`,
  chase: (need, left, rate) => `They need ${count(need, "run")} from ${count(left, "ball")}. That's ${rate} an over.`,
  notStarted: "Welcome! The commentary starts with the match.",
  hello: "Welcome to the match!",
  versus: (a, b) => `${a} against ${b}.`,
  now: (team, score, wickets, overs) => `${team} are ${score} for ${wickets}${overs ? `, after ${overs} overs` : ""}.`,
  waiting: "We are waiting for the first ball.",
  moreToWin: (n) => `They need ${count(n, "more run")} to win.`,
  tied: "The match is tied",
  won: (result) => `And that's it! ${spoken(result)}!`,
  bye: "What a game. Thank you for listening.",
  inningsOver: (team) => `That's the end of the innings for ${team}.`,
  target: (team, runs, balls) => `${team} need ${count(runs, "run")} to win${balls ? ` from ${count(balls, "ball")}` : ""}.`,
  willCall: (team) => `It's toss time! ${team} will call.`,
  tossUp: "Up it goes!",
  tossWon: (team) => `${team} win the toss!`,
  toss: ({ winner, decision }) => `${winner} won the toss, and chose to ${decision} first.`,
  correction: "A correction from the scorer.",
  sample: "This is how I sound.",
};

const HI: Speech = {
  freeHit: "फ्री हिट। ",
  score: (team, total) => `${team} का स्कोर, ${spoken(total, "hi")}।`,
  out: ["आउट! बड़ा विकेट!", "और ये आउट!", "विकेट! बड़ी सफलता!", "आउट! क्या गेंद थी!"],
  outHow: (name, how, by, facts) => (facts?.type === "bowled" && by ? `${by} ने ${name} को क्लीन बोल्ड कर दिया!` : `${name} ${how}।${by ? ` गेंदबाज़, ${by}।` : ""}`),
  outFor: (name, runs, balls) => `${name} की पारी समाप्त, ${hiBalls(balls)} में ${runs} रन।`,
  punished: "नो बॉल, और उस पर भी करारा प्रहार!",
  four: ["चौका! क्या शानदार शॉट!", "और ये चौका! कोई मौका नहीं!", "चार रन! बेहतरीन शॉट!", "चौका! गेंद सीमा रेखा के बाहर!"],
  six: ["छक्का! क्या ज़बरदस्त शॉट!", "और ये लगा छक्का! गेंद हवा में, और सीधे बाहर!", "छक्का! बहुत बड़ा छक्का!", "छह रन! क्या करारा प्रहार!"],
  movesTo: (name, runs, balls) => `${name} का स्कोर अब ${runs} रन, ${hiBalls(balls)} में।`,
  freeHitNext: "और अगली गेंद, फ्री हिट!",
  intro: (bowler, striker) => `गेंदबाज़ ${bowler}, सामने ${striker}। `,
  dot: (bowler) => ["कोई रन नहीं।", "डॉट बॉल।", bowler ? `अच्छी गेंद ${bowler} की। कोई रन नहीं।` : "अच्छी गेंद। कोई रन नहीं।", "इस गेंद पर कोई रन नहीं।"],
  one: (striker) => [striker ? `${striker} ने एक रन लिया।` : "एक रन।", "एक रन।", "आराम से एक रन।"],
  two: (striker) => ["दो रन।", "दूसरे रन के लिए भी दौड़े, और दो रन पूरे।", striker ? `${striker} के खाते में दो रन और।` : "दो रन और।"],
  more: (runs) => `${runs} रन! विकेटों के बीच बढ़िया दौड़।`,
  needed: (need, left) => `जीत के लिए ${hiBalls(left)} में ${need} रन चाहिए।`,
  overEnd: (over, runs, wickets) => `ओवर नंबर ${over} समाप्त। ${runs === 0 ? "इस ओवर में कोई रन नहीं" : `इस ओवर से ${runs} रन`}${wickets ? `, और ${wickets} विकेट` : ""}।`,
  atCrease: (batters) => `क्रीज़ पर: ${batters}।`,
  chase: (need, left, rate) => `${hiBalls(left)} में ${need} रन चाहिए। यानी ${rate} रन प्रति ओवर।`,
  notStarted: "स्वागत है आपका! मैच शुरू होते ही कमेंट्री भी शुरू होगी।",
  hello: "नमस्कार! इस मुकाबले में आपका स्वागत है!",
  versus: (a, b) => `${a} बनाम ${b}।`,
  now: (team, score, wickets, overs) => `${team} का स्कोर, ${wickets} विकेट पर ${score} रन${overs ? `, ${overs} ओवर के बाद` : ""}।`,
  waiting: "पहली गेंद का इंतज़ार है।",
  moreToWin: (n) => `जीत के लिए ${n} रन और चाहिए।`,
  tied: "मैच टाई हो गया",
  won: (result) => `और इसी के साथ मैच खत्म! ${result}!`,
  bye: "क्या शानदार मुकाबला रहा! हमारे साथ बने रहने के लिए धन्यवाद।",
  inningsOver: (team) => `${team} की पारी समाप्त।`,
  target: (team, runs, balls) => `${team} को जीत के लिए चाहिए ${runs} रन${balls ? `, ${hiBalls(balls)} में` : ""}।`,
  willCall: (team) => `टॉस का समय! कॉल करेगी टीम ${team}।`,
  tossUp: "और ये हो रहा है टॉस!",
  tossWon: (team) => `${team} ने टॉस जीत लिया!`,
  toss: ({ winner, decision }) => `${winner} ने टॉस जीता, और पहले ${decision === "bat" ? "बल्लेबाज़ी" : "गेंदबाज़ी"} का फैसला किया।`,
  correction: "स्कोरर की तरफ से एक सुधार।",
  sample: "नमस्कार! अब कमेंट्री हिंदी में।",
};
export const speechOf = (lang: CommentaryLang): Speech => (lang === "hi" ? HI : EN);

const LOUD: ReadonlySet<NoteKind> = new Set<NoteKind>(["milestone", "target", "hatTrick", "haul", "row"]);

const ballCall = (b: CommentaryBall, team: string, lang: CommentaryLang): Call => {
  const say = speechOf(lang);
  const { striker, bowler, runs } = b;
  const lines: Line[] = [];
  const add = (text: string, mood: Mood = "calm") => text && lines.push({ text: spoken(text, lang), mood });
  const addNotes = () => (b.notes ?? []).forEach((n, i) => b.noteKinds?.[i] !== "fall" && add(n, LOUD.has(b.noteKinds![i]) ? "roar" : "up"));
  const free = b.freeHit ? say.freeHit : "";
  const { need = 0, left = 0 } = b;
  const tight = need > 0 && left > 0 && (left <= 12 || need <= 12);
  let sounds: CrowdSound[] = [];

  if (b.tag === "wicket") {
    sounds = b.stumps ? ["stumps", "roar"] : ["roar"];
    add(pick(b.key, say.out), "roar");
    if (b.out) add(say.outHow(b.out, b.how ?? "", b.bowledBy ?? "", b.outFacts), "up");
    if (b.out && b.outRuns !== undefined) add(say.outFor(b.out, b.outRuns, b.outBalls ?? 0), "low");
    addNotes();
    add(say.score(team, b.total));
  } else if (b.tag === "six" || b.tag === "four") {
    const six = b.tag === "six";
    sounds = six ? ["bat", "roar"] : ["bat", "cheer"];
    if (b.noBall) add(say.punished, "up");
    add(free + pick(b.key, six ? say.six : say.four), "roar");
    add(b.detail ?? "", "up");
    addNotes();
    if (striker && b.batterRuns !== undefined) add(say.movesTo(striker, b.batterRuns, b.batterBalls ?? 0));
    else add(say.score(team, b.total));
    if (b.noBall) add(say.freeHitNext, "up");
  } else {
    // Who is bowling to whom: on the first ball of an over, and now and then.
    const intro = bowler && striker && (/\.1$/.test(b.overBall) || pick(b.key, ["y", "n", "n"]) === "y") ? say.intro(bowler, striker) : "";
    if (b.tag === "dot") {
      if (tight) sounds = ["groan"];
      add(free + intro + pick(b.key, say.dot(bowler)), tight ? "up" : "calm");
    } else if (b.tag === "run") {
      sounds = ["bat"];
      const ran = runs === 1 ? pick(b.key, say.one(striker)) : runs === 2 ? pick(b.key, say.two(striker, team)) : say.more(runs);
      add(free + intro + ran, runs >= 3 || tight ? "up" : "calm");
      add(b.detail ?? "");
    } else {
      // (The written text already says that it was a free hit.)
      add(b.text, tight ? "up" : "calm");
    }
    addNotes();
    if (b.noteKinds?.includes("milestone")) sounds = [...sounds, "cheer"];
  }
  if (tight) add(say.needed(need, left), "up");
  return { lines, sounds };
};

const overCall = (o: CommentaryOverEnd, team: string, lang: CommentaryLang): Call => {
  const say = speechOf(lang);
  const batters = o.batters.map((b) => b.replace(/ \(\d+\)$/, "")).join(", ");
  return {
    lines: [
      { text: say.overEnd(o.over, o.runs, o.wickets), mood: "calm" },
      { text: say.score(team, o.total), mood: "calm" },
      ...(batters ? [{ text: say.atCrease(batters), mood: "calm" as const }] : []),
      ...(o.need && o.left ? [{ text: say.chase(o.need, o.left, o.rate ?? ""), mood: "up" as const }] : []),
    ],
  };
};

export const callFor = (item: CommentaryItem, team: string, lang: CommentaryLang = "en"): Call =>
  item.kind === "ball" ? ballCall(item, team, lang) : item.kind === "overEnd" ? overCall(item, team, lang) : { lines: [{ text: item.text, mood: "calm" }] };

/** One line of text for TV view. */
export const lineText = (item: CommentaryItem, lang: CommentaryLang = "en"): string => {
  if (item.kind === "event") return item.text;
  if (item.kind === "overEnd") {
    return lang === "hi"
      ? `ओवर ${item.over} समाप्त: ${item.runs} रन${item.wickets ? `, ${item.wickets} विकेट` : ""}। ${item.total}${item.chase ? ` · ${item.chase}` : ""}`
      : `End of over ${item.over}: ${count(item.runs, "run")}${item.wickets ? `, ${count(item.wickets, "wicket")}` : ""}. ${item.total}${item.chase ? `. ${item.chase}` : ""}`;
  }
  const note = item.notes?.find((_, i) => item.noteKinds?.[i] !== "fall");
  return [item.who ? `${item.who}, ${item.text}` : item.text, item.tag === "wicket" ? item.extra : item.detail, note].filter(Boolean).join(" ");
};

/** Said when somebody starts listening. */
export const welcomeCall = (s: ScoreState | null, result = "", lang: CommentaryLang = "en"): Call => {
  const say = speechOf(lang);
  if (!s?.teams?.[0]) return { lines: [{ text: say.notStarted, mood: "up" }], sounds: ["cheer"] };
  const hello: Line = { text: `${say.hello} ${say.versus(s.teams[0], s.teams[1])}`, mood: "up" };
  if (s.winningTeam) return { lines: [hello, { text: spoken(result || resultLine(s, lang), lang), mood: "up" }], sounds: ["cheer"] };
  const started = liveItems(s).length > 0 || s.targetScore > 0;
  const overs = s.currentOver || s.currentBallOfOver ? `${s.currentOver}${s.currentBallOfOver ? `.${s.currentBallOfOver}` : ""}` : "";
  const need = realTarget(s) - s.score;
  return {
    lines: [
      hello,
      { text: started ? say.now(s.targetScore > 0 ? s.teams[1] : s.teams[0], s.score, s.wickets, overs) : say.waiting, mood: "calm" },
      ...(realTarget(s) > 0 && need > 0 ? [{ text: say.moreToWin(need), mood: "up" as const }] : []),
    ],
    sounds: ["cheer"],
  };
};

export const resultLine = (s: ScoreState, lang: CommentaryLang = "en"): string => {
  if (!s.winningTeam) return "";
  if (s.winningTeam === "Tied") return speechOf(lang).tied;
  if (lang === "hi") {
    if (!hasWinner(s.winningTeam)) return /draw/i.test(s.winningTeam) ? "मैच ड्रॉ रहा" : "मैच का कोई नतीजा नहीं निकला";
    const { winType, winBy } = getWinningSummaryFromSnapshot(s, s.winningTeam);
    const by = !testHeader(s) && winBy && (winType === "runs" || winType === "wickets") ? `${winBy} ${winType === "runs" ? "रन" : "विकेट"} से ` : "";
    return `${s.winningTeam} ने ${by}मैच जीत लिया`;
  }
  const test = testHeader(s);
  if (test) return test.situation;
  if (!hasWinner(s.winningTeam)) return s.winningTeam;
  return getWinningSummaryFromSnapshot(s, s.winningTeam).resultText || `${s.winningTeam} won`;
};
export const resultCall = (text: string, lang: CommentaryLang = "en"): Call => ({
  lines: [
    { text: speechOf(lang).won(text), mood: "roar" },
    { text: speechOf(lang).bye, mood: "calm" },
  ],
  sounds: ["roar", "cheer"],
});

export const breakCall = (s: ScoreState, lang: CommentaryLang = "en"): Call => {
  const say = speechOf(lang);
  const target = realTarget(s);
  return {
    lines: [
      { text: say.inningsOver(s.teams[0]), mood: "up" },
      ...(target > 0 ? [{ text: say.target(s.teams[1], target, s.totalBalls ?? 0), mood: "up" as const }] : []),
    ],
    sounds: ["cheer"],
  };
};

/** Before the match: the toss as it happens (utils/preMatch.ts). */
export const tossCall = (s: ScoreState, lang: CommentaryLang = "en"): { key: string; call: Call } | null => {
  const say = speechOf(lang);
  const toss = s.preMatch?.toss;
  if (toss) {
    const key = `${toss.phase}|${toss.caller}`;
    if (toss.phase === "call") return { key, call: { lines: [{ text: say.willCall(toss.caller), mood: "up" }] } };
    if (toss.phase === "flying") return { key, call: { lines: [{ text: say.tossUp, mood: "up" }] } };
    return { key, call: { lines: [{ text: say.tossWon(toss.winner ?? ""), mood: "roar" }], sounds: ["cheer"] } };
  }
  if (!s.preMatch && s.toss) return { key: `done|${s.toss.winner}|${s.toss.decision}`, call: { lines: [{ text: say.toss(s.toss), mood: "up" }] } };
  return null;
};
